const assert = require('assert');
const { reconstructLines, buildLineObjects, segmentDocument } = require('../src/ocr');
const config = require('../src/config');

let passed = 0;
let failed = 0;

function test(name, fn) {
  try {
    fn();
    passed++;
    console.log(`  ✓ ${name}`);
  } catch (e) {
    failed++;
    console.log(`  ✗ ${name}: ${e.message}`);
  }
}

function makeWord(text, x, y, w, h) {
  return { text, bbox: { x, y, w, h }, confidence: 90 };
}

// ── reconstructLines ──
console.log('\nreconstructLines:');

test('mots sur deux lignes distinctes → 2 lignes', () => {
  const words = [
    makeWord('AAA', 10, 10, 24, 10),
    makeWord('BB', 60, 10, 16, 10),
    makeWord('CC', 10, 50, 16, 10),
  ];
  const lines = reconstructLines(words, 200);
  assert.strictEqual(lines.length, 2);
  assert.strictEqual(lines[0].length, 2);
  assert.strictEqual(lines[1].length, 1);
});

test('mots proches en Y → même ligne', () => {
  const words = [
    makeWord('AAA', 10, 10, 24, 10),
    makeWord('BB', 40, 12, 16, 10),
  ];
  const lines = reconstructLines(words, 400);
  assert.strictEqual(lines.length, 1);
  assert.strictEqual(lines[0].length, 2);
});

test('mots dans le désordre sur une ligne → triés par X', () => {
  const words = [
    makeWord('CC', 60, 10, 16, 10),
    makeWord('AAA', 10, 10, 24, 10),
    makeWord('BB', 35, 10, 16, 10),
  ];
  const lines = reconstructLines(words, 200);
  assert.strictEqual(lines.length, 1);
  assert.strictEqual(lines[0].length, 3);
  assert.strictEqual(lines[0][0].text, 'AAA');
  assert.strictEqual(lines[0][1].text, 'BB');
  assert.strictEqual(lines[0][2].text, 'CC');
});

// ── buildLineObjects ──
console.log('\nbuildLineObjects:');

test('une ligne simple → objets formatés correctement', () => {
  const words = [
    makeWord('AAA', 10, 10, 24, 10),
    makeWord('BB', 60, 10, 16, 10),
  ];
  const objs = buildLineObjects([words], 200, 200);
  assert.strictEqual(objs.length, 1);
  assert.strictEqual(objs[0].text, 'AAA BB');
  assert.ok(objs[0].zone.includes('haut'));
});

test('blockZone utilisé dans zonedText', () => {
  const words = [makeWord('AAA', 10, 10, 24, 10)];
  const objs = buildLineObjects([words], 200, 200, 'haut-gauche');
  assert.ok(objs[0].zonedText.startsWith('[haut-gauche]'));
  assert.strictEqual(objs[0].zone, 'haut-gauche');
});

test('blockZone null → zone calculée par ligne', () => {
  const words = [makeWord('AAA', 10, 10, 24, 10)];
  const objs = buildLineObjects([words], 200, 200);
  assert.ok(objs[0].zone.includes('haut'));
});

test('mots désordonnés dans buildLineObjects → triés par X', () => {
  const words = [
    makeWord('Z', 90, 10, 20, 10),
    makeWord('AAA', 10, 10, 24, 10),
    makeWord('MM', 50, 10, 20, 10),
  ];
  const objs = buildLineObjects([words], 200, 200);
  assert.strictEqual(objs[0].text, 'AAA MM Z');
});

// ── segmentDocument (seuils adaptatifs) ──
console.log('\nsegmentDocument:');

test('grand gap Y vs petits gaps → 2 sections', () => {
  // 10 mots Y gap=20, 1 gap=120 → median=20, seuil=60 → 120>60 → 2 sections
  const words = [
    makeWord('AAA', 10, 10, 24, 10),
    makeWord('BB', 10, 30, 16, 10),
    makeWord('CC', 10, 170, 16, 10),
    makeWord('DD', 10, 190, 16, 10),
  ];
  // gaps: 30+5-(10+5)=20, 170+5-(30+5)=140, 190+5-(170+5)=20 → [20,140,20]
  // median=20, seuil=3*20=60, 140>60 → 2 sections
  const segs = segmentDocument(words, 500, 300);
  assert.strictEqual(segs.length, 2);
  assert.strictEqual(segs[0].sectionIdx, 0);
  assert.strictEqual(segs[1].sectionIdx, 1);
});

test('gaps Y uniformes → 1 section', () => {
  const words = [
    makeWord('AAA', 10, 10, 24, 10),
    makeWord('BB', 10, 30, 16, 10),
    makeWord('CC', 10, 50, 16, 10),
    makeWord('DD', 10, 70, 16, 10),
  ];
  // gaps: [20,20,20] median=20 seuil=60 none>60 → 1 section
  const segs = segmentDocument(words, 500, 200);
  assert.strictEqual(segs.length, 1);
});

test('PARA_GAP_MULTIPLIER eleve → fusionne', () => {
  const m = config.OCR.PARA_GAP_MULTIPLIER;
  config.OCR.PARA_GAP_MULTIPLIER = 20;
  const words = [
    makeWord('AAA', 10, 10, 24, 10),
    makeWord('BB', 10, 30, 16, 10),
    makeWord('CC', 10, 170, 16, 10),
    makeWord('DD', 10, 190, 16, 10),
  ];
  // median=20 seuil=20*20=400 140<400 → 1 section
  const segs = segmentDocument(words, 500, 300);
  assert.strictEqual(segs.length, 1);
  config.OCR.PARA_GAP_MULTIPLIER = m;
});

test('1 seul mot → 1 section', () => {
  const segs = segmentDocument([makeWord('AAA', 10, 10, 24, 10)], 500, 200);
  assert.strictEqual(segs.length, 1);
});

test('grand creux X vs petits espacements → 2 colonnes', () => {
  // X gaps: 10,10,10,10 → median=10, seuil mult=4*10=40, seuil abs=0.08*500=40
  // Creux histogram: de x=60 (fin de "BB") a x=250 (debut de "CC") = 190 > 40 et >40
  const words = [
    makeWord('AAA', 10, 10, 24, 10),
    makeWord('BB', 44, 10, 16, 10),
    makeWord('AAA', 10, 30, 24, 10),
    makeWord('BB', 44, 30, 16, 10),
    makeWord('CC', 250, 10, 16, 10),
    makeWord('DD', 276, 10, 16, 10),
    makeWord('CC', 250, 30, 16, 10),
    makeWord('DD', 276, 30, 16, 10),
  ];
  const segs = segmentDocument(words, 500, 200);
  assert.strictEqual(segs.length, 2);
  assert.ok(segs[0].text.includes('AAA'));
  assert.ok(segs[1].text.includes('CC'));
});

test('espacement inter-mots normal → pas de colonne', () => {
  const words = [
    makeWord('AAA', 10, 10, 24, 10),
    makeWord('BB', 44, 10, 16, 10),
    makeWord('CC', 70, 10, 16, 10),
    makeWord('AAA', 10, 30, 24, 10),
    makeWord('BB', 44, 30, 16, 10),
    makeWord('CC', 70, 30, 16, 10),
  ];
  // X gaps: 10,10,10,10 → median=10, creux max=70-60=10 < 40 → 1 colonne
  const segs = segmentDocument(words, 500, 200);
  assert.strictEqual(segs.length, 1);
});

test('COL_GAP_MULTIPLIER eleve → fusionne', () => {
  const m = config.OCR.COL_GAP_MULTIPLIER;
  config.OCR.COL_GAP_MULTIPLIER = 50;
  const words = [
    makeWord('AAA', 10, 10, 24, 10),
    makeWord('BB', 44, 10, 16, 10),
    makeWord('CC', 250, 10, 16, 10),
    makeWord('DD', 276, 10, 16, 10),
  ];
  const segs = segmentDocument(words, 500, 200);
  assert.strictEqual(segs.length, 1);
  config.OCR.COL_GAP_MULTIPLIER = m;
});

test('COL_GAP_MIN_ABS_RATIO eleve → fusionne', () => {
  const r = config.OCR.COL_GAP_MIN_ABS_RATIO;
  config.OCR.COL_GAP_MIN_ABS_RATIO = 0.5;
  const words = [
    makeWord('AAA', 10, 10, 24, 10),
    makeWord('BB', 44, 10, 16, 10),
    makeWord('CC', 250, 10, 16, 10),
    makeWord('DD', 276, 10, 16, 10),
  ];
  const segs = segmentDocument(words, 500, 200);
  assert.strictEqual(segs.length, 1);
  config.OCR.COL_GAP_MIN_ABS_RATIO = r;
});

test('section 1 mot → pas de xGaps, 1 colonne', () => {
  const segs = segmentDocument([makeWord('AAA', 10, 10, 24, 10)], 500, 200);
  assert.strictEqual(segs.length, 1);
  assert.strictEqual(segs[0].colIdx, 0);
});

test('mots en desordre → tries par Y puis X', () => {
  const words = [
    makeWord('YY', 30, 30, 16, 10),
    makeWord('AAA', 10, 10, 24, 10),
    makeWord('BB', 60, 10, 16, 10),
  ];
  const segs = segmentDocument(words, 500, 200);
  assert.strictEqual(segs.length, 1);
  assert.strictEqual(segs[0].lines[0].text, 'AAA BB');
  assert.strictEqual(segs[0].lines[1].text, 'YY');
});

test('section vide → ignoree', () => {
  const segs = segmentDocument([], 500, 200);
  assert.strictEqual(segs.length, 0);
});

test('Zero hardcode, tout via config', () => {
  assert.strictEqual(config.OCR.PARA_GAP_MULTIPLIER, 3.0);
  assert.strictEqual(config.OCR.COL_GAP_MULTIPLIER, 4.0);
  assert.strictEqual(config.OCR.COL_GAP_MIN_ABS_RATIO, 0.08);
  assert.strictEqual(config.OCR.COL_HIST_BIN_SIZE, 10);
  assert.strictEqual(config.OCR.LINE_GROUP_THRESHOLD, 0.02);
});

// ── Résumé ──
console.log(`\n${'─'.repeat(40)}`);
console.log(`${passed + failed} tests, ${passed} passed, ${failed} failed`);
process.exit(failed > 0 ? 1 : 0);

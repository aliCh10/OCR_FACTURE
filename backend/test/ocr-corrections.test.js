const assert = require('assert');
const { applyCorrections, countDigitsAndLetters, applyCharMap, applyCharMapTextAdjacent } = require('../src/ocr-corrections');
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

function resetConfig() {
  config.OCR_CORRECTIONS.enabled = true;
  config.OCR_CORRECTIONS.digitRatioForNumeric = 0.5;
  config.OCR_CORRECTIONS.digitRatioForText = 0.3;
  config.OCR_CORRECTIONS.minLettersForTextFix = 3;
}

// ── Helper tests ──
console.log('\ncountDigitsAndLetters:');
test('«894 → digits=3, letters=0, total=3', () => {
  const r = countDigitsAndLetters('«894');
  assert.strictEqual(r.digits, 3);
  assert.strictEqual(r.letters, 0);
  assert.strictEqual(r.total, 3);
});

test('$25OO.00 → digits=4, letters=2, total=6', () => {
  const r = countDigitsAndLetters('$25OO.00');
  assert.strictEqual(r.digits, 4);
  assert.strictEqual(r.letters, 2);
  assert.strictEqual(r.total, 6);
});

test('Waterwaod → digits=0, letters=9, total=9', () => {
  const r = countDigitsAndLetters('Waterwaod');
  assert.strictEqual(r.digits, 0);
  assert.strictEqual(r.letters, 9);
  assert.strictEqual(r.total, 9);
});

test('2500 → digits=4, letters=0, total=4', () => {
  const r = countDigitsAndLetters('2500');
  assert.strictEqual(r.digits, 4);
  assert.strictEqual(r.letters, 0);
  assert.strictEqual(r.total, 4);
});

test('TVA7% → digits=1, letters=3, total=4', () => {
  const r = countDigitsAndLetters('TVA7%');
  assert.strictEqual(r.digits, 1);
  assert.strictEqual(r.letters, 3);
  assert.strictEqual(r.total, 4);
});

// ── applyCharMap ──
console.log('\napplyCharMap:');
test('O→0 mapping: OO → 00', () => {
  assert.strictEqual(applyCharMap('OO', { 'O': '0' }), '00');
});
test('no match: ABC unchanged', () => {
  assert.strictEqual(applyCharMap('ABC', { 'O': '0' }), 'ABC');
});

// ── applyCharMapTextAdjacent ──
console.log('\napplyCharMapTextAdjacent:');
test('0 adjacent to letter: A0 → Ao', () => {
  assert.strictEqual(applyCharMapTextAdjacent('A0', { '0': 'o' }), 'Ao');
});
test('0 adjacent to letter: 0B → oB', () => {
  assert.strictEqual(applyCharMapTextAdjacent('0B', { '0': 'o' }), 'oB');
});
test('0 isolated: 2500 unchanged', () => {
  assert.strictEqual(applyCharMapTextAdjacent('2500', { '0': 'o' }), '2500');
});
test('1 adjacent to letter: fact1re → factlre', () => {
  assert.strictEqual(applyCharMapTextAdjacent('fact1re', { '1': 'l' }), 'factlre');
});

// ── applyCorrections ──
console.log('\napplyCorrections:');
resetConfig();

test('«894 → 4894 (numeric, « est dans charMapNumeric)', () => {
  const r = applyCorrections('«894');
  assert.strictEqual(r.corrected, true);
  assert.strictEqual(r.text, '4894');
  assert.strictEqual(r.original, '«894');
});

test('$25OO.00 → $2500.00 (O→0 en contexte numérique)', () => {
  const r = applyCorrections('$25OO.00');
  assert.strictEqual(r.corrected, true);
  assert.strictEqual(r.text, '$2500.00');
  assert.strictEqual(r.original, '$25OO.00');
});

test('9616l11 → 9616111 (l→1 en contexte numérique)', () => {
  const r = applyCorrections('9616l11');
  assert.strictEqual(r.corrected, true);
  assert.strictEqual(r.text, '9616111');
  assert.strictEqual(r.original, '9616l11');
});

test('Waterwaod → inchangé (pas de correction dictionnaire)', () => {
  const r = applyCorrections('Waterwaod');
  assert.strictEqual(r.corrected, false);
  assert.strictEqual(r.text, 'Waterwaod');
});

test('TVA7% → inchangé (zone grise, ratio mixte)', () => {
  const r = applyCorrections('TVA7%');
  assert.strictEqual(r.corrected, false);
  assert.strictEqual(r.text, 'TVA7%');
});

test('2500 → inchangé (pur numérique sans caractère parasite)', () => {
  const r = applyCorrections('2500');
  assert.strictEqual(r.corrected, false);
  assert.strictEqual(r.text, '2500');
});

test('hello → inchangé (aucun chiffre, aucune map textuelle applicable)', () => {
  const r = applyCorrections('hello');
  assert.strictEqual(r.corrected, false);
  assert.strictEqual(r.text, 'hello');
});

test('0 lettre: TVA → inchangé (pas de chiffres)', () => {
  const r = applyCorrections('TVA');
  assert.strictEqual(r.corrected, false);
});

// ── enabled: false ──
console.log('\nenabled=false:');
test('enabled:false → «894 inchangé', () => {
  config.OCR_CORRECTIONS.enabled = false;
  const r = applyCorrections('«894');
  assert.strictEqual(r.corrected, false);
  assert.strictEqual(r.text, '«894');
  resetConfig();
});

test('enabled:false → $25OO.00 inchangé', () => {
  config.OCR_CORRECTIONS.enabled = false;
  const r = applyCorrections('$25OO.00');
  assert.strictEqual(r.corrected, false);
  assert.strictEqual(r.text, '$25OO.00');
  resetConfig();
});

// ── Résumé ──
console.log(`\n${'─'.repeat(40)}`);
console.log(`${passed + failed} tests, ${passed} passed, ${failed} failed`);
process.exit(failed > 0 ? 1 : 0);

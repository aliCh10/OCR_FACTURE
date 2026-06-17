const sharp = require('sharp');
const fs = require('fs');
const { createWorker } = require('tesseract.js');
const config = require('./config');
const { applyCorrections } = require('./ocr-corrections');

let tessWorker = null;

// Module-level constants
const AMOUNT_RE = /^[$€£]?\d{1,3}([ ,.]\d{3})*([.,]\d{2})?[$€£]?$/;

// PSM fallback detection at module load (once)
const TESSDATA_PATHS = [
  '/usr/share/tesseract-ocr/5/tessdata/osd.traineddata',
  '/usr/share/tesseract-ocr/4.00/tessdata/osd.traineddata',
  '/usr/share/tessdata/osd.traineddata',
  '/usr/local/share/tessdata/osd.traineddata',
  '/usr/share/tesseract-ocr/tessdata/osd.traineddata',
];
const osdAvailable = TESSDATA_PATHS.some(p => fs.existsSync(p));
const effectivePsm = osdAvailable ? config.OCR.PSM : config.OCR.PSM_FALLBACK;
if (!osdAvailable) {
  console.log(`[OCR] osd.traineddata absent → PSM fallback: ${effectivePsm}`);
}

async function getTessWorker() {
  if (!tessWorker) {
    tessWorker = await createWorker(config.OCR.LANG);
  }
  return tessWorker;
}

process.on('SIGTERM', async () => {
  if (tessWorker) {
    await tessWorker.terminate();
    tessWorker = null;
  }
  process.exit(0);
});

process.on('SIGINT', async () => {
  if (tessWorker) {
    await tessWorker.terminate();
    tessWorker = null;
  }
  process.exit(0);
});

// ── Helpers ──

function classifyZone(cy, cx, lineW, imgW, imgH) {
  const v = cy / imgH;
  const vert = v < config.OCR.VERT_ZONE_TOP ? 'haut'
    : v < config.OCR.VERT_ZONE_MID ? 'milieu'
    : 'bas';
  const horiz = lineW > imgW * config.OCR.LARGE_THRESHOLD ? 'large'
    : cx < imgW * config.OCR.HORIZ_LEFT ? 'gauche'
    : cx > imgW * config.OCR.HORIZ_RIGHT ? 'droite'
    : 'centre';
  return vert + '-' + horiz;
}

// ── Document segmentation (word-first) ──

function partitionByGaps(words, gaps) {
  const assignCol = (w) => {
    const cx = w.bbox.x + w.bbox.w / 2;
    for (let i = 0; i < gaps.length; i++) {
      if (cx < gaps[i].startX) return i;
    }
    return gaps.length;
  };
  const colsMap = new Map();
  for (const w of words) {
    const ci = assignCol(w);
    if (!colsMap.has(ci)) colsMap.set(ci, []);
    colsMap.get(ci).push(w);
  }
  return Array.from(colsMap.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([, v]) => v);
}

function segmentDocument(words, imgW, imgH) {
  if (words.length === 0) return [];

  // Step 1: Visual lines from ALL words (called once)
  const allLines = reconstructLines(words, imgH);

  // Step 2: Sections from gaps between line boundaries
  const lineBounds = allLines.map(line => ({
    line,
    top: Math.min(...line.map(w => w.bbox.y)),
    bottom: Math.max(...line.map(w => w.bbox.y + w.bbox.h)),
  }));

  const yGaps = [];
  for (let i = 1; i < lineBounds.length; i++) {
    const gap = lineBounds[i].top - lineBounds[i - 1].bottom;
    if (gap > 0) yGaps.push(gap);
  }

  const sortedYGaps = [...yGaps].sort((a, b) => a - b);
  const medianGap = sortedYGaps.length > 0
    ? sortedYGaps[Math.floor(sortedYGaps.length / 2)]
    : 1;
  const sectionThresh = config.OCR.PARA_GAP_MULTIPLIER * medianGap;
  console.log(`[OCR] medianGap: ${Math.round(medianGap)}px, seuil section: ${Math.round(sectionThresh)}px`);

  const visualSections = [];
  let currentSection = [lineBounds[0]];
  for (let i = 1; i < lineBounds.length; i++) {
    const gap = lineBounds[i].top - lineBounds[i - 1].bottom;
    if (gap > sectionThresh) {
      visualSections.push(currentSection);
      currentSection = [];
    }
    currentSection.push(lineBounds[i]);
  }
  if (currentSection.length > 0) visualSections.push(currentSection);

  // Step 3: Columns per section
  const binSize = config.OCR.COL_HIST_BIN_SIZE;
  const segments = [];

  for (let si = 0; si < visualSections.length; si++) {
    const sectionLines = visualSections[si].map(lb => lb.line);
    const sectionWords = sectionLines.flat();

    // Median X gap from consecutive same-line words
    const xGaps = [];
    for (const line of sectionLines) {
      const sorted = [...line].sort((a, b) => a.bbox.x - b.bbox.x);
      for (let j = 1; j < sorted.length; j++) {
        const prevEnd = sorted[j - 1].bbox.x + sorted[j - 1].bbox.w;
        const gap = sorted[j].bbox.x - prevEnd;
        if (gap > 0) xGaps.push(gap);
      }
    }

    const sortedXGaps = [...xGaps].sort((a, b) => a - b);
    const medianWordGap = sortedXGaps.length > 0
      ? sortedXGaps[Math.floor(sortedXGaps.length / 2)]
      : 0;

    const colThreshMultiplier = config.OCR.COL_GAP_MULTIPLIER * Math.max(medianWordGap, 1);
    const colThreshAbs = config.OCR.COL_GAP_MIN_ABS_RATIO * imgW;

    // Build X occupancy histogram
    const numBins = Math.ceil(imgW / binSize);
    const bins = new Array(numBins).fill(false);
    for (const w of sectionWords) {
      const startBin = Math.max(0, Math.floor(w.bbox.x / binSize));
      const endBin = Math.min(numBins - 1, Math.floor((w.bbox.x + w.bbox.w) / binSize));
      for (let b = startBin; b <= endBin; b++) {
        bins[b] = true;
      }
    }

    // Find column gaps (empty bins above BOTH thresholds)
    const gaps = [];
    let gapStart = -1;
    for (let b = 0; b <= numBins; b++) {
      const occupied = b < numBins ? bins[b] : true;
      if (gapStart < 0 && !occupied) {
        gapStart = b;
      } else if (gapStart >= 0 && occupied) {
        const gapWidth = (b - gapStart) * binSize;
        if (gapWidth > colThreshMultiplier && gapWidth > colThreshAbs) {
          gaps.push({ startX: gapStart * binSize, endX: b * binSize });
        }
        gapStart = -1;
      }
    }

    if (gaps.length === 0) {
      // Single column — build line objects directly
      const lineObjs = buildLineObjects(sectionLines, imgW, imgH, null);
      const xs = sectionWords.map(w => w.bbox.x);
      const ys = sectionWords.map(w => w.bbox.y);
      const xe = sectionWords.map(w => w.bbox.x + w.bbox.w);
      const ye = sectionWords.map(w => w.bbox.y + w.bbox.h);
      const bbox = {
        x: Math.min(...xs), y: Math.min(...ys),
        w: Math.max(...xe) - Math.min(...xs),
        h: Math.max(...ye) - Math.min(...ys),
      };
      const cx = bbox.x + bbox.w / 2;
      const cy = bbox.y + bbox.h / 2;
      const zone = classifyZone(cy, cx, bbox.w, imgW, imgH);
      segments.push({
        bbox, zone,
        line_count: lineObjs.length,
        text: lineObjs.map(l => l.text).join('\n'),
        lines: lineObjs, words: sectionWords,
        sectionIdx: si, colIdx: 0,
      });
    } else {
      // Multi-column — partition each visual line's words by column gaps
      const colLines = [];
      for (let ci = 0; ci <= gaps.length; ci++) colLines.push([]);

      for (const line of sectionLines) {
        const colWordGroups = partitionByGaps(line, gaps);
        for (let ci = 0; ci < colWordGroups.length; ci++) {
          if (colWordGroups[ci].length > 0) {
            colLines[ci].push(colWordGroups[ci]);
          }
        }
      }

      for (let ci = 0; ci < colLines.length; ci++) {
        const columnLines = colLines[ci];
        if (columnLines.length === 0) continue;

        const lineObjs = buildLineObjects(columnLines, imgW, imgH, null);
        const colWords = columnLines.flat();

        const xs = colWords.map(w => w.bbox.x);
        const ys = colWords.map(w => w.bbox.y);
        const xe = colWords.map(w => w.bbox.x + w.bbox.w);
        const ye = colWords.map(w => w.bbox.y + w.bbox.h);
        const bbox = {
          x: Math.min(...xs), y: Math.min(...ys),
          w: Math.max(...xe) - Math.min(...xs),
          h: Math.max(...ye) - Math.min(...ys),
        };
        const cx = bbox.x + bbox.w / 2;
        const cy = bbox.y + bbox.h / 2;
        const zone = classifyZone(cy, cx, bbox.w, imgW, imgH);

        segments.push({
          bbox, zone,
          line_count: lineObjs.length,
          text: lineObjs.map(l => l.text).join('\n'),
          lines: lineObjs, words: colWords,
          sectionIdx: si, colIdx: ci,
        });
      }
    }
  }

  return segments;
}

// ── Line reconstruction (shared) ──

function reconstructLines(words, imgH) {
  const sorted = [...words].sort((a, b) => a.bbox.y !== b.bbox.y ? a.bbox.y - b.bbox.y : a.bbox.x - b.bbox.x);
  const lineThreshold = imgH * config.OCR.LINE_GROUP_THRESHOLD;
  const lines = [];
  let currentLine = [];

  const medianY = (line) => {
    const ys = line.map(w => w.bbox.y).sort((a, b) => a - b);
    return ys[Math.floor(ys.length / 2)];
  };

  for (const w of sorted) {
    if (currentLine.length === 0 || Math.abs(w.bbox.y - medianY(currentLine)) > lineThreshold) {
      if (currentLine.length > 0) {
        currentLine.sort((a, b) => a.bbox.x - b.bbox.x);
        lines.push(currentLine);
      }
      currentLine = [];
    }
    currentLine.push(w);
  }
  if (currentLine.length > 0) {
    currentLine.sort((a, b) => a.bbox.x - b.bbox.x);
    lines.push(currentLine);
  }
  return lines;
}

// ── Build line objects (shared) ──

function buildLineObjects(lines, imgW, imgH, blockZone) {
  return lines.map(lineWords => {
    lineWords.sort((a, b) => a.bbox.x - b.bbox.x);
    const first = lineWords[0];
    const last = lineWords[lineWords.length - 1];
    const cy = first.bbox.y + first.bbox.h / 2;
    const lineW = (last.bbox.x + last.bbox.w) - first.bbox.x;
    const cx = first.bbox.x + lineW / 2;

    const totalChars = lineWords.reduce((s, w) => s + w.text.length, 0);
    const avgCharWidth = totalChars > 0 ? lineW / totalChars : 0;

    const parts = [];
    for (let i = 0; i < lineWords.length; i++) {
      const w = lineWords[i];
      const txt = w.confidence < config.OCR.DOUBTFUL_THRESHOLD
        ? (w.alternatives && w.alternatives.length > 0
          ? '[?' + w.text + '|' + w.alternatives.join('|') + '?]'
          : '[?' + w.text + '?]')
        : w.text;
      if (i > 0) {
        const prev = lineWords[i - 1];
        const prevEnd = prev.bbox.x + prev.bbox.w;
        const gap = w.bbox.x - prevEnd;
        const gapThreshold = avgCharWidth * config.OCR.COLUMN_GAP_MULTIPLIER;
        const isAmount = (t) => AMOUNT_RE.test(t) && /\d/.test(t);
        const forceAmountSep = isAmount(prev.text) && isAmount(w.text);
        parts.push(gap > gapThreshold || forceAmountSep ? ' | ' : ' ');
      }
      parts.push(txt);
    }

    const text = lineWords.map(w => w.text).join(' ');
    const lineConf = lineWords.reduce((s, w) => s + w.confidence, 0) / lineWords.length;
    const zone = blockZone || classifyZone(cy, cx, lineW, imgW, imgH);

    return {
      text,
      zonedText: '[' + zone + '] ' + parts.join(''),
      zone,
      bbox: { x: first.bbox.x, y: first.bbox.y, w: lineW, h: (last.bbox.y + last.bbox.h) - first.bbox.y },
      confidence: Math.round(lineConf * 100) / 100,
    };
  });
}

// ── runOcr (entry point) ──

async function runOcr(buffer, preprocess = true) {
  const meta = await sharp(buffer).metadata();
  let imgW = meta.width;
  let imgH = meta.height;
  console.log(`[OCR] Image reçue: ${imgW}x${imgH}`);

  let targetBuf = buffer;
  if (preprocess) {
    targetBuf = await sharp(buffer)
      .resize({ width: config.OCR.PREPROCESS_WIDTH, fit: 'inside', withoutEnlargement: false, kernel: 'lanczos3' })
      .png()
      .toBuffer();

    const ocrMeta = await sharp(targetBuf).metadata();
    imgW = ocrMeta.width;
    imgH = ocrMeta.height;
    console.log(`[OCR] Pré-traitée: ${imgW}x${imgH}`);
  }

  const t0 = Date.now();
  const worker = await getTessWorker();
  let data;
  try {
    const result = await worker.recognize(targetBuf, { tessedit_pageseg_mode: String(effectivePsm) }, { blocks: true, text: true });
    data = result.data;
  } catch (tessErr) {
    console.error('[OCR] Tesseract error, recreating worker:', tessErr.message);
    try { await worker.terminate(); } catch (_) {}
    tessWorker = null;
    const newWorker = await getTessWorker();
    const result = await newWorker.recognize(targetBuf, { tessedit_pageseg_mode: String(effectivePsm) }, { blocks: true, text: true });
    data = result.data;
  }
  const durationMs = Date.now() - t0;

  // ── Extract all words flat (ignore Tesseract block hierarchy) ──

  const allWords = [];
  for (const block of data.blocks || []) {
    for (const para of block.paragraphs || []) {
      for (const line of para.lines || []) {
        for (const w of line.words || []) {
          allWords.push({
            text: w.text,
            confidence: Math.round(w.confidence * 100) / 100,
            bbox: {
              x: Math.round(w.bbox.x0),
              y: Math.round(w.bbox.y0),
              w: Math.round(w.bbox.x1 - w.bbox.x0),
              h: Math.round(w.bbox.y1 - w.bbox.y0),
            },
            alternatives: (w.choices || [])
              .filter(c => c.text !== w.text)
              .slice(0, 2)
              .map(c => c.text),
          });
        }
      }
    }
  }

  // Apply corrections to all words
  if (allWords.length > 0 && config.OCR_CORRECTIONS.enabled) {
    for (const w of allWords) {
      const result = applyCorrections(w.text);
      if (result.corrected) w.text = result.text;
    }
  }

  if (allWords.length === 0) {
    console.log('[OCR] ⚠️ 0 mots structurés, data.text (100 chars):', (data.text || '').slice(0, 100));
    console.log('[OCR] ⚠️ Aucun texte détecté — image illisible ou vide');
    console.log(`[OCR] Durée: ${durationMs}ms`);
    return {
      raw_text: data.text || '',
      zoned_text: '',
      llm_text: '',
      lines: [],
      blocks: [],
      words: [],
      low_confidence_list: [],
      low_confidence_words: [],
      image: { width: imgW, height: imgH },
      duration_ms: durationMs,
      warning: 'Aucun texte détecté — image illisible ou vide',
    };
  }

  const avgConf = allWords.reduce((s, w) => s + w.confidence, 0) / allWords.length;
  console.log(`[OCR] Tesseract: ${allWords.length} mots, confiance moyenne ${avgConf.toFixed(1)}%`);

  // ── Segment document by whitespace (word-first) ──

  const segments = segmentDocument(allWords, imgW, imgH);

  // Log section/column structure
  const sectionMap = new Map();
  for (const seg of segments) {
    if (!sectionMap.has(seg.sectionIdx)) {
      sectionMap.set(seg.sectionIdx, { cols: 0, lines: 0, yMin: Infinity, yMax: -Infinity });
    }
    const info = sectionMap.get(seg.sectionIdx);
    info.cols++;
    info.lines += seg.line_count;
    info.yMin = Math.min(info.yMin, seg.bbox.y);
    info.yMax = Math.max(info.yMax, seg.bbox.y + seg.bbox.h);
  }
  const sortedSis = [...sectionMap.keys()].sort((a, b) => a - b);
  console.log(`[OCR] Segments: ${sectionMap.size} sections, ${segments.length} colonnes total`);
  for (const si of sortedSis) {
    const info = sectionMap.get(si);
    console.log(`[OCR] Section ${si + 1} (y=${info.yMin}-${info.yMax}): ${info.cols} colonne${info.cols > 1 ? 's' : ''}, ${info.lines} lignes`);
  }

  // ── Build response ──

  const allLines = segments.flatMap(s => s.lines);
  const processedBlocks = segments.map((seg, i) => ({
    block_index: i,
    zone: seg.zone,
    bbox: seg.bbox,
    line_count: seg.line_count,
    text: seg.text,
  }));

  const rawTextParts = [];
  const zonedTextParts = [];
  let lineStart = 0;
  for (let i = 0; i < processedBlocks.length; i++) {
    const pb = processedBlocks[i];
    const blockLines = allLines.slice(lineStart, lineStart + pb.line_count);
    if (i > 0) {
      const prev = segments[i - 1];
      const curr = segments[i];
      rawTextParts.push(prev.sectionIdx === curr.sectionIdx ? ' :: ' : '\n\n');
    }
    rawTextParts.push(blockLines.map(l => l.text).join('\n'));
    zonedTextParts.push(blockLines.map(l => l.zonedText).join('\n'));
    lineStart += pb.line_count;
  }

  let rawText = rawTextParts.join('').replace(/\[([^\]]+)\]\([^\)]+\)/g, '$1');
  const zonedText = zonedTextParts.join('\n\n');

  console.log(`[OCR] Lignes reconstruites: ${allLines.length} sur ${processedBlocks.length} segments`);
  console.log(`[OCR] Durée: ${durationMs}ms`);

  const lowConfList = allWords
    .filter(w => w.confidence < config.OCR.DOUBTFUL_THRESHOLD)
    .map(w => ({ text: w.text, confidence: w.confidence, bbox: w.bbox }));

  const lowConfWords = allWords
    .filter(w => w.confidence < config.OCR.DOUBTFUL_THRESHOLD)
    .map(w => ({ word: w.text, confidence: w.confidence, alternatives: w.alternatives, bbox: w.bbox }));

  // llm_text = format canonique pour le LLM. raw_text conservé pour debug uniquement.
  return {
    raw_text: rawText,
    zoned_text: zonedText,
    llm_text: zonedText,
    lines: allLines,
    blocks: processedBlocks,
    words: allWords,
    low_confidence_list: lowConfList,
    low_confidence_words: lowConfWords,
    image: { width: imgW, height: imgH },
    duration_ms: durationMs,
  };
}

module.exports = { runOcr, reconstructLines, buildLineObjects, segmentDocument };

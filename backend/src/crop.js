const cv = require('opencv-wasm').cv;
const config = require('./config');

const odd = n => Math.max(1, Math.floor(n / 2) * 2 + 1);
const clamp = (v, mn, mx) => Math.max(mn, Math.min(mx, v));

function scoreContour(contour, imgW, imgH) {
  const area = cv.contourArea(contour);
  const areaRatio = area / (imgW * imgH);
  if (areaRatio < config.CROP.CONTOUR_AREA_MIN || areaRatio > config.CROP.CONTOUR_AREA_MAX) return 0;

  const rect = cv.boundingRect(contour);
  if (rect.height < imgH * config.CROP.MIN_CONTOUR_RATIO || rect.width < imgW * config.CROP.MIN_CONTOUR_RATIO) return 0;

  const hull = new cv.Mat();
  let solidity = 0;
  try {
    cv.convexHull(contour, hull, false, true);
    solidity = cv.contourArea(hull) > 0 ? area / cv.contourArea(hull) : 0;
  } finally {
    hull.delete();
  }

  const ar = rect.width / rect.height;
  const a4ar = 210 / 297;
  const arScore = Math.max(
    1 - Math.abs(ar - a4ar) / a4ar,
    1 - Math.abs(ar - 1 / a4ar) / (1 / a4ar)
  );

  const areaScore = areaRatio < 0.5 ? areaRatio / 0.5 : (1 - areaRatio) / 0.5;
  return (areaScore * 0.4 + solidity * 0.4 + Math.max(0, arScore) * 0.2) * 100;
}

function bestContour(contours, imgW, imgH) {
  let best = null, bestScore = 0;
  for (let i = 0; i < contours.size(); i++) {
    const score = scoreContour(contours.get(i), imgW, imgH);
    if (score > bestScore && score > config.CROP.MIN_CONTOUR_SCORE) {
      bestScore = score;
      best = { contour: contours.get(i), score };
    }
  }
  return best;
}

function toBoundingRect(contour, imgW, imgH, margin = config.CROP.MARGIN) {
  const rect = cv.boundingRect(contour);
  const left   = Math.max(0, rect.x - margin);
  const top    = Math.max(0, rect.y - margin);
  const right  = Math.min(imgW - 1, rect.x + rect.width  + margin);
  const bottom = Math.min(imgH - 1, rect.y + rect.height + margin);
  return {
    left,
    top,
    width:  Math.max(1, right - left),
    height: Math.max(1, bottom - top),
  };
}

function runCanny(grayMat, imgW, imgH) {
  const blurred = new cv.Mat();
  const edges = new cv.Mat();
  const kernel = cv.Mat.ones(3, 3, cv.CV_8U);
  const contours = new cv.MatVector();
  const hier = new cv.Mat();
  try {
    const ksize = odd(Math.max(5, Math.min(imgW, imgH) / 80));
    cv.GaussianBlur(grayMat, blurred, new cv.Size(ksize, ksize), 0);
    const meanVal = cv.mean(blurred)[0];
    cv.Canny(blurred, edges, Math.max(1, 0.3 * meanVal), Math.min(255, meanVal));
    cv.dilate(edges, edges, kernel, new cv.Point(-1, -1), 2);
    cv.findContours(edges, contours, hier, cv.RETR_EXTERNAL, cv.CHAIN_APPROX_SIMPLE);
    console.log(`[CROP] Canny: ${contours.size()} contours`);
    return bestContour(contours, imgW, imgH);
  } finally {
    blurred.delete();
    edges.delete();
    kernel.delete();
    contours.delete();
    hier.delete();
  }
}

function runAdaptive(grayMat, imgW, imgH) {
  const ksize = odd(Math.max(3, Math.min(imgW, imgH) / 40));
  const thresh = new cv.Mat();
  const kernel = cv.Mat.ones(ksize, ksize, cv.CV_8U);
  const contours = new cv.MatVector();
  const hier = new cv.Mat();
  try {
    const blockSize = odd(Math.max(15, Math.min(imgW, imgH) / 6));
    cv.adaptiveThreshold(grayMat, thresh, 255, cv.ADAPTIVE_THRESH_GAUSSIAN_C, cv.THRESH_BINARY_INV, blockSize, 4);
    cv.morphologyEx(thresh, thresh, cv.MORPH_CLOSE, kernel);
    cv.findContours(thresh, contours, hier, cv.RETR_EXTERNAL, cv.CHAIN_APPROX_SIMPLE);
    console.log(`[CROP] Adaptive: ${contours.size()} contours`);
    return bestContour(contours, imgW, imgH);
  } finally {
    thresh.delete();
    kernel.delete();
    contours.delete();
    hier.delete();
  }
}

function runOtsu(grayMat, imgW, imgH) {
  const blurred = new cv.Mat();
  const otsu = new cv.Mat();
  const ck = cv.Mat.ones(15, 15, cv.CV_8U);
  const closed = new cv.Mat();
  const ok = cv.Mat.ones(5, 5, cv.CV_8U);
  const cleaned = new cv.Mat();
  const contours = new cv.MatVector();
  const hier = new cv.Mat();
  try {
    cv.GaussianBlur(grayMat, blurred, new cv.Size(5, 5), 0);
    cv.threshold(blurred, otsu, 0, 255, cv.THRESH_BINARY + cv.THRESH_OTSU);
    cv.morphologyEx(otsu, closed, cv.MORPH_CLOSE, ck);
    cv.morphologyEx(closed, cleaned, cv.MORPH_OPEN, ok);
    cv.findContours(cleaned, contours, hier, cv.RETR_EXTERNAL, cv.CHAIN_APPROX_SIMPLE);
    console.log(`[CROP] Otsu: ${contours.size()} contours`);
    return bestContour(contours, imgW, imgH);
  } finally {
    blurred.delete();
    otsu.delete();
    ck.delete();
    closed.delete();
    ok.delete();
    cleaned.delete();
    contours.delete();
    hier.delete();
  }
}

module.exports = { odd, clamp, scoreContour, bestContour, toBoundingRect, runCanny, runAdaptive, runOtsu };

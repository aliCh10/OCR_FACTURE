const config = require('./config');

module.exports = function sanitizeParams(body) {
  const quality = Math.min(100, Math.max(1, parseInt(body.quality, 10) || 80));
  const mode = ['grayscale', 'binary'].includes(body.mode) ? body.mode : 'grayscale';
  const format = ['json', 'binary', 'text'].includes(body.format) ? body.format : 'json';
  const ocr = body.ocr === 'true';
  const pipeline = body.pipeline === 'ocr' ? 'ocr' : config.CROP.DEFAULT_PIPELINE;
  return { quality, mode, format, ocr, pipeline };
};

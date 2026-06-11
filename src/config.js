const A4 = (() => {
  const mmToInch = 1 / 25.4;
  return {
    width:  Math.round(210 * mmToInch * 150),
    height: Math.round(297 * mmToInch * 150),
  };
})();

module.exports = {
  PORT: parseInt(process.env.PORT, 10) || 3000,
  A4,
  UPLOAD_LIMIT: 20 * 1024 * 1024,
  ALLOWED_MIMES: ['image/jpeg', 'image/png', 'image/webp', 'image/tiff'],
  CROP: {
    DEFAULT_PIPELINE: process.env.CROP_DEFAULT_PIPELINE || 'display',
    PNG_COMPRESSION: parseInt(process.env.CROP_PNG_COMPRESSION || '6'),
    MIN_SCORE: parseInt(process.env.CROP_MIN_SCORE, 10) || 45,
    MIN_CONTOUR_SCORE: parseInt(process.env.CROP_MIN_CONTOUR_SCORE, 10) || 30,
    MARGIN: parseInt(process.env.CROP_MARGIN, 10) || 10,
    MIN_CONTOUR_RATIO: parseFloat(process.env.CROP_MIN_CONTOUR_RATIO || 0.20),
    CONTOUR_AREA_MIN: parseFloat(process.env.CROP_CONTOUR_AREA_MIN || 0.05),
    CONTOUR_AREA_MAX: parseFloat(process.env.CROP_CONTOUR_AREA_MAX || 0.95),
  },
  OCR: {
    LANG: process.env.OCR_LANG || 'fra+eng',
    PSM: parseInt(process.env.OCR_PSM, 10) || 1,
    PSM_FALLBACK: parseInt(process.env.OCR_PSM_FALLBACK || '3'),
    PREPROCESS_WIDTH: parseInt(process.env.OCR_PREPROCESS_WIDTH, 10) || A4.width,
    DOUBTFUL_THRESHOLD: parseInt(process.env.OCR_DOUBTFUL_THRESHOLD, 10) || 75,
    VERT_ZONE_TOP: parseFloat(process.env.OCR_VERT_ZONE_TOP || 0.35),
    VERT_ZONE_MID: parseFloat(process.env.OCR_VERT_ZONE_MID || 0.65),
    HORIZ_LEFT: parseFloat(process.env.OCR_HORIZ_LEFT || 0.45),
    HORIZ_RIGHT: parseFloat(process.env.OCR_HORIZ_RIGHT || 0.55),
    LARGE_THRESHOLD: parseFloat(process.env.OCR_LARGE_THRESHOLD || 0.70),
    LINE_GROUP_THRESHOLD: parseFloat(process.env.OCR_LINE_GROUP_THRESHOLD || 0.02),
    COLUMN_GAP_MULTIPLIER: parseFloat(process.env.OCR_COLUMN_GAP_MULTIPLIER || 3),
    MIN_BLOCK_WORDS: parseInt(process.env.OCR_MIN_BLOCK_WORDS, 10) || 1,
    PARA_GAP_MULTIPLIER: parseFloat(process.env.OCR_PARA_GAP_MULTIPLIER || '3.0'),
    COL_HIST_BIN_SIZE: parseInt(process.env.OCR_COL_HIST_BIN_SIZE || '10'),
    COL_GAP_MULTIPLIER: parseFloat(process.env.OCR_COL_GAP_MULTIPLIER || '4.0'),
    COL_GAP_MIN_ABS_RATIO: parseFloat(process.env.OCR_COL_GAP_MIN_ABS_RATIO || '0.05'),
  },
  OCR_CORRECTIONS: {
    enabled: process.env.OCR_CORRECTIONS_ENABLED !== 'false',
    confidenceThreshold: parseInt(process.env.OCR_CORRECTIONS_CONFIDENCE_THRESHOLD, 10) || 75,
    digitRatioForNumeric: parseFloat(process.env.OCR_CORRECTIONS_DIGIT_RATIO_NUMERIC || 0.5),
    digitRatioForText: parseFloat(process.env.OCR_CORRECTIONS_DIGIT_RATIO_TEXT || 0.3),
    minLettersForTextFix: parseInt(process.env.OCR_CORRECTIONS_MIN_LETTERS_TEXT, 10) || 3,
    charMapNumeric: {
      'O': '0', 'o': '0', 'Q': '0',
      'l': '1', 'I': '1', '|': '1', 'i': '1',
      'S': '5', 's': '5',
      'B': '8',
      'Z': '2', 'z': '2',
      'G': '6',
      '«': '4', '»': '4',
      'g': '9', 'q': '9',
    },
    charMapText: {
      '0': 'o', '1': 'l', '5': 's', '8': 'B',
    },
    monetaryContext: /[\d$€£,.]/,
  },
};

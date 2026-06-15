const config = require('./config');

const cfg = () => config.OCR_CORRECTIONS;

function countDigitsAndLetters(str) {
  let digits = 0, letters = 0;
  for (const ch of str) {
    if (/[0-9]/.test(ch)) digits++;
    else if (/\p{L}/u.test(ch)) letters++;
  }
  return { digits, letters, total: digits + letters };
}

function applyCharMap(str, charMap) {
  let out = '';
  for (const ch of str) {
    out += charMap[ch] || ch;
  }
  return out;
}

function applyCharMapTextAdjacent(str, charMap) {
  let out = '';
  for (let i = 0; i < str.length; i++) {
    const ch = str[i];
    if (charMap[ch]) {
      const prev = i > 0 ? str[i - 1] : '';
      const next = i < str.length - 1 ? str[i + 1] : '';
      if (/\p{L}/u.test(prev) || /\p{L}/u.test(next)) {
        out += charMap[ch];
        continue;
      }
    }
    out += ch;
  }
  return out;
}

function applyCorrections(word) {
  const c = cfg();
  if (!c.enabled) {
    return { text: word, corrected: false };
  }

  const { digits, letters, total } = countDigitsAndLetters(word);
  if (total === 0) {
    return { text: word, corrected: false };
  }

  const digitRatio = digits / total;
  let corrected = word;

  if (digitRatio > c.digitRatioForNumeric) {
    const mapped = applyCharMap(corrected, c.charMapNumeric);
    if (mapped !== corrected) {
      corrected = mapped;
    }
  } else if (digitRatio < c.digitRatioForText && letters >= c.minLettersForTextFix) {
    const mapped = applyCharMapTextAdjacent(corrected, c.charMapText);
    if (mapped !== corrected) {
      corrected = mapped;
    }
  }

  if (corrected !== word) {
    return { text: corrected, original: word, corrected: true };
  }
  return { text: word, corrected: false };
}

module.exports = { applyCorrections, countDigitsAndLetters, applyCharMap, applyCharMapTextAdjacent };

const sanitizeParams = require('../src/sanitize');
const { runOcr } = require('../src/ocr');

module.exports = function (app) {
  app.post('/ocr-base64', async (req, res) => {
    try {
      const { image_base64 } = req.body;
      const { format } = sanitizeParams(req.body);
      if (!image_base64) {
        return res.status(400).json({ error: 'Aucun image_base64 fourni.' });
      }
      const buffer = Buffer.from(image_base64, 'base64');
      const result = await runOcr(buffer);

      if (format === 'text') {
        res.type('text/plain');
        return res.send(result.zoned_text || result.raw_text);
      }

      res.json({ success: true, ...result });
    } catch (err) {
      console.error('[OCR] Erreur:', err);
      res.status(500).json({ error: err.message });
    }
  });
};

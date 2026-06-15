const express = require('express');
const sharp = require('sharp');

module.exports = function (app) {
  app.post('/crop-zone', express.json({ limit: '50mb' }), async (req, res) => {
    try {
      const { image_base64, x, y, width, height } = req.body;
      if (!image_base64 || x === undefined || y === undefined || !width || !height) {
        return res.status(400).json({ error: 'Paramètres manquants: image_base64, x, y, width, height' });
      }
      const buffer = Buffer.from(image_base64, 'base64');
      const cropped = await sharp(buffer)
        .extract({ left: Math.round(x), top: Math.round(y), width: Math.round(width), height: Math.round(height) })
        .png()
        .toBuffer();
      const b64 = cropped.toString('base64');
      res.json({
        success: true,
        cropped_base64: b64,
        cropped_dataUri: `data:image/png;base64,${b64}`,
      });
    } catch (err) {
      console.error('[CROP-ZONE] Erreur:', err.message);
      res.status(500).json({ error: err.message });
    }
  });
};

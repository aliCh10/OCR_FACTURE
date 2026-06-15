const sharp = require('sharp');
const cv = require('opencv-wasm').cv;
const config = require('../src/config');
const sanitizeParams = require('../src/sanitize');
const { runCanny, runAdaptive, runOtsu, toBoundingRect } = require('../src/crop');
const { runOcr } = require('../src/ocr');

module.exports = function (app, upload) {
  app.post('/crop-invoice', upload.single('image'), async (req, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({ error: 'Aucune image fournie.' });
      }

      const { quality, ocr, pipeline: pipelineMode } = sanitizeParams(req.body);
      let cropResult = null;
      let opencvMeta = { detected: false, method: 'none', score: 0, attempts: 0 };

      const rotated = await sharp(req.file.buffer).rotate().toBuffer();
      let imgW, imgH;

      try {
        const meta = await sharp(rotated).metadata();
        imgW = meta.width;
        imgH = meta.height;
        console.log(`[CROP] Image: ${imgW}x${imgH}`);

        const grayRaw = await sharp(rotated).grayscale().raw().toBuffer();
        const grayMat = new cv.Mat(imgH, imgW, cv.CV_8UC1);
        try {
          grayMat.data.set(grayRaw);

          const strategies = [
            { name: 'canny',    fn: runCanny },
            { name: 'adaptive', fn: runAdaptive },
            { name: 'otsu',     fn: runOtsu },
          ];

          for (const { name, fn } of strategies) {
            opencvMeta.attempts++;
            const result = fn(grayMat, imgW, imgH);
            if (result && result.score > config.CROP.MIN_SCORE) {
              cropResult = toBoundingRect(result.contour, imgW, imgH);
              if (cropResult.left + cropResult.width > imgW || cropResult.top + cropResult.height > imgH) {
                console.warn(`[CROP] ⚠️ crop hors limites, ignoré`);
                cropResult = null;
                continue;
              }
              opencvMeta = {
                detected: true,
                method: name,
                score: Math.round(result.score),
                attempts: opencvMeta.attempts,
              };
              console.log(`[CROP] ✅ ${name} score=${Math.round(result.score)} crop=${JSON.stringify(cropResult)}`);
              break;
            }
            console.log(`[CROP] ❌ ${name} score insuffisant`);
          }
        } finally {
          grayMat.delete();
        }
      } catch (cvErr) {
        console.error('[CROP] Erreur OpenCV:', cvErr.message);
        opencvMeta.reason = cvErr.message;
      }

      if (cropResult) {
        const { left, top, width, height } = cropResult;
        const meta2 = await sharp(rotated).metadata();
        const valid = left >= 0 && top >= 0 && width > 0 && height > 0
          && (left + width) <= meta2.width && (top + height) <= meta2.height;
        if (!valid) {
          console.log('[CROP] ⚠️ Crop invalide, fallback sans crop');
          cropResult = null;
        }
      }

      let cropAttempted = Boolean(cropResult);

      const buildPipeline = (useCrop) => {
        let p = sharp(rotated);
        if (useCrop && cropResult) p = p.extract(cropResult);
        if (pipelineMode === 'ocr') {
          return p.png();
        }
        return p
          .resize({ width: config.A4.width, height: config.A4.height, fit: 'inside', withoutEnlargement: true, background: { r: 255, g: 255, b: 255, alpha: 1 } })
          .flatten({ background: { r: 255, g: 255, b: 255 } })
          .trim({ threshold: 40 })
          .grayscale()
          .modulate({ brightness: 1.05 })
          .png({ compressionLevel: config.CROP.PNG_COMPRESSION });
      };

      let outputBuffer;
      try {
        outputBuffer = await buildPipeline(true).toBuffer();
      } catch (pipelineErr) {
        if (cropAttempted) {
          console.log('[CROP] ⚠️ Extract échoué au toBuffer, fallback sans crop:', pipelineErr.message);
          console.debug('[CROP] Stack:', pipelineErr.stack);
          cropResult = null;
          outputBuffer = await buildPipeline(false).toBuffer();
        } else {
          throw pipelineErr;
        }
      }
      const base64 = outputBuffer.toString('base64');
      const outMeta = await sharp(outputBuffer).metadata();

      const mimeType = 'image/png';

      let ocrResult = null;
      if (req.body.ocr === 'true') {
        console.log('[CROP] OCR demandé, lancement...');
        try {
          ocrResult = await runOcr(outputBuffer);
        } catch (ocrErr) {
          console.error('[CROP] Erreur OCR:', ocrErr.message);
          ocrResult = { raw_text: '', error: ocrErr.message, warning: 'Échec du traitement OCR' };
        }
      }

      res.json({
        success: true,
        base64,
        dataUri: `data:${mimeType};base64,${base64}`,
        imageWidth: outMeta.width,
        imageHeight: outMeta.height,
        cropDetected: cropResult !== null,
        pipeline: pipelineMode,
        opencv: opencvMeta,
        size: {
          original: req.file.size,
          processed: outputBuffer.length,
          compression: `${((1 - outputBuffer.length / req.file.size) * 100).toFixed(1)}%`,
        },
        ...(ocrResult ? { ocr: ocrResult } : {}),
      });
    } catch (err) {
      console.error('[CROP] Erreur:', err);
      res.status(500).json({ error: err.message });
    }
  });
};

require('dotenv').config();

process.on('unhandledRejection', (reason, promise) => {
  console.error('UNHANDLED REJECTION:', reason instanceof Error ? reason.message : reason);
});

const express = require('express');
const multer = require('multer');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const sharp = require('sharp');
const cv = require('opencv-wasm').cv;
const config = require('./src/config');
const { runCanny, runAdaptive, runOtsu, toBoundingRect } = require('./src/crop');
const { runOcr } = require('./src/ocr');

const app = express();
app.use(helmet());
app.use(cors());

const limiter = rateLimit({
  windowMs: 60 * 1000,
  max: 100,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Trop de requêtes, veuillez réessayer dans une minute.' },
});
app.use(limiter);

app.use(express.json({ limit: '1mb' }));

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: config.UPLOAD_LIMIT },
  fileFilter: (_req, file, cb) => {
    config.ALLOWED_MIMES.includes(file.mimetype)
      ? cb(null, true)
      : cb(new Error(`Format non supporté: ${file.mimetype}`));
  },
});

app.get('/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

function sanitizeParams(body) {
  const quality = Math.min(100, Math.max(1, parseInt(body.quality, 10) || 80));
  const mode = ['grayscale', 'binary'].includes(body.mode) ? body.mode : 'grayscale';
  const format = ['json', 'binary', 'text'].includes(body.format) ? body.format : 'json';
  const ocr = body.ocr === 'true';
  const pipeline = body.pipeline === 'ocr' ? 'ocr' : config.CROP.DEFAULT_PIPELINE;
  return { quality, mode, format, ocr, pipeline };
}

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

    let pipeline = sharp(rotated);
    if (cropResult) {
      console.log('[CROP] Sharp extract:', JSON.stringify(cropResult),
        'imgW:', imgW, 'imgH:', imgH,
        'right:', cropResult.left + cropResult.width,
        'bottom:', cropResult.top + cropResult.height);
      try {
        pipeline = pipeline.extract(cropResult);
      } catch (extractErr) {
        console.log('[CROP] ⚠️ Sharp extract failed, fallback sans crop');
        cropResult = null;
      }
    }

    const isOcrPipeline = pipelineMode === 'ocr';

    if (isOcrPipeline) {
      console.log('[CROP] Pipeline OCR (PNG sans perte)');
      pipeline = pipeline.png();
    } else {
      pipeline = pipeline
        .resize({ width: config.A4.width, height: config.A4.height, fit: 'inside', withoutEnlargement: true, background: { r: 255, g: 255, b: 255, alpha: 1 } })
        .flatten({ background: { r: 255, g: 255, b: 255 } })
        .trim({ threshold: 40 })
        .grayscale()
        .modulate({ brightness: 1.05 })
        .png({ compressionLevel: config.CROP.PNG_COMPRESSION });
    }

    const outputBuffer = await pipeline.toBuffer();
    const base64 = outputBuffer.toString('base64');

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

app.post('/ocr-base64', express.json(), async (req, res) => {
  try {
    const { image_base64 } = req.body;
    const { format } = sanitizeParams(req.body);
    if (!image_base64) {
      return res.status(400).json({ error: 'Aucun image_base64 fourni.' });
    }
    const buffer = Buffer.from(image_base64, 'base64');
    const result = await runOcr(buffer);

    // Mode texte brut
    if (format === 'text') {
      res.type('text/plain');
      return res.send(result.zoned_text || result.raw_text);
    }

    // Mode JSON (par défaut)
    res.json({ success: true, ...result });
  } catch (err) {
    console.error('[OCR] Erreur:', err);
    res.status(500).json({ error: err.message });
  }
});

app.use((err, _req, res, _next) => {
  if (err instanceof multer.MulterError && err.code === 'LIMIT_FILE_SIZE') {
    return res.status(413).json({ error: 'Fichier trop volumineux. Maximum 20 Mo.' });
  }
  res.status(500).json({ error: err.message || 'Erreur interne' });
});

app.listen(config.PORT, '0.0.0.0', () => {
  console.log(`API démarrée sur http://localhost:${config.PORT}`);
});

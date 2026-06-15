require('dotenv').config();

process.on('unhandledRejection', (reason, promise) => {
  console.error('UNHANDLED REJECTION:', reason instanceof Error ? reason.message : reason);
});

const express = require('express');
const multer = require('multer');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const config = require('./src/config');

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

app.use(express.json({ limit: '50mb' }));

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

require('./routes/crop-invoice')(app, upload);
require('./routes/crop-zone')(app);
require('./routes/ocr-base64')(app);
require('./routes/send-to-n8n')(app);

app.use((err, _req, res, _next) => {
  if (err instanceof multer.MulterError && err.code === 'LIMIT_FILE_SIZE') {
    return res.status(413).json({ error: 'Fichier trop volumineux. Maximum 20 Mo.' });
  }
  res.status(err.status || err.statusCode || 500).json({ error: err.message || 'Erreur interne' });
});

app.listen(config.PORT, '0.0.0.0', () => {
  console.log(`API démarrée sur http://localhost:${config.PORT}`);
});

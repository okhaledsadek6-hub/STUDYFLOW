const multer = require('multer');
const path = require('path');
const env = require('../config/env');
const { AppError } = require('./error');

const ALLOWED = {
  '.pdf': ['application/pdf'],
  '.png': ['image/png'],
  '.jpg': ['image/jpeg'],
  '.jpeg': ['image/jpeg'],
  '.txt': ['text/plain'],
  '.zip': ['application/zip', 'application/x-zip-compressed'],
  '.docx': ['application/vnd.openxmlformats-officedocument.wordprocessingml.document']
};

module.exports = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: env.maxFileBytes, files: 1 },
  fileFilter(req, file, cb) {
    const ext = path.extname(file.originalname).toLowerCase();
    const ok = ALLOWED[ext] && ALLOWED[ext].includes(file.mimetype);
    cb(ok ? null : new AppError(400, 'Unsupported file type. Allowed: pdf, png, jpg, txt, zip, docx.'), ok);
  }
});

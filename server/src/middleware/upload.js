const path = require('path');
const multer = require('multer');
const AppError = require('../utils/AppError');

const MAX_FILE_SIZE_BYTES = 200 * 1024; // 200 KB per PRD F3

function sanitizeFilename(originalName) {
  const base = path.basename(originalName || 'submission.js');
  return base.replace(/[^\w.-]/g, '_').slice(0, 120);
}

const storage = multer.memoryStorage();

function fileFilter(req, file, cb) {
  const ext = path.extname(file.originalname || '').toLowerCase();
  if (ext !== '.js' && ext !== '.jsx') {
    return cb(new AppError(400, 'INVALID_FILE_TYPE', 'Only .js and .jsx files are allowed'));
  }
  return cb(null, true);
}

const uploader = multer({
  storage,
  limits: { fileSize: MAX_FILE_SIZE_BYTES, files: 1 },
  fileFilter,
}).single('file');

function uploadSingleJs(req, res, next) {
  uploader(req, res, (err) => {
    if (!err) {
      if (req.file) {
        req.file.safeName = sanitizeFilename(req.file.originalname);
      }
      return next();
    }

    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        return next(new AppError(400, 'FILE_TOO_LARGE', 'File must be 200 KB or smaller'));
      }
      return next(new AppError(400, 'UPLOAD_ERROR', err.message));
    }

    return next(err);
  });
}

module.exports = { uploadSingleJs, sanitizeFilename, MAX_FILE_SIZE_BYTES };

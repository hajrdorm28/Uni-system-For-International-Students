const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const multer = require('multer');
const config = require('../config/env');
const { bad, wrap } = require('../utils/errors');

fs.mkdirSync(config.uploadDir, { recursive: true });

const ALLOWED = { 'application/pdf': '.pdf', 'image/png': '.png', 'image/jpeg': '.jpg' };

const storage = multer.diskStorage({
  destination: config.uploadDir,
  // Random server-side name: the client-supplied name is never used as a path.
  filename: (_req, file, cb) => cb(null, crypto.randomBytes(16).toString('hex') + (ALLOWED[file.mimetype] || '')),
});

const multerUpload = multer({
  storage,
  limits: { fileSize: config.maxUploadBytes, files: 1 },
  fileFilter: (_req, file, cb) =>
    ALLOWED[file.mimetype] ? cb(null, true) : cb(bad('Only PDF, PNG or JPEG files are allowed.', 'BAD_FILE_TYPE')),
}).single('file');

// First bytes must match the declared type (a renamed .exe sent as image/png is rejected).
function magicOk(filePath, mime) {
  const fd = fs.openSync(filePath, 'r');
  const buf = Buffer.alloc(8);
  fs.readSync(fd, buf, 0, 8, 0);
  fs.closeSync(fd);
  if (mime === 'application/pdf') return buf.slice(0, 4).toString() === '%PDF';
  if (mime === 'image/png') return buf.equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  if (mime === 'image/jpeg') return buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  return false;
}

const uploadSingle = (req, res, next) =>
  multerUpload(req, res, (err) => {
    if (err) {
      if (err.code === 'LIMIT_FILE_SIZE') return next(bad(`File is too large (max ${config.maxUploadBytes / 1024 / 1024} MB).`, 'FILE_TOO_LARGE'));
      if (err instanceof multer.MulterError) return next(bad('Invalid upload.', 'BAD_UPLOAD'));
      return next(err);
    }
    if (!req.file) return next(bad('A file is required (form field "file").', 'FILE_REQUIRED'));
    if (!magicOk(req.file.path, req.file.mimetype)) {
      fs.unlink(req.file.path, () => {});
      return next(bad('File content does not match its type.', 'BAD_FILE_TYPE'));
    }
    next();
  });

const removeFile = (storedName) => {
  if (storedName) fs.unlink(path.join(config.uploadDir, path.basename(storedName)), () => {});
};
const filePath = (storedName) => path.join(config.uploadDir, path.basename(storedName));

module.exports = { uploadSingle, removeFile, filePath, wrap };

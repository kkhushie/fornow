import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import multer from 'multer';
import { fileURLToPath } from 'node:url';
import { ApiError } from '../utils/ApiError.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const UPLOAD_DIR = process.env.UPLOAD_DIR
  ? path.resolve(process.env.UPLOAD_DIR)
  : path.resolve(__dirname, '../../uploads');

fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const ALLOWED = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
};

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOAD_DIR),
  filename: (_req, file, cb) => {
    cb(null, `${Date.now()}-${crypto.randomBytes(8).toString('hex')}${ALLOWED[file.mimetype]}`);
  },
});

export const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024, files: 6 },
  fileFilter: (_req, file, cb) => {
    if (ALLOWED[file.mimetype]) return cb(null, true);
    cb(ApiError.badRequest('Only JPG, PNG or WEBP images are allowed'));
  },
});

/** Public URL path stored in the database for an uploaded file. */
export const fileUrl = (file) => `/uploads/${file.filename}`;

/** Deletes files stored under /uploads. Ignores anything outside the folder. */
export function removeUploads(urls = []) {
  for (const url of urls) {
    if (typeof url !== 'string' || !url.startsWith('/uploads/')) continue;
    const filePath = path.join(UPLOAD_DIR, path.basename(url));
    fs.promises.unlink(filePath).catch(() => {});
  }
}

/** Express middleware: cleans up uploaded files if the request later fails. */
export function cleanupOnError(err, req, _res, next) {
  if (req.files?.length) removeUploads(req.files.map(fileUrl));
  if (req.file) removeUploads([fileUrl(req.file)]);
  next(err);
}

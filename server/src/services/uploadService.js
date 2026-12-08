import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const UPLOADS_ROOT = path.resolve(__dirname, '../../uploads');
export const PUBLIC_UPLOADS_PREFIX = '/api/uploads/';

export const AVATAR_MAX_BYTES = 2 * 1024 * 1024; // 2 MB
export const COR_MAX_BYTES = 5 * 1024 * 1024; // 5 MB
export const HIGHLIGHT_MAX_BYTES = 5 * 1024 * 1024; // 5 MB

export const AVATAR_ALLOWED_TYPES = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
};

export const HIGHLIGHT_ALLOWED_TYPES = AVATAR_ALLOWED_TYPES;

export const COR_ALLOWED_TYPES = {
  'application/pdf': '.pdf',
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
};

/**
 * Inspects file magic bytes to identify genuine JPEG, PNG, WebP, or PDF buffers.
 */
export function detectFileSignature(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 4) return null;

  // PDF: %PDF-
  if (
    buffer.length >= 5 &&
    buffer[0] === 0x25 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x44 &&
    buffer[3] === 0x46 &&
    buffer[4] === 0x2d
  ) {
    return 'application/pdf';
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer.length >= 8 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return 'image/png';
  }

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'image/jpeg';
  }

  // WebP: RIFF....WEBP
  if (
    buffer.length >= 12 &&
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'image/webp';
  }

  return null;
}

/**
 * Validates uploaded binary buffer against size limit, magic bytes, and allowed MIME map.
 */
export function validateUploadedBuffer(buffer, declaredContentType, allowedTypes, maxBytes) {
  if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
    const err = new Error('Please choose a file to upload.');
    err.status = 400;
    throw err;
  }

  if (buffer.length > maxBytes) {
    const maxMb = Math.round((maxBytes / (1024 * 1024)) * 10) / 10;
    const err = new Error(`File size exceeds the ${maxMb} MB limit.`);
    err.status = 400;
    throw err;
  }

  const detectedMime = detectFileSignature(buffer);
  if (!detectedMime || !allowedTypes[detectedMime]) {
    const allowedLabels = Object.values(allowedTypes)
      .map((ext) => ext.replace('.', '').toUpperCase())
      .join(', ');
    const err = new Error(`Unsupported file format. Allowed formats: ${allowedLabels}.`);
    err.status = 400;
    throw err;
  }

  if (declaredContentType) {
    const normalizedDeclared = declaredContentType.split(';')[0].trim().toLowerCase();
    const mappedDeclared = normalizedDeclared === 'image/jpg' ? 'image/jpeg' : normalizedDeclared;
    if (mappedDeclared && mappedDeclared !== 'application/octet-stream' && mappedDeclared !== detectedMime) {
      const err = new Error('Uploaded file contents do not match the declared file type.');
      err.status = 400;
      throw err;
    }
  }

  return { mimeType: detectedMime, ext: allowedTypes[detectedMime] };
}

const ALLOWED_UPLOAD_CATEGORIES = new Set(['avatars', 'cor', 'highlights']);

/**
 * Persists a validated upload under server/uploads/<category>/ and returns its /api/uploads/... URL.
 */
export async function saveUploadedFile({ category, userId, buffer, ext }) {
  const safeCategory = ALLOWED_UPLOAD_CATEGORIES.has(category) ? category : 'cor';
  const dir = path.join(UPLOADS_ROOT, safeCategory);
  await fs.mkdir(dir, { recursive: true });

  const suffix = crypto.randomBytes(6).toString('hex');
  const filename = `user-${userId}-${Date.now()}-${suffix}${ext}`;
  const fullPath = path.join(dir, filename);

  await fs.writeFile(fullPath, buffer);
  return `${PUBLIC_UPLOADS_PREFIX}${safeCategory}/${filename}`;
}

/**
 * Safely deletes a previously uploaded file if it resides inside UPLOADS_ROOT.
 */
export async function deleteLocalUploadIfOwned(publicPath) {
  if (!publicPath || typeof publicPath !== 'string' || !publicPath.startsWith(PUBLIC_UPLOADS_PREFIX)) {
    return;
  }
  const relative = publicPath.slice(PUBLIC_UPLOADS_PREFIX.length);
  const resolved = path.resolve(UPLOADS_ROOT, relative);
  if (!resolved.startsWith(UPLOADS_ROOT + path.sep)) {
    return;
  }
  await fs.unlink(resolved).catch((err) => {
    if (err?.code !== 'ENOENT') {
      console.warn('Failed to remove replaced upload:', err.message);
    }
  });
}

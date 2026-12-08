import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  AVATAR_ALLOWED_TYPES,
  AVATAR_MAX_BYTES,
  COR_ALLOWED_TYPES,
  COR_MAX_BYTES,
  HIGHLIGHT_ALLOWED_TYPES,
  HIGHLIGHT_MAX_BYTES,
  detectFileSignature,
  validateUploadedBuffer,
} from '../src/services/uploadService.js';

const PNG_MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]);
const JPEG_MAGIC = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
const WEBP_MAGIC = Buffer.from('RIFF\x00\x00\x00\x00WEBP', 'latin1');
const PDF_MAGIC = Buffer.from('%PDF-1.7\n', 'ascii');

describe('uploadService', () => {
  it('detects PNG, JPEG, WebP, and PDF magic bytes', () => {
    assert.equal(detectFileSignature(PNG_MAGIC), 'image/png');
    assert.equal(detectFileSignature(JPEG_MAGIC), 'image/jpeg');
    assert.equal(detectFileSignature(WEBP_MAGIC), 'image/webp');
    assert.equal(detectFileSignature(PDF_MAGIC), 'application/pdf');
    assert.equal(detectFileSignature(Buffer.from('<html>not allowed</html>')), null);
  });

  it('validates avatar uploads (images only, max 2 MB)', () => {
    const res = validateUploadedBuffer(PNG_MAGIC, 'image/png', AVATAR_ALLOWED_TYPES, AVATAR_MAX_BYTES);
    assert.deepEqual(res, { mimeType: 'image/png', ext: '.png' });

    assert.throws(() => validateUploadedBuffer(PDF_MAGIC, 'application/pdf', AVATAR_ALLOWED_TYPES, AVATAR_MAX_BYTES));
    assert.throws(() =>
      validateUploadedBuffer(Buffer.alloc(AVATAR_MAX_BYTES + 1, 0), 'image/png', AVATAR_ALLOWED_TYPES, AVATAR_MAX_BYTES)
    );
  });

  it('validates COR uploads (PDF and images, max 5 MB) and rejects mismatched MIME headers', () => {
    const pdfRes = validateUploadedBuffer(PDF_MAGIC, 'application/pdf', COR_ALLOWED_TYPES, COR_MAX_BYTES);
    assert.deepEqual(pdfRes, { mimeType: 'application/pdf', ext: '.pdf' });

    const jpgRes = validateUploadedBuffer(JPEG_MAGIC, 'image/jpg', COR_ALLOWED_TYPES, COR_MAX_BYTES);
    assert.deepEqual(jpgRes, { mimeType: 'image/jpeg', ext: '.jpg' });

    assert.throws(() =>
      validateUploadedBuffer(Buffer.from('<script>alert(1)</script>'), 'image/png', COR_ALLOWED_TYPES, COR_MAX_BYTES)
    );
    assert.throws(() =>
      validateUploadedBuffer(PNG_MAGIC, 'application/pdf', COR_ALLOWED_TYPES, COR_MAX_BYTES)
    );
  });

  it('validates highlight photo uploads (images only, max 5 MB)', () => {
    const webpRes = validateUploadedBuffer(WEBP_MAGIC, 'image/webp', HIGHLIGHT_ALLOWED_TYPES, HIGHLIGHT_MAX_BYTES);
    assert.deepEqual(webpRes, { mimeType: 'image/webp', ext: '.webp' });

    assert.throws(() =>
      validateUploadedBuffer(PDF_MAGIC, 'application/pdf', HIGHLIGHT_ALLOWED_TYPES, HIGHLIGHT_MAX_BYTES)
    );
    assert.throws(() =>
      validateUploadedBuffer(
        Buffer.alloc(HIGHLIGHT_MAX_BYTES + 1, 0),
        'image/jpeg',
        HIGHLIGHT_ALLOWED_TYPES,
        HIGHLIGHT_MAX_BYTES
      )
    );
  });
});

import express, { Router } from 'express';
import { z } from 'zod';
import { query } from '../config/db.js';
import { authenticate, authorize } from '../middleware/auth.js';
import {
  HIGHLIGHT_ALLOWED_TYPES,
  HIGHLIGHT_MAX_BYTES,
  deleteLocalUploadIfOwned,
  saveUploadedFile,
  validateUploadedBuffer,
} from '../services/uploadService.js';

const router = Router();

const OBJECT_POSITIONS = ['object-center', 'object-top', 'object-bottom'];

const createQuerySchema = z.object({
  alt_text: z.string().trim().min(1).max(255).optional(),
  object_position: z.enum(OBJECT_POSITIONS).optional(),
  sort_order: z.coerce.number().int().min(0).max(10000).optional(),
});

const updateHighlightSchema = z.object({
  alt_text: z.string().trim().min(1).max(255).optional(),
  object_position: z.enum(OBJECT_POSITIONS).optional(),
  sort_order: z.coerce.number().int().min(0).max(10000).optional(),
  is_active: z.boolean().optional(),
});

// Public: active slideshow highlights for the landing page
router.get('/', async (_req, res, next) => {
  try {
    const { rows } = await query(
      `SELECT id, image_url, alt_text, object_position, sort_order, is_active, created_at, updated_at
       FROM palaro_highlights
       WHERE is_active = TRUE
       ORDER BY sort_order ASC, created_at ASC`
    );
    res.json({ highlights: rows });
  } catch (err) {
    next(err);
  }
});

// Super Admin: list all slideshow highlights (including hidden ones)
router.get('/manage', authenticate, authorize('super_admin'), async (_req, res, next) => {
  try {
    const { rows } = await query(
      `SELECT h.*, u.full_name AS uploaded_by_name
       FROM palaro_highlights h
       LEFT JOIN users u ON u.id = h.uploaded_by
       ORDER BY h.sort_order ASC, h.created_at ASC`
    );
    res.json({ highlights: rows });
  } catch (err) {
    next(err);
  }
});

// Super Admin: upload a new highlight photo (PNG, JPEG, WebP up to 5 MB)
router.post(
  '/',
  authenticate,
  authorize('super_admin'),
  express.raw({ type: '*/*', limit: HIGHLIGHT_MAX_BYTES }),
  async (req, res, next) => {
    try {
      const meta = createQuerySchema.parse(req.query);
      const { ext } = validateUploadedBuffer(
        req.body,
        req.headers['content-type'],
        HIGHLIGHT_ALLOWED_TYPES,
        HIGHLIGHT_MAX_BYTES
      );

      const imagePath = await saveUploadedFile({
        category: 'highlights',
        userId: req.user.id,
        buffer: req.body,
        ext,
      });

      const { rows: maxOrderRows } = await query(
        'SELECT COALESCE(MAX(sort_order), 0) AS max_order FROM palaro_highlights'
      );
      const nextOrder = meta.sort_order ?? Number(maxOrderRows[0]?.max_order || 0) + 1;

      const { rows } = await query(
        `INSERT INTO palaro_highlights (image_url, alt_text, object_position, sort_order, is_active, uploaded_by)
         VALUES ($1, $2, $3, $4, TRUE, $5)
         RETURNING *`,
        [
          imagePath,
          meta.alt_text || 'WMSU Palaro highlight photo',
          meta.object_position || 'object-center',
          nextOrder,
          req.user.id,
        ]
      );

      res.status(201).json({ highlight: rows[0] });
    } catch (err) {
      next(err);
    }
  }
);

// Super Admin: replace the image file for an existing highlight photo
router.post(
  '/:id/image',
  authenticate,
  authorize('super_admin'),
  express.raw({ type: '*/*', limit: HIGHLIGHT_MAX_BYTES }),
  async (req, res, next) => {
    try {
      const { rows: existing } = await query('SELECT * FROM palaro_highlights WHERE id = $1', [req.params.id]);
      if (!existing[0]) {
        return res.status(404).json({ error: 'Highlight photo not found' });
      }

      const { ext } = validateUploadedBuffer(
        req.body,
        req.headers['content-type'],
        HIGHLIGHT_ALLOWED_TYPES,
        HIGHLIGHT_MAX_BYTES
      );

      const imagePath = await saveUploadedFile({
        category: 'highlights',
        userId: req.user.id,
        buffer: req.body,
        ext,
      });

      const { rows } = await query(
        `UPDATE palaro_highlights
         SET image_url = $1, uploaded_by = $2, updated_at = NOW()
         WHERE id = $3
         RETURNING *`,
        [imagePath, req.user.id, req.params.id]
      );

      await deleteLocalUploadIfOwned(existing[0].image_url);
      res.json({ highlight: rows[0] });
    } catch (err) {
      next(err);
    }
  }
);

// Super Admin: update highlight details (alt text, framing, order, active status)
router.patch('/:id', authenticate, authorize('super_admin'), async (req, res, next) => {
  try {
    const data = updateHighlightSchema.parse(req.body);
    const { rows } = await query(
      `UPDATE palaro_highlights
       SET alt_text = COALESCE($1, alt_text),
           object_position = COALESCE($2, object_position),
           sort_order = COALESCE($3, sort_order),
           is_active = COALESCE($4, is_active),
           updated_at = NOW()
       WHERE id = $5
       RETURNING *`,
      [
        data.alt_text ?? null,
        data.object_position ?? null,
        data.sort_order ?? null,
        data.is_active ?? null,
        req.params.id,
      ]
    );
    if (!rows[0]) {
      return res.status(404).json({ error: 'Highlight photo not found' });
    }
    res.json({ highlight: rows[0] });
  } catch (err) {
    next(err);
  }
});

// Super Admin: delete a highlight photo
router.delete('/:id', authenticate, authorize('super_admin'), async (req, res, next) => {
  try {
    const { rows } = await query('DELETE FROM palaro_highlights WHERE id = $1 RETURNING *', [req.params.id]);
    if (!rows[0]) {
      return res.status(404).json({ error: 'Highlight photo not found' });
    }
    await deleteLocalUploadIfOwned(rows[0].image_url);
    res.json({ deleted: true, id: rows[0].id });
  } catch (err) {
    next(err);
  }
});

export default router;

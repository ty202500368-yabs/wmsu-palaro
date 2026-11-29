import { Router } from 'express';
import { z } from 'zod';
import { query } from '../config/db.js';
import { authenticate, authorize } from '../middleware/auth.js';

const router = Router();

const announcementSchema = z.object({
  title: z.string().min(3).max(200),
  category: z.enum(['general_news', 'schedule_update', 'result_recap', 'advisory']).default('general_news'),
  content: z.string().min(10),
  sport_id: z.number().int().positive().nullable().optional(),
  is_pinned: z.boolean().default(false),
});

router.get('/', async (req, res, next) => {
  try {
    const { category, sport_id, q } = req.query;
    const conditions = [];
    const params = [];

    if (category) {
      params.push(category);
      conditions.push(`a.category = $${params.length}`);
    }
    if (sport_id) {
      params.push(Number(sport_id));
      conditions.push(`a.sport_id = $${params.length}`);
    }
    if (q) {
      params.push(`%${q}%`);
      conditions.push(`(a.title ILIKE $${params.length} OR a.content ILIKE $${params.length})`);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const { rows } = await query(
      `SELECT a.*,
              u.full_name AS author_name,
              s.name AS sport_name
       FROM announcements a
       LEFT JOIN users u ON u.id = a.author_id
       LEFT JOIN sports s ON s.id = a.sport_id
       ${whereClause}
       ORDER BY a.is_pinned DESC, a.created_at DESC`,
      params
    );
    res.json({ announcements: rows });
  } catch (err) {
    next(err);
  }
});

router.get('/:id', async (req, res, next) => {
  try {
    const { rows } = await query(
      `SELECT a.*, u.full_name AS author_name, s.name AS sport_name
       FROM announcements a
       LEFT JOIN users u ON u.id = a.author_id
       LEFT JOIN sports s ON s.id = a.sport_id
       WHERE a.id = $1`,
      [req.params.id]
    );
    if (!rows[0]) return res.status(404).json({ error: 'Announcement not found' });
    res.json({ announcement: rows[0] });
  } catch (err) {
    next(err);
  }
});

router.post('/', authenticate, authorize('super_admin'), async (req, res, next) => {
  try {
    const data = announcementSchema.parse(req.body);
    const { rows } = await query(
      `INSERT INTO announcements (title, category, content, sport_id, author_id, is_pinned)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING *`,
      [
        data.title.trim(),
        data.category,
        data.content.trim(),
        data.sport_id || null,
        req.user.id,
        data.is_pinned,
      ]
    );
    res.status(201).json({ announcement: rows[0] });
  } catch (err) {
    next(err);
  }
});

router.patch('/:id', authenticate, authorize('super_admin'), async (req, res, next) => {
  try {
    const data = announcementSchema.partial().parse(req.body);
    const { rows } = await query(
      `UPDATE announcements
       SET title = COALESCE($1, title),
           category = COALESCE($2, category),
           content = COALESCE($3, content),
           sport_id = CASE WHEN $4::boolean THEN $5 ELSE sport_id END,
           is_pinned = COALESCE($6, is_pinned),
           updated_at = NOW()
       WHERE id = $7
       RETURNING *`,
      [
        data.title?.trim(),
        data.category,
        data.content?.trim(),
        data.sport_id !== undefined,
        data.sport_id ?? null,
        data.is_pinned,
        req.params.id,
      ]
    );
    if (!rows[0]) return res.status(404).json({ error: 'Announcement not found' });
    res.json({ announcement: rows[0] });
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', authenticate, authorize('super_admin'), async (req, res, next) => {
  try {
    const { rowCount } = await query('DELETE FROM announcements WHERE id = $1', [req.params.id]);
    if (rowCount === 0) return res.status(404).json({ error: 'Announcement not found' });
    res.json({ deleted: true });
  } catch (err) {
    next(err);
  }
});

export default router;

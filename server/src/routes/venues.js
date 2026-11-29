import { Router } from 'express';
import { z } from 'zod';
import { query } from '../config/db.js';
import { authenticate, authorize } from '../middleware/auth.js';

const router = Router();

const venueSchema = z.object({
  name: z.string().min(2).max(150),
  court_name: z.string().max(100).nullable().optional(),
  location: z.string().max(150).nullable().optional(),
  supported_sports: z.string().max(300).nullable().optional(),
  status: z.enum(['active', 'maintenance']).default('active'),
});

router.get('/', async (req, res, next) => {
  try {
    const { status } = req.query;
    const conditions = [];
    const params = [];

    if (status) {
      params.push(status);
      conditions.push(`v.status = $${params.length}`);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const { rows } = await query(
      `SELECT v.*,
              COUNT(m.id) FILTER (WHERE m.status IN ('scheduled', 'ongoing'))::int AS active_matches_count
       FROM venues v
       LEFT JOIN matches m ON m.venue_id = v.id
       ${whereClause}
       GROUP BY v.id
       ORDER BY v.name ASC, v.court_name ASC NULLS FIRST`,
      params
    );
    res.json({ venues: rows });
  } catch (err) {
    next(err);
  }
});

router.post('/', authenticate, authorize('super_admin'), async (req, res, next) => {
  try {
    const data = venueSchema.parse(req.body);
    const { rows } = await query(
      `INSERT INTO venues (name, court_name, location, supported_sports, status)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING *`,
      [
        data.name.trim(),
        data.court_name?.trim() || null,
        data.location?.trim() || null,
        data.supported_sports?.trim() || null,
        data.status,
      ]
    );
    res.status(201).json({ venue: rows[0] });
  } catch (err) {
    next(err);
  }
});

router.patch('/:id', authenticate, authorize('super_admin'), async (req, res, next) => {
  try {
    const data = venueSchema.partial().parse(req.body);
    const { rows } = await query(
      `UPDATE venues
       SET name = COALESCE($1, name),
           court_name = COALESCE($2, court_name),
           location = COALESCE($3, location),
           supported_sports = COALESCE($4, supported_sports),
           status = COALESCE($5, status)
       WHERE id = $6
       RETURNING *`,
      [
        data.name?.trim(),
        data.court_name !== undefined ? data.court_name?.trim() || null : undefined,
        data.location !== undefined ? data.location?.trim() || null : undefined,
        data.supported_sports !== undefined ? data.supported_sports?.trim() || null : undefined,
        data.status,
        req.params.id,
      ]
    );
    if (!rows[0]) return res.status(404).json({ error: 'Venue not found' });
    res.json({ venue: rows[0] });
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', authenticate, authorize('super_admin'), async (req, res, next) => {
  try {
    const { rows: activeMatches } = await query(
      "SELECT COUNT(*)::int AS cnt FROM matches WHERE venue_id = $1 AND status IN ('scheduled', 'ongoing')",
      [req.params.id]
    );
    if (activeMatches[0].cnt > 0) {
      return res.status(409).json({
        error: 'Cannot delete venue with scheduled or ongoing matches. Set it to maintenance instead.',
      });
    }

    const { rowCount } = await query('DELETE FROM venues WHERE id = $1', [req.params.id]);
    if (rowCount === 0) return res.status(404).json({ error: 'Venue not found' });
    res.json({ deleted: true });
  } catch (err) {
    next(err);
  }
});

export default router;

import { Router } from 'express';
import { z } from 'zod';
import { query } from '../config/db.js';
import { authenticate, authorize } from '../middleware/auth.js';

const router = Router();

const collegeSchema = z.object({
  code: z.string().min(2).max(20),
  name: z.string().min(3).max(150),
  moniker: z.string().max(100).optional().nullable(),
  logo_url: z.string().url().optional().nullable(),
});

router.get('/', async (_req, res, next) => {
  try {
    const { rows } = await query('SELECT * FROM colleges ORDER BY code ASC');
    res.json({ colleges: rows });
  } catch (err) {
    next(err);
  }
});

router.post('/', authenticate, authorize('super_admin'), async (req, res, next) => {
  try {
    const data = collegeSchema.parse(req.body);
    const { rows } = await query(
      'INSERT INTO colleges (code, name, moniker, logo_url) VALUES ($1, $2, $3, $4) RETURNING *',
      [data.code.trim(), data.name.trim(), data.moniker?.trim() || null, data.logo_url || null]
    );
    res.status(201).json({ college: rows[0] });
  } catch (err) {
    next(err);
  }
});

router.patch('/:id', authenticate, authorize('super_admin'), async (req, res, next) => {
  try {
    const data = collegeSchema.partial().parse(req.body);
    const { rows } = await query(
      `UPDATE colleges
       SET code = COALESCE($1, code),
           name = COALESCE($2, name),
           moniker = COALESCE($3, moniker),
           logo_url = COALESCE($4, logo_url)
       WHERE id = $5
       RETURNING *`,
      [data.code?.trim(), data.name?.trim(), data.moniker?.trim(), data.logo_url, req.params.id]
    );
    if (!rows[0]) return res.status(404).json({ error: 'College not found' });
    res.json({ college: rows[0] });
  } catch (err) {
    next(err);
  }
});

export default router;

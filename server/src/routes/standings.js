import { Router } from 'express';
import { z } from 'zod';
import { query } from '../config/db.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { computeStandings } from '../services/standingsService.js';

const router = Router();

const awardMedalSchema = z.object({
  sport_id: z.number().int().positive(),
  college_id: z.number().int().positive(),
  medal: z.enum(['gold', 'silver', 'bronze']),
  team_id: z.number().int().positive().nullable().optional(),
  notes: z.string().max(200).nullable().optional(),
});

router.get('/overview/colleges', async (_req, res, next) => {
  try {
    const { rows } = await query(`
      SELECT c.id, c.code, c.name, c.moniker,
             COUNT(DISTINCT t.id) FILTER (WHERE t.status = 'approved')::int AS total_teams,
             COUNT(DISTINCT m.id) FILTER (WHERE m.status = 'completed' AND m.winner_id = t.id)::int AS total_wins,
             COUNT(DISTINCT sm.id) FILTER (WHERE sm.medal = 'gold')::int AS gold_count,
             COUNT(DISTINCT sm.id) FILTER (WHERE sm.medal = 'silver')::int AS silver_count,
             COUNT(DISTINCT sm.id) FILTER (WHERE sm.medal = 'bronze')::int AS bronze_count,
             COUNT(DISTINCT sm.id)::int AS total_medals
      FROM colleges c
      LEFT JOIN teams t ON t.college_id = c.id
      LEFT JOIN matches m ON (m.team_a_id = t.id OR m.team_b_id = t.id)
      LEFT JOIN sport_medals sm ON sm.college_id = c.id
      GROUP BY c.id
      ORDER BY gold_count DESC, silver_count DESC, bronze_count DESC, total_wins DESC, total_teams DESC, c.code ASC
    `);

    const colleges = rows.map((c) => ({
      ...c,
      championships: c.gold_count,
    }));

    res.json({ colleges });
  } catch (err) {
    next(err);
  }
});

router.get('/medals/details', async (req, res, next) => {
  try {
    const { college_id, sport_id, medal } = req.query;
    const conditions = [];
    const params = [];

    if (college_id) {
      params.push(Number(college_id));
      conditions.push(`sm.college_id = $${params.length}`);
    }
    if (sport_id) {
      params.push(Number(sport_id));
      conditions.push(`sm.sport_id = $${params.length}`);
    }
    if (medal) {
      params.push(medal);
      conditions.push(`sm.medal = $${params.length}`);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const { rows } = await query(
      `SELECT sm.*,
              s.name AS sport_name, s.category AS sport_category,
              c.code AS college_code, c.name AS college_name, c.moniker AS college_moniker,
              t.name AS team_name
       FROM sport_medals sm
       JOIN sports s ON s.id = sm.sport_id
       JOIN colleges c ON c.id = sm.college_id
       LEFT JOIN teams t ON t.id = sm.team_id
       ${whereClause}
       ORDER BY sm.created_at DESC`,
      params
    );

    res.json({ medals: rows });
  } catch (err) {
    next(err);
  }
});

router.post('/medals', authenticate, authorize('super_admin'), async (req, res, next) => {
  try {
    const data = awardMedalSchema.parse(req.body);
    const { rows } = await query(
      `INSERT INTO sport_medals (sport_id, college_id, medal, team_id, notes, awarded_by)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING *`,
      [data.sport_id, data.college_id, data.medal, data.team_id || null, data.notes?.trim() || null, req.user.id]
    );
    res.status(201).json({ medal: rows[0] });
  } catch (err) {
    next(err);
  }
});

router.delete('/medals/:id', authenticate, authorize('super_admin'), async (req, res, next) => {
  try {
    const { rowCount } = await query('DELETE FROM sport_medals WHERE id = $1', [req.params.id]);
    if (rowCount === 0) return res.status(404).json({ error: 'Medal record not found' });
    res.json({ deleted: true });
  } catch (err) {
    next(err);
  }
});

router.get('/:sportId', async (req, res, next) => {
  try {
    const { rows: teams } = await query(
      `SELECT t.id, t.name, c.code AS college_code, c.name AS college_name
       FROM teams t
       JOIN colleges c ON c.id = t.college_id
       WHERE t.sport_id = $1 AND t.status = 'approved'`,
      [req.params.sportId]
    );

    const { rows: matches } = await query(
      `SELECT id, team_a_id, team_b_id, score_a, score_b, winner_id
       FROM matches
       WHERE sport_id = $1 AND status = 'completed'`,
      [req.params.sportId]
    );

    const standings = computeStandings(teams, matches);
    res.json({ standings });
  } catch (err) {
    next(err);
  }
});

export default router;

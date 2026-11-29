import { Router } from 'express';
import { z } from 'zod';
import { pool, query } from '../config/db.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { buildRoundRobinMatches, buildSingleEliminationBracket } from '../services/bracketService.js';

const router = Router();

const createMatchSchema = z.object({
  sport_id: z.number().int().positive(),
  round: z.number().int().min(1).default(1),
  match_number: z.number().int().min(1).default(1),
  team_a_id: z.number().int().positive().nullable().optional(),
  team_b_id: z.number().int().positive().nullable().optional(),
  scheduled_at: z.string().datetime().nullable().optional(),
  venue_id: z.number().int().positive().nullable().optional(),
  venue: z.string().max(150).nullable().optional(),
});

const updateMatchSchema = z.object({
  scheduled_at: z.string().datetime().nullable().optional(),
  venue_id: z.number().int().positive().nullable().optional(),
  venue: z.string().max(150).nullable().optional(),
  status: z.enum(['scheduled', 'ongoing', 'completed']).optional(),
  team_a_id: z.number().int().positive().nullable().optional(),
  team_b_id: z.number().int().positive().nullable().optional(),
  score_a: z.number().int().min(0).optional(),
  score_b: z.number().int().min(0).optional(),
});

async function resolveAndValidateVenue({ venueId, fallbackVenue, scheduledAt, excludeMatchId = null }) {
  let venueLabel = fallbackVenue?.trim() || null;

  if (venueId) {
    const { rows: vRows } = await query('SELECT * FROM venues WHERE id = $1', [venueId]);
    const v = vRows[0];
    if (!v) {
      const err = new Error('Selected venue/court not found');
      err.status = 404;
      throw err;
    }
    if (v.status === 'maintenance') {
      const err = new Error(`${v.name}${v.court_name ? ` · ${v.court_name}` : ''} is currently under maintenance.`);
      err.status = 400;
      throw err;
    }
    venueLabel = v.court_name ? `${v.name} · ${v.court_name}` : v.name;

    if (scheduledAt) {
      const params = [venueId, scheduledAt];
      let excludeClause = '';
      if (excludeMatchId) {
        params.push(excludeMatchId);
        excludeClause = `AND m.id != $${params.length}`;
      }
      const { rows: conflicts } = await query(
        `SELECT m.id, m.scheduled_at, s.name AS sport_name,
                ta.name AS team_a_name, tb.name AS team_b_name
         FROM matches m
         JOIN sports s ON s.id = m.sport_id
         LEFT JOIN teams ta ON ta.id = m.team_a_id
         LEFT JOIN teams tb ON tb.id = m.team_b_id
         WHERE m.venue_id = $1
           AND m.status != 'completed'
           AND m.scheduled_at IS NOT NULL
           AND ABS(EXTRACT(EPOCH FROM (m.scheduled_at - $2::timestamptz))) < 5400
           ${excludeClause}
         LIMIT 1`,
        params
      );
      if (conflicts[0]) {
        const c = conflicts[0];
        const timeStr = new Date(c.scheduled_at).toLocaleString();
        const err = new Error(
          `Court conflict: ${venueLabel} is already booked for ${c.sport_name} (${c.team_a_name || 'TBD'} vs ${c.team_b_name || 'TBD'}) at ${timeStr} (within 90 mins).`
        );
        err.status = 409;
        throw err;
      }
    }
  }

  return venueLabel;
}

const resultSchema = z.object({
  score_a: z.number().int().min(0),
  score_b: z.number().int().min(0),
  winner_id: z.number().int().positive().nullable().optional(),
});

router.get('/', async (req, res, next) => {
  try {
    const { sport_id, status, college_id, venue_id, q, date } = req.query;
    const conditions = [];
    const params = [];

    if (sport_id) {
      params.push(Number(sport_id));
      conditions.push(`m.sport_id = $${params.length}`);
    }
    if (status) {
      params.push(status);
      conditions.push(`m.status = $${params.length}`);
    }
    if (venue_id) {
      params.push(Number(venue_id));
      conditions.push(`m.venue_id = $${params.length}`);
    }
    if (college_id) {
      params.push(Number(college_id));
      conditions.push(`(ta.college_id = $${params.length} OR tb.college_id = $${params.length})`);
    }
    if (date) {
      params.push(date);
      conditions.push(`DATE(m.scheduled_at) = $${params.length}`);
    }
    if (q) {
      params.push(`%${q}%`);
      conditions.push(
        `(ta.name ILIKE $${params.length} OR tb.name ILIKE $${params.length} OR m.venue ILIKE $${params.length} OR s.name ILIKE $${params.length})`
      );
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const { rows } = await query(
      `SELECT m.*,
              s.name AS sport_name, s.format AS sport_format,
              ta.name AS team_a_name, ca.code AS team_a_college,
              tb.name AS team_b_name, cb.code AS team_b_college,
              tw.name AS winner_name
       FROM matches m
       JOIN sports s ON s.id = m.sport_id
       LEFT JOIN teams ta ON ta.id = m.team_a_id
       LEFT JOIN colleges ca ON ca.id = ta.college_id
       LEFT JOIN teams tb ON tb.id = m.team_b_id
       LEFT JOIN colleges cb ON cb.id = tb.college_id
       LEFT JOIN teams tw ON tw.id = m.winner_id
       ${whereClause}
       ORDER BY m.round ASC, m.match_number ASC, m.scheduled_at ASC NULLS LAST`,
      params
    );

    res.json({ matches: rows });
  } catch (err) {
    next(err);
  }
});

router.post('/generate-bracket', authenticate, authorize('super_admin'), async (req, res, next) => {
  const client = await pool.connect();
  try {
    const { sport_id, overwrite } = z
      .object({
        sport_id: z.number().int().positive(),
        overwrite: z.boolean().optional().default(true),
      })
      .parse(req.body);

    const { rows: sportRows } = await client.query('SELECT * FROM sports WHERE id = $1', [sport_id]);
    const sport = sportRows[0];
    if (!sport) return res.status(404).json({ error: 'Sport not found' });

    const { rows: teams } = await client.query(
      "SELECT id FROM teams WHERE sport_id = $1 AND status = 'approved' ORDER BY id ASC",
      [sport_id]
    );
    if (teams.length < 2) {
      return res.status(400).json({ error: 'At least 2 approved teams are required to generate a bracket' });
    }

    const teamIds = teams.map((t) => t.id);

    await client.query('BEGIN');
    if (overwrite) {
      await client.query('DELETE FROM matches WHERE sport_id = $1', [sport_id]);
    }

    if (sport.format === 'double_elimination') {
      return res.status(400).json({
        error: 'Automatic bracket generation currently supports Single Elimination and Round Robin only.',
      });
    }

    const createdMatches = [];
    if (sport.format === 'round_robin') {
      const fixtures = buildRoundRobinMatches(teamIds);
      for (const f of fixtures) {
        const { rows } = await client.query(
          `INSERT INTO matches (sport_id, round, match_number, team_a_id, team_b_id, status)
           VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
          [sport_id, f.round, f.match_number, f.team_a_id, f.team_b_id, f.status]
        );
        createdMatches.push(rows[0]);
      }
    } else {
      const descriptors = buildSingleEliminationBracket(teamIds);
      const keyToId = new Map();

      // Insert in reverse round order so parent matches exist first for next_match_id
      const byRoundDesc = [...descriptors].sort((a, b) => b.round - a.round || a.match_number - b.match_number);
      for (const d of byRoundDesc) {
        const nextMatchId = d.nextKey ? keyToId.get(d.nextKey) || null : null;
        const { rows } = await client.query(
          `INSERT INTO matches
             (sport_id, round, match_number, team_a_id, team_b_id, next_match_id, next_match_slot, status, winner_id)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
           RETURNING *`,
          [
            sport_id,
            d.round,
            d.match_number,
            d.team_a_id,
            d.team_b_id,
            nextMatchId,
            d.nextSlot,
            d.status,
            d.winner_id,
          ]
        );
        keyToId.set(d.tempKey, rows[0].id);
        createdMatches.push(rows[0]);
      }
    }

    await client.query("UPDATE sports SET status = 'ongoing' WHERE id = $1 AND status = 'upcoming'", [sport_id]);
    await client.query('COMMIT');

    res.status(201).json({ matches: createdMatches, count: createdMatches.length });
  } catch (err) {
    await client.query('ROLLBACK');
    next(err);
  } finally {
    client.release();
  }
});

router.post('/', authenticate, authorize('super_admin'), async (req, res, next) => {
  try {
    const data = createMatchSchema.parse(req.body);
    const venueLabel = await resolveAndValidateVenue({
      venueId: data.venue_id,
      fallbackVenue: data.venue,
      scheduledAt: data.scheduled_at,
    });

    const { rows } = await query(
      `INSERT INTO matches (sport_id, round, match_number, team_a_id, team_b_id, scheduled_at, venue_id, venue)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       RETURNING *`,
      [
        data.sport_id,
        data.round,
        data.match_number,
        data.team_a_id || null,
        data.team_b_id || null,
        data.scheduled_at || null,
        data.venue_id || null,
        venueLabel,
      ]
    );
    res.status(201).json({ match: rows[0] });
  } catch (err) {
    next(err);
  }
});

router.patch('/:id', authenticate, authorize('super_admin'), async (req, res, next) => {
  try {
    const data = updateMatchSchema.parse(req.body);
    const { rows: existingRows } = await query('SELECT * FROM matches WHERE id = $1', [req.params.id]);
    const existing = existingRows[0];
    if (!existing) return res.status(404).json({ error: 'Match not found' });

    const effectiveVenueId = data.venue_id !== undefined ? data.venue_id : existing.venue_id;
    const effectiveScheduledAt = data.scheduled_at !== undefined ? data.scheduled_at : existing.scheduled_at;
    const venueLabel = await resolveAndValidateVenue({
      venueId: effectiveVenueId,
      fallbackVenue: data.venue !== undefined ? data.venue : existing.venue,
      scheduledAt: effectiveScheduledAt,
      excludeMatchId: existing.id,
    });

    const { rows } = await query(
      `UPDATE matches
       SET scheduled_at = $1,
           venue_id = $2,
           venue = $3,
           status = COALESCE($4, status),
           team_a_id = COALESCE($5, team_a_id),
           team_b_id = COALESCE($6, team_b_id),
           score_a = COALESCE($7, score_a),
           score_b = COALESCE($8, score_b)
       WHERE id = $9
       RETURNING *`,
      [
        effectiveScheduledAt,
        effectiveVenueId,
        venueLabel,
        data.status,
        data.team_a_id,
        data.team_b_id,
        data.score_a,
        data.score_b,
        req.params.id,
      ]
    );
    res.json({ match: rows[0] });
  } catch (err) {
    next(err);
  }
});

router.patch('/:id/result', authenticate, authorize('super_admin'), async (req, res, next) => {
  const client = await pool.connect();
  try {
    const data = resultSchema.parse(req.body);
    await client.query('BEGIN');

    const { rows: matchRows } = await client.query('SELECT * FROM matches WHERE id = $1', [req.params.id]);
    const match = matchRows[0];
    if (!match) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Match not found' });
    }

    let winnerId = data.winner_id ?? null;
    if (!winnerId) {
      if (data.score_a > data.score_b) winnerId = match.team_a_id;
      else if (data.score_b > data.score_a) winnerId = match.team_b_id;
    }

    const { rows: updatedRows } = await client.query(
      `UPDATE matches
       SET score_a = $1, score_b = $2, winner_id = $3, status = 'completed'
       WHERE id = $4
       RETURNING *`,
      [data.score_a, data.score_b, winnerId, match.id]
    );

    // Advance winner in elimination bracket if linked
    if (winnerId && match.next_match_id && match.next_match_slot) {
      const col = match.next_match_slot === 'A' ? 'team_a_id' : 'team_b_id';
      await client.query(`UPDATE matches SET ${col} = $1 WHERE id = $2`, [winnerId, match.next_match_id]);
    }

    await client.query('COMMIT');
    res.json({ match: updatedRows[0] });
  } catch (err) {
    await client.query('ROLLBACK');
    next(err);
  } finally {
    client.release();
  }
});

export default router;

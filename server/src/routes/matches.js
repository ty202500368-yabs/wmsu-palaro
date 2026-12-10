import { Router } from 'express';
import { z } from 'zod';
import { pool, query } from '../config/db.js';
import { authenticate, authorize } from '../middleware/auth.js';
import {
  buildFourGroupKnockout,
  buildRoundRobinMatches,
  buildSingleEliminationBracket,
  shuffleArray,
} from '../services/bracketService.js';
import { computeStandings } from '../services/standingsService.js';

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
  } else if (venueLabel && venueLabel.toLowerCase() !== 'tba' && scheduledAt) {
    const params = [venueLabel, scheduledAt];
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
       WHERE LOWER(TRIM(m.venue)) = LOWER($1)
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

  return venueLabel;
}

const resultSchema = z.object({
  score_a: z.number().int().min(0),
  score_b: z.number().int().min(0),
  winner_id: z.number().int().positive().nullable().optional(),
});

router.get('/', async (req, res, next) => {
  try {
    const { sport_id, status, college_id, venue_id, venue, q, date } = req.query;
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
    if (venue) {
      params.push(`%${venue.trim()}%`);
      conditions.push(`m.venue ILIKE $${params.length}`);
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
       ORDER BY CASE WHEN m.stage = 'group' THEN 0 ELSE 1 END ASC,
                m.group_name ASC NULLS LAST,
                m.round ASC,
                m.match_number ASC,
                m.scheduled_at ASC NULLS LAST`,
      params
    );

    res.json({ matches: rows });
  } catch (err) {
    next(err);
  }
});

async function syncGroupWinnersToKnockout(client, sportId, { onlyCompletedGroups = true } = {}) {
  const { rows: groupMatches } = await client.query(
    `SELECT * FROM matches WHERE sport_id = $1 AND stage = 'group' ORDER BY group_name, round, match_number`,
    [sportId]
  );
  if (groupMatches.length === 0) return { updated: 0 };

  const { rows: teams } = await client.query(
    `SELECT t.id, t.name, c.code AS college_code, c.name AS college_name
     FROM teams t
     JOIN colleges c ON c.id = t.college_id
     WHERE t.sport_id = $1 AND t.status = 'approved'`,
    [sportId]
  );
  const teamById = new Map(teams.map((t) => [t.id, t]));

  const byGroup = new Map();
  for (const m of groupMatches) {
    if (!m.group_name) continue;
    if (!byGroup.has(m.group_name)) byGroup.set(m.group_name, []);
    byGroup.get(m.group_name).push(m);
  }

  const slotUpdates = new Map();
  for (const [groupName, matchesInGroup] of byGroup.entries()) {
    const allCompleted = matchesInGroup.every((m) => m.status === 'completed');
    if (onlyCompletedGroups && !allCompleted) continue;

    const groupTeamIds = new Set();
    for (const m of matchesInGroup) {
      if (m.team_a_id) groupTeamIds.add(m.team_a_id);
      if (m.team_b_id) groupTeamIds.add(m.team_b_id);
    }
    const groupTeams = Array.from(groupTeamIds)
      .map((id) => teamById.get(id))
      .filter(Boolean);
    const completed = matchesInGroup.filter((m) => m.status === 'completed');
    const standings = computeStandings(groupTeams, completed);

    slotUpdates.set(`${groupName} #1`, standings[0]?.team_id || null);
    slotUpdates.set(`${groupName} #2`, standings[1]?.team_id || null);
  }

  if (slotUpdates.size === 0) return { updated: 0 };

  const { rows: qfMatches } = await client.query(
    `SELECT id, slot_a_label, slot_b_label
     FROM matches
     WHERE sport_id = $1 AND stage = 'knockout' AND round = 1`,
    [sportId]
  );

  let updated = 0;
  for (const qf of qfMatches) {
    const nextA = qf.slot_a_label && slotUpdates.has(qf.slot_a_label) ? slotUpdates.get(qf.slot_a_label) : undefined;
    const nextB = qf.slot_b_label && slotUpdates.has(qf.slot_b_label) ? slotUpdates.get(qf.slot_b_label) : undefined;
    if (nextA === undefined && nextB === undefined) continue;

    await client.query(
      `UPDATE matches
       SET team_a_id = COALESCE($1, team_a_id),
           team_b_id = COALESCE($2, team_b_id)
       WHERE id = $3`,
      [nextA ?? null, nextB ?? null, qf.id]
    );
    updated += 1;
  }

  return { updated };
}

router.post('/generate-bracket', authenticate, authorize('super_admin'), async (req, res, next) => {
  const client = await pool.connect();
  try {
    const { sport_id, overwrite, randomize, format } = z
      .object({
        sport_id: z.number().int().positive(),
        overwrite: z.boolean().optional().default(true),
        randomize: z.boolean().optional().default(true),
        format: z.enum(['single_elimination', 'round_robin', 'group_stage']).optional(),
      })
      .parse(req.body);

    const { rows: sportRows } = await client.query('SELECT * FROM sports WHERE id = $1', [sport_id]);
    const sport = sportRows[0];
    if (!sport) return res.status(404).json({ error: 'Sport not found' });

    const effectiveFormat = format || sport.format;

    const { rows: teams } = await client.query(
      "SELECT id FROM teams WHERE sport_id = $1 AND status = 'approved' ORDER BY id ASC",
      [sport_id]
    );
    if (teams.length < 2) {
      return res.status(400).json({ error: 'At least 2 approved teams are required to generate a bracket' });
    }
    if (effectiveFormat === 'group_stage' && teams.length < 8) {
      return res.status(400).json({
        error: '4-Group Stage + Bracket requires at least 8 approved teams (2 per group).',
      });
    }
    if (effectiveFormat === 'double_elimination') {
      return res.status(400).json({
        error: 'Automatic bracket generation currently supports Single Elimination, Round Robin, and 4-Group Stage + Bracket.',
      });
    }

    const teamIds = randomize ? shuffleArray(teams.map((t) => t.id)) : teams.map((t) => t.id);

    await client.query('BEGIN');
    if (format && format !== sport.format) {
      await client.query('UPDATE sports SET format = $1 WHERE id = $2', [effectiveFormat, sport_id]);
    }
    if (overwrite) {
      await client.query('DELETE FROM matches WHERE sport_id = $1', [sport_id]);
    }

    const createdMatches = [];
    if (effectiveFormat === 'round_robin') {
      const fixtures = buildRoundRobinMatches(teamIds);
      for (const f of fixtures) {
        const { rows } = await client.query(
          `INSERT INTO matches (sport_id, stage, round, match_number, team_a_id, team_b_id, status)
           VALUES ($1, 'knockout', $2, $3, $4, $5, $6) RETURNING *`,
          [sport_id, f.round, f.match_number, f.team_a_id, f.team_b_id, f.status]
        );
        createdMatches.push(rows[0]);
      }
    } else if (effectiveFormat === 'group_stage') {
      const { groupMatches, knockoutMatches } = buildFourGroupKnockout(teamIds);
      for (const gm of groupMatches) {
        const { rows } = await client.query(
          `INSERT INTO matches (sport_id, stage, group_name, round, match_number, team_a_id, team_b_id, status)
           VALUES ($1, 'group', $2, $3, $4, $5, $6, $7) RETURNING *`,
          [sport_id, gm.group_name, gm.round, gm.match_number, gm.team_a_id, gm.team_b_id, gm.status]
        );
        createdMatches.push(rows[0]);
      }

      const keyToId = new Map();
      const byRoundDesc = [...knockoutMatches].sort((a, b) => b.round - a.round || a.match_number - b.match_number);
      for (const d of byRoundDesc) {
        const nextMatchId = d.nextKey ? keyToId.get(d.nextKey) || null : null;
        const { rows } = await client.query(
          `INSERT INTO matches
             (sport_id, stage, round, match_number, team_a_id, team_b_id, slot_a_label, slot_b_label, next_match_id, next_match_slot, status, winner_id)
           VALUES ($1, 'knockout', $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
           RETURNING *`,
          [
            sport_id,
            d.round,
            d.match_number,
            d.team_a_id,
            d.team_b_id,
            d.slot_a_label || null,
            d.slot_b_label || null,
            nextMatchId,
            d.nextSlot,
            d.status,
            d.winner_id,
          ]
        );
        keyToId.set(d.tempKey, rows[0].id);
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
             (sport_id, stage, round, match_number, team_a_id, team_b_id, next_match_id, next_match_slot, status, winner_id)
           VALUES ($1, 'knockout', $2, $3, $4, $5, $6, $7, $8, $9)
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

    res.status(201).json({ matches: createdMatches, count: createdMatches.length, format: effectiveFormat });
  } catch (err) {
    await client.query('ROLLBACK');
    next(err);
  } finally {
    client.release();
  }
});

router.post('/advance-groups', authenticate, authorize('super_admin'), async (req, res, next) => {
  const client = await pool.connect();
  try {
    const { sport_id } = z.object({ sport_id: z.number().int().positive() }).parse(req.body);
    await client.query('BEGIN');
    const result = await syncGroupWinnersToKnockout(client, sport_id, { onlyCompletedGroups: false });
    await client.query('COMMIT');
    res.json(result);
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

    // Advance winner in elimination bracket if linked, or auto-seed completed groups into Quarterfinals
    if (winnerId && match.next_match_id && match.next_match_slot) {
      const col = match.next_match_slot === 'A' ? 'team_a_id' : 'team_b_id';
      await client.query(`UPDATE matches SET ${col} = $1 WHERE id = $2`, [winnerId, match.next_match_id]);
    }
    if (match.stage === 'group') {
      await syncGroupWinnersToKnockout(client, match.sport_id, { onlyCompletedGroups: true });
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

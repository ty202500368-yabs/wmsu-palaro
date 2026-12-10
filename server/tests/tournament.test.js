import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildFourGroupKnockout,
  buildRoundRobinMatches,
  buildSingleEliminationBracket,
} from '../src/services/bracketService.js';
import { computeStandings } from '../src/services/standingsService.js';

describe('bracketService', () => {
  it('builds a single elimination bracket with BYEs for 3 teams', () => {
    const matches = buildSingleEliminationBracket([1, 2, 3]);
    // 3 teams -> next power of 2 is 4 -> 2 R1 matches + 1 Final = 3 matches
    assert.equal(matches.length, 3);
    const round1 = matches.filter((m) => m.round === 1);
    const round2 = matches.filter((m) => m.round === 2);
    assert.equal(round1.length, 2);
    assert.equal(round2.length, 1);
    // One R1 match has a BYE and auto-advances team 3 to Final slot B
    const byeMatch = round1.find((m) => m.team_b_id === null);
    assert.ok(byeMatch);
    assert.equal(byeMatch.status, 'completed');
    assert.equal(byeMatch.winner_id, 3);
    assert.equal(round2[0].team_b_id, 3);
  });

  it('builds a clean 32-slot bracket for 18 teams (17 colleges + 1 ESU) with 2 play-ins and 14 BYEs', () => {
    const teamIds = Array.from({ length: 18 }, (_, idx) => idx + 1);
    const matches = buildSingleEliminationBracket(teamIds);
    assert.equal(matches.length, 31); // 16 + 8 + 4 + 2 + 1

    const round1 = matches.filter((m) => m.round === 1);
    const round2 = matches.filter((m) => m.round === 2);
    assert.equal(round1.length, 16);
    assert.equal(round2.length, 8);

    // Zero empty BYE-vs-BYE matches
    const ghostByes = round1.filter((m) => m.team_a_id === null && m.team_b_id === null);
    assert.equal(ghostByes.length, 0);

    // Exactly 2 play-in matches and 14 single-BYE auto-advances
    const playIns = round1.filter((m) => m.team_a_id !== null && m.team_b_id !== null);
    const byes = round1.filter((m) => m.status === 'completed' && m.winner_id !== null);
    assert.equal(playIns.length, 2);
    assert.equal(byes.length, 14);

    // Play-in matches are spread across top and bottom halves (R1-M1 and R1-M9)
    assert.deepEqual(
      playIns.map((m) => m.match_number),
      [1, 9]
    );

    // All 14 BYE winners sit in Round 2 immediately; only 2 slots await play-in winners
    const r2FilledSlots = round2.reduce(
      (sum, m) => sum + (m.team_a_id !== null ? 1 : 0) + (m.team_b_id !== null ? 1 : 0),
      0
    );
    assert.equal(r2FilledSlots, 14);
  });

  it('supports shuffled draw for 18 teams without losing any team', () => {
    const teamIds = Array.from({ length: 18 }, (_, idx) => idx + 101);
    const matches = buildSingleEliminationBracket(teamIds, { shuffle: true });
    const round1 = matches.filter((m) => m.round === 1);
    const placedTeams = round1.flatMap((m) => [m.team_a_id, m.team_b_id]).filter((id) => id !== null);
    assert.equal(placedTeams.length, 18);
    assert.deepEqual(placedTeams.sort((a, b) => a - b), teamIds);
  });

  it('builds round robin fixtures for 4 teams (6 matches)', () => {
    const matches = buildRoundRobinMatches([10, 20, 30, 40]);
    assert.equal(matches.length, 6);
    const pairs = new Set(matches.map((m) => [m.team_a_id, m.team_b_id].sort().join('-')));
    assert.equal(pairs.size, 6);
  });

  it('builds round robin fixtures for 18 teams (17 rounds, 153 unique matches)', () => {
    const teamIds = Array.from({ length: 18 }, (_, idx) => idx + 1);
    const matches = buildRoundRobinMatches(teamIds);
    assert.equal(matches.length, 153);
    const rounds = new Set(matches.map((m) => m.round));
    assert.equal(rounds.size, 17);
    const pairs = new Set(matches.map((m) => [m.team_a_id, m.team_b_id].sort((a, b) => a - b).join('-')));
    assert.equal(pairs.size, 153);
  });

  it('divides 16 teams into 4 groups and builds an 8-team linked knockout bracket', () => {
    const teamIds = Array.from({ length: 16 }, (_, idx) => idx + 1);
    const { groups, groupMatches, knockoutMatches } = buildFourGroupKnockout(teamIds);

    assert.equal(groups.length, 4);
    assert.deepEqual(
      groups.map((g) => g.teamIds.length),
      [4, 4, 4, 4]
    );
    // 4 teams per group = 6 matches per group * 4 groups = 24 group matches
    assert.equal(groupMatches.length, 24);
    assert.ok(groupMatches.every((m) => m.stage === 'group' && ['Group A', 'Group B', 'Group C', 'Group D'].includes(m.group_name)));

    // 7 linked knockout matches: 4 QF + 2 SF + 1 Final
    assert.equal(knockoutMatches.length, 7);
    const qf = knockoutMatches.filter((m) => m.round === 1);
    const sf = knockoutMatches.filter((m) => m.round === 2);
    const fin = knockoutMatches.filter((m) => m.round === 3);
    assert.equal(qf.length, 4);
    assert.equal(sf.length, 2);
    assert.equal(fin.length, 1);
    assert.deepEqual(
      qf.map((m) => [m.slot_a_label, m.slot_b_label]),
      [
        ['Group A #1', 'Group B #2'],
        ['Group C #1', 'Group D #2'],
        ['Group B #1', 'Group A #2'],
        ['Group D #1', 'Group C #2'],
      ]
    );
  });
});

describe('standingsService', () => {
  it('computes points, wins, losses, and point differential', () => {
    const teams = [
      { id: 1, name: 'CCS Falcons', college_code: 'CCS', college_name: 'Computing' },
      { id: 2, name: 'COE Builders', college_code: 'COE', college_name: 'Engineering' },
    ];
    const matches = [
      { id: 100, team_a_id: 1, team_b_id: 2, score_a: 78, score_b: 65, winner_id: 1 },
    ];
    const standings = computeStandings(teams, matches);
    assert.equal(standings[0].team_id, 1);
    assert.equal(standings[0].wins, 1);
    assert.equal(standings[0].points, 3);
    assert.equal(standings[0].point_diff, 13);
    assert.equal(standings[1].losses, 1);
    assert.equal(standings[1].points, 0);
    assert.equal(standings[1].point_diff, -13);
  });
});

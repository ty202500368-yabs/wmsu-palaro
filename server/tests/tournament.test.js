import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { buildRoundRobinMatches, buildSingleEliminationBracket } from '../src/services/bracketService.js';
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

  it('builds round robin fixtures for 4 teams (6 matches)', () => {
    const matches = buildRoundRobinMatches([10, 20, 30, 40]);
    assert.equal(matches.length, 6);
    const pairs = new Set(matches.map((m) => [m.team_a_id, m.team_b_id].sort().join('-')));
    assert.equal(pairs.size, 6);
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

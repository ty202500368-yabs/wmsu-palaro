/**
 * Computes standings table for a sport from approved teams and completed matches.
 * Points: Win = 3, Draw = 1, Loss = 0.
 */
export function computeStandings(teams, completedMatches) {
  const table = new Map();

  for (const team of teams) {
    table.set(team.id, {
      team_id: team.id,
      team_name: team.name,
      college_code: team.college_code,
      college_name: team.college_name,
      played: 0,
      wins: 0,
      draws: 0,
      losses: 0,
      points_for: 0,
      points_against: 0,
      point_diff: 0,
      points: 0,
    });
  }

  for (const m of completedMatches) {
    if (!m.team_a_id || !m.team_b_id) continue;
    const rowA = table.get(m.team_a_id);
    const rowB = table.get(m.team_b_id);
    if (!rowA || !rowB) continue;

    const scoreA = Number(m.score_a ?? 0);
    const scoreB = Number(m.score_b ?? 0);

    rowA.played += 1;
    rowB.played += 1;
    rowA.points_for += scoreA;
    rowA.points_against += scoreB;
    rowB.points_for += scoreB;
    rowB.points_against += scoreA;

    if (m.winner_id === m.team_a_id || (!m.winner_id && scoreA > scoreB)) {
      rowA.wins += 1;
      rowA.points += 3;
      rowB.losses += 1;
    } else if (m.winner_id === m.team_b_id || (!m.winner_id && scoreB > scoreA)) {
      rowB.wins += 1;
      rowB.points += 3;
      rowA.losses += 1;
    } else {
      rowA.draws += 1;
      rowB.draws += 1;
      rowA.points += 1;
      rowB.points += 1;
    }

    rowA.point_diff = rowA.points_for - rowA.points_against;
    rowB.point_diff = rowB.points_for - rowB.points_against;
  }

  return Array.from(table.values()).sort((a, b) => {
    if (b.points !== a.points) return b.points - a.points;
    if (b.wins !== a.wins) return b.wins - a.wins;
    if (b.point_diff !== a.point_diff) return b.point_diff - a.point_diff;
    return b.points_for - a.points_for;
  });
}

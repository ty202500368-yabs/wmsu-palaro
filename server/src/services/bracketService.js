/**
 * Pure bracket and fixture generators for Single Elimination and Round Robin tournaments.
 */

export function nextPowerOfTwo(n) {
  let p = 1;
  while (p < n) p *= 2;
  return p;
}

/**
 * Generates a single-elimination bracket tree.
 * Returns rounds as arrays of match descriptors with temporary keys and parent links.
 * Round 1 matches with a BYE automatically resolve their winner and advance to Round 2.
 */
export function buildSingleEliminationBracket(teamIds) {
  if (!Array.isArray(teamIds) || teamIds.length < 2) {
    throw new Error('At least 2 approved teams are required to generate a bracket');
  }

  const totalSlots = nextPowerOfTwo(teamIds.length);
  const totalRounds = Math.log2(totalSlots);
  const padded = [...teamIds];
  while (padded.length < totalSlots) {
    padded.push(null); // BYE
  }

  const rounds = [];
  let matchCounter = 1;

  // Build Round 1
  const round1 = [];
  for (let i = 0; i < totalSlots; i += 2) {
    const teamA = padded[i];
    const teamB = padded[i + 1];
    const isBye = teamA === null || teamB === null;
    const autoWinner = isBye ? teamA ?? teamB : null;

    round1.push({
      tempKey: `R1-M${matchCounter}`,
      round: 1,
      match_number: matchCounter++,
      team_a_id: teamA,
      team_b_id: teamB,
      status: isBye && autoWinner ? 'completed' : 'scheduled',
      winner_id: autoWinner,
      nextKey: totalRounds > 1 ? `R2-M${Math.ceil(round1.length / 2 + 0.5)}` : null,
      nextSlot: (i / 2) % 2 === 0 ? 'A' : 'B',
    });
  }
  rounds.push(round1);

  // Build subsequent rounds
  for (let r = 2; r <= totalRounds; r++) {
    const prevRound = rounds[r - 2];
    const currentRound = [];
    const matchesInRound = prevRound.length / 2;

    for (let m = 0; m < matchesInRound; m++) {
      const tempKey = `R${r}-M${m + 1}`;
      const leftChild = prevRound[m * 2];
      const rightChild = prevRound[m * 2 + 1];
      leftChild.nextKey = tempKey;
      leftChild.nextSlot = 'A';
      rightChild.nextKey = tempKey;
      rightChild.nextSlot = 'B';

      currentRound.push({
        tempKey,
        round: r,
        match_number: m + 1,
        team_a_id: leftChild.winner_id || null,
        team_b_id: rightChild.winner_id || null,
        status: 'scheduled',
        winner_id: null,
        nextKey: null,
        nextSlot: null,
      });
    }
    rounds.push(currentRound);
  }

  return rounds.flat();
}

/**
 * Generates Round Robin fixtures using the circle method.
 * Every team plays every other team once.
 */
export function buildRoundRobinMatches(teamIds) {
  if (!Array.isArray(teamIds) || teamIds.length < 2) {
    throw new Error('At least 2 approved teams are required to generate round-robin fixtures');
  }

  const list = [...teamIds];
  if (list.length % 2 === 1) {
    list.push(null); // BYE
  }

  const n = list.length;
  const totalRounds = n - 1;
  const matches = [];

  for (let round = 1; round <= totalRounds; round++) {
    let matchNum = 1;
    for (let i = 0; i < n / 2; i++) {
      const teamA = list[i];
      const teamB = list[n - 1 - i];
      if (teamA !== null && teamB !== null) {
        matches.push({
          round,
          match_number: matchNum++,
          team_a_id: teamA,
          team_b_id: teamB,
          status: 'scheduled',
        });
      }
    }
    // Rotate all except index 0
    const last = list.pop();
    list.splice(1, 0, last);
  }

  return matches;
}

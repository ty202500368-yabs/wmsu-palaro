/**
 * Pure bracket and fixture generators for Single Elimination and Round Robin tournaments.
 */

export function nextPowerOfTwo(n) {
  let p = 1;
  while (p < n) p *= 2;
  return p;
}

export function shuffleArray(items) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * Generates a single-elimination bracket tree.
 * Returns rounds as arrays of match descriptors with temporary keys and parent links.
 * BYEs are distributed one per slot (never BYE vs BYE) so non-power-of-two counts
 * like 18 teams (17 colleges + 1 ESU) yield 2 Round 1 play-in matches and 14 BYEs
 * feeding cleanly into a 16-team Round 2.
 */
export function buildSingleEliminationBracket(teamIds, { shuffle = false } = {}) {
  if (!Array.isArray(teamIds) || teamIds.length < 2) {
    throw new Error('At least 2 approved teams are required to generate a bracket');
  }

  const orderedTeams = shuffle ? shuffleArray(teamIds) : [...teamIds];
  const totalSlots = nextPowerOfTwo(orderedTeams.length);
  const totalRounds = Math.log2(totalSlots);
  const round1PairsCount = totalSlots / 2;
  const playInMatchCount = orderedTeams.length - round1PairsCount;

  // Spread the Round 1 play-in matches evenly across the Round 1 slots
  const playInSlotIndices = new Set();
  for (let k = 0; k < playInMatchCount; k += 1) {
    playInSlotIndices.add(Math.floor((k * round1PairsCount) / playInMatchCount));
  }

  const rounds = [];
  let matchCounter = 1;
  let teamCursor = 0;

  // Build Round 1
  const round1 = [];
  for (let slotIdx = 0; slotIdx < round1PairsCount; slotIdx += 1) {
    const isPlayIn = playInSlotIndices.has(slotIdx);
    const teamA = orderedTeams[teamCursor++] ?? null;
    const teamB = isPlayIn ? (orderedTeams[teamCursor++] ?? null) : null;
    const isBye = teamA === null || teamB === null;
    const autoWinner = isBye ? (teamA ?? teamB) : null;

    round1.push({
      tempKey: `R1-M${matchCounter}`,
      round: 1,
      match_number: matchCounter++,
      team_a_id: teamA,
      team_b_id: teamB,
      status: isBye && autoWinner ? 'completed' : 'scheduled',
      winner_id: autoWinner,
      nextKey: totalRounds > 1 ? `R2-M${Math.floor(slotIdx / 2) + 1}` : null,
      nextSlot: slotIdx % 2 === 0 ? 'A' : 'B',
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

export const FOUR_GROUP_NAMES = ['Group A', 'Group B', 'Group C', 'Group D'];

/**
 * Divides approved teams into 4 groups (Group A–D) with Round Robin group fixtures,
 * plus a linked 8-team Single Elimination knockout tree (Quarterfinals -> Semifinals -> Finals).
 * Top 2 teams from each group advance:
 *   QF1: Group A #1 vs Group B #2   |   QF2: Group C #1 vs Group D #2
 *   QF3: Group B #1 vs Group A #2   |   QF4: Group D #1 vs Group C #2
 */
export function buildFourGroupKnockout(teamIds, { shuffle = false } = {}) {
  if (!Array.isArray(teamIds) || teamIds.length < 8) {
    throw new Error('At least 8 approved teams are required to divide into 4 groups');
  }

  const ordered = shuffle ? shuffleArray(teamIds) : [...teamIds];
  const groups = FOUR_GROUP_NAMES.map((name) => ({ name, teamIds: [] }));
  for (let i = 0; i < ordered.length; i += 1) {
    groups[i % 4].teamIds.push(ordered[i]);
  }

  const groupMatches = [];
  for (const g of groups) {
    const rr = buildRoundRobinMatches(g.teamIds);
    for (const f of rr) {
      groupMatches.push({
        ...f,
        stage: 'group',
        group_name: g.name,
      });
    }
  }

  const qfPairs = [
    ['Group A #1', 'Group B #2'],
    ['Group C #1', 'Group D #2'],
    ['Group B #1', 'Group A #2'],
    ['Group D #1', 'Group C #2'],
  ];

  const knockoutMatches = [
    ...qfPairs.map(([slotA, slotB], idx) => ({
      tempKey: `R1-M${idx + 1}`,
      stage: 'knockout',
      round: 1,
      match_number: idx + 1,
      team_a_id: null,
      team_b_id: null,
      slot_a_label: slotA,
      slot_b_label: slotB,
      status: 'scheduled',
      winner_id: null,
      nextKey: `R2-M${Math.floor(idx / 2) + 1}`,
      nextSlot: idx % 2 === 0 ? 'A' : 'B',
    })),
    {
      tempKey: 'R2-M1',
      stage: 'knockout',
      round: 2,
      match_number: 1,
      team_a_id: null,
      team_b_id: null,
      slot_a_label: 'Winner QF1',
      slot_b_label: 'Winner QF2',
      status: 'scheduled',
      winner_id: null,
      nextKey: 'R3-M1',
      nextSlot: 'A',
    },
    {
      tempKey: 'R2-M2',
      stage: 'knockout',
      round: 2,
      match_number: 2,
      team_a_id: null,
      team_b_id: null,
      slot_a_label: 'Winner QF3',
      slot_b_label: 'Winner QF4',
      status: 'scheduled',
      winner_id: null,
      nextKey: 'R3-M1',
      nextSlot: 'B',
    },
    {
      tempKey: 'R3-M1',
      stage: 'knockout',
      round: 3,
      match_number: 1,
      team_a_id: null,
      team_b_id: null,
      slot_a_label: 'Winner SF1',
      slot_b_label: 'Winner SF2',
      status: 'scheduled',
      winner_id: null,
      nextKey: null,
      nextSlot: null,
    },
  ];

  return { groups, groupMatches, knockoutMatches };
}

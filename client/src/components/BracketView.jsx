import { useMemo, useState } from 'react';
import { Calendar, Check, Clock, Info, Layers, MapPin, Trophy } from 'lucide-react';
import StatusBadge from './StatusBadge';
import { EmptyState } from './LoadingState';
import Modal from './Modal';

const CARD_W = 240;
const CARD_H = 68;
const COL_GAP = 48;
const COL_PITCH = CARD_W + COL_GAP;
const SLOT_PITCH = 84;

function isAutoByeMatch(match) {
  return (
    match.status === 'completed' &&
    Boolean(match.winner_id) &&
    (!match.team_a_id || !match.team_b_id)
  );
}

function formatScore(match, score) {
  if (match.status === 'completed' || match.status === 'ongoing') {
    return score ?? 0;
  }
  return '–';
}

function formatSlotBadge(label) {
  if (!label) return 'TBD';
  const groupMatch = label.match(/^Group\s+([A-D])\s+#(\d+)/i);
  if (groupMatch) return `${groupMatch[1].toUpperCase()}${groupMatch[2]}`;
  const winnerMatch = label.match(/^Winner\s+([A-Z0-9]+)/i);
  if (winnerMatch) return winnerMatch[1].toUpperCase();
  return 'TBD';
}

function computeGroupStandings(groupMatches) {
  const table = new Map();

  const ensureTeam = (id, name, college) => {
    if (!id || table.has(id)) return;
    table.set(id, {
      team_id: id,
      team_name: name || 'Team',
      college_code: college || '',
      played: 0,
      wins: 0,
      draws: 0,
      losses: 0,
      points: 0,
      point_diff: 0,
      points_for: 0,
    });
  };

  for (const m of groupMatches) {
    ensureTeam(m.team_a_id, m.team_a_name, m.team_a_college);
    ensureTeam(m.team_b_id, m.team_b_name, m.team_b_college);
    if (m.status !== 'completed' || !m.team_a_id || !m.team_b_id) continue;

    const rowA = table.get(m.team_a_id);
    const rowB = table.get(m.team_b_id);
    const sA = Number(m.score_a ?? 0);
    const sB = Number(m.score_b ?? 0);

    rowA.played += 1;
    rowB.played += 1;
    rowA.points_for += sA;
    rowB.points_for += sB;

    if (m.winner_id === m.team_a_id || (!m.winner_id && sA > sB)) {
      rowA.wins += 1;
      rowA.points += 3;
      rowB.losses += 1;
    } else if (m.winner_id === m.team_b_id || (!m.winner_id && sB > sA)) {
      rowB.wins += 1;
      rowB.points += 3;
      rowA.losses += 1;
    } else {
      rowA.draws += 1;
      rowB.draws += 1;
      rowA.points += 1;
      rowB.points += 1;
    }

    rowA.point_diff += sA - sB;
    rowB.point_diff += sB - sA;
  }

  return Array.from(table.values()).sort((a, b) => {
    if (b.points !== a.points) return b.points - a.points;
    if (b.wins !== a.wins) return b.wins - a.wins;
    if (b.point_diff !== a.point_diff) return b.point_diff - a.point_diff;
    if (b.points_for !== a.points_for) return b.points_for - a.points_for;
    return a.team_name.localeCompare(b.team_name);
  });
}

export default function BracketView({ matches, onEditMatch }) {
  const [selectedMatch, setSelectedMatch] = useState(null);

  const {
    groupBuckets,
    knockoutRounds,
    totalKnockoutRounds,
    sportFormat,
    round1ByeCount,
    matchById,
    isTreeBracket,
    hasGroupStage,
  } = useMemo(() => {
    if (!matches || matches.length === 0) {
      return {
        groupBuckets: [],
        knockoutRounds: [],
        totalKnockoutRounds: 0,
        sportFormat: 'single_elimination',
        round1ByeCount: 0,
        matchById: new Map(),
        isTreeBracket: false,
        hasGroupStage: false,
      };
    }

    const byId = new Map();
    const gMap = new Map();
    const kMap = new Map();

    for (const m of matches) {
      byId.set(m.id, m);
      if (m.stage === 'group' || m.group_name) {
        const gKey = m.group_name || 'Group A';
        if (!gMap.has(gKey)) gMap.set(gKey, []);
        gMap.get(gKey).push(m);
      } else {
        if (!kMap.has(m.round)) kMap.set(m.round, []);
        kMap.get(m.round).push(m);
      }
    }

    const buckets = Array.from(gMap.entries())
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([name, list]) => {
        const sorted = [...list].sort(
          (a, b) => (a.round || 0) - (b.round || 0) || (a.match_number || 0) - (b.match_number || 0)
        );
        return {
          name,
          matches: sorted,
          standings: computeGroupStandings(sorted),
          completedCount: sorted.filter((m) => m.status === 'completed').length,
        };
      });

    const sortedKnockout = Array.from(kMap.entries())
      .sort((a, b) => a[0] - b[0])
      .map(([roundNum, list]) => [
        roundNum,
        [...list].sort((a, b) => (a.match_number || 0) - (b.match_number || 0)),
      ]);

    const format = matches[0]?.sport_format || 'single_elimination';
    const koList = matches.filter((m) => m.stage !== 'group' && !m.group_name);
    const round1Matches = sortedKnockout[0]?.[0] === 1 ? sortedKnockout[0][1] : [];
    const byeCount = round1Matches.filter(isAutoByeMatch).length;
    const hasLinks = koList.some((m) => m.next_match_id !== null);

    return {
      groupBuckets: buckets,
      knockoutRounds: sortedKnockout,
      totalKnockoutRounds: sortedKnockout.length,
      sportFormat: format,
      round1ByeCount: byeCount,
      matchById: byId,
      isTreeBracket: (buckets.length > 0 || format !== 'round_robin') && (sortedKnockout.length === 1 || hasLinks),
      hasGroupStage: buckets.length > 0,
    };
  }, [matches]);

  if (!matches || matches.length === 0) {
    return (
      <EmptyState
        icon={Trophy}
        title="No bracket matches yet"
        description="Tournament fixtures have not been generated for this event yet. Check back once registration closes."
      />
    );
  }

  function knockoutRoundLabel(r) {
    if (!hasGroupStage && sportFormat === 'round_robin') return `Round ${r}`;
    if (r === totalKnockoutRounds && totalKnockoutRounds > 1) return 'Finals';
    if (r === totalKnockoutRounds - 1 && totalKnockoutRounds > 2) return 'Semifinals';
    if (r === totalKnockoutRounds - 2 && totalKnockoutRounds > 3) return 'Quarterfinals';
    if (hasGroupStage && r === 1 && totalKnockoutRounds === 3) return 'Quarterfinals';
    if (r === totalKnockoutRounds - 3 && totalKnockoutRounds > 4) return 'Round of 16';
    if (r === 1 && totalKnockoutRounds === 5) return 'Round 1 (Play-In)';
    return `Round ${r}`;
  }

  function matchContextLabel(m) {
    if (m.stage === 'group' || m.group_name) {
      return `${m.group_name || 'Group Stage'} · Round ${m.round} · Match #${m.match_number}`;
    }
    return `${knockoutRoundLabel(m.round)} · Match #${m.match_number}`;
  }

  function renderMatchCard(m, className = '', sizedForTree = true) {
    const aWon = Boolean(m.winner_id && m.winner_id === m.team_a_id);
    const bWon = Boolean(m.winner_id && m.winner_id === m.team_b_id);
    const aLost = Boolean(m.winner_id && m.team_a_id && m.winner_id !== m.team_a_id);
    const bLost = Boolean(m.winner_id && m.team_b_id && m.winner_id !== m.team_b_id);
    const isLive = m.status === 'ongoing';

    const aFallback = m.slot_a_label || 'TBD';
    const bFallback = m.slot_b_label || 'TBD';

    return (
      <button
        type="button"
        onClick={() => setSelectedMatch(m)}
        aria-label={`${matchContextLabel(m)}: ${m.team_a_name || aFallback} vs ${m.team_b_name || bFallback}. Click for details.`}
        style={sizedForTree ? { width: CARD_W, height: CARD_H } : undefined}
        className={`group text-left bg-white dark:bg-[#1e232d] rounded-lg border transition shadow-xs hover:shadow-md focus:outline-none focus-visible:ring-2 focus-visible:ring-crimson-800 overflow-hidden ${
          isLive
            ? 'border-amber-400 dark:border-amber-500/70'
            : 'border-stone-200 dark:border-slate-700 hover:border-crimson-700 dark:hover:border-crimson-500'
        } ${className}`}
      >
        <div className="divide-y divide-stone-100 dark:divide-slate-700/80 h-full flex flex-col justify-between">
          {/* Team A Row */}
          <div
            className={`flex items-center justify-between gap-2 px-2.5 h-[33px] text-xs ${
              aWon
                ? 'bg-emerald-50/75 dark:bg-emerald-950/35 font-semibold text-slate-900 dark:text-white'
                : aLost
                  ? 'text-slate-400 dark:text-slate-400'
                  : 'text-slate-800 dark:text-slate-100 font-medium'
            }`}
          >
            <div className="flex items-center gap-2 min-w-0">
              <span
                className={`shrink-0 min-w-[38px] text-center px-1 py-0.5 rounded text-[10px] font-mono font-bold uppercase ${
                  aWon
                    ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/60 dark:text-emerald-200'
                    : 'bg-stone-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                {m.team_a_college || formatSlotBadge(m.slot_a_label)}
              </span>
              <span className={`truncate ${!m.team_a_name ? 'italic text-slate-400 font-normal' : ''}`}>
                {m.team_a_name || aFallback}
              </span>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              {aWon && <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />}
              <span
                className={`font-mono tabular-nums text-xs min-w-[18px] text-right ${
                  aWon ? 'font-bold text-slate-900 dark:text-white' : 'font-semibold'
                }`}
              >
                {formatScore(m, m.score_a)}
              </span>
            </div>
          </div>

          {/* Team B Row */}
          <div
            className={`flex items-center justify-between gap-2 px-2.5 h-[33px] text-xs ${
              bWon
                ? 'bg-emerald-50/75 dark:bg-emerald-950/35 font-semibold text-slate-900 dark:text-white'
                : bLost
                  ? 'text-slate-400 dark:text-slate-400'
                  : 'text-slate-800 dark:text-slate-100 font-medium'
            }`}
          >
            <div className="flex items-center gap-2 min-w-0">
              <span
                className={`shrink-0 min-w-[38px] text-center px-1 py-0.5 rounded text-[10px] font-mono font-bold uppercase ${
                  bWon
                    ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/60 dark:text-emerald-200'
                    : 'bg-stone-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                {m.team_b_college || formatSlotBadge(m.slot_b_label)}
              </span>
              <span className={`truncate ${!m.team_b_name ? 'italic text-slate-400 font-normal' : ''}`}>
                {m.team_b_name || bFallback}
              </span>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              {bWon && <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />}
              <span
                className={`font-mono tabular-nums text-xs min-w-[18px] text-right ${
                  bWon ? 'font-bold text-slate-900 dark:text-white' : 'font-semibold'
                }`}
              >
                {formatScore(m, m.score_b)}
              </span>
            </div>
          </div>
        </div>
      </button>
    );
  }

  const nextMatch = selectedMatch?.next_match_id ? matchById.get(selectedMatch.next_match_id) : null;

  function renderGroupStageSection() {
    if (groupBuckets.length === 0) return null;

    return (
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Layers className="w-4 h-4 text-crimson-700" />
            <h2 className="text-sm font-bold uppercase tracking-[0.1em] text-slate-800">
              Group Stage ({groupBuckets.length} Groups)
            </h2>
          </div>
          <span className="text-xs text-slate-500">
            Top 2 teams per group advance automatically to the Quarterfinals bracket below.
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
          {groupBuckets.map((group) => (
            <div
              key={group.name}
              className="bg-white rounded-xl border border-stone-200 overflow-hidden flex flex-col"
            >
              <div className="px-3.5 py-2.5 bg-stone-50 border-b border-stone-200 flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-800">
                  {group.name}
                </span>
                <span className="text-[11px] font-mono text-slate-500">
                  {group.completedCount}/{group.matches.length} played
                </span>
              </div>

              {/* Mini Group Standings */}
              <div className="px-3 py-2 border-b border-stone-100">
                <table className="w-full text-[11px]">
                  <thead>
                    <tr className="text-slate-400 uppercase">
                      <th className="text-left font-semibold pb-1">#</th>
                      <th className="text-left font-semibold pb-1">Team</th>
                      <th className="text-right font-semibold pb-1">W-L</th>
                      <th className="text-right font-semibold pb-1">Pts</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100">
                    {group.standings.map((row, idx) => (
                      <tr key={row.team_id} className={idx < 2 ? 'font-semibold text-slate-900' : 'text-slate-600'}>
                        <td className="py-1 pr-1.5 font-mono">
                          <span
                            className={`inline-block w-4 text-center rounded ${
                              idx < 2 ? 'bg-emerald-100 text-emerald-800' : ''
                            }`}
                          >
                            {idx + 1}
                          </span>
                        </td>
                        <td className="py-1 pr-2 truncate max-w-[130px]" title={row.team_name}>
                          {row.college_code || row.team_name}
                        </td>
                        <td className="py-1 text-right font-mono tabular-nums">
                          {row.wins}-{row.losses}
                        </td>
                        <td className="py-1 pl-2 text-right font-mono tabular-nums font-bold">
                          {row.points}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Group Matches */}
              <div className="p-2.5 space-y-2 bg-stone-50/40 flex-1">
                {group.matches.map((m) => (
                  <div key={m.id}>{renderMatchCard(m, 'w-full h-[68px]', false)}</div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>
    );
  }

  function renderTreeBracket() {
    if (knockoutRounds.length === 0) return null;

    const visibleRounds = knockoutRounds.map(([roundNum, roundMatches], rIdx) => {
      const filtered = roundNum === 1 ? roundMatches.filter((m) => !isAutoByeMatch(m)) : roundMatches;
      return { roundNum, rIdx, matches: filtered };
    });

    const leafSlotCount = Math.max(1, 2 ** (totalKnockoutRounds - 1));
    const treeHeight = leafSlotCount * SLOT_PITCH;
    const treeWidth = totalKnockoutRounds * CARD_W + Math.max(0, totalKnockoutRounds - 1) * COL_GAP;

    const getCenterY = (rIdx, matchNumber) => {
      const slotIndex = Math.max(0, (matchNumber || 1) - 1);
      return (slotIndex + 0.5) * SLOT_PITCH * 2 ** rIdx;
    };

    const connectorPaths = [];
    for (const { rIdx, matches: rMatches } of visibleRounds) {
      if (rIdx >= totalKnockoutRounds - 1) continue;
      for (const m of rMatches) {
        if (!m.next_match_id) continue;
        const target = matchById.get(m.next_match_id);
        if (!target) continue;
        const x1 = rIdx * COL_PITCH + CARD_W;
        const y1 = getCenterY(rIdx, m.match_number);
        const x2 = (rIdx + 1) * COL_PITCH;
        const y2 = getCenterY(rIdx + 1, target.match_number);
        const midX = x1 + COL_GAP / 2;
        connectorPaths.push({
          id: `${m.id}-${target.id}`,
          d: `M ${x1} ${y1} H ${midX} V ${y2} H ${x2}`,
          highlighted: Boolean(m.winner_id),
        });
      }
    }

    return (
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
          <div className="flex items-center gap-2">
            {hasGroupStage && (
              <span className="text-sm font-bold uppercase tracking-[0.1em] text-slate-800 mr-2 inline-flex items-center gap-1.5">
                <Trophy className="w-4 h-4 text-crimson-700" /> Knockout Bracket
              </span>
            )}
            <span className="inline-flex items-center gap-1.5">
              <Info className="w-3.5 h-3.5 text-crimson-700 shrink-0" />
              Click any matchup card to view venue, schedule, and progression details.
            </span>
          </div>
          {round1ByeCount > 0 && (
            <span className="px-2.5 py-1 rounded-full bg-stone-100 text-slate-600 font-medium">
              {round1ByeCount} Round 1 {round1ByeCount === 1 ? 'BYE' : 'BYEs'} advanced directly to {knockoutRoundLabel(2)}
            </span>
          )}
        </div>

        <div className="overflow-x-auto pb-4 rounded-xl border border-stone-200 bg-stone-50/70 dark:bg-[#12151c] p-5">
          <div style={{ width: treeWidth }} className="min-w-max">
            <div className="flex mb-4" style={{ gap: COL_GAP }}>
              {visibleRounds.map(({ roundNum, matches: rMatches }) => (
                <div
                  key={`header-${roundNum}`}
                  style={{ width: CARD_W }}
                  className="flex items-center justify-between pb-2 border-b border-stone-200"
                >
                  <h3 className="text-[11px] font-bold uppercase tracking-[0.12em] text-slate-700">
                    {knockoutRoundLabel(roundNum)}
                  </h3>
                  <span className="text-[11px] font-mono text-slate-500">
                    {rMatches.length} {rMatches.length === 1 ? 'match' : 'matches'}
                  </span>
                </div>
              ))}
            </div>

            <div className="relative" style={{ width: treeWidth, height: treeHeight }}>
              <svg
                width={treeWidth}
                height={treeHeight}
                className="absolute inset-0 pointer-events-none"
                aria-hidden="true"
              >
                {connectorPaths.map((line) => (
                  <path
                    key={line.id}
                    d={line.d}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    strokeLinejoin="round"
                    className={
                      line.highlighted
                        ? 'text-slate-400 dark:text-slate-500'
                        : 'text-stone-300 dark:text-slate-700'
                    }
                  />
                ))}
              </svg>

              {visibleRounds.map(({ rIdx, matches: rMatches }) =>
                rMatches.map((m) => {
                  const top = getCenterY(rIdx, m.match_number) - CARD_H / 2;
                  const left = rIdx * COL_PITCH;
                  return (
                    <div
                      key={m.id}
                      style={{ position: 'absolute', top, left, width: CARD_W, height: CARD_H }}
                    >
                      {renderMatchCard(m, '', true)}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </section>
    );
  }

  function renderRoundRobinColumns() {
    return (
      <div className="space-y-3">
        <div className="text-xs text-slate-500 inline-flex items-center gap-1.5">
          <Info className="w-3.5 h-3.5 text-crimson-700 shrink-0" />
          Click any matchup card to view venue and schedule details.
        </div>

        <div className="overflow-x-auto pb-4">
          <div className="flex gap-5 min-w-max">
            {knockoutRounds.map(([roundNum, roundMatches]) => (
              <div key={roundNum} className="w-64 flex flex-col gap-3">
                <div className="flex items-center justify-between px-1 pb-2 border-b border-stone-200">
                  <h3 className="text-xs font-bold uppercase tracking-[0.12em] text-slate-700">
                    {knockoutRoundLabel(roundNum)}
                  </h3>
                  <span className="text-[11px] font-mono text-slate-500">
                    {roundMatches.length} {roundMatches.length === 1 ? 'match' : 'matches'}
                  </span>
                </div>
                <div className="flex flex-col gap-2.5">
                  {roundMatches.map((m) => (
                    <div key={m.id}>{renderMatchCard(m, 'w-full h-[68px]', false)}</div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {renderGroupStageSection()}
      {isTreeBracket ? renderTreeBracket() : renderRoundRobinColumns()}

      <Modal
        open={Boolean(selectedMatch)}
        onClose={() => setSelectedMatch(null)}
        eyebrow={
          selectedMatch
            ? `${selectedMatch.sport_name || 'Match'} · ${matchContextLabel(selectedMatch)}`
            : ''
        }
        title={
          selectedMatch
            ? `${selectedMatch.team_a_name || selectedMatch.slot_a_label || 'TBD'} vs ${selectedMatch.team_b_name || selectedMatch.slot_b_label || 'TBD'}`
            : ''
        }
        maxWidth="max-w-md"
      >
        {selectedMatch && (
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <StatusBadge status={selectedMatch.status} />
              {selectedMatch.winner_name && (
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-full">
                  <Trophy className="w-3.5 h-3.5" /> Winner: {selectedMatch.winner_name}
                </span>
              )}
            </div>

            <div className="divide-y divide-stone-100 border border-stone-200 rounded-xl overflow-hidden">
              {[
                {
                  name: selectedMatch.team_a_name,
                  fallback: selectedMatch.slot_a_label || 'TBD',
                  college: selectedMatch.team_a_college,
                  score: selectedMatch.score_a,
                  won: Boolean(selectedMatch.winner_id && selectedMatch.winner_id === selectedMatch.team_a_id),
                },
                {
                  name: selectedMatch.team_b_name,
                  fallback: selectedMatch.slot_b_label || 'TBD',
                  college: selectedMatch.team_b_college,
                  score: selectedMatch.score_b,
                  won: Boolean(selectedMatch.winner_id && selectedMatch.winner_id === selectedMatch.team_b_id),
                },
              ].map((side, idx) => (
                <div
                  key={idx}
                  className={`flex items-center justify-between px-4 py-3 ${
                    side.won ? 'bg-emerald-50/75 font-semibold' : ''
                  }`}
                >
                  <div className="min-w-0 pr-3">
                    <div className="text-sm text-slate-900 truncate">
                      {side.name || <span className="italic text-slate-400 font-normal">{side.fallback}</span>}
                    </div>
                    {side.college && (
                      <div className="text-[11px] font-mono text-slate-500">{side.college}</div>
                    )}
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {side.won && <Check className="w-4 h-4 text-emerald-600" aria-hidden="true" />}
                    <span className="font-mono tabular-nums text-lg font-bold text-slate-900">
                      {formatScore(selectedMatch, side.score)}
                    </span>
                  </div>
                </div>
              ))}
            </div>

            <div className="rounded-xl bg-stone-50 border border-stone-200 p-3.5 space-y-2 text-xs text-slate-600">
              <div className="flex items-center gap-2">
                <MapPin className="w-4 h-4 text-crimson-700 shrink-0" />
                <span className="font-medium text-slate-800">
                  {selectedMatch.venue || 'Venue TBA'}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <Calendar className="w-4 h-4 text-crimson-700 shrink-0" />
                <span>
                  {selectedMatch.scheduled_at
                    ? new Date(selectedMatch.scheduled_at).toLocaleString('en-US', {
                        weekday: 'short',
                        month: 'short',
                        day: 'numeric',
                        year: 'numeric',
                        hour: 'numeric',
                        minute: '2-digit',
                      })
                    : 'Schedule TBA'}
                </span>
              </div>
              {nextMatch && (
                <div className="flex items-center gap-2 pt-1 border-t border-stone-200 text-slate-500">
                  <Clock className="w-4 h-4 text-slate-400 shrink-0" />
                  <span>
                    Winner advances to <strong>{knockoutRoundLabel(nextMatch.round)}</strong> · Match #{nextMatch.match_number}
                  </span>
                </div>
              )}
            </div>

            {onEditMatch && (
              <div className="flex justify-end pt-1">
                <button
                  type="button"
                  onClick={() => {
                    const m = selectedMatch;
                    setSelectedMatch(null);
                    onEditMatch(m);
                  }}
                  className="px-4 py-2 rounded-lg bg-crimson-800 text-white text-xs font-semibold hover:bg-crimson-700 transition"
                >
                  Schedule / Score Match
                </button>
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}

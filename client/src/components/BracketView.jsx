import StatusBadge from './StatusBadge';

export default function BracketView({ matches }) {
  if (!matches || matches.length === 0) {
    return (
      <div className="bg-white rounded-xl border border-slate-200 p-8 text-center text-slate-500">
        No bracket matches generated for this sport yet.
      </div>
    );
  }

  const roundsMap = new Map();
  for (const m of matches) {
    if (!roundsMap.has(m.round)) roundsMap.set(m.round, []);
    roundsMap.get(m.round).push(m);
  }
  const rounds = Array.from(roundsMap.entries()).sort((a, b) => a[0] - b[0]);
  const totalRounds = rounds.length;

  function roundLabel(r) {
    if (r === totalRounds && totalRounds > 1) return 'Finals';
    if (r === totalRounds - 1 && totalRounds > 2) return 'Semifinals';
    return `Round ${r}`;
  }

  return (
    <div className="overflow-x-auto pb-4">
      <div className="flex gap-6 min-w-max">
        {rounds.map(([roundNum, roundMatches]) => (
          <div key={roundNum} className="w-72 flex flex-col gap-4">
            <h3 className="text-sm font-bold uppercase tracking-wider text-slate-500 px-1">
              {roundLabel(roundNum)}
            </h3>
            <div className="flex flex-col justify-around gap-4 flex-1">
              {roundMatches.map((m) => (
                <div
                  key={m.id}
                  className="bg-white rounded-xl border border-slate-200 shadow-xs p-3 space-y-2"
                >
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span>Match #{m.match_number}</span>
                    <StatusBadge status={m.status} />
                  </div>
                  <div className="divide-y divide-slate-100 border border-slate-100 rounded-lg overflow-hidden">
                    <div
                      className={`flex items-center justify-between px-3 py-2 text-sm ${
                        m.winner_id && m.winner_id === m.team_a_id ? 'bg-emerald-50 font-semibold' : ''
                      }`}
                    >
                      <span className="truncate">
                        {m.team_a_name ? `${m.team_a_name} (${m.team_a_college})` : 'TBD / BYE'}
                      </span>
                      <span className="font-mono font-bold ml-2">{m.score_a ?? 0}</span>
                    </div>
                    <div
                      className={`flex items-center justify-between px-3 py-2 text-sm ${
                        m.winner_id && m.winner_id === m.team_b_id ? 'bg-emerald-50 font-semibold' : ''
                      }`}
                    >
                      <span className="truncate">
                        {m.team_b_name ? `${m.team_b_name} (${m.team_b_college})` : 'TBD / BYE'}
                      </span>
                      <span className="font-mono font-bold ml-2">{m.score_b ?? 0}</span>
                    </div>
                  </div>
                  {(m.venue || m.scheduled_at) && (
                    <div className="text-xs text-slate-500 flex justify-between">
                      <span>{m.venue || 'TBA'}</span>
                      <span>{m.scheduled_at ? new Date(m.scheduled_at).toLocaleString() : ''}</span>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

import { Trophy, MapPin, Clock } from 'lucide-react';
import StatusBadge from './StatusBadge';
import { EmptyState } from './LoadingState';

export default function BracketView({ matches }) {
  if (!matches || matches.length === 0) {
    return (
      <EmptyState
        icon={Trophy}
        title="No bracket matches yet"
        description="Tournament fixtures have not been generated for this event yet. Check back once registration closes."
      />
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
    if (r === totalRounds - 2 && totalRounds > 3) return 'Quarterfinals';
    return `Round ${r}`;
  }

  return (
    <div className="overflow-x-auto pb-4">
      <div className="flex gap-6 min-w-max">
        {rounds.map(([roundNum, roundMatches]) => (
          <div key={roundNum} className="w-80 flex flex-col gap-3.5">
            <div className="flex items-center justify-between px-1 pb-2 border-b border-stone-200">
              <h3 className="text-xs font-bold uppercase tracking-[0.12em] text-slate-700">
                {roundLabel(roundNum)}
              </h3>
              <span className="text-[11px] font-mono text-slate-500">
                {roundMatches.length} {roundMatches.length === 1 ? 'match' : 'matches'}
              </span>
            </div>
            <div className="flex flex-col justify-around gap-4 flex-1">
              {roundMatches.map((m) => {
                const aWon = Boolean(m.winner_id && m.winner_id === m.team_a_id);
                const bWon = Boolean(m.winner_id && m.winner_id === m.team_b_id);
                return (
                  <div
                    key={m.id}
                    className="bg-white rounded-xl border border-stone-200 p-3.5 space-y-2.5"
                  >
                    <div className="flex items-center justify-between text-xs text-slate-500">
                      <span className="font-mono font-medium">Match #{m.match_number}</span>
                      <StatusBadge status={m.status} />
                    </div>
                    <div className="divide-y divide-stone-100 border border-stone-200 rounded-lg overflow-hidden">
                      <div
                        className={`flex items-center justify-between px-3 py-2 text-sm ${
                          aWon ? 'bg-emerald-50/80 font-semibold text-slate-900' : 'text-slate-800'
                        }`}
                      >
                        <span className="truncate pr-2">
                          {m.team_a_name ? (
                            <>
                              <span>{m.team_a_name}</span>
                              {m.team_a_college && (
                                <span className="text-xs text-slate-500 ml-1.5">({m.team_a_college})</span>
                              )}
                            </>
                          ) : (
                            <span className="text-slate-400">TBD / BYE</span>
                          )}
                        </span>
                        <span className={`font-mono tabular-nums font-bold px-1.5 py-0.5 rounded text-xs ${aWon ? 'bg-emerald-100 text-emerald-800' : 'text-slate-700'}`}>
                          {m.score_a ?? 0}
                        </span>
                      </div>
                      <div
                        className={`flex items-center justify-between px-3 py-2 text-sm ${
                          bWon ? 'bg-emerald-50/80 font-semibold text-slate-900' : 'text-slate-800'
                        }`}
                      >
                        <span className="truncate pr-2">
                          {m.team_b_name ? (
                            <>
                              <span>{m.team_b_name}</span>
                              {m.team_b_college && (
                                <span className="text-xs text-slate-500 ml-1.5">({m.team_b_college})</span>
                              )}
                            </>
                          ) : (
                            <span className="text-slate-400">TBD / BYE</span>
                          )}
                        </span>
                        <span className={`font-mono tabular-nums font-bold px-1.5 py-0.5 rounded text-xs ${bWon ? 'bg-emerald-100 text-emerald-800' : 'text-slate-700'}`}>
                          {m.score_b ?? 0}
                        </span>
                      </div>
                    </div>
                    {(m.venue || m.scheduled_at) && (
                      <div className="text-[11px] text-slate-500 flex items-center justify-between gap-2 pt-0.5">
                        <span className="inline-flex items-center gap-1 truncate">
                          <MapPin className="w-3 h-3 shrink-0 text-slate-400" />
                          {m.venue || 'Venue TBA'}
                        </span>
                        {m.scheduled_at && (
                          <span className="inline-flex items-center gap-1 shrink-0">
                            <Clock className="w-3 h-3 text-slate-400" />
                            {new Date(m.scheduled_at).toLocaleDateString('en-US', {
                              month: 'short',
                              day: 'numeric',
                            })}
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

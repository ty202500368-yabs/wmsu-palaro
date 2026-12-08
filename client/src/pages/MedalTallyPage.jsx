import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Award, Medal, Search } from 'lucide-react';
import { api } from '../api/client';
import PageHeader from '../components/PageHeader';
import MedalIcon from '../components/MedalIcon';
import { EmptyState, SkeletonGrid } from '../components/LoadingState';

export default function MedalTallyPage() {
  const [colleges, setColleges] = useState([]);
  const [medals, setMedals] = useState([]);
  const [q, setQ] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      api.get('/standings/overview/colleges'),
      api.get('/standings/medals/details'),
    ])
      .then(([cRes, mRes]) => {
        setColleges(cRes.colleges || []);
        setMedals(mRes.medals || []);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const topThree = colleges.slice(0, 3);
  const filteredColleges = colleges.filter((c) => {
    if (!q.trim()) return true;
    const term = q.toLowerCase();
    return (
      c.code.toLowerCase().includes(term) ||
      c.name.toLowerCase().includes(term) ||
      (c.moniker && c.moniker.toLowerCase().includes(term))
    );
  });

  const medalBadge = (type) => {
    if (type === 'gold') return 'bg-amber-50 text-amber-800 border-amber-300';
    if (type === 'silver') return 'bg-stone-100 text-slate-700 border-stone-300';
    return 'bg-orange-50 text-orange-800 border-orange-300';
  };

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Official Palaro Standings"
        title="WMSU Palaro Medal Tally"
        description="Live Gold, Silver, and Bronze medal counts across all 17 Colleges and the External Studies Unit."
        actions={
          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" aria-hidden="true" />
            <input
              aria-label="Search college or moniker"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search college or moniker..."
              className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-stone-300 bg-stone-50/50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-crimson-800/20 focus:border-crimson-800"
            />
          </div>
        }
      />

      {loading ? (
        <SkeletonGrid count={3} columns="grid-cols-1 md:grid-cols-3" />
      ) : (
        <>
          {/* Top 3 Leading Colleges Podium */}
          {topThree.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {topThree.map((c, idx) => {
                const topAccent =
                  idx === 0
                    ? 'border-t-4 border-t-amber-500'
                    : idx === 1
                      ? 'border-t-4 border-t-slate-400'
                      : 'border-t-4 border-t-orange-500';
                const rankLabel = idx === 0 ? '1st Place · Leading' : idx === 1 ? '2nd Place' : '3rd Place';
                return (
                  <Link
                    key={c.id}
                    to={`/teams?college_id=${c.id}`}
                    className={`bg-white rounded-xl border border-stone-200 p-5 space-y-3 hover:border-crimson-800/40 transition ${topAccent}`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-crimson-800">
                        {rankLabel}
                      </span>
                      <Award
                        className={`w-5 h-5 ${
                          idx === 0 ? 'text-amber-500' : idx === 1 ? 'text-slate-400' : 'text-orange-500'
                        }`}
                      />
                    </div>
                    <div>
                      <div className="font-serif text-xl font-bold text-slate-900">
                        {c.code}{c.moniker ? ` ${c.moniker}` : ''}
                      </div>
                      <div className="text-xs text-slate-500 truncate mt-0.5">{c.name}</div>
                    </div>
                    <div className="grid grid-cols-3 gap-2 pt-3 border-t border-stone-100 text-center font-mono tabular-nums">
                      <div className="bg-amber-50 border border-amber-200/70 rounded-lg py-2">
                        <div className="text-lg font-bold text-amber-800">{c.gold_count}</div>
                        <div className="font-sans text-[10px] font-bold uppercase tracking-wider text-amber-700 inline-flex items-center justify-center gap-1">
                          <MedalIcon variant="gold" className="w-3.5 h-3.5" /> Gold
                        </div>
                      </div>
                      <div className="bg-stone-100 border border-stone-200 rounded-lg py-2">
                        <div className="text-lg font-bold text-slate-800">{c.silver_count}</div>
                        <div className="font-sans text-[10px] font-bold uppercase tracking-wider text-slate-600 inline-flex items-center justify-center gap-1">
                          <MedalIcon variant="silver" className="w-3.5 h-3.5" /> Silver
                        </div>
                      </div>
                      <div className="bg-orange-50 border border-orange-200/70 rounded-lg py-2">
                        <div className="text-lg font-bold text-orange-800">{c.bronze_count}</div>
                        <div className="font-sans text-[10px] font-bold uppercase tracking-wider text-orange-700 inline-flex items-center justify-center gap-1">
                          <MedalIcon variant="bronze" className="w-3.5 h-3.5" /> Bronze
                        </div>
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}

          {/* Full Medal Tally Table */}
          <div className="bg-white rounded-xl border border-stone-200 overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-900 text-white text-[11px] font-bold uppercase tracking-wider">
                <tr>
                  <th className="px-4 py-3 w-14">Rank</th>
                  <th className="px-4 py-3">College / Contingent</th>
                  <th className="px-4 py-3 text-center text-amber-300">
                    <span className="inline-flex items-center justify-center gap-1.5">
                      <MedalIcon variant="gold" className="w-4 h-4" />
                      <span className="hidden sm:inline">Gold</span>
                    </span>
                  </th>
                  <th className="px-4 py-3 text-center text-slate-300">
                    <span className="inline-flex items-center justify-center gap-1.5">
                      <MedalIcon variant="silver" className="w-4 h-4" />
                      <span className="hidden sm:inline">Silver</span>
                    </span>
                  </th>
                  <th className="px-4 py-3 text-center text-orange-300">
                    <span className="inline-flex items-center justify-center gap-1.5">
                      <MedalIcon variant="bronze" className="w-4 h-4" />
                      <span className="hidden sm:inline">Bronze</span>
                    </span>
                  </th>
                  <th className="px-4 py-3 text-center">Total</th>
                  <th className="px-4 py-3 text-center">Wins</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {filteredColleges.map((c, idx) => (
                  <tr key={c.id} className="hover:bg-stone-50/70 transition-colors">
                    <td className="px-4 py-3 font-mono tabular-nums font-bold text-slate-500">{idx + 1}</td>
                    <td className="px-4 py-3">
                      <Link to={`/teams?college_id=${c.id}`} className="font-semibold text-slate-900 hover:text-crimson-800 transition">
                        {c.code}{c.moniker ? ` ${c.moniker}` : ''}
                      </Link>
                      <div className="text-xs text-slate-500">{c.name}</div>
                    </td>
                    <td className="px-4 py-3 text-center font-mono tabular-nums font-bold text-amber-700">{c.gold_count}</td>
                    <td className="px-4 py-3 text-center font-mono tabular-nums font-bold text-slate-600">{c.silver_count}</td>
                    <td className="px-4 py-3 text-center font-mono tabular-nums font-bold text-orange-700">{c.bronze_count}</td>
                    <td className="px-4 py-3 text-center font-mono tabular-nums font-bold text-crimson-800">{c.total_medals}</td>
                    <td className="px-4 py-3 text-center font-mono tabular-nums text-slate-600 font-medium">{c.total_wins}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Medal Breakdown by Sport */}
          <div className="space-y-4">
            <h2 className="font-serif text-xl font-bold text-slate-900 flex items-center gap-2">
              <Medal className="w-5 h-5 text-crimson-800" /> Awarded Medals by Sport
            </h2>
            {medals.length === 0 ? (
              <EmptyState
                icon={Medal}
                title="No medals awarded yet"
                description="Official event medal awards will appear here as championship finals conclude."
              />
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {medals.map((m) => (
                  <div key={m.id} className="bg-white rounded-xl border border-stone-200 p-4 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-[11px] font-bold uppercase tracking-wider text-crimson-800">{m.sport_name}</div>
                      <div className="font-semibold text-slate-900 truncate">
                        {m.college_code}{m.college_moniker ? ` ${m.college_moniker}` : ''}
                      </div>
                      {m.notes && <div className="text-xs text-slate-500 truncate">{m.notes}</div>}
                    </div>
                    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-bold uppercase border shrink-0 ${medalBadge(m.medal)}`}>
                      <MedalIcon variant={m.medal} className="w-3.5 h-3.5" />
                      {m.medal}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}

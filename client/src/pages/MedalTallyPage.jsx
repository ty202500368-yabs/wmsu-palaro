import { useEffect, useState } from 'react';
import { Award, Medal, Search, Trophy } from 'lucide-react';
import { api } from '../api/client';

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
    if (type === 'gold') return 'bg-amber-100 text-amber-800 border-amber-300';
    if (type === 'silver') return 'bg-slate-200 text-slate-800 border-slate-300';
    return 'bg-orange-100 text-orange-800 border-orange-300';
  };

  return (
    <div className="space-y-8">
      <div className="bg-gradient-to-r from-crimson-900 via-crimson-800 to-crimson-700 text-white rounded-2xl p-6 sm:p-8 shadow-md flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-amber-300">
            <Trophy className="w-4 h-4" /> Official Palaro Standings
          </div>
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight">WMSU Palaro Medal Tally</h1>
          <p className="text-sm text-white/80">
            Live Gold, Silver, and Bronze medal counts across all 17 Colleges and the External Studies Unit.
          </p>
        </div>
        <div className="relative sm:w-64">
          <Search className="w-4 h-4 text-white/60 absolute left-3 top-3" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search college or moniker..."
            className="w-full pl-9 pr-3 py-2 text-sm rounded-xl bg-white/15 border border-white/25 text-white placeholder:text-white/60 focus:outline-none focus:bg-white/20"
          />
        </div>
      </div>

      {loading ? (
        <div className="text-center py-12 text-slate-500">Loading medal tally...</div>
      ) : (
        <>
          {/* Top 3 Leading Colleges Podium */}
          {topThree.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {topThree.map((c, idx) => {
                const styles =
                  idx === 0
                    ? 'border-amber-400 bg-gradient-to-b from-amber-50/80 to-white'
                    : idx === 1
                      ? 'border-slate-300 bg-gradient-to-b from-slate-50 to-white'
                      : 'border-orange-300 bg-gradient-to-b from-orange-50/70 to-white';
                const rankLabel = idx === 0 ? '1st Place · Leading' : idx === 1 ? '2nd Place' : '3rd Place';
                return (
                  <div key={c.id} className={`rounded-2xl border-2 p-5 shadow-xs space-y-3 ${styles}`}>
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-extrabold uppercase tracking-wider text-crimson-800">{rankLabel}</span>
                      <Award className={`w-5 h-5 ${idx === 0 ? 'text-amber-500' : idx === 1 ? 'text-slate-400' : 'text-orange-500'}`} />
                    </div>
                    <div>
                      <div className="text-xl font-black text-slate-900">
                        {c.code}{c.moniker ? ` ${c.moniker}` : ''}
                      </div>
                      <div className="text-xs text-slate-500 truncate">{c.name}</div>
                    </div>
                    <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-200/70 text-center">
                      <div className="bg-amber-100/70 rounded-xl py-2">
                        <div className="text-lg font-black text-amber-800">{c.gold_count}</div>
                        <div className="text-[10px] font-bold uppercase text-amber-700">Gold</div>
                      </div>
                      <div className="bg-slate-200/70 rounded-xl py-2">
                        <div className="text-lg font-black text-slate-800">{c.silver_count}</div>
                        <div className="text-[10px] font-bold uppercase text-slate-600">Silver</div>
                      </div>
                      <div className="bg-orange-100/70 rounded-xl py-2">
                        <div className="text-lg font-black text-orange-800">{c.bronze_count}</div>
                        <div className="text-[10px] font-bold uppercase text-orange-700">Bronze</div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Full Medal Tally Table */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-900 text-white text-xs uppercase">
                <tr>
                  <th className="px-4 py-3">Rank</th>
                  <th className="px-4 py-3">College / Contingent</th>
                  <th className="px-4 py-3 text-center text-amber-300">Gold</th>
                  <th className="px-4 py-3 text-center text-slate-300">Silver</th>
                  <th className="px-4 py-3 text-center text-orange-300">Bronze</th>
                  <th className="px-4 py-3 text-center">Total Medals</th>
                  <th className="px-4 py-3 text-center">Match Wins</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredColleges.map((c, idx) => (
                  <tr key={c.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-bold text-slate-500">{idx + 1}</td>
                    <td className="px-4 py-3">
                      <div className="font-bold text-slate-900">
                        {c.code}{c.moniker ? ` ${c.moniker}` : ''}
                      </div>
                      <div className="text-xs text-slate-500">{c.name}</div>
                    </td>
                    <td className="px-4 py-3 text-center font-extrabold text-amber-600">{c.gold_count}</td>
                    <td className="px-4 py-3 text-center font-extrabold text-slate-600">{c.silver_count}</td>
                    <td className="px-4 py-3 text-center font-extrabold text-orange-700">{c.bronze_count}</td>
                    <td className="px-4 py-3 text-center font-black text-crimson-800">{c.total_medals}</td>
                    <td className="px-4 py-3 text-center text-slate-600 font-medium">{c.total_wins}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Medal Breakdown by Sport */}
          <div className="space-y-3">
            <h2 className="text-xl font-extrabold text-slate-900 flex items-center gap-2">
              <Medal className="w-5 h-5 text-crimson-800" /> Awarded Medals by Sport
            </h2>
            {medals.length === 0 ? (
              <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">
                No medals awarded yet.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {medals.map((m) => (
                  <div key={m.id} className="bg-white rounded-xl border border-slate-200 p-4 flex items-center justify-between gap-3">
                    <div>
                      <div className="text-xs font-bold uppercase text-crimson-800">{m.sport_name}</div>
                      <div className="font-bold text-slate-900">
                        {m.college_code}{m.college_moniker ? ` ${m.college_moniker}` : ''}
                      </div>
                      {m.notes && <div className="text-xs text-slate-500">{m.notes}</div>}
                    </div>
                    <span className={`px-3 py-1 rounded-full text-xs font-extrabold uppercase border ${medalBadge(m.medal)}`}>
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

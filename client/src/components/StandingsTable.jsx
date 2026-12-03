import { BarChart3 } from 'lucide-react';
import { EmptyState } from './LoadingState';

export default function StandingsTable({ standings }) {
  if (!standings || standings.length === 0) {
    return (
      <EmptyState
        icon={BarChart3}
        title="No standings available yet"
        description="Standings will update automatically as approved teams complete matches."
      />
    );
  }

  return (
    <div className="bg-white rounded-xl border border-stone-200 overflow-x-auto">
      <table className="w-full text-sm text-left">
        <thead className="bg-stone-50 border-b border-stone-200 text-[11px] font-bold uppercase tracking-wider text-slate-600">
          <tr>
            <th className="px-4 py-3 w-12">#</th>
            <th className="px-4 py-3">Team</th>
            <th className="px-4 py-3">College</th>
            <th className="px-4 py-3 text-center">P</th>
            <th className="px-4 py-3 text-center">W</th>
            <th className="px-4 py-3 text-center">D</th>
            <th className="px-4 py-3 text-center">L</th>
            <th className="px-4 py-3 text-center">Diff</th>
            <th className="px-4 py-3 text-center text-crimson-800">PTS</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-stone-100">
          {standings.map((row, idx) => (
            <tr key={row.team_id} className="hover:bg-stone-50/70 transition-colors">
              <td className="px-4 py-3 font-mono tabular-nums font-semibold text-slate-500">
                {idx < 3 ? (
                  <span className="inline-flex items-center justify-center w-6 h-6 rounded-md bg-crimson-50 text-crimson-800 text-xs font-bold">
                    {idx + 1}
                  </span>
                ) : (
                  idx + 1
                )}
              </td>
              <td className="px-4 py-3 font-semibold text-slate-900">{row.team_name}</td>
              <td className="px-4 py-3 text-slate-600 font-medium">{row.college_code}</td>
              <td className="px-4 py-3 text-center font-mono tabular-nums text-slate-700">{row.played}</td>
              <td className="px-4 py-3 text-center font-mono tabular-nums text-emerald-700 font-semibold">{row.wins}</td>
              <td className="px-4 py-3 text-center font-mono tabular-nums text-slate-600">{row.draws}</td>
              <td className="px-4 py-3 text-center font-mono tabular-nums text-rose-700">{row.losses}</td>
              <td className="px-4 py-3 text-center font-mono tabular-nums text-slate-700">
                {row.point_diff > 0 ? `+${row.point_diff}` : row.point_diff}
              </td>
              <td className="px-4 py-3 text-center font-mono tabular-nums font-bold text-crimson-800">
                {row.points}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

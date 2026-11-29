export default function StandingsTable({ standings }) {
  if (!standings || standings.length === 0) {
    return (
      <div className="bg-white rounded-xl border border-slate-200 p-8 text-center text-slate-500">
        No approved teams or standings available yet.
      </div>
    );
  }

  return (
    <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-x-auto">
      <table className="w-full text-sm text-left">
        <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
          <tr>
            <th className="px-4 py-3">#</th>
            <th className="px-4 py-3">Team</th>
            <th className="px-4 py-3">College</th>
            <th className="px-4 py-3 text-center">P</th>
            <th className="px-4 py-3 text-center">W</th>
            <th className="px-4 py-3 text-center">D</th>
            <th className="px-4 py-3 text-center">L</th>
            <th className="px-4 py-3 text-center">Diff</th>
            <th className="px-4 py-3 text-center font-bold">PTS</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {standings.map((row, idx) => (
            <tr key={row.team_id} className="hover:bg-slate-50">
              <td className="px-4 py-3 font-semibold text-slate-500">{idx + 1}</td>
              <td className="px-4 py-3 font-medium text-slate-900">{row.team_name}</td>
              <td className="px-4 py-3 text-slate-600">{row.college_code}</td>
              <td className="px-4 py-3 text-center">{row.played}</td>
              <td className="px-4 py-3 text-center text-emerald-700 font-medium">{row.wins}</td>
              <td className="px-4 py-3 text-center">{row.draws}</td>
              <td className="px-4 py-3 text-center text-rose-700">{row.losses}</td>
              <td className="px-4 py-3 text-center font-mono">
                {row.point_diff > 0 ? `+${row.point_diff}` : row.point_diff}
              </td>
              <td className="px-4 py-3 text-center font-bold text-crimson-800">{row.points}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

import { useEffect, useState } from 'react';
import { Search, Users } from 'lucide-react';
import { api } from '../api/client';
import StatusBadge from '../components/StatusBadge';

export default function TeamsPage() {
  const [teams, setTeams] = useState([]);
  const [sports, setSports] = useState([]);
  const [colleges, setColleges] = useState([]);
  const [filters, setFilters] = useState({ sport_id: '', college_id: '', status: '', q: '' });
  const [selectedTeam, setSelectedTeam] = useState(null);
  const [members, setMembers] = useState([]);

  useEffect(() => {
    Promise.all([api.get('/sports'), api.get('/colleges')])
      .then(([s, c]) => {
        setSports(s.sports || []);
        setColleges(c.colleges || []);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    const params = new URLSearchParams();
    if (filters.sport_id) params.set('sport_id', filters.sport_id);
    if (filters.college_id) params.set('college_id', filters.college_id);
    if (filters.status) params.set('status', filters.status);
    if (filters.q) params.set('q', filters.q);

    api.get(`/teams?${params.toString()}`)
      .then((res) => setTeams(res.teams || []))
      .catch(() => setTeams([]));
  }, [filters]);

  async function openRoster(team) {
    setSelectedTeam(team);
    try {
      const res = await api.get(`/teams/${team.id}`);
      setMembers(res.members || []);
    } catch {
      setMembers([]);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Registered Teams</h1>
        <p className="text-sm text-slate-500">Browse participating college teams and inspect official rosters.</p>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
          <input
            value={filters.q}
            onChange={(e) => setFilters({ ...filters, q: e.target.value })}
            placeholder="Search team or college..."
            className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-slate-300"
          />
        </div>
        <select
          value={filters.sport_id}
          onChange={(e) => setFilters({ ...filters, sport_id: e.target.value })}
          className="px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white"
        >
          <option value="">All Sports</option>
          {sports.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
        <select
          value={filters.college_id}
          onChange={(e) => setFilters({ ...filters, college_id: e.target.value })}
          className="px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white"
        >
          <option value="">All Colleges</option>
          {colleges.map((c) => <option key={c.id} value={c.id}>{c.code} — {c.name}</option>)}
        </select>
        <select
          value={filters.status}
          onChange={(e) => setFilters({ ...filters, status: e.target.value })}
          className="px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white"
        >
          <option value="">All Statuses</option>
          <option value="approved">Approved</option>
          <option value="pending">Pending</option>
          <option value="rejected">Rejected</option>
        </select>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {teams.map((t) => (
          <div key={t.id} className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs flex flex-col justify-between gap-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <span className="text-xs font-bold text-crimson-800">{t.college_code}</span>
                <h3 className="font-bold text-slate-900">{t.name}</h3>
                <p className="text-xs text-slate-500">{t.sport_name}</p>
              </div>
              <StatusBadge status={t.status} />
            </div>
            <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-xs text-slate-600">
              <span className="inline-flex items-center gap-1">
                <Users className="w-3.5 h-3.5" /> {t.member_count} / {t.max_players} Players
              </span>
              <button
                onClick={() => openRoster(t)}
                className="text-crimson-800 font-semibold hover:underline"
              >
                View Roster
              </button>
            </div>
          </div>
        ))}
      </div>

      {selectedTeam && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-xl">
            <div className="flex items-start justify-between">
              <div>
                <h2 className="text-lg font-bold text-slate-900">{selectedTeam.name}</h2>
                <p className="text-sm text-slate-500">{selectedTeam.college_code} · {selectedTeam.sport_name}</p>
              </div>
              <button onClick={() => setSelectedTeam(null)} className="text-slate-400 hover:text-slate-700 font-bold">✕</button>
            </div>
            {members.length === 0 ? (
              <p className="text-sm text-slate-500 py-4">No players added to this roster yet.</p>
            ) : (
              <ul className="divide-y divide-slate-100 max-h-72 overflow-y-auto">
                {members.map((m) => (
                  <li key={m.id} className="py-2 flex items-center justify-between text-sm">
                    <div>
                      <span className="font-medium text-slate-900">{m.player_name}</span>
                      {m.student_id && <span className="text-xs text-slate-500 ml-2">({m.student_id})</span>}
                    </div>
                    <span className="text-xs text-slate-500">
                      {m.jersey_number ? `#${m.jersey_number}` : ''} {m.position || ''}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

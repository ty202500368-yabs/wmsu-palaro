import { useEffect, useState } from 'react';
import { Search, MapPin, Clock } from 'lucide-react';
import { api } from '../api/client';
import StatusBadge from '../components/StatusBadge';

export default function SchedulesPage() {
  const [matches, setMatches] = useState([]);
  const [sports, setSports] = useState([]);
  const [colleges, setColleges] = useState([]);
  const [venues, setVenues] = useState([]);
  const [filters, setFilters] = useState({ sport_id: '', status: '', college_id: '', venue_id: '', q: '' });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([api.get('/sports'), api.get('/colleges'), api.get('/venues')])
      .then(([s, c, v]) => {
        setSports(s.sports || []);
        setColleges(c.colleges || []);
        setVenues(v.venues || []);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    setLoading(true);
    const params = new URLSearchParams();
    if (filters.sport_id) params.set('sport_id', filters.sport_id);
    if (filters.status) params.set('status', filters.status);
    if (filters.college_id) params.set('college_id', filters.college_id);
    if (filters.venue_id) params.set('venue_id', filters.venue_id);
    if (filters.q) params.set('q', filters.q);

    api
      .get(`/matches?${params.toString()}`)
      .then((res) => setMatches(res.matches || []))
      .catch(() => setMatches([]))
      .finally(() => setLoading(false));
  }, [filters]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Match Schedules & Results</h1>
        <p className="text-sm text-slate-500">Filter by sport, college, match status, or search by team/venue.</p>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
          <input
            value={filters.q}
            onChange={(e) => setFilters({ ...filters, q: e.target.value })}
            placeholder="Search team or venue..."
            className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-crimson-700"
          />
        </div>
        <select
          value={filters.sport_id}
          onChange={(e) => setFilters({ ...filters, sport_id: e.target.value })}
          className="px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white"
        >
          <option value="">All Sports</option>
          {sports.map((s) => (
            <option key={s.id} value={s.id}>{s.name}</option>
          ))}
        </select>
        <select
          value={filters.college_id}
          onChange={(e) => setFilters({ ...filters, college_id: e.target.value })}
          className="px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white"
        >
          <option value="">All Colleges</option>
          {colleges.map((c) => (
            <option key={c.id} value={c.id}>{c.code} — {c.name}</option>
          ))}
        </select>
        <select
          value={filters.venue_id}
          onChange={(e) => setFilters({ ...filters, venue_id: e.target.value })}
          className="px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white"
        >
          <option value="">All Venues & Courts</option>
          {venues.map((v) => (
            <option key={v.id} value={v.id}>
              {v.name}{v.court_name ? ` · ${v.court_name}` : ''}
            </option>
          ))}
        </select>
        <select
          value={filters.status}
          onChange={(e) => setFilters({ ...filters, status: e.target.value })}
          className="px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white"
        >
          <option value="">All Statuses</option>
          <option value="scheduled">Scheduled</option>
          <option value="ongoing">Ongoing</option>
          <option value="completed">Completed</option>
        </select>
      </div>

      {loading ? (
        <div className="text-center py-12 text-slate-500">Loading matches...</div>
      ) : matches.length === 0 ? (
        <div className="bg-white rounded-xl border border-slate-200 p-10 text-center text-slate-500">
          No matches found matching your filters.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {matches.map((m) => (
            <div key={m.id} className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-crimson-800">
                  {m.sport_name} · Round {m.round} (#{m.match_number})
                </span>
                <StatusBadge status={m.status} />
              </div>

              <div className="flex items-center justify-between gap-2 sm:gap-4 py-2">
                <div className="flex-1 min-w-0 text-right">
                  <div className={`font-bold text-sm sm:text-base truncate ${m.winner_id === m.team_a_id ? 'text-emerald-700' : 'text-slate-900'}`}>
                    {m.team_a_name || 'TBD'}
                  </div>
                  <div className="text-xs text-slate-500 truncate">{m.team_a_college || '—'}</div>
                </div>
                <div className="px-3 sm:px-4 py-1.5 rounded-lg bg-slate-100 font-mono font-bold text-base sm:text-lg text-slate-900 shrink-0">
                  {m.score_a} : {m.score_b}
                </div>
                <div className="flex-1 min-w-0 text-left">
                  <div className={`font-bold text-sm sm:text-base truncate ${m.winner_id === m.team_b_id ? 'text-emerald-700' : 'text-slate-900'}`}>
                    {m.team_b_name || 'TBD'}
                  </div>
                  <div className="text-xs text-slate-500 truncate">{m.team_b_college || '—'}</div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 text-xs text-slate-500">
                <span className="inline-flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5" /> {m.venue || 'Venue TBA'}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5" />
                  {m.scheduled_at ? new Date(m.scheduled_at).toLocaleString() : 'Schedule TBA'}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

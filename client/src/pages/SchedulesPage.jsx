import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Calendar, Clock, GitBranch, MapPin, RotateCcw, Search } from 'lucide-react';
import { api } from '../api/client';
import PageHeader from '../components/PageHeader';
import StatusBadge from '../components/StatusBadge';
import { EmptyState, SkeletonGrid } from '../components/LoadingState';

const STATUS_FILTERS = [
  { value: '', label: 'All Fixtures' },
  { value: 'ongoing', label: 'Ongoing' },
  { value: 'scheduled', label: 'Scheduled' },
  { value: 'completed', label: 'Completed' },
];

export default function SchedulesPage() {
  const [matches, setMatches] = useState([]);
  const [sports, setSports] = useState([]);
  const [colleges, setColleges] = useState([]);
  const [filters, setFilters] = useState({ sport_id: '', status: '', college_id: '', venue: '', q: '' });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([api.get('/sports'), api.get('/colleges')])
      .then(([s, c]) => {
        setSports(s.sports || []);
        setColleges(c.colleges || []);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    setLoading(true);
    const params = new URLSearchParams();
    if (filters.sport_id) params.set('sport_id', filters.sport_id);
    if (filters.status) params.set('status', filters.status);
    if (filters.college_id) params.set('college_id', filters.college_id);
    if (filters.venue) params.set('venue', filters.venue);
    if (filters.q) params.set('q', filters.q);

    api
      .get(`/matches?${params.toString()}`)
      .then((res) => setMatches(res.matches || []))
      .catch(() => setMatches([]))
      .finally(() => setLoading(false));
  }, [filters]);

  const hasActiveFilters = Boolean(
    filters.sport_id || filters.status || filters.college_id || filters.venue || filters.q
  );

  function resetFilters() {
    setFilters({ sport_id: '', status: '', college_id: '', venue: '', q: '' });
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Matchday Fixtures"
        title="Match Schedules & Results"
        description="Filter by sport, college contingent, court venue, or live match status."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter by match status">
              {STATUS_FILTERS.map((item) => (
                <button
                  key={item.value || 'all'}
                  type="button"
                  onClick={() => setFilters((prev) => ({ ...prev, status: item.value }))}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition ${
                    filters.status === item.value
                      ? 'bg-crimson-800 text-white border-crimson-800'
                      : 'bg-white text-slate-600 border-stone-200 hover:bg-stone-50'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
            <Link
              to={filters.sport_id ? `/brackets?sport_id=${filters.sport_id}` : '/brackets'}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-crimson-800 text-white hover:bg-crimson-700 transition"
            >
              <GitBranch className="w-3.5 h-3.5" /> View Bracket Tree
            </Link>
          </div>
        }
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" aria-hidden="true" />
            <input
              aria-label="Search team or venue"
              value={filters.q}
              onChange={(e) => setFilters({ ...filters, q: e.target.value })}
              placeholder="Search team or venue..."
              className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-stone-300 bg-stone-50/50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-crimson-800/20 focus:border-crimson-800"
            />
          </div>
          <select
            aria-label="Filter by sport"
            value={filters.sport_id}
            onChange={(e) => setFilters({ ...filters, sport_id: e.target.value })}
            className="px-3 py-2 text-sm rounded-lg border border-stone-300 bg-white focus:outline-none focus:ring-2 focus:ring-crimson-800/20 focus:border-crimson-800"
          >
            <option value="">All Sports</option>
            {sports.map((s) => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </select>
          <select
            aria-label="Filter by college"
            value={filters.college_id}
            onChange={(e) => setFilters({ ...filters, college_id: e.target.value })}
            className="px-3 py-2 text-sm rounded-lg border border-stone-300 bg-white focus:outline-none focus:ring-2 focus:ring-crimson-800/20 focus:border-crimson-800"
          >
            <option value="">All Colleges</option>
            {colleges.map((c) => (
              <option key={c.id} value={c.id}>{c.code} — {c.name}</option>
            ))}
          </select>
          <div className="flex gap-2">
            <div className="relative flex-1 min-w-0">
              <MapPin className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" aria-hidden="true" />
              <input
                aria-label="Filter by venue and court"
                value={filters.venue}
                onChange={(e) => setFilters({ ...filters, venue: e.target.value })}
                placeholder="Venue & court..."
                className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-stone-300 bg-stone-50/50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-crimson-800/20 focus:border-crimson-800"
              />
            </div>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                title="Clear filters"
                aria-label="Clear filters"
                className="px-2.5 py-2 rounded-lg border border-stone-300 text-slate-600 hover:bg-stone-100 transition shrink-0"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      </PageHeader>

      {loading ? (
        <SkeletonGrid count={4} columns="grid-cols-1 md:grid-cols-2" />
      ) : matches.length === 0 ? (
        <EmptyState
          icon={Calendar}
          title="No matches found"
          description="No fixtures match your current filters. Try clearing filters or selecting another sport."
          action={
            hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="px-4 py-2 rounded-lg bg-crimson-800 text-white text-xs font-semibold hover:bg-crimson-700 transition"
              >
                Reset Filters
              </button>
            )
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {matches.map((m) => (
            <article
              key={m.id}
              className="bg-white dark:bg-[#171b24] rounded-xl border border-stone-200 dark:border-slate-700/80 p-4 sm:p-5 space-y-3 shadow-xs"
            >
              <div className="flex items-center justify-between text-xs gap-2">
                <span className="font-semibold text-crimson-800 dark:text-rose-400 uppercase tracking-wider truncate">
                  {m.sport_name}
                  {m.group_name ? ` · ${m.group_name}` : ''} · Round {m.round}{' '}
                  <span className="font-mono text-slate-400 dark:text-slate-400">#{m.match_number}</span>
                </span>
                <StatusBadge status={m.status} />
              </div>

              <div className="flex items-center justify-between gap-3 py-2.5 px-3 rounded-lg bg-stone-50/80 dark:bg-[#202634] border border-stone-100 dark:border-slate-700/70">
                <div className="flex-1 min-w-0 text-right">
                  <div
                    className={`font-semibold text-sm sm:text-base truncate ${
                      m.winner_id && m.winner_id === m.team_a_id
                        ? 'text-emerald-800 dark:text-emerald-300 font-bold'
                        : 'text-slate-900 dark:text-slate-100'
                    }`}
                  >
                    {m.team_a_name || m.slot_a_label || 'TBD'}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 truncate">{m.team_a_college || '—'}</div>
                </div>
                <div className="px-3 py-1.5 rounded-lg bg-white dark:bg-[#11151d] border border-stone-200 dark:border-slate-600 font-mono tabular-nums font-bold text-base sm:text-lg text-slate-900 dark:text-white shrink-0">
                  {m.score_a ?? 0} : {m.score_b ?? 0}
                </div>
                <div className="flex-1 min-w-0 text-left">
                  <div
                    className={`font-semibold text-sm sm:text-base truncate ${
                      m.winner_id && m.winner_id === m.team_b_id
                        ? 'text-emerald-800 dark:text-emerald-300 font-bold'
                        : 'text-slate-900 dark:text-slate-100'
                    }`}
                  >
                    {m.team_b_name || m.slot_b_label || 'TBD'}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 truncate">{m.team_b_college || '—'}</div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-stone-100 dark:border-slate-700/70 text-xs text-slate-600 dark:text-slate-300">
                <span className="inline-flex items-center gap-1.5 font-medium">
                  <MapPin className="w-3.5 h-3.5 text-crimson-700 dark:text-rose-400 shrink-0" />
                  {m.venue || 'Venue TBA'}
                </span>
                <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-slate-600 dark:text-slate-300">
                  <Clock className="w-3.5 h-3.5 text-slate-400 dark:text-slate-400 shrink-0" />
                  {m.scheduled_at
                    ? new Date(m.scheduled_at).toLocaleString('en-US', {
                        month: 'short',
                        day: 'numeric',
                        hour: 'numeric',
                        minute: '2-digit',
                      })
                    : 'Schedule TBA'}
                </span>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

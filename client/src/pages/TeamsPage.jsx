import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { RotateCcw, Search, Users } from 'lucide-react';
import { api } from '../api/client';
import PageHeader from '../components/PageHeader';
import StatusBadge from '../components/StatusBadge';
import Modal from '../components/Modal';
import { EmptyState, SkeletonGrid } from '../components/LoadingState';

export default function TeamsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [teams, setTeams] = useState([]);
  const [sports, setSports] = useState([]);
  const [colleges, setColleges] = useState([]);
  const [filters, setFilters] = useState({
    sport_id: searchParams.get('sport_id') || '',
    college_id: searchParams.get('college_id') || '',
    status: 'approved',
    q: '',
  });
  const [selectedTeam, setSelectedTeam] = useState(null);
  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadingRoster, setLoadingRoster] = useState(false);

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
    if (filters.college_id) params.set('college_id', filters.college_id);
    if (filters.status) params.set('status', filters.status);
    if (filters.q) params.set('q', filters.q);

    api
      .get(`/teams?${params.toString()}`)
      .then((res) => setTeams(res.teams || []))
      .catch(() => setTeams([]))
      .finally(() => setLoading(false));
  }, [filters]);

  async function openRoster(team) {
    setSelectedTeam(team);
    setLoadingRoster(true);
    try {
      const res = await api.get(`/teams/${team.id}`);
      setMembers(res.members || []);
    } catch {
      setMembers([]);
    } finally {
      setLoadingRoster(false);
    }
  }

  const hasActiveFilters = Boolean(filters.sport_id || filters.college_id || filters.status !== 'approved' || filters.q);

  function resetFilters() {
    setFilters({ sport_id: '', college_id: '', status: 'approved', q: '' });
    setSearchParams({});
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Contingent Directory"
        title="Registered College Teams"
        description="Browse participating college teams and inspect official verified rosters."
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" aria-hidden="true" />
            <input
              aria-label="Search team or college"
              value={filters.q}
              onChange={(e) => setFilters({ ...filters, q: e.target.value })}
              placeholder="Search team or college..."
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
            {sports.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
          <select
            aria-label="Filter by college"
            value={filters.college_id}
            onChange={(e) => setFilters({ ...filters, college_id: e.target.value })}
            className="px-3 py-2 text-sm rounded-lg border border-stone-300 bg-white focus:outline-none focus:ring-2 focus:ring-crimson-800/20 focus:border-crimson-800"
          >
            <option value="">All Colleges</option>
            {colleges.map((c) => <option key={c.id} value={c.id}>{c.code} — {c.name}</option>)}
          </select>
          <div className="flex gap-2">
            <select
              aria-label="Filter by team status"
              value={filters.status}
              onChange={(e) => setFilters({ ...filters, status: e.target.value })}
              className="flex-1 min-w-0 px-3 py-2 text-sm rounded-lg border border-stone-300 bg-white focus:outline-none focus:ring-2 focus:ring-crimson-800/20 focus:border-crimson-800"
            >
              <option value="">All Statuses</option>
              <option value="approved">Approved</option>
              <option value="pending">Pending</option>
              <option value="rejected">Rejected</option>
            </select>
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
        <SkeletonGrid count={6} columns="grid-cols-1 sm:grid-cols-2 lg:grid-cols-3" />
      ) : teams.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No teams found"
          description="No registered teams match your selected filters."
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
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {teams.map((t) => (
            <article key={t.id} className="bg-white rounded-xl border border-stone-200 p-5 flex flex-col justify-between gap-4 hover:border-crimson-800/40 transition">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <span className="text-[11px] font-bold tracking-wider text-crimson-800">{t.college_code}</span>
                  <h3 className="font-serif font-bold text-slate-900 text-lg truncate mt-0.5">{t.name}</h3>
                  <p className="text-xs text-slate-500">{t.sport_name}</p>
                </div>
                <StatusBadge status={t.status} />
              </div>
              <div className="flex items-center justify-between pt-3 border-t border-stone-100 text-xs text-slate-600">
                <span className="inline-flex items-center gap-1.5 font-mono tabular-nums">
                  <Users className="w-3.5 h-3.5 text-slate-400" /> {t.member_count} / {t.max_players} Players
                </span>
                <button
                  type="button"
                  onClick={() => openRoster(t)}
                  className="text-crimson-800 font-semibold hover:underline"
                >
                  View Roster →
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      <Modal
        open={Boolean(selectedTeam)}
        onClose={() => setSelectedTeam(null)}
        eyebrow={selectedTeam ? `${selectedTeam.college_code} · ${selectedTeam.sport_name}` : ''}
        title={selectedTeam?.name}
        subtitle="Official Team Roster"
      >
        {loadingRoster ? (
          <div className="py-6 text-center text-sm text-slate-500" role="status" aria-busy="true">
            Loading roster...
          </div>
        ) : members.length === 0 ? (
          <p className="text-sm text-slate-500 py-4 border-t border-stone-100">
            No players added to this roster yet.
          </p>
        ) : (
          <ul className="divide-y divide-stone-100 max-h-72 overflow-y-auto border-t border-stone-100">
            {members.map((m) => (
              <li key={m.id} className="py-2.5 flex items-center justify-between gap-3 text-sm">
                <div className="min-w-0">
                  <span className="font-medium text-slate-900">{m.player_name}</span>
                  {m.student_id && (
                    <span className="font-mono text-xs text-slate-500 ml-2">({m.student_id})</span>
                  )}
                </div>
                <div className="flex items-center gap-2 shrink-0 text-xs text-slate-500">
                  {m.position && <span>{m.position}</span>}
                  {m.jersey_number && (
                    <span className="font-mono font-semibold bg-stone-100 border border-stone-200 text-slate-700 px-2 py-0.5 rounded">
                      #{m.jersey_number}
                    </span>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </Modal>
    </div>
  );
}

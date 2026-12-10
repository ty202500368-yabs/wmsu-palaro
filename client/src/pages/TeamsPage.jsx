import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Building2, RotateCcw, Search, Trophy, Users } from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import PageHeader from '../components/PageHeader';
import StatusBadge from '../components/StatusBadge';
import Modal from '../components/Modal';
import { EmptyState, SkeletonGrid } from '../components/LoadingState';

export default function TeamsPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'super_admin' || user?.role === 'college_admin';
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
    setLoading(true);
    Promise.all([
      api.get('/sports').catch(() => ({ sports: [] })),
      api.get('/colleges').catch(() => ({ colleges: [] })),
      api.get('/teams').catch(() => ({ teams: [] })),
    ])
      .then(([s, c, t]) => {
        setSports(s.sports || []);
        setColleges(c.colleges || []);
        setTeams(t.teams || []);
      })
      .finally(() => setLoading(false));
  }, []);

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

  const visibleSports = useMemo(() => {
    if (!filters.sport_id) return sports;
    return sports.filter((s) => String(s.id) === String(filters.sport_id));
  }, [sports, filters.sport_id]);

  const teamLookup = useMemo(() => {
    const map = new Map();
    const effectiveStatus = isAdmin ? filters.status : 'approved';
    for (const t of teams) {
      if (effectiveStatus === 'approved' && t.status !== 'approved') continue;
      if (effectiveStatus === 'pending' && t.status !== 'pending') continue;
      if (effectiveStatus === 'all_active' && t.status === 'rejected') continue;
      const key = `${t.college_id}:${t.sport_id}`;
      if (!map.has(key) || t.status === 'approved') {
        map.set(key, t);
      }
    }
    return map;
  }, [teams, filters.status, isAdmin]);

  const collegeCards = useMemo(() => {
    const queryText = filters.q.trim().toLowerCase();
    return colleges
      .filter((c) => !filters.college_id || String(c.id) === String(filters.college_id))
      .map((c) => {
        const sportRows = visibleSports.map((s) => ({
          sport: s,
          team: teamLookup.get(`${c.id}:${s.id}`) || null,
        }));

        const matchingRows = queryText
          ? sportRows.filter(({ sport, team }) => {
              const collegeMatch =
                c.code.toLowerCase().includes(queryText) ||
                c.name.toLowerCase().includes(queryText) ||
                (c.moniker && c.moniker.toLowerCase().includes(queryText));
              const sportMatch = sport.name.toLowerCase().includes(queryText);
              const teamMatch = team?.name?.toLowerCase().includes(queryText);
              return collegeMatch || sportMatch || teamMatch;
            })
          : sportRows;

        return {
          college: c,
          rows: matchingRows,
          filledCount: matchingRows.filter((r) => Boolean(r.team)).length,
        };
      })
      .filter((card) => !queryText || card.rows.length > 0);
  }, [colleges, visibleSports, teamLookup, filters.college_id, filters.q]);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Contingent Directory"
        title="College Sports Lineups"
        description="Browse official sport lineups approved and published by the Super Admin for each college contingent."
      >
        <div className={`grid grid-cols-1 sm:grid-cols-2 ${isAdmin ? 'lg:grid-cols-4' : 'lg:grid-cols-3'} gap-3`}>
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" aria-hidden="true" />
            <input
              aria-label="Search college, sport, or team"
              value={filters.q}
              onChange={(e) => setFilters({ ...filters, q: e.target.value })}
              placeholder="Search college, sport, or team..."
              className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-stone-300 bg-stone-50/50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-crimson-800/20 focus:border-crimson-800"
            />
          </div>
          <select
            aria-label="Filter by college"
            value={filters.college_id}
            onChange={(e) => setFilters({ ...filters, college_id: e.target.value })}
            className="px-3 py-2 text-sm rounded-lg border border-stone-300 bg-white focus:outline-none focus:ring-2 focus:ring-crimson-800/20 focus:border-crimson-800"
          >
            <option value="">All Colleges ({colleges.length})</option>
            {colleges.map((c) => <option key={c.id} value={c.id}>{c.code} — {c.name}</option>)}
          </select>
          <select
            aria-label="Filter by sport"
            value={filters.sport_id}
            onChange={(e) => setFilters({ ...filters, sport_id: e.target.value })}
            className="px-3 py-2 text-sm rounded-lg border border-stone-300 bg-white focus:outline-none focus:ring-2 focus:ring-crimson-800/20 focus:border-crimson-800"
          >
            <option value="">All Sports ({sports.length})</option>
            {sports.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
          <div className="flex gap-2">
            {isAdmin && (
              <select
                aria-label="Filter by lineup status"
                value={filters.status}
                onChange={(e) => setFilters({ ...filters, status: e.target.value })}
                className="flex-1 min-w-0 px-3 py-2 text-sm rounded-lg border border-stone-300 bg-white focus:outline-none focus:ring-2 focus:ring-crimson-800/20 focus:border-crimson-800"
              >
                <option value="approved">Approved Lineups</option>
                <option value="all_active">All Active (incl. Pending)</option>
                <option value="pending">Pending Approval</option>
              </select>
            )}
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
        <SkeletonGrid count={6} columns="grid-cols-1 lg:grid-cols-2" />
      ) : collegeCards.length === 0 || visibleSports.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No college lineups found"
          description="No colleges or sports match your selected filters."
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
        <div className={`grid grid-cols-1 ${collegeCards.length > 1 ? 'lg:grid-cols-2' : ''} gap-5`}>
          {collegeCards.map(({ college, rows, filledCount }) => (
            <section
              key={college.id}
              aria-label={`${college.code} sports lineups`}
              className="bg-white rounded-xl border border-stone-200 overflow-hidden flex flex-col"
            >
              <div className="px-5 py-3.5 bg-stone-50 border-b border-stone-200 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="p-2 rounded-lg bg-crimson-50 text-crimson-800 shrink-0">
                    <Building2 className="w-4 h-4" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="font-bold text-sm text-crimson-800">{college.code}</h2>
                      {college.moniker && (
                        <span className="text-xs font-semibold text-amber-700">{college.moniker}</span>
                      )}
                    </div>
                    <div className="text-xs text-slate-500 truncate">{college.name}</div>
                  </div>
                </div>
                <span className="font-mono tabular-nums text-[11px] font-semibold px-2.5 py-1 rounded-md bg-white border border-stone-200 text-slate-600 shrink-0">
                  {filledCount} / {rows.length} sports
                </span>
              </div>

              <div className="divide-y divide-stone-100">
                {rows.map(({ sport, team }) => (
                  <div
                    key={`${college.id}-${sport.id}`}
                    className="px-5 py-3 flex items-center justify-between gap-3 hover:bg-stone-50/70 transition-colors"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center gap-1.5 font-semibold text-sm text-slate-900">
                          <Trophy className="w-3.5 h-3.5 text-crimson-800 shrink-0" aria-hidden="true" />
                          {sport.name}
                        </span>
                        <span className="text-[11px] text-slate-400">{sport.category}</span>
                      </div>
                      {team ? (
                        <div className="text-xs text-slate-500 mt-0.5 truncate">
                          {team.name} ·{' '}
                          <span className="font-mono tabular-nums">
                            {team.member_count} / {team.max_players} players
                          </span>
                        </div>
                      ) : (
                        <div className="text-xs text-slate-400 mt-0.5">No lineup registered yet</div>
                      )}
                    </div>

                    <div className="flex items-center gap-2.5 shrink-0">
                      {team ? (
                        <>
                          <StatusBadge status={team.status} />
                          <button
                            type="button"
                            onClick={() => openRoster(team)}
                            className="px-3 py-1.5 rounded-lg bg-crimson-50 text-crimson-800 hover:bg-crimson-800 hover:text-white text-xs font-semibold transition"
                          >
                            View Lineup
                          </button>
                        </>
                      ) : (
                        <span className="text-[11px] font-medium text-slate-400 px-2.5 py-1 rounded-md bg-stone-50 border border-stone-200">
                          Empty
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}

      <Modal
        open={Boolean(selectedTeam)}
        onClose={() => setSelectedTeam(null)}
        eyebrow={selectedTeam ? `${selectedTeam.college_code} · ${selectedTeam.sport_name}` : ''}
        title={selectedTeam?.name}
        subtitle="Official Team Lineup"
      >
        {loadingRoster ? (
          <div className="py-6 text-center text-sm text-slate-500" role="status" aria-busy="true">
            Loading lineup...
          </div>
        ) : members.length === 0 ? (
          <p className="text-sm text-slate-500 py-4 border-t border-stone-100">
            No players added to this lineup yet.
          </p>
        ) : (
          <ul className="divide-y divide-stone-100 max-h-72 overflow-y-auto border-t border-stone-100">
            {members.map((m, idx) => (
              <li key={m.id} className="py-2.5 flex items-center justify-between gap-3 text-sm">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="w-5 text-xs font-mono tabular-nums text-slate-400 shrink-0">{idx + 1}.</span>
                  <div className="min-w-0">
                    <span className="font-medium text-slate-900">{m.player_name}</span>
                    {m.student_id && (
                      <span className="font-mono text-xs text-slate-500 ml-2">({m.student_id})</span>
                    )}
                  </div>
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

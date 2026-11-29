import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Flame, Award, Users, ChevronRight, MapPin } from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import StatusBadge from '../components/StatusBadge';

export default function HomePage() {
  const { user } = useAuth();
  const [sports, setSports] = useState([]);
  const [matches, setMatches] = useState([]);
  const [colleges, setColleges] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      api.get('/sports').catch(() => ({ sports: [] })),
      api.get('/matches').catch(() => ({ matches: [] })),
      api.get('/standings/overview/colleges').catch(() => ({ colleges: [] })),
    ])
      .then(([s, m, c]) => {
        setSports(s.sports || []);
        setMatches(m.matches || []);
        setColleges(c.colleges || []);
      })
      .finally(() => setLoading(false));
  }, []);

  const openSportsCount = sports.filter((s) => s.registration_open !== false).length;
  const nextOnCourt = matches
    .filter((m) => m.status === 'ongoing' || m.status === 'scheduled')
    .slice(0, 4);

  const isAdmin = user?.role === 'super_admin' || user?.role === 'college_admin';
  const secondaryAction = isAdmin
    ? { to: '/admin', label: 'Admin dashboard' }
    : { to: user ? '/my-teams' : '/register', label: 'Register a team' };

  const todayLabel = new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

  return (
    <div>
      {/* Full-Bleed Campus Hero */}
      <section
        className="relative bg-slate-950 text-white bg-cover bg-center min-h-[540px] flex items-center"
        style={{ backgroundImage: "url('/wmsu-campus.jpg')" }}
      >
        {/* Balanced gradient scrim so campus building & lawn stay clearly visible */}
        <div className="absolute inset-0 bg-gradient-to-r from-slate-950/75 via-slate-950/40 to-slate-950/20" />
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/60 via-transparent to-transparent" />

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-12 pb-8 lg:pt-16 lg:pb-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            {/* Left Editorial Column */}
            <div className="lg:col-span-7 space-y-6">
              <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-black/50 backdrop-blur-md border border-white/15 text-[11px] font-bold uppercase tracking-widest text-white/90">
                <span className="w-2 h-2 rounded-full bg-rose-400" />
                WMSU PALARO 2026 · {openSportsCount} EVENTS OPEN
              </div>

              <h1 className="text-4xl sm:text-5xl lg:text-6xl font-black tracking-tight leading-[1.05]">
                Every college.
                <br />
                Every court.
                <br />
                <span className="text-rose-300">One season.</span>
              </h1>

              <p className="text-white/80 text-sm sm:text-base max-w-xl leading-relaxed">
                The official WMSU Palaro platform for all 17 colleges and the External Studies Unit. Register your team, follow every bracket, and watch the standings shift in real time.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Link
                  to="/brackets"
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-white text-slate-950 text-sm font-bold hover:bg-slate-100 shadow-lg transition"
                >
                  Explore the season <ArrowRight className="w-4 h-4" />
                </Link>
                <Link
                  to={secondaryAction.to}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-black/45 backdrop-blur-md border border-white/25 text-white text-sm font-semibold hover:bg-white/15 transition"
                >
                  {secondaryAction.label}
                </Link>
              </div>

              <div className="grid grid-cols-3 gap-4 sm:flex sm:flex-wrap sm:gap-10 pt-4">
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-widest text-white/60">Colleges</div>
                  <div className="text-2xl sm:text-3xl font-black">{colleges.length || 18}</div>
                </div>
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-widest text-white/60">Events</div>
                  <div className="text-2xl sm:text-3xl font-black">{sports.length}</div>
                </div>
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-widest text-white/60">Matches</div>
                  <div className="text-2xl sm:text-3xl font-black">{matches.length}</div>
                </div>
              </div>
            </div>

            {/* Right Column: NEXT ON COURT Frosted Glass Panel */}
            <div className="lg:col-span-5">
              <div className="bg-slate-950/75 backdrop-blur-xl border border-white/15 rounded-2xl p-4 sm:p-5 shadow-2xl space-y-3">
                <div className="flex items-center justify-between text-xs pb-1">
                  <span className="inline-flex items-center gap-1.5 font-bold uppercase tracking-widest text-white/90">
                    <Flame className="w-3.5 h-3.5 text-amber-400" /> Next on court
                  </span>
                  <span className="text-white/50 font-medium">{todayLabel}</span>
                </div>

                {loading ? (
                  <div className="py-10 text-center text-xs text-white/60">Loading upcoming fixtures...</div>
                ) : nextOnCourt.length === 0 ? (
                  <div className="py-10 text-center text-xs text-white/60 border border-white/10 rounded-xl bg-white/5">
                    No scheduled matches yet. Generate brackets in the Admin Dashboard to populate fixtures.
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {nextOnCourt.map((m) => (
                      <div
                        key={m.id}
                        className="rounded-xl bg-white/5 border border-white/10 p-3 space-y-1.5 hover:bg-white/10 transition"
                      >
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="uppercase tracking-wider font-semibold text-white/60 truncate">
                            {m.sport_name} · {m.status === 'ongoing' ? 'LIVE' : `R${m.round}`}
                          </span>
                          <span className="text-amber-300 font-medium shrink-0 ml-2">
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

                        <div className="flex items-center justify-between text-xs font-semibold">
                          <div className="space-y-1 min-w-0 flex-1">
                            <div className="flex items-center gap-2 truncate">
                              <span className="w-2 h-2 rounded-full bg-sky-400 shrink-0" />
                              <span className="truncate">{m.team_a_name || 'TBD'}</span>
                            </div>
                            <div className="flex items-center gap-2 truncate">
                              <span className="w-2 h-2 rounded-full bg-amber-400 shrink-0" />
                              <span className="truncate">{m.team_b_name || 'TBD'}</span>
                            </div>
                          </div>
                          <span className="text-[11px] font-mono text-white/60 ml-3 shrink-0">
                            {m.status === 'ongoing' ? `${m.score_a} - ${m.score_b}` : 'vs'}
                          </span>
                        </div>

                        <div className="flex items-center gap-1 text-[11px] text-white/50 pt-0.5">
                          <MapPin className="w-3 h-3" /> {m.venue || 'Venue TBA'}
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                <Link
                  to="/schedules"
                  className="flex items-center justify-center gap-1 w-full py-2.5 rounded-xl bg-white/5 border border-white/10 text-xs font-semibold text-white/85 hover:bg-white/10 transition"
                >
                  Full schedule <ChevronRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>
          </div>

          {/* Bottom Sport Pill Strip */}
          {sports.length > 0 && (
            <div className="mt-8 pt-4 border-t border-white/10 flex items-center gap-2 overflow-x-auto pb-1">
              {sports.map((s) => (
                <Link
                  key={s.id}
                  to="/brackets"
                  className="shrink-0 px-3.5 py-1.5 rounded-full bg-black/50 backdrop-blur-md border border-white/15 text-xs font-medium text-white/90 hover:bg-white/15 transition"
                >
                  {s.name}
                </Link>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Below-the-Fold Content */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-12">
        {/* THE SEASON - Events currently in play */}
        <section className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <div className="text-[11px] font-bold uppercase tracking-widest text-crimson-800">The Season</div>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 mt-1">Events currently in play</h2>
              <p className="text-sm text-slate-500 mt-1">
                Every sport, division, bracket, result, and standing across the campus.
              </p>
            </div>
            <Link
              to="/brackets"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-slate-300 bg-white text-xs font-semibold text-slate-800 hover:bg-slate-50 w-fit"
            >
              All events <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {sports.map((sport) => (
              <Link
                key={sport.id}
                to="/brackets"
                className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs hover:border-crimson-700/50 hover:shadow-sm transition flex flex-col justify-between gap-4"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="text-[11px] font-bold uppercase tracking-wider text-crimson-800">
                      {sport.category}
                    </span>
                    <h3 className="font-bold text-slate-900 text-lg mt-0.5">{sport.name}</h3>
                  </div>
                  <StatusBadge status={sport.status} />
                </div>
                <div className="flex items-center justify-between text-xs text-slate-600 pt-3 border-t border-slate-100">
                  <span className="inline-flex items-center gap-1 font-medium">
                    <Users className="w-3.5 h-3.5 text-slate-400" /> {sport.approved_teams_count} Teams
                  </span>
                  <span className={sport.registration_open !== false ? 'text-emerald-700 font-semibold' : 'text-slate-400'}>
                    {sport.registration_open !== false ? 'Reg Open' : 'Reg Closed'}
                  </span>
                  <span className="capitalize text-slate-500">{sport.format.replace('_', ' ')}</span>
                </div>
              </Link>
            ))}
          </div>
        </section>

        {/* College Leaderboard + Participating Colleges */}
        <section className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-xl font-extrabold text-slate-900">Participating Colleges & ESU</h2>
                <p className="text-sm text-slate-500">All 17 WMSU colleges and the External Studies Unit.</p>
              </div>
              <Link to="/teams" className="text-sm font-semibold text-crimson-800 hover:underline">
                Browse teams →
              </Link>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {colleges.map((c) => (
                <div
                  key={c.id}
                  className="bg-white rounded-xl border border-slate-200 p-3.5 hover:border-crimson-700/40 transition"
                >
                  <div className="text-sm font-black text-crimson-800">{c.code}</div>
                  <div className="text-xs font-semibold text-amber-700">{c.moniker || 'Contingent'}</div>
                  <div className="text-[11px] text-slate-500 truncate mt-0.5" title={c.name}>
                    {c.name}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <aside className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-extrabold text-slate-900 flex items-center gap-2">
                <Award className="w-5 h-5 text-amber-500" /> Medal Tally
              </h2>
              <Link to="/medal-tally" className="text-xs font-semibold text-crimson-800 hover:underline">
                Full tally →
              </Link>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
              <div className="px-4 py-2.5 bg-slate-900 text-white text-xs font-bold uppercase tracking-wider flex justify-between">
                <span>Contingent</span>
                <div className="flex gap-3">
                  <span className="w-5 text-center text-amber-300">G</span>
                  <span className="w-5 text-center text-slate-300">S</span>
                  <span className="w-5 text-center text-orange-300">B</span>
                </div>
              </div>
              <div className="divide-y divide-slate-100">
                {colleges.slice(0, 10).map((c, idx) => (
                  <div key={c.id} className="px-4 py-3 flex items-center justify-between text-sm hover:bg-slate-50">
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="w-5 text-xs font-bold text-slate-400">{idx + 1}</span>
                      <div className="truncate">
                        <span className="font-bold text-slate-900">
                          {c.code}
                          {c.moniker ? ` ${c.moniker}` : ''}
                        </span>
                        <span className="text-slate-500 text-xs block truncate">{c.name}</span>
                      </div>
                    </div>
                    <div className="text-right shrink-0 ml-2 flex items-center gap-3">
                      <span className="font-extrabold text-amber-600 w-5 text-center">{c.gold_count || 0}</span>
                      <span className="font-extrabold text-slate-500 w-5 text-center">{c.silver_count || 0}</span>
                      <span className="font-extrabold text-orange-700 w-5 text-center">{c.bronze_count || 0}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </aside>
        </section>
      </div>
    </div>
  );
}

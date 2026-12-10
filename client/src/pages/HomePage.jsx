import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Award,
  Calendar,
  ChevronRight,
  ClipboardList,
  Flame,
  MapPin,
  Megaphone,
  Pin,
  Trophy,
  Users,
} from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import MedalIcon from '../components/MedalIcon';
import StatusBadge from '../components/StatusBadge';
import PalaroHighlightMarquee from '../components/PalaroHighlightMarquee';

export default function HomePage() {
  const { user } = useAuth();
  const [sports, setSports] = useState([]);
  const [matches, setMatches] = useState([]);
  const [colleges, setColleges] = useState([]);
  const [announcements, setAnnouncements] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      api.get('/sports').catch(() => ({ sports: [] })),
      api.get('/matches').catch(() => ({ matches: [] })),
      api.get('/standings/overview/colleges').catch(() => ({ colleges: [] })),
      api.get('/announcements').catch(() => ({ announcements: [] })),
    ])
      .then(([s, m, c, a]) => {
        setSports(s.sports || []);
        setMatches(m.matches || []);
        setColleges(c.colleges || []);
        setAnnouncements(a.announcements || []);
      })
      .finally(() => setLoading(false));
  }, []);

  const openSportsCount = sports.filter((s) => s.registration_open !== false).length;
  const nextOnCourt = matches
    .filter((m) => m.status === 'ongoing' || m.status === 'scheduled')
    .sort((a, b) => (a.status === 'ongoing' ? -1 : b.status === 'ongoing' ? 1 : 0))
    .slice(0, 4);

  const latestBulletins = [...announcements]
    .sort((a, b) => Number(Boolean(b.is_pinned)) - Number(Boolean(a.is_pinned)))
    .slice(0, 3);

  const isAdmin = user?.role === 'super_admin' || user?.role === 'college_admin';
  const secondaryAction = isAdmin
    ? { to: '/admin', label: 'Admin Dashboard' }
    : { to: user ? '/tryouts' : '/register', label: user ? 'Explore Tryouts' : 'Student Registration' };

  const todayLabel = new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });

  const quickLinks = [
    {
      to: '/schedules',
      icon: Calendar,
      label: 'Match Schedules',
      desc: 'Live scores, court assignments, and daily tip-off times.',
    },
    {
      to: '/brackets',
      icon: Trophy,
      label: 'Brackets & Standings',
      desc: 'Track elimination progression and round-robin tables.',
    },
    {
      to: user ? '/tryouts' : '/login',
      icon: ClipboardList,
      label: 'College Tryouts',
      desc: 'Submit your COR and apply for official college rosters.',
    },
    {
      to: '/medal-tally',
      icon: Award,
      label: 'Medal Tally',
      desc: 'Follow overall Gold, Silver, and Bronze college rankings.',
    },
  ];

  return (
    <div>
      {/* Full-Bleed Campus Hero */}
      <section
        className="relative bg-slate-950 text-white bg-cover bg-center min-h-[540px] flex items-center"
        style={{ backgroundImage: "url('/wmsu-campus.jpg')" }}
      >
        <div className="absolute inset-0 bg-gradient-to-r from-slate-950/85 via-slate-950/55 to-slate-950/35" />
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-transparent to-slate-950/20" />

        <div className="relative max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 pt-12 pb-8 lg:pt-16 lg:pb-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            {/* Left Institutional Editorial Column */}
            <div className="lg:col-span-7 space-y-6">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-md bg-black/55 backdrop-blur-sm border border-white/20 text-[11px] font-semibold uppercase tracking-[0.14em] text-white/95">
                <span className="w-2 h-2 rounded-full bg-rose-400" aria-hidden="true" />
                WMSU Palaro 2026 · {openSportsCount} Events Open
              </div>

              <h1 className="font-serif text-4xl sm:text-5xl lg:text-[3.5rem] font-bold tracking-tight leading-[1.06]">
                Every college.
                <br />
                Every court.
                <br />
                <span className="italic text-rose-200">One season.</span>
              </h1>

              <p className="text-white/85 text-sm sm:text-base max-w-xl leading-relaxed">
                The official Western Mindanao State University intramurals portal for all 17 colleges and the External Studies Unit. Follow brackets, verify match schedules, and represent your contingent.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Link
                  to="/brackets"
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-crimson-800 text-white text-sm font-semibold hover:bg-crimson-700 border border-crimson-600/50 transition"
                >
                  Explore Events &amp; Brackets <ArrowRight className="w-4 h-4" />
                </Link>
                <Link
                  to={secondaryAction.to}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-white/10 backdrop-blur-sm border border-white/25 text-white text-sm font-semibold hover:bg-white/20 transition"
                >
                  {secondaryAction.label}
                </Link>
              </div>

              <div className="grid grid-cols-3 gap-6 sm:flex sm:flex-wrap sm:gap-10 pt-4 border-t border-white/15 max-w-md">
                <div>
                  <div className="text-[11px] font-semibold uppercase tracking-[0.12em] text-white/65">Contingents</div>
                  <div className="font-mono tabular-nums text-2xl sm:text-3xl font-bold mt-0.5">{colleges.length || 18}</div>
                </div>
                <div>
                  <div className="text-[11px] font-semibold uppercase tracking-[0.12em] text-white/65">Sports</div>
                  <div className="font-mono tabular-nums text-2xl sm:text-3xl font-bold mt-0.5">{sports.length}</div>
                </div>
                <div>
                  <div className="text-[11px] font-semibold uppercase tracking-[0.12em] text-white/65">Fixtures</div>
                  <div className="font-mono tabular-nums text-2xl sm:text-3xl font-bold mt-0.5">{matches.length}</div>
                </div>
              </div>
            </div>

            {/* Right Column: Matchday Center */}
            <div className="lg:col-span-5">
              <div className="bg-slate-950/80 backdrop-blur-md border border-white/15 rounded-xl p-4 sm:p-5 space-y-3">
                <div className="flex items-center justify-between text-xs pb-2 border-b border-white/10">
                  <span className="inline-flex items-center gap-1.5 font-bold uppercase tracking-[0.12em] text-white">
                    <Flame className="w-3.5 h-3.5 text-amber-400" /> Matchday Center
                  </span>
                  <span className="text-white/60 font-mono text-[11px]">{todayLabel}</span>
                </div>

                {loading ? (
                  <div className="py-10 text-center text-xs text-white/60" role="status" aria-busy="true">
                    Loading upcoming fixtures...
                  </div>
                ) : nextOnCourt.length === 0 ? (
                  <div className="py-10 px-4 text-center text-xs text-white/70 border border-white/10 rounded-lg bg-white/5">
                    No active or scheduled fixtures yet. Upcoming matchups will appear here once brackets are published.
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {nextOnCourt.map((m) => (
                      <Link
                        key={m.id}
                        to="/schedules"
                        className="block rounded-lg bg-white/5 border border-white/10 p-3 space-y-1.5 hover:bg-white/10 hover:border-white/25 transition"
                      >
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="uppercase tracking-wider font-semibold text-white/75 truncate">
                            {m.sport_name} · {m.status === 'ongoing' ? (
                              <span className="text-amber-300 font-bold">● LIVE</span>
                            ) : (
                              `Round ${m.round}`
                            )}
                          </span>
                          <span className="text-amber-200 font-mono text-[11px] shrink-0 ml-2">
                            {m.scheduled_at
                              ? new Date(m.scheduled_at).toLocaleString('en-US', {
                                  month: 'short',
                                  day: 'numeric',
                                  hour: 'numeric',
                                  minute: '2-digit',
                                })
                              : 'Time TBA'}
                          </span>
                        </div>

                        <div className="flex items-center justify-between text-xs font-semibold">
                          <div className="space-y-1 min-w-0 flex-1">
                            <div className="flex items-center gap-2 truncate">
                              <span className="w-1.5 h-1.5 rounded-full bg-rose-400 shrink-0" />
                              <span className="truncate">{m.team_a_name || 'TBD'}</span>
                              {m.team_a_college && <span className="text-[11px] text-white/50">({m.team_a_college})</span>}
                            </div>
                            <div className="flex items-center gap-2 truncate">
                              <span className="w-1.5 h-1.5 rounded-full bg-amber-300 shrink-0" />
                              <span className="truncate">{m.team_b_name || 'TBD'}</span>
                              {m.team_b_college && <span className="text-[11px] text-white/50">({m.team_b_college})</span>}
                            </div>
                          </div>
                          <span className="font-mono tabular-nums text-xs font-bold text-white/90 bg-white/10 px-2 py-1 rounded ml-3 shrink-0">
                            {m.status === 'ongoing' ? `${m.score_a ?? 0} : ${m.score_b ?? 0}` : 'VS'}
                          </span>
                        </div>

                        <div className="flex items-center gap-1 text-[11px] text-white/55 pt-0.5">
                          <MapPin className="w-3 h-3 shrink-0" /> {m.venue || 'Venue TBA'}
                        </div>
                      </Link>
                    ))}
                  </div>
                )}

                <Link
                  to="/schedules"
                  className="flex items-center justify-center gap-1.5 w-full py-2.5 rounded-lg bg-white/10 border border-white/15 text-xs font-semibold text-white hover:bg-white/15 transition"
                >
                  View Full Schedule <ChevronRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>
          </div>

          {/* Bottom Sport Quick-Jump Strip */}
          {sports.length > 0 && (
            <div className="mt-8 pt-4 border-t border-white/15 flex items-center gap-2 overflow-x-auto pb-1">
              <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-white/55 shrink-0 mr-1">
                Quick Jump:
              </span>
              {sports.map((s) => (
                <Link
                  key={s.id}
                  to={`/brackets?sport_id=${s.id}`}
                  className="shrink-0 px-3 py-1 rounded-md bg-black/50 backdrop-blur-sm border border-white/15 text-xs font-medium text-white/90 hover:bg-white/15 hover:border-white/30 transition"
                >
                  {s.name}
                </Link>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Main Content Container */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-8 space-y-12">
        {/* Student Quick-Access Portal Strip */}
        <section aria-label="Student quick links" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {quickLinks.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.to + item.label}
                to={item.to}
                className="group bg-white rounded-xl border border-stone-200 p-4 hover:border-crimson-800/50 transition flex items-start gap-3.5"
              >
                <span className="p-2.5 rounded-lg bg-crimson-50 text-crimson-800 group-hover:bg-crimson-800 group-hover:text-white transition shrink-0">
                  <Icon className="w-4 h-4" />
                </span>
                <div className="min-w-0">
                  <div className="font-semibold text-sm text-slate-900 flex items-center gap-1">
                    {item.label}
                    <ChevronRight className="w-3.5 h-3.5 text-slate-400 group-hover:translate-x-0.5 transition" />
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">{item.desc}</p>
                </div>
              </Link>
            );
          })}
        </section>

        {/* Leaderboard - Medal Tally */}
        <section aria-label="Medal Tally Leaderboard" className="space-y-4">
          <div className="flex items-end justify-between gap-4 border-b border-stone-200 pb-3">
            <div>
              <div className="text-[11px] font-bold uppercase tracking-[0.14em] text-crimson-800">Leaderboard</div>
              <h2 className="font-serif text-2xl sm:text-3xl font-bold text-slate-900 mt-0.5 flex items-center gap-2">
                <Award className="w-6 h-6 text-amber-600" /> Medal Tally
              </h2>
              <p className="text-sm text-slate-600 mt-1">
                Overall Gold, Silver, and Bronze standings across the 17 colleges and ESU.
              </p>
            </div>
            <Link to="/medal-tally" className="text-xs font-semibold text-crimson-800 hover:underline shrink-0 inline-flex items-center gap-1">
              Full tally <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="bg-white rounded-xl border border-stone-200 overflow-hidden">
            <div className="px-4 sm:px-6 py-3 bg-slate-900 text-white text-[11px] font-bold uppercase tracking-wider flex items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <span className="w-6 text-center">#</span>
                <span>Contingent</span>
              </div>
              <div className="flex items-center gap-3 sm:gap-6 shrink-0">
                <span className="w-8 sm:w-14 flex items-center justify-center gap-1.5" title="Gold">
                  <MedalIcon variant="gold" className="w-4 h-4 shrink-0" />
                  <span className="hidden sm:inline">Gold</span>
                </span>
                <span className="w-8 sm:w-14 flex items-center justify-center gap-1.5" title="Silver">
                  <MedalIcon variant="silver" className="w-4 h-4 shrink-0" />
                  <span className="hidden sm:inline">Silver</span>
                </span>
                <span className="w-8 sm:w-14 flex items-center justify-center gap-1.5" title="Bronze">
                  <MedalIcon variant="bronze" className="w-4 h-4 shrink-0" />
                  <span className="hidden sm:inline">Bronze</span>
                </span>
                <span className="w-10 sm:w-14 text-center">Total</span>
              </div>
            </div>

            {loading ? (
              <div className="px-6 py-10 text-center text-xs text-slate-500" role="status" aria-busy="true">
                Loading medal standings...
              </div>
            ) : colleges.length === 0 ? (
              <div className="px-6 py-10 text-center text-xs text-slate-500">
                No contingent standings available yet.
              </div>
            ) : (
              <div className="divide-y divide-stone-100">
                {colleges.slice(0, 10).map((c, idx) => (
                  <Link
                    key={c.id}
                    to={`/teams?college_id=${c.id}`}
                    className="px-4 sm:px-6 py-3 flex items-center justify-between gap-4 text-sm hover:bg-stone-50 transition"
                  >
                    <div className="flex items-center gap-4 min-w-0">
                      <span
                        className={`w-6 h-6 rounded-md font-mono tabular-nums text-xs font-bold inline-flex items-center justify-center shrink-0 ${
                          idx < 3 ? 'bg-crimson-50 text-crimson-800' : 'text-slate-400'
                        }`}
                      >
                        {idx + 1}
                      </span>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 truncate">
                          <span className="font-bold text-slate-900">{c.code}</span>
                          {c.moniker && (
                            <span className="text-xs font-semibold text-amber-700 truncate">{c.moniker}</span>
                          )}
                        </div>
                        <span className="text-slate-500 text-xs block truncate">{c.name}</span>
                      </div>
                    </div>

                    <div className="shrink-0 flex items-center gap-3 sm:gap-6 font-mono tabular-nums text-xs sm:text-sm">
                      <span className="font-bold text-amber-700 w-8 sm:w-14 text-center">{c.gold_count || 0}</span>
                      <span className="font-bold text-slate-500 w-8 sm:w-14 text-center">{c.silver_count || 0}</span>
                      <span className="font-bold text-orange-700 w-8 sm:w-14 text-center">{c.bronze_count || 0}</span>
                      <span className="font-bold text-slate-900 w-10 sm:w-14 text-center">{c.total_medals || 0}</span>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </section>
      </div>

      {/* Previous Palaro Sliding Highlights */}
      <PalaroHighlightMarquee />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 pb-10 space-y-12">

        {/* Latest Official Bulletins */}
        {latestBulletins.length > 0 && (
          <section className="space-y-4">
            <div className="flex items-end justify-between gap-4 border-b border-stone-200 pb-3">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-[0.14em] text-crimson-800 flex items-center gap-1.5">
                  <Megaphone className="w-3.5 h-3.5" /> Official Bulletin
                </div>
                <h2 className="font-serif text-2xl font-bold text-slate-900 mt-0.5">
                  Campus Advisories &amp; Recaps
                </h2>
              </div>
              <Link to="/news" className="text-xs font-semibold text-crimson-800 hover:underline inline-flex items-center gap-1">
                All announcements <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {latestBulletins.map((post) => (
                <Link
                  key={post.id}
                  to="/news"
                  className={`bg-white rounded-xl border p-5 flex flex-col justify-between gap-3 hover:border-crimson-800/50 transition ${
                    post.is_pinned ? 'border-stone-300 border-l-4 border-l-crimson-800' : 'border-stone-200'
                  }`}
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="font-semibold uppercase tracking-wider text-crimson-800 inline-flex items-center gap-1">
                        {post.is_pinned && <Pin className="w-3 h-3" />}
                        {post.category ? post.category.replace(/_/g, ' ') : 'Bulletin'}
                      </span>
                      <span className="text-slate-400 font-mono">
                        {new Date(post.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                      </span>
                    </div>
                    <h3 className="font-serif font-bold text-base text-slate-900 line-clamp-2 leading-snug">
                      {post.title}
                    </h3>
                    <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed">
                      {post.content}
                    </p>
                  </div>
                  <div className="text-xs font-semibold text-crimson-800 inline-flex items-center gap-1 pt-2 border-t border-stone-100">
                    Read advisory <ArrowRight className="w-3 h-3" />
                  </div>
                </Link>
              ))}
            </div>
          </section>
        )}

        {/* THE SEASON - Events currently in play */}
        <section className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-stone-200 pb-3">
            <div>
              <div className="text-[11px] font-bold uppercase tracking-[0.14em] text-crimson-800">The Season</div>
              <h2 className="font-serif text-2xl sm:text-3xl font-bold text-slate-900 mt-0.5">
                Events Currently in Play
              </h2>
              <p className="text-sm text-slate-600 mt-1">
                Select any sport to open its live tournament bracket and team standings.
              </p>
            </div>
            <Link
              to="/brackets"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-stone-300 bg-white text-xs font-semibold text-slate-800 hover:bg-stone-50 w-fit"
            >
              All Events <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {sports.map((sport) => (
              <Link
                key={sport.id}
                to={`/brackets?sport_id=${sport.id}`}
                className="group bg-white rounded-xl border border-stone-200 p-5 hover:border-crimson-800/60 transition flex flex-col justify-between gap-4"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="text-[11px] font-bold uppercase tracking-wider text-crimson-800">
                      {sport.category}
                    </span>
                    <h3 className="font-serif font-bold text-slate-900 text-lg mt-0.5 group-hover:text-crimson-800 transition">
                      {sport.name}
                    </h3>
                  </div>
                  <StatusBadge status={sport.status} />
                </div>
                <div className="flex items-center justify-between text-xs text-slate-600 pt-3 border-t border-stone-100">
                  <span className="inline-flex items-center gap-1.5 font-medium font-mono tabular-nums">
                    <Users className="w-3.5 h-3.5 text-slate-400" /> {sport.approved_teams_count} Teams
                  </span>
                  <span className={sport.registration_open !== false ? 'text-emerald-700 font-semibold' : 'text-slate-400'}>
                    {sport.registration_open !== false ? 'Reg Open' : 'Reg Closed'}
                  </span>
                  <span className="capitalize text-slate-500">{sport.format.replace(/_/g, ' ')}</span>
                </div>
              </Link>
            ))}
          </div>
        </section>

        {/* Participating Colleges */}
        <section className="space-y-4">
          <div className="flex items-end justify-between border-b border-stone-200 pb-3">
            <div>
              <div className="text-[11px] font-bold uppercase tracking-[0.14em] text-crimson-800">Contingents</div>
              <h2 className="font-serif text-xl sm:text-2xl font-bold text-slate-900 mt-0.5">
                Participating Colleges &amp; ESU
              </h2>
              <p className="text-sm text-slate-600">Select a college to inspect its official teams and rosters.</p>
            </div>
            <Link to="/teams" className="text-xs font-semibold text-crimson-800 hover:underline shrink-0">
              Browse all teams →
            </Link>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
            {colleges.map((c) => (
              <Link
                key={c.id}
                to={`/teams?college_id=${c.id}`}
                className="bg-white rounded-xl border border-stone-200 p-3.5 hover:border-crimson-800/50 transition group"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-bold text-crimson-800 group-hover:underline">{c.code}</span>
                  {(c.total_medals > 0) && (
                    <span className="font-mono tabular-nums text-[11px] font-semibold px-1.5 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200">
                      {c.total_medals}M
                    </span>
                  )}
                </div>
                <div className="text-xs font-semibold text-amber-700 mt-0.5">{c.moniker || 'Contingent'}</div>
                <div className="text-[11px] text-slate-500 truncate mt-0.5" title={c.name}>
                  {c.name}
                </div>
              </Link>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}

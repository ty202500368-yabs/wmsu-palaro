import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Calendar, Megaphone, Pin, Search, Trophy, Users, ArrowRight } from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';

const CATEGORY_META = {
  general_news: { label: 'General News', badge: 'bg-sky-100 text-sky-800 border-sky-200' },
  schedule_update: { label: 'Schedule Update', badge: 'bg-amber-100 text-amber-800 border-amber-200' },
  result_recap: { label: 'Result Recap', badge: 'bg-emerald-100 text-emerald-800 border-emerald-200' },
  advisory: { label: 'Advisory', badge: 'bg-rose-100 text-rose-800 border-rose-200' },
};

export default function NewsPage() {
  const { user } = useAuth();
  const [announcements, setAnnouncements] = useState([]);
  const [sports, setSports] = useState([]);
  const [category, setCategory] = useState('');
  const [sportId, setSportId] = useState('');
  const [q, setQ] = useState('');
  const [selectedPost, setSelectedPost] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/sports').then((res) => setSports(res.sports || [])).catch(() => {});
  }, []);

  useEffect(() => {
    setLoading(true);
    const params = new URLSearchParams();
    if (category) params.set('category', category);
    if (sportId) params.set('sport_id', sportId);
    if (q) params.set('q', q);

    api
      .get(`/announcements?${params.toString()}`)
      .then((res) => setAnnouncements(res.announcements || []))
      .catch(() => setAnnouncements([]))
      .finally(() => setLoading(false));
  }, [category, sportId, q]);

  const pinned = announcements.filter((a) => a.is_pinned);
  const regular = announcements.filter((a) => !a.is_pinned);

  return (
    <div className="space-y-8">
      {/* Header + Quick Student Actions */}
      <div className="bg-gradient-to-r from-crimson-900 via-crimson-800 to-crimson-700 text-white rounded-2xl p-6 sm:p-8 shadow-md flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-amber-300">
            <Megaphone className="w-4 h-4" /> Official Palaro Bulletin
          </div>
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight">
            News & Sports Event Announcements
          </h1>
          <p className="text-sm text-white/80 max-w-2xl">
            {user
              ? `Welcome back, ${user.full_name}! Stay updated on schedule changes, advisories, and match recaps.`
              : 'Latest advisories, schedule updates, and competition recaps from the WMSU Palaro Committee.'}
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5 shrink-0">
          {user?.role === 'student' && (
            <Link
              to="/my-teams"
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-amber-400 text-slate-950 text-xs font-bold hover:bg-amber-300 transition"
            >
              <Users className="w-4 h-4" /> My Teams & Roster
            </Link>
          )}
          <Link
            to="/schedules"
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-white/15 border border-white/25 text-white text-xs font-semibold hover:bg-white/25 transition"
          >
            <Calendar className="w-4 h-4" /> Match Schedules
          </Link>
          <Link
            to="/brackets"
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-white/15 border border-white/25 text-white text-xs font-semibold hover:bg-white/25 transition"
          >
            <Trophy className="w-4 h-4" /> Brackets
          </Link>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setCategory('')}
            className={`px-3.5 py-1.5 rounded-full text-xs font-semibold border transition ${
              category === '' ? 'bg-crimson-800 text-white border-crimson-800' : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
            }`}
          >
            All Updates
          </button>
          {Object.entries(CATEGORY_META).map(([key, meta]) => (
            <button
              key={key}
              onClick={() => setCategory(key)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold border transition ${
                category === key
                  ? 'bg-crimson-800 text-white border-crimson-800'
                  : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
              }`}
            >
              {meta.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap sm:flex-nowrap gap-2">
          <select
            value={sportId}
            onChange={(e) => setSportId(e.target.value)}
            className="px-3 py-2 text-sm rounded-xl border border-slate-300 bg-white"
          >
            <option value="">All Sports</option>
            {sports.map((s) => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </select>
          <div className="relative flex-1 sm:w-56">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search announcements..."
              className="w-full pl-9 pr-3 py-2 text-sm rounded-xl border border-slate-300 bg-white"
            />
          </div>
        </div>
      </div>

      {loading ? (
        <div className="text-center py-12 text-slate-500">Loading announcements...</div>
      ) : announcements.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-slate-500">
          No announcements found matching your filters.
        </div>
      ) : (
        <div className="space-y-6">
          {/* Pinned Featured Announcements */}
          {pinned.length > 0 && (
            <div className="space-y-4">
              {pinned.map((post) => {
                const meta = CATEGORY_META[post.category] || CATEGORY_META.general_news;
                return (
                  <article
                    key={post.id}
                    className="bg-white rounded-2xl border-2 border-crimson-800/25 p-6 shadow-sm space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-crimson-800 text-white">
                          <Pin className="w-3 h-3" /> Pinned
                        </span>
                        <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold border ${meta.badge}`}>
                          {meta.label}
                        </span>
                        {post.sport_name && (
                          <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-700">
                            {post.sport_name}
                          </span>
                        )}
                      </div>
                      <span className="text-xs text-slate-500">
                        {new Date(post.created_at).toLocaleDateString('en-US', {
                          month: 'short',
                          day: 'numeric',
                          year: 'numeric',
                        })}
                      </span>
                    </div>
                    <h2 className="text-xl font-extrabold text-slate-900">{post.title}</h2>
                    <p className="text-sm text-slate-600 leading-relaxed whitespace-pre-line line-clamp-3">
                      {post.content}
                    </p>
                    <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-xs text-slate-500">
                      <span>Posted by {post.author_name || 'WMSU Palaro Committee'}</span>
                      <button
                        onClick={() => setSelectedPost(post)}
                        className="text-crimson-800 font-bold hover:underline inline-flex items-center gap-1"
                      >
                        Read full post <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          {/* Regular Feed */}
          {regular.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {regular.map((post) => {
                const meta = CATEGORY_META[post.category] || CATEGORY_META.general_news;
                return (
                  <article
                    key={post.id}
                    className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs hover:border-crimson-700/40 transition flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold border ${meta.badge}`}>
                            {meta.label}
                          </span>
                          {post.sport_name && (
                            <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-700">
                              {post.sport_name}
                            </span>
                          )}
                        </div>
                        <span className="text-xs text-slate-400">
                          {new Date(post.created_at).toLocaleDateString('en-US', {
                            month: 'short',
                            day: 'numeric',
                          })}
                        </span>
                      </div>
                      <h3 className="text-lg font-bold text-slate-900">{post.title}</h3>
                      <p className="text-sm text-slate-600 leading-relaxed whitespace-pre-line line-clamp-3">
                        {post.content}
                      </p>
                    </div>

                    <div className="flex items-center justify-between pt-3 border-t border-slate-100 text-xs text-slate-500">
                      <span>{post.author_name || 'WMSU Palaro Committee'}</span>
                      <button
                        onClick={() => setSelectedPost(post)}
                        className="text-crimson-800 font-bold hover:underline inline-flex items-center gap-1"
                      >
                        Read more <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Full Article Modal */}
      {selectedPost && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-2xl w-full p-6 sm:p-8 space-y-4 shadow-2xl max-h-[85vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-xs font-semibold border ${
                      (CATEGORY_META[selectedPost.category] || CATEGORY_META.general_news).badge
                    }`}
                  >
                    {(CATEGORY_META[selectedPost.category] || CATEGORY_META.general_news).label}
                  </span>
                  {selectedPost.sport_name && (
                    <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-700">
                      {selectedPost.sport_name}
                    </span>
                  )}
                </div>
                <h2 className="text-2xl font-extrabold text-slate-900">{selectedPost.title}</h2>
                <div className="text-xs text-slate-500">
                  By {selectedPost.author_name || 'WMSU Palaro Committee'} ·{' '}
                  {new Date(selectedPost.created_at).toLocaleString()}
                </div>
              </div>
              <button
                onClick={() => setSelectedPost(null)}
                className="text-slate-400 hover:text-slate-700 font-bold text-lg"
              >
                ✕
              </button>
            </div>
            <div className="pt-3 border-t border-slate-100 text-sm text-slate-700 leading-relaxed whitespace-pre-line">
              {selectedPost.content}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

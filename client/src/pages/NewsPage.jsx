import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Calendar, ClipboardList, Megaphone, Pin, Search, Trophy } from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import PageHeader from '../components/PageHeader';
import Modal from '../components/Modal';
import { EmptyState, SkeletonGrid } from '../components/LoadingState';

const CATEGORY_META = {
  general_news: { label: 'General News', badge: 'bg-sky-50 text-sky-800 border-sky-200' },
  schedule_update: { label: 'Schedule Update', badge: 'bg-amber-50 text-amber-800 border-amber-200' },
  result_recap: { label: 'Result Recap', badge: 'bg-emerald-50 text-emerald-800 border-emerald-200' },
  advisory: { label: 'Advisory', badge: 'bg-rose-50 text-rose-800 border-rose-200' },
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
    <div className="space-y-6">
      <PageHeader
        eyebrow="Official Palaro Bulletin"
        title="News & Sports Announcements"
        description={
          user
            ? `Welcome back, ${user.full_name}. Stay informed on schedule shifts, advisories, and competition recaps.`
            : 'Official advisories, schedule updates, and competition recaps from the WMSU Palaro Committee.'
        }
        actions={
          <>
            {user?.role === 'student' && (
              <Link
                to="/tryouts"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-crimson-800 text-white text-xs font-semibold hover:bg-crimson-700 transition"
              >
                <ClipboardList className="w-3.5 h-3.5" /> Tryouts
              </Link>
            )}
            <Link
              to="/schedules"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-stone-300 bg-white text-slate-700 text-xs font-semibold hover:bg-stone-50 transition"
            >
              <Calendar className="w-3.5 h-3.5" /> Schedules
            </Link>
            <Link
              to="/brackets"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-stone-300 bg-white text-slate-700 text-xs font-semibold hover:bg-stone-50 transition"
            >
              <Trophy className="w-3.5 h-3.5" /> Brackets
            </Link>
          </>
        }
      >
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setCategory('')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition ${
                category === ''
                  ? 'bg-crimson-800 text-white border-crimson-800'
                  : 'bg-white text-slate-600 border-stone-200 hover:bg-stone-50'
              }`}
            >
              All Updates
            </button>
            {Object.entries(CATEGORY_META).map(([key, meta]) => (
              <button
                type="button"
                key={key}
                onClick={() => setCategory(key)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition ${
                  category === key
                    ? 'bg-crimson-800 text-white border-crimson-800'
                    : 'bg-white text-slate-600 border-stone-200 hover:bg-stone-50'
                }`}
              >
                {meta.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap sm:flex-nowrap gap-2">
            <select
              aria-label="Filter by sport"
              value={sportId}
              onChange={(e) => setSportId(e.target.value)}
              className="px-3 py-2 text-sm rounded-lg border border-stone-300 bg-white focus:outline-none focus:ring-2 focus:ring-crimson-800/20 focus:border-crimson-800"
            >
              <option value="">All Sports</option>
              {sports.map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
            <div className="relative flex-1 sm:w-56">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" aria-hidden="true" />
              <input
                aria-label="Search announcements"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search announcements..."
                className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-stone-300 bg-stone-50/50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-crimson-800/20 focus:border-crimson-800"
              />
            </div>
          </div>
        </div>
      </PageHeader>

      {loading ? (
        <SkeletonGrid count={4} columns="grid-cols-1 md:grid-cols-2" />
      ) : announcements.length === 0 ? (
        <EmptyState
          icon={Megaphone}
          title="No announcements found"
          description="No official posts match your current category or search query."
        />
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
                    className="bg-white rounded-xl border border-stone-200 border-l-4 border-l-crimson-800 p-6 space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-[11px] font-bold bg-crimson-800 text-white uppercase tracking-wider">
                          <Pin className="w-3 h-3" /> Pinned
                        </span>
                        <span className={`px-2.5 py-0.5 rounded-md text-[11px] font-semibold border ${meta.badge}`}>
                          {meta.label}
                        </span>
                        {post.sport_name && (
                          <span className="px-2.5 py-0.5 rounded-md text-[11px] font-medium bg-stone-100 text-slate-700 border border-stone-200">
                            {post.sport_name}
                          </span>
                        )}
                      </div>
                      <span className="text-xs font-mono text-slate-500">
                        {new Date(post.created_at).toLocaleDateString('en-US', {
                          month: 'short',
                          day: 'numeric',
                          year: 'numeric',
                        })}
                      </span>
                    </div>
                    <h2 className="font-serif text-xl sm:text-2xl font-bold text-slate-900">{post.title}</h2>
                    <p className="text-sm text-slate-600 leading-relaxed whitespace-pre-line line-clamp-3">
                      {post.content}
                    </p>
                    <div className="flex items-center justify-between pt-3 border-t border-stone-100 text-xs text-slate-500">
                      <span>Posted by {post.author_name || 'WMSU Palaro Committee'}</span>
                      <button
                        type="button"
                        onClick={() => setSelectedPost(post)}
                        className="text-crimson-800 font-semibold hover:underline inline-flex items-center gap-1"
                      >
                        Read full notice <ArrowRight className="w-3.5 h-3.5" />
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
                    className="bg-white rounded-xl border border-stone-200 p-5 hover:border-crimson-800/40 transition flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className={`px-2.5 py-0.5 rounded-md text-[11px] font-semibold border ${meta.badge}`}>
                            {meta.label}
                          </span>
                          {post.sport_name && (
                            <span className="px-2.5 py-0.5 rounded-md text-[11px] font-medium bg-stone-100 text-slate-700 border border-stone-200">
                              {post.sport_name}
                            </span>
                          )}
                        </div>
                        <span className="text-xs font-mono text-slate-400">
                          {new Date(post.created_at).toLocaleDateString('en-US', {
                            month: 'short',
                            day: 'numeric',
                          })}
                        </span>
                      </div>
                      <h3 className="font-serif text-lg font-bold text-slate-900 leading-snug">{post.title}</h3>
                      <p className="text-sm text-slate-600 leading-relaxed whitespace-pre-line line-clamp-3">
                        {post.content}
                      </p>
                    </div>

                    <div className="flex items-center justify-between pt-3 border-t border-stone-100 text-xs text-slate-500">
                      <span>{post.author_name || 'WMSU Palaro Committee'}</span>
                      <button
                        type="button"
                        onClick={() => setSelectedPost(post)}
                        className="text-crimson-800 font-semibold hover:underline inline-flex items-center gap-1"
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

      <Modal
        open={Boolean(selectedPost)}
        onClose={() => setSelectedPost(null)}
        maxWidth="max-w-2xl"
        eyebrow={
          selectedPost
            ? `${(CATEGORY_META[selectedPost.category] || CATEGORY_META.general_news).label}${
                selectedPost.sport_name ? ` · ${selectedPost.sport_name}` : ''
              }`
            : ''
        }
        title={selectedPost?.title}
        subtitle={
          selectedPost
            ? `By ${selectedPost.author_name || 'WMSU Palaro Committee'} · ${new Date(selectedPost.created_at).toLocaleString()}`
            : ''
        }
      >
        {selectedPost && (
          <div className="pt-3 border-t border-stone-100 text-sm text-slate-700 leading-relaxed whitespace-pre-line">
            {selectedPost.content}
          </div>
        )}
      </Modal>
    </div>
  );
}

import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Award, ClipboardList, History, ShieldAlert, Users } from 'lucide-react';
import { api } from '../api/client';
import CorUploader from './CorUploader';
import StatusBadge from './StatusBadge';

function formatDate(value) {
  if (!value) return 'TBA';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'TBA';
  return date.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
}

export default function AthleteSummaryCard({ user, onCorUpdated }) {
  const [summary, setSummary] = useState({
    active_assignment: null,
    teams: [],
    tryout_applications: [],
    assignment_history: [],
  });
  const [loading, setLoading] = useState(true);
  const [summaryError, setSummaryError] = useState('');

  async function loadSummary() {
    setLoading(true);
    setSummaryError('');
    try {
      const res = await api.get('/auth/profile/summary');
      setSummary({
        active_assignment: res.active_assignment || null,
        teams: res.teams || [],
        tryout_applications: res.tryout_applications || [],
        assignment_history: res.assignment_history || [],
      });
    } catch (err) {
      setSummaryError(err.message || 'Failed to load athlete summary.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadSummary();
  }, []);

  const active = summary.active_assignment;

  return (
    <section className="bg-white rounded-xl border border-stone-200 p-5 sm:p-6 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-stone-100">
        <div>
          <h2 className="font-serif text-lg font-bold text-slate-900 flex items-center gap-2">
            <Award className="w-4 h-4 text-crimson-800" /> Student Athlete Summary
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            COR verification, official sport assignment, team rosters, and tryout activity.
          </p>
        </div>
        <div className="flex items-center gap-3 text-xs font-semibold">
          <Link to="/tryouts" className="text-crimson-800 hover:text-crimson-700 underline-offset-2 hover:underline">
            Go to Tryouts
          </Link>
          <span className="text-stone-300">·</span>
          <Link to="/teams" className="text-crimson-800 hover:text-crimson-700 underline-offset-2 hover:underline">
            View Teams
          </Link>
        </div>
      </div>

      {/* COR Verification & File Upload */}
      <CorUploader
        corUrl={user?.cor_url}
        corVerified={Boolean(user?.cor_verified)}
        onUploaded={onCorUpdated}
        className="rounded-lg border border-stone-200 bg-stone-50/70 p-4"
      />

      {user?.requires_tryout_auth && (
        <div className="p-3.5 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-start gap-2.5">
          <ShieldAlert className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
          <span>
            Your previous sport assignment was released. Obtain College Admin tryout authorization before applying for a new sport tryout.
          </span>
        </div>
      )}

      {summaryError ? (
        <div role="alert" className="p-3.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-sm flex items-center justify-between gap-3">
          <span>{summaryError}</span>
          <button
            type="button"
            onClick={loadSummary}
            className="text-xs font-semibold underline hover:no-underline shrink-0"
          >
            Retry
          </button>
        </div>
      ) : loading ? (
        <div className="text-sm text-slate-500 py-4" role="status" aria-busy="true">
          Loading athlete summary...
        </div>
      ) : (
        <div className="space-y-6">
          {/* Official Sport Assignment */}
          <div className="space-y-2.5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
              <Award className="w-3.5 h-3.5 text-amber-600" /> Official Sport Assignment
            </h3>
            {active ? (
              <div className="rounded-lg border border-stone-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="font-serif text-base font-bold text-slate-900">
                    {active.sport_name}
                    {active.sport_category ? (
                      <span className="text-xs font-sans font-medium text-slate-500 ml-2">
                        ({active.sport_category})
                      </span>
                    ) : null}
                  </div>
                  <div className="text-xs text-slate-600 mt-1">
                    Team: <span className="font-semibold text-slate-800">{active.team_name}</span> · {active.college_code}
                    {active.jersey_number ? ` · Jersey #${active.jersey_number}` : ''}
                    {active.position ? ` · ${active.position}` : ''}
                  </div>
                </div>
                <StatusBadge status="active" />
              </div>
            ) : (
              <div className="rounded-lg border border-dashed border-stone-300 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-sm text-slate-600">
                <span>You do not have an active official sport assignment yet.</span>
                <Link
                  to="/tryouts"
                  className="text-xs font-semibold text-crimson-800 hover:text-crimson-700 whitespace-nowrap"
                >
                  Browse Tryouts →
                </Link>
              </div>
            )}
          </div>

          {/* Teams */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5 text-crimson-800" /> Teams &amp; Rosters ({summary.teams.length})
              </h3>
              <Link to="/teams" className="text-xs font-semibold text-crimson-800 hover:text-crimson-700">
                View Teams →
              </Link>
            </div>
            {summary.teams.length > 0 ? (
              <div className="divide-y divide-stone-100 rounded-lg border border-stone-200">
                {summary.teams.map((team) => (
                  <div key={team.id} className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <div className="text-sm font-semibold text-slate-900">
                        {team.name}
                        <span className="text-xs font-normal text-slate-500 ml-2">
                          {team.sport_name} · {team.college_code}
                        </span>
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5 flex flex-wrap gap-2">
                        {team.is_captain && <span className="font-semibold text-crimson-800">Team Captain</span>}
                        {team.is_member && (
                          <span>
                            Rostered Player
                            {team.jersey_number ? ` (#${team.jersey_number})` : ''}
                            {team.position ? ` · ${team.position}` : ''}
                          </span>
                        )}
                      </div>
                    </div>
                    <StatusBadge status={team.status} />
                  </div>
                ))}
              </div>
            ) : (
              <div className="rounded-lg border border-dashed border-stone-300 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-sm text-slate-600">
                <span>You haven&apos;t been assigned to an official college team yet.</span>
                <Link to="/tryouts" className="text-xs font-semibold text-crimson-800 hover:text-crimson-700 whitespace-nowrap">
                  Apply for Tryouts →
                </Link>
              </div>
            )}
          </div>

          {/* Tryout Applications */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                <ClipboardList className="w-3.5 h-3.5 text-crimson-800" /> Recent Tryout Applications ({summary.tryout_applications.length})
              </h3>
              <Link to="/tryouts" className="text-xs font-semibold text-crimson-800 hover:text-crimson-700">
                View All Tryouts →
              </Link>
            </div>
            {summary.tryout_applications.length > 0 ? (
              <div className="divide-y divide-stone-100 rounded-lg border border-stone-200">
                {summary.tryout_applications.map((app) => (
                  <div key={app.id} className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <div className="text-sm font-semibold text-slate-900">{app.tryout_title}</div>
                      <div className="text-xs text-slate-500 mt-0.5">
                        {app.sport_name} · {formatDate(app.tryout_date)}
                        {app.venue ? ` · ${app.venue}` : ''}
                        {app.total_score != null ? ` · Score: ${app.total_score}` : ''}
                      </div>
                    </div>
                    <StatusBadge status={app.status} />
                  </div>
                ))}
              </div>
            ) : (
              <div className="rounded-lg border border-dashed border-stone-300 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-sm text-slate-600">
                <span>You haven&apos;t applied to any sports tryouts yet.</span>
                <Link to="/tryouts" className="text-xs font-semibold text-crimson-800 hover:text-crimson-700 whitespace-nowrap">
                  Explore Tryouts →
                </Link>
              </div>
            )}
          </div>

          {/* Assignment History */}
          {summary.assignment_history.length > 0 && (
            <div className="space-y-2.5">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                <History className="w-3.5 h-3.5 text-slate-500" /> Assignment History
              </h3>
              <div className="divide-y divide-stone-100 rounded-lg border border-stone-200">
                {summary.assignment_history.map((item) => (
                  <div key={item.id} className="p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-xs">
                    <div>
                      <span className="font-semibold text-slate-800 capitalize">{item.action.replace(/_/g, ' ')}</span>
                      {item.sport_name ? ` · ${item.sport_name}` : ''}
                      {item.team_name ? ` (${item.team_name})` : ''}
                      {item.reason ? ` — ${item.reason}` : ''}
                    </div>
                    <span className="text-slate-400 shrink-0">{formatDate(item.created_at)}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}

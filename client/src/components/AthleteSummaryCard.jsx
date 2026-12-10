import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Award, History, Users } from 'lucide-react';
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
            COR verification, official sport assignment, and college team rosters.
          </p>
        </div>
        <div className="flex items-center gap-3 text-xs font-semibold">
          <Link to="/lineups" className="text-crimson-800 hover:text-crimson-700 underline-offset-2 hover:underline">
            View College Lineups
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
                  to="/lineups"
                  className="text-xs font-semibold text-crimson-800 hover:text-crimson-700 whitespace-nowrap"
                >
                  View College Lineups →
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
              <Link to="/lineups" className="text-xs font-semibold text-crimson-800 hover:text-crimson-700">
                View Lineups →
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
                <Link to="/lineups" className="text-xs font-semibold text-crimson-800 hover:text-crimson-700 whitespace-nowrap">
                  View College Lineups →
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

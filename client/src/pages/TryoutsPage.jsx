import { useEffect, useState } from 'react';
import { Award, Bell, Calendar, CheckCircle2, ClipboardCheck, FileText, MapPin, Search, Users } from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import StatusBadge from '../components/StatusBadge';
import ConfirmModal from '../components/ConfirmModal';

export default function TryoutsPage() {
  const { user } = useAuth();
  const [tab, setTab] = useState('available');
  const [tryouts, setTryouts] = useState([]);
  const [myApps, setMyApps] = useState([]);
  const [activeAssignment, setActiveAssignment] = useState(null);
  const [notifications, setNotifications] = useState([]);
  const [q, setQ] = useState('');
  const [selectedTryout, setSelectedTryout] = useState(null);
  const [applyNotes, setApplyNotes] = useState('');
  const [corUrl, setCorUrl] = useState('');
  const [corStatus, setCorStatus] = useState({ url: '', verified: false });
  const [withdrawTarget, setWithdrawTarget] = useState(null);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  async function loadAll() {
    setLoading(true);
    try {
      const [tRes, aRes, nRes, meRes] = await Promise.all([
        api.get(`/tryouts${q ? `?q=${encodeURIComponent(q)}` : ''}`),
        api.get('/tryouts/my/applications'),
        api.get('/auth/notifications'),
        api.get('/auth/me'),
      ]);
      setTryouts(tRes.tryouts || []);
      setMyApps(aRes.applications || []);
      setActiveAssignment(aRes.active_assignment || null);
      setNotifications(nRes.notifications || []);
      if (meRes.user) {
        setCorStatus({ url: meRes.user.cor_url || '', verified: Boolean(meRes.user.cor_verified) });
        if (!corUrl && meRes.user.cor_url) setCorUrl(meRes.user.cor_url);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAll();
  }, [q]);

  async function handleSaveCor(e) {
    e.preventDefault();
    setError('');
    try {
      const res = await api.post('/auth/cor', { cor_url: corUrl });
      setCorStatus({ url: res.cor.cor_url, verified: res.cor.cor_verified });
      setNotice('COR submitted for College Admin verification.');
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleApply(tryoutId) {
    setError('');
    setNotice('');
    try {
      await api.post(`/tryouts/${tryoutId}/apply`, { eligibility_notes: applyNotes });
      setSelectedTryout(null);
      setApplyNotes('');
      setNotice('Tryout application submitted!');
      await loadAll();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleWithdraw(appId) {
    setError('');
    try {
      await api.patch(`/tryouts/applications/${appId}/withdraw`, {});
      setNotice('Application withdrawn.');
      await loadAll();
    } catch (err) {
      setError(err.message);
    }
  }

  async function markNotificationRead(id) {
    await api.patch(`/auth/notifications/${id}/read`, {});
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, is_read: true } : n)));
  }

  const appByTryoutId = new Map(myApps.map((a) => [a.tryout_id, a]));
  const unreadNotifications = notifications.filter((n) => !n.is_read);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Sports Tryouts & Official Assignment</h1>
        <p className="text-sm text-slate-500">
          Browse college tryouts, upload your Certificate of Registration (COR), and track your selection status.
        </p>
      </div>

      {/* Official Assignment & COR Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-crimson-800 flex items-center gap-1.5">
              <Award className="w-4 h-4 text-amber-500" /> Official Sports Assignment
            </span>
            {activeAssignment && <StatusBadge status="active" />}
          </div>
          {activeAssignment ? (
            <div>
              <div className="text-lg font-extrabold text-slate-900">{activeAssignment.sport_name}</div>
              <div className="text-sm text-slate-600">
                {activeAssignment.team_name} ({activeAssignment.college_code})
                {activeAssignment.jersey_number ? ` · #${activeAssignment.jersey_number}` : ''}
                {activeAssignment.position ? ` · ${activeAssignment.position}` : ''}
              </div>
              <p className="text-xs text-slate-500 mt-1">
                You may officially participate in only one sport during the current intramural period.
              </p>
            </div>
          ) : (
            <p className="text-sm text-slate-500">
              No active official sport assignment yet. Apply for a tryout and get selected by your College Admin!
            </p>
          )}
        </div>

        {user?.role === 'student' && (
          <form onSubmit={handleSaveCor} className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                <FileText className="w-4 h-4 text-crimson-800" /> Certificate of Registration (COR)
              </span>
              {corStatus.url && (
                <span
                  className={`text-xs font-semibold px-2.5 py-0.5 rounded-full border ${
                    corStatus.verified
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      : 'bg-amber-50 text-amber-800 border-amber-200'
                  }`}
                >
                  {corStatus.verified ? 'Verified' : 'Pending Verification'}
                </span>
              )}
            </div>
            <div className="flex gap-2">
              <input
                required
                value={corUrl}
                onChange={(e) => setCorUrl(e.target.value)}
                placeholder="Paste Google Drive / COR document link or reference..."
                className="flex-1 px-3 py-2 text-sm rounded-xl border border-slate-300"
              />
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 shrink-0"
              >
                Save COR
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Notifications */}
      {unreadNotifications.length > 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 space-y-2">
          <div className="text-xs font-bold uppercase tracking-wider text-amber-900 flex items-center gap-1.5">
            <Bell className="w-4 h-4" /> Notifications ({unreadNotifications.length})
          </div>
          <div className="space-y-1.5">
            {unreadNotifications.slice(0, 4).map((n) => (
              <div key={n.id} className="flex items-center justify-between gap-2 text-sm text-amber-950 bg-white/70 rounded-xl px-3 py-2">
                <div>
                  <span className="font-bold">{n.title}:</span> {n.message}
                </div>
                <button
                  onClick={() => markNotificationRead(n.id)}
                  className="text-xs font-semibold text-crimson-800 hover:underline shrink-0"
                >
                  Dismiss
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {error && <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm">{error}</div>}
      {notice && <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-sm">{notice}</div>}

      {/* Tabs + Search */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 pb-2">
        <div className="flex gap-2">
          <button
            onClick={() => setTab('available')}
            className={`px-4 py-2 text-sm font-semibold rounded-lg transition ${
              tab === 'available' ? 'bg-crimson-800 text-white' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            Available Tryouts
          </button>
          <button
            onClick={() => setTab('applications')}
            className={`px-4 py-2 text-sm font-semibold rounded-lg transition ${
              tab === 'applications' ? 'bg-crimson-800 text-white' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            My Applications ({myApps.length})
          </button>
        </div>

        {tab === 'available' && (
          <div className="relative sm:w-64">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search sport or college..."
              className="w-full pl-9 pr-3 py-2 text-sm rounded-xl border border-slate-300 bg-white"
            />
          </div>
        )}
      </div>

      {loading ? (
        <div className="text-center py-12 text-slate-500">Loading tryouts...</div>
      ) : tab === 'available' ? (
        tryouts.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-slate-500">
            No open tryouts available right now.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {tryouts.map((t) => {
              const myApp = appByTryoutId.get(t.id);
              const slotsLeft = Math.max(0, t.slots - (t.applicants_count || 0));
              return (
                <div key={t.id} className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs flex flex-col justify-between gap-4">
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="text-xs font-bold uppercase text-crimson-800">{t.college_code} · {t.sport_name}</span>
                        <h3 className="font-bold text-slate-900 text-lg">{t.title}</h3>
                      </div>
                      <StatusBadge status={myApp ? myApp.status : t.status} />
                    </div>
                    <div className="text-xs text-slate-600 space-y-1 pt-1">
                      <div className="flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5 text-slate-400" />
                        {t.tryout_date ? new Date(t.tryout_date).toLocaleDateString() : 'Date TBA'}
                        {t.tryout_time ? ` · ${t.tryout_time}` : ''}
                      </div>
                      <div className="flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-slate-400" /> {t.venue || 'Venue TBA'}
                      </div>
                      <div className="flex items-center gap-1.5">
                        <Users className="w-3.5 h-3.5 text-slate-400" /> {slotsLeft} of {t.slots} slots left
                      </div>
                      {t.application_deadline && (
                        <div className="text-amber-700 font-medium">
                          Deadline: {new Date(t.application_deadline).toLocaleDateString()}
                        </div>
                      )}
                    </div>
                  </div>

                  <button
                    onClick={() => setSelectedTryout(t)}
                    className="w-full py-2.5 rounded-xl bg-crimson-800 text-white text-xs font-bold hover:bg-crimson-700 transition"
                  >
                    {myApp ? 'View Application Details' : 'View Details / Apply'}
                  </button>
                </div>
              );
            })}
          </div>
        )
      ) : myApps.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-slate-500">
          You haven&apos;t applied to any tryouts yet.
        </div>
      ) : (
        <div className="space-y-4">
          {myApps.map((a) => (
            <div key={a.id} className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <span className="text-xs font-bold uppercase text-crimson-800">{a.college_code} · {a.sport_name}</span>
                  <h3 className="font-bold text-slate-900 text-lg">{a.tryout_title}</h3>
                  <div className="text-xs text-slate-500">
                    {a.tryout_date ? new Date(a.tryout_date).toLocaleDateString() : 'Date TBA'}
                    {a.tryout_time ? ` · ${a.tryout_time}` : ''} · {a.venue || 'Venue TBA'}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge status={a.status} />
                  {['pending', 'approved_for_tryout'].includes(a.status) && (
                    <button
                      onClick={() => setWithdrawTarget(a)}
                      className="px-3 py-1 rounded-lg border border-rose-200 text-rose-700 text-xs font-semibold hover:bg-rose-50"
                    >
                      Withdraw
                    </button>
                  )}
                </div>
              </div>

              {(a.total_score !== null && a.total_score !== undefined) && (
                <div className="bg-slate-50 rounded-xl p-3 border border-slate-100 text-xs space-y-1">
                  <div className="font-bold text-slate-800 flex items-center gap-1.5">
                    <ClipboardCheck className="w-4 h-4 text-crimson-800" />
                    Evaluation Score: {a.total_score} / 100
                  </div>
                  {a.evaluation_remarks && <p className="text-slate-600">Remarks: {a.evaluation_remarks}</p>}
                </div>
              )}

              {a.decision_notes && (
                <div className="text-xs text-slate-600 flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" /> Decision Note: {a.decision_notes}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Tryout Details & Apply Modal */}
      {selectedTryout && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="text-xs font-bold uppercase text-crimson-800">
                  {selectedTryout.college_code} · {selectedTryout.sport_name}
                </span>
                <h3 className="text-xl font-extrabold text-slate-900">{selectedTryout.title}</h3>
              </div>
              <button onClick={() => setSelectedTryout(null)} className="text-slate-400 hover:text-slate-700 font-bold">✕</button>
            </div>

            {selectedTryout.description && (
              <p className="text-sm text-slate-600 leading-relaxed">{selectedTryout.description}</p>
            )}
            {selectedTryout.eligibility_requirements && (
              <div className="bg-slate-50 rounded-xl p-3 text-xs text-slate-700">
                <div className="font-bold uppercase text-slate-500 mb-1">Eligibility Requirements</div>
                {selectedTryout.eligibility_requirements}
              </div>
            )}
            {selectedTryout.instructions && (
              <div className="bg-slate-50 rounded-xl p-3 text-xs text-slate-700">
                <div className="font-bold uppercase text-slate-500 mb-1">Instructions</div>
                {selectedTryout.instructions}
              </div>
            )}

            {appByTryoutId.has(selectedTryout.id) ? (
              <div className="p-3 rounded-xl bg-sky-50 border border-sky-200 text-sky-900 text-sm">
                Current Application Status: <strong className="capitalize">{appByTryoutId.get(selectedTryout.id).status.replace(/_/g, ' ')}</strong>
              </div>
            ) : user?.role === 'student' ? (
              <div className="space-y-3 pt-2 border-t border-slate-100">
                <textarea
                  rows={2}
                  value={applyNotes}
                  onChange={(e) => setApplyNotes(e.target.value)}
                  placeholder="Optional note (preferred position, experience, etc.)"
                  className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300"
                />
                <button
                  onClick={() => handleApply(selectedTryout.id)}
                  className="w-full py-2.5 rounded-xl bg-crimson-800 text-white text-sm font-bold hover:bg-crimson-700"
                >
                  Submit Tryout Application
                </button>
              </div>
            ) : null}
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(withdrawTarget)}
        title="Withdraw Application"
        message={`Are you sure you want to withdraw your application for ${withdrawTarget?.tryout_title || 'this tryout'}?`}
        confirmLabel="Withdraw"
        variant="danger"
        onConfirm={async () => {
          const id = withdrawTarget.id;
          setWithdrawTarget(null);
          await handleWithdraw(id);
        }}
        onCancel={() => setWithdrawTarget(null)}
      />
    </div>
  );
}

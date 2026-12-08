import { useEffect, useState } from 'react';
import { ClipboardCheck, Plus, Search, Trash2, UserCheck, Users } from 'lucide-react';
import { api } from '../api/client';
import StatusBadge from './StatusBadge';

export default function TryoutAdminSection({ isSuperAdmin, sports, venues, colleges = [], teams = [], onRefresh, onNotice, onError, onConfirm }) {
  const tryoutSports = sports.filter((s) => s.tryout_enabled !== false);
  const [tryouts, setTryouts] = useState([]);
  const [selectedTryout, setSelectedTryout] = useState(null);
  const [applicants, setApplicants] = useState([]);
  const [overview, setOverview] = useState({ college_stats: [], audit_history: [] });
  const [appFilter, setAppFilter] = useState({ q: '', status: '' });

  const [newTryout, setNewTryout] = useState({
    title: '',
    sport_id: '',
    college_id: '',
    venue_id: '',
    tryout_date: '',
    tryout_time: '',
    application_deadline: '',
    slots: 20,
    status: 'open',
    description: '',
    eligibility_requirements: '',
    instructions: '',
  });
  const [editingTryout, setEditingTryout] = useState(null);

  const [evalTarget, setEvalTarget] = useState(null);
  const [evalScores, setEvalScores] = useState({});
  const [evalRemarks, setEvalRemarks] = useState('');

  const [lineupTarget, setLineupTarget] = useState(null);
  const [lineupForm, setLineupForm] = useState({ jersey_number: '', position: '' });

  async function loadTryoutsAndOverview() {
    const [tRes, oRes] = await Promise.all([
      api.get('/tryouts'),
      api.get('/tryouts/admin/overview'),
    ]);
    setTryouts(tRes.tryouts || []);
    setOverview(oRes);
    if (tryoutSports?.[0] && !newTryout.sport_id) {
      setNewTryout((prev) => ({ ...prev, sport_id: String(tryoutSports[0].id) }));
    }
    if (colleges?.[0] && !newTryout.college_id) {
      setNewTryout((prev) => ({ ...prev, college_id: String(colleges[0].id) }));
    }
  }

  useEffect(() => {
    loadTryoutsAndOverview().catch((err) => onError(err.message));
  }, [sports, colleges]);

  async function loadApplicants(tryout) {
    setSelectedTryout(tryout);
    const params = new URLSearchParams();
    if (appFilter.q) params.set('q', appFilter.q);
    if (appFilter.status) params.set('status', appFilter.status);
    const res = await api.get(`/tryouts/${tryout.id}/applicants?${params.toString()}`);
    setApplicants(res.applicants || []);
  }

  useEffect(() => {
    if (selectedTryout) {
      loadApplicants(selectedTryout).catch((err) => onError(err.message));
    }
  }, [appFilter]);

  async function handleCreateTryout(e) {
    e.preventDefault();
    onError('');
    try {
      await api.post('/tryouts', {
        ...newTryout,
        sport_id: Number(newTryout.sport_id),
        college_id: isSuperAdmin && newTryout.college_id ? Number(newTryout.college_id) : undefined,
        venue_id: newTryout.venue_id ? Number(newTryout.venue_id) : null,
        application_deadline: newTryout.application_deadline
          ? new Date(newTryout.application_deadline).toISOString()
          : null,
        slots: Number(newTryout.slots),
      });
      setNewTryout((prev) => ({
        ...prev,
        title: '',
        application_deadline: '',
        description: '',
        eligibility_requirements: '',
        instructions: '',
      }));
      onNotice('Tryout event created.');
      await loadTryoutsAndOverview();
    } catch (err) {
      onError(err.message);
    }
  }

  async function handleSaveTryoutEdit(e) {
    e.preventDefault();
    if (!editingTryout) return;
    onError('');
    try {
      await api.patch(`/tryouts/${editingTryout.id}`, {
        title: editingTryout.title,
        sport_id: Number(editingTryout.sport_id),
        college_id: isSuperAdmin && editingTryout.college_id ? Number(editingTryout.college_id) : undefined,
        venue_id: editingTryout.venue_id ? Number(editingTryout.venue_id) : null,
        tryout_date: editingTryout.tryout_date || null,
        tryout_time: editingTryout.tryout_time || null,
        application_deadline: editingTryout.application_deadline
          ? new Date(editingTryout.application_deadline).toISOString()
          : null,
        slots: Number(editingTryout.slots),
        status: editingTryout.status,
        description: editingTryout.description || null,
        eligibility_requirements: editingTryout.eligibility_requirements || null,
        instructions: editingTryout.instructions || null,
      });
      setEditingTryout(null);
      onNotice('Tryout event updated.');
      await loadTryoutsAndOverview();
    } catch (err) {
      onError(err.message);
    }
  }

  async function handleUpdateTryoutStatus(t, status) {
    onError('');
    try {
      await api.patch(`/tryouts/${t.id}`, { status });
      onNotice(`Tryout "${t.title}" set to ${status}.`);
      await loadTryoutsAndOverview();
    } catch (err) {
      onError(err.message);
    }
  }

  async function handleDeleteTryout(id) {
    onError('');
    try {
      await api.delete(`/tryouts/${id}`);
      onNotice('Tryout deleted.');
      if (selectedTryout?.id === id) setSelectedTryout(null);
      await loadTryoutsAndOverview();
    } catch (err) {
      onError(err.message);
    }
  }

  async function handleAppStatus(appId, status) {
    onError('');
    try {
      await api.patch(`/tryouts/applications/${appId}/status`, { status });
      onNotice(`Application marked ${status.replace(/_/g, ' ')}.`);
      await loadApplicants(selectedTryout);
    } catch (err) {
      onError(err.message);
    }
  }

  async function handleAttendance(appId, status) {
    onError('');
    try {
      await api.post(`/tryouts/applications/${appId}/attendance`, { status });
      onNotice(`Attendance recorded: ${status}.`);
      await loadApplicants(selectedTryout);
    } catch (err) {
      onError(err.message);
    }
  }

  function openEvaluate(app) {
    const criteria = selectedTryout?.evaluation_criteria || [
      'Physical Fitness',
      'Technical Skills',
      'Tactical Awareness',
      'Teamwork',
      'Discipline',
      'Overall Performance',
    ];
    const initial = {};
    for (const c of criteria) {
      initial[c] = app.evaluation_scores?.[c] ?? 80;
    }
    setEvalScores(initial);
    setEvalRemarks(app.evaluation_remarks || '');
    setEvalTarget(app);
  }

  async function handleSaveEvaluation(e) {
    e.preventDefault();
    onError('');
    try {
      const numericScores = {};
      for (const [k, v] of Object.entries(evalScores)) {
        numericScores[k] = Number(v);
      }
      await api.post(`/tryouts/applications/${evalTarget.id}/evaluate`, {
        scores: numericScores,
        remarks: evalRemarks,
      });
      setEvalTarget(null);
      onNotice('Evaluation saved.');
      await loadApplicants(selectedTryout);
    } catch (err) {
      onError(err.message);
    }
  }

  async function handleDecision(app, status, existingAction) {
    onError('');
    try {
      await api.post(`/tryouts/applications/${app.id}/decision`, {
        status,
        existing_assignment_action: existingAction,
      });
      onNotice(`Applicant marked as ${status.replace(/_/g, ' ')}.`);
      await loadApplicants(selectedTryout);
      await loadTryoutsAndOverview();
    } catch (err) {
      onError(err.message);
    }
  }

  async function handleAssignLineup(e) {
    e.preventDefault();
    onError('');
    try {
      await api.post(`/tryouts/applications/${lineupTarget.id}/assign-lineup`, lineupForm);
      setLineupTarget(null);
      setLineupForm({ jersey_number: '', position: '' });
      onNotice('Athlete officially assigned to college team lineup!');
      await loadApplicants(selectedTryout);
      await loadTryoutsAndOverview();
      if (onRefresh) await onRefresh();
    } catch (err) {
      onError(err.message);
    }
  }

  async function handleSubmitLineup(team) {
    onError('');
    try {
      await api.post(`/teams/${team.id}/submit-lineup`, {});
      onNotice(`Official lineup for ${team.name} submitted to Super Admin for final approval!`);
      if (onRefresh) await onRefresh();
    } catch (err) {
      onError(err.message);
    }
  }

  return (
    <div className="space-y-8">
      {/* Create + List Tryouts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <form onSubmit={handleCreateTryout} className="bg-white rounded-xl border border-slate-200 p-5 space-y-3 h-fit">
          <h2 className="font-bold text-slate-900 flex items-center gap-2">
            <Plus className="w-4 h-4 text-crimson-800" /> Create Tryout Event
          </h2>
          <input
            required
            placeholder="Tryout Title (e.g. CCS Basketball Men Tryouts)"
            value={newTryout.title}
            onChange={(e) => setNewTryout({ ...newTryout, title: e.target.value })}
            className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300"
          />
          {isSuperAdmin && (
            <select
              required
              value={newTryout.college_id}
              onChange={(e) => setNewTryout({ ...newTryout, college_id: e.target.value })}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white"
            >
              {colleges.map((c) => (
                <option key={c.id} value={c.id}>{c.code} — {c.name}</option>
              ))}
            </select>
          )}
          <select
            required
            value={newTryout.sport_id}
            onChange={(e) => setNewTryout({ ...newTryout, sport_id: e.target.value })}
            className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white"
          >
            {tryoutSports.length === 0 ? (
              <option value="">No sports enabled for tryouts</option>
            ) : (
              tryoutSports.map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))
            )}
          </select>
          <select
            value={newTryout.venue_id}
            onChange={(e) => setNewTryout({ ...newTryout, venue_id: e.target.value })}
            className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white"
          >
            <option value="">Venue TBA</option>
            {venues.filter((v) => v.status === 'active').map((v) => (
              <option key={v.id} value={v.id}>{v.name}{v.court_name ? ` · ${v.court_name}` : ''}</option>
            ))}
          </select>
          <div className="grid grid-cols-2 gap-2">
            <input
              type="date"
              value={newTryout.tryout_date}
              onChange={(e) => setNewTryout({ ...newTryout, tryout_date: e.target.value })}
              className="px-3 py-2 text-sm rounded-lg border border-slate-300"
            />
            <input
              placeholder="Time (e.g. 2:00 PM)"
              value={newTryout.tryout_time}
              onChange={(e) => setNewTryout({ ...newTryout, tryout_time: e.target.value })}
              className="px-3 py-2 text-sm rounded-lg border border-slate-300"
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <input
              type="number"
              min={1}
              value={newTryout.slots}
              onChange={(e) => setNewTryout({ ...newTryout, slots: e.target.value })}
              placeholder="Slots"
              className="px-3 py-2 text-sm rounded-lg border border-slate-300"
            />
            <select
              value={newTryout.status}
              onChange={(e) => setNewTryout({ ...newTryout, status: e.target.value })}
              className="px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white"
            >
              <option value="draft">Draft</option>
              <option value="published">Published</option>
              <option value="open">Open</option>
              <option value="closed">Closed</option>
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-medium text-slate-500 mb-1">Application Deadline (optional)</label>
            <input
              type="datetime-local"
              value={newTryout.application_deadline}
              onChange={(e) => setNewTryout({ ...newTryout, application_deadline: e.target.value })}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300"
            />
          </div>
          <textarea
            rows={2}
            placeholder="Description..."
            value={newTryout.description}
            onChange={(e) => setNewTryout({ ...newTryout, description: e.target.value })}
            className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300"
          />
          <textarea
            rows={2}
            placeholder="Eligibility requirements..."
            value={newTryout.eligibility_requirements}
            onChange={(e) => setNewTryout({ ...newTryout, eligibility_requirements: e.target.value })}
            className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300"
          />
          <textarea
            rows={2}
            placeholder="Tryout instructions (e.g. bring sports attire & COR)..."
            value={newTryout.instructions}
            onChange={(e) => setNewTryout({ ...newTryout, instructions: e.target.value })}
            className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300"
          />
          <button type="submit" className="w-full py-2 rounded-lg bg-crimson-800 text-white text-sm font-semibold hover:bg-crimson-700">
            Create Tryout
          </button>
        </form>

        <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 divide-y divide-slate-100">
          {tryouts.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">No tryout events created yet.</div>
          ) : (
            tryouts.map((t) => (
              <div key={t.id} className="p-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-bold uppercase text-crimson-800">{t.college_code} · {t.sport_name}</div>
                  <div className="font-bold text-slate-900">{t.title}</div>
                  <div className="text-xs text-slate-500">
                    {t.applicants_count} / {t.slots} applicants · {t.venue || 'Venue TBA'}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={t.status}
                    onChange={(e) => handleUpdateTryoutStatus(t, e.target.value)}
                    className="px-2 py-1 text-xs rounded border border-slate-300 bg-white"
                  >
                    <option value="draft">draft</option>
                    <option value="published">published</option>
                    <option value="open">open</option>
                    <option value="closed">closed</option>
                    <option value="ongoing">ongoing</option>
                    <option value="completed">completed</option>
                    <option value="cancelled">cancelled</option>
                  </select>
                  <button
                    onClick={() =>
                      setEditingTryout({
                        ...t,
                        sport_id: String(t.sport_id),
                        college_id: String(t.college_id),
                        venue_id: t.venue_id ? String(t.venue_id) : '',
                        tryout_date: t.tryout_date ? String(t.tryout_date).slice(0, 10) : '',
                        application_deadline: t.application_deadline ? String(t.application_deadline).slice(0, 16) : '',
                      })
                    }
                    className="px-2.5 py-1 rounded bg-slate-100 hover:bg-slate-200 text-xs font-semibold"
                  >
                    Edit
                  </button>
                  <button
                    onClick={() => loadApplicants(t)}
                    className="px-3 py-1 rounded bg-crimson-800 text-white text-xs font-semibold hover:bg-crimson-700"
                  >
                    Applicants ({t.applicants_count})
                  </button>
                  <button
                    onClick={() =>
                      onConfirm({
                        title: 'Delete Tryout',
                        message: `Are you sure you want to delete "${t.title}"?`,
                        confirmLabel: 'Delete',
                        variant: 'danger',
                        onConfirm: () => handleDeleteTryout(t.id),
                      })
                    }
                    className="text-rose-600 hover:text-rose-800 p-1"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Applicants Management & Evaluation */}
      {selectedTryout && (
        <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-bold text-slate-900 text-lg">Applicants: {selectedTryout.title}</h3>
              <p className="text-xs text-slate-500">Record attendance, score criteria, select athletes, and assign to official lineup.</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-2.5 top-2" />
                <input
                  value={appFilter.q}
                  onChange={(e) => setAppFilter({ ...appFilter, q: e.target.value })}
                  placeholder="Search applicant..."
                  className="pl-8 pr-3 py-1.5 text-xs rounded-lg border border-slate-300"
                />
              </div>
              <select
                value={appFilter.status}
                onChange={(e) => setAppFilter({ ...appFilter, status: e.target.value })}
                className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 bg-white"
              >
                <option value="">All Statuses</option>
                <option value="pending">Pending</option>
                <option value="approved_for_tryout">Approved for Tryout</option>
                <option value="attended">Attended</option>
                <option value="selected">Selected</option>
                <option value="not_selected">Not Selected</option>
              </select>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 border-b border-slate-200 uppercase text-slate-500">
                <tr>
                  <th className="px-3 py-2.5">Applicant</th>
                  <th className="px-3 py-2.5">COR & Conflicts</th>
                  <th className="px-3 py-2.5">Status</th>
                  <th className="px-3 py-2.5">Score</th>
                  <th className="px-3 py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {applicants.map((a) => (
                  <tr key={a.id}>
                    <td className="px-3 py-3">
                      <div className="font-bold text-slate-900">{a.full_name}</div>
                      <div className="text-slate-500">{a.school_student_id} · {a.email}</div>
                    </td>
                    <td className="px-3 py-3 space-y-1">
                      <div>
                        COR: {a.cor_url ? (a.cor_verified ? 'Verified' : 'Uploaded (Unverified)') : 'None'}
                        {a.cor_url && (a.cor_url.startsWith('/api/uploads/') || /^https?:\/\//i.test(a.cor_url)) && (
                          <a
                            href={a.cor_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="ml-2 text-crimson-800 hover:underline font-semibold"
                          >
                            View
                          </a>
                        )}
                      </div>
                      {a.active_sport_name && (
                        <div className="text-amber-700 font-semibold">
                          Active in: {a.active_sport_name}
                        </div>
                      )}
                    </td>
                    <td className="px-3 py-3"><StatusBadge status={a.status} /></td>
                    <td className="px-3 py-3 font-mono font-bold">
                      {a.total_score !== null && a.total_score !== undefined ? `${a.total_score}/100` : '—'}
                    </td>
                    <td className="px-3 py-3 text-right space-x-1 whitespace-nowrap">
                      {a.status === 'pending' && (
                        <>
                          <button onClick={() => handleAppStatus(a.id, 'approved_for_tryout')} className="px-2 py-1 rounded bg-sky-50 text-sky-700 font-semibold">Approve</button>
                          <button onClick={() => handleAppStatus(a.id, 'rejected')} className="px-2 py-1 rounded bg-rose-50 text-rose-700 font-semibold">Reject</button>
                        </>
                      )}
                      {['approved_for_tryout', 'attended', 'absent'].includes(a.status) && (
                        <>
                          <button onClick={() => handleAttendance(a.id, 'present')} className="px-2 py-1 rounded bg-indigo-50 text-indigo-700 font-semibold">Present</button>
                          <button onClick={() => handleAttendance(a.id, 'absent')} className="px-2 py-1 rounded bg-slate-100 text-slate-700 font-semibold">Absent</button>
                          <button onClick={() => openEvaluate(a)} className="px-2 py-1 rounded bg-amber-50 text-amber-800 font-semibold">Evaluate</button>
                          <button onClick={() => handleDecision(a.id, 'selected')} className="px-2 py-1 rounded bg-emerald-50 text-emerald-700 font-semibold">Select</button>
                          <button
                            onClick={() => handleDecision(a, 'not_selected', a.active_sport_id ? 'retain' : undefined)}
                            className="px-2 py-1 rounded bg-rose-50 text-rose-700 font-semibold"
                          >
                            Not Selected
                          </button>
                        </>
                      )}
                      {a.status === 'selected' && a.active_sport_id !== selectedTryout.sport_id && (
                        <button
                          onClick={() => setLineupTarget(a)}
                          className="px-2.5 py-1 rounded bg-crimson-800 text-white font-semibold"
                        >
                          Assign to Lineup
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Official College Lineups & Submission to Super Admin */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
        <div>
          <h3 className="font-bold text-slate-900 text-lg">Official College Team Lineups</h3>
          <p className="text-xs text-slate-500">
            Finalize your college&apos;s official sport lineup (meeting minimum players) and submit it to the Super Admin for final approval.
          </p>
        </div>
        {teams.length === 0 ? (
          <div className="text-sm text-slate-500 py-4 text-center">
            No official team lineups created yet. Select tryout applicants and click &ldquo;Assign to Lineup&rdquo; to build a lineup.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 border-b border-slate-200 uppercase text-slate-500">
                <tr>
                  <th className="px-3 py-2.5">Team</th>
                  <th className="px-3 py-2.5">Sport</th>
                  <th className="px-3 py-2.5">Roster Count</th>
                  <th className="px-3 py-2.5">Lineup Status</th>
                  <th className="px-3 py-2.5 text-right">Submission</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {teams.map((t) => (
                  <tr key={t.id}>
                    <td className="px-3 py-3 font-bold text-slate-900">{t.name} ({t.college_code})</td>
                    <td className="px-3 py-3">{t.sport_name}</td>
                    <td className="px-3 py-3">
                      {t.member_count} / {t.max_players} <span className="text-slate-400">(min {t.min_players})</span>
                    </td>
                    <td className="px-3 py-3 space-x-1.5">
                      <StatusBadge status={t.status} />
                      {t.lineup_submitted && t.status === 'pending' && (
                        <span className="px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 font-semibold">
                          Submitted to Super Admin
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-3 text-right">
                      {!t.lineup_submitted && t.status !== 'approved' ? (
                        <button
                          onClick={() =>
                            onConfirm({
                              title: 'Submit Official Lineup',
                              message: `Finalize and submit ${t.name} (${t.member_count} players) to the Super Admin for final approval?`,
                              confirmLabel: 'Submit Lineup',
                              variant: 'primary',
                              onConfirm: () => handleSubmitLineup(t),
                            })
                          }
                          disabled={t.member_count < t.min_players}
                          title={t.member_count < t.min_players ? `Needs at least ${t.min_players} players` : 'Submit lineup to Super Admin'}
                          className="px-3 py-1.5 rounded-lg bg-crimson-800 text-white font-semibold hover:bg-crimson-700 disabled:opacity-40 disabled:cursor-not-allowed"
                        >
                          Finalize & Submit to Super Admin
                        </button>
                      ) : (
                        <span className="text-slate-400 font-medium">
                          {t.status === 'approved' ? 'Approved by Super Admin' : 'Awaiting Super Admin'}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Super Admin / College Overview & Audit History */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
          <h3 className="font-bold text-slate-900 flex items-center gap-2">
            <Users className="w-4 h-4 text-crimson-800" />
            {isSuperAdmin ? 'University-Wide Tryout & Lineup Stats' : 'College Tryout Summary'}
          </h3>
          <div className="overflow-x-auto max-h-72 overflow-y-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase">
                <tr>
                  <th className="px-3 py-2">Unit</th>
                  <th className="px-3 py-2 text-center">Tryouts</th>
                  <th className="px-3 py-2 text-center">Applicants</th>
                  <th className="px-3 py-2 text-center">Selected</th>
                  <th className="px-3 py-2 text-center">Athletes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {overview.college_stats.map((c) => (
                  <tr key={c.id}>
                    <td className="px-3 py-2 font-bold">{c.code}</td>
                    <td className="px-3 py-2 text-center">{c.tryouts_count}</td>
                    <td className="px-3 py-2 text-center">{c.applications_count}</td>
                    <td className="px-3 py-2 text-center">{c.selected_count}</td>
                    <td className="px-3 py-2 text-center font-bold text-crimson-800">{c.active_athletes_count}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
          <h3 className="font-bold text-slate-900 flex items-center gap-2">
            <UserCheck className="w-4 h-4 text-crimson-800" /> Official Assignment Audit History
          </h3>
          <div className="divide-y divide-slate-100 max-h-72 overflow-y-auto text-xs">
            {overview.audit_history.length === 0 ? (
              <div className="py-6 text-center text-slate-500">No assignment audit events recorded yet.</div>
            ) : (
              overview.audit_history.map((h) => (
                <div key={h.id} className="py-2.5 flex items-start justify-between gap-2">
                  <div>
                    <span className="font-bold text-slate-900">{h.student_name}</span>{' '}
                    <span className="uppercase font-semibold text-crimson-800">({h.action.replace(/_/g, ' ')})</span>
                    <div className="text-slate-500">{h.sport_name || 'Sport'} · {h.reason || '—'}</div>
                  </div>
                  <span className="text-slate-400 shrink-0">{new Date(h.created_at).toLocaleDateString()}</span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Evaluation Modal */}
      {evalTarget && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <form onSubmit={handleSaveEvaluation} className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl max-h-[90vh] overflow-y-auto">
            <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2">
              <ClipboardCheck className="w-5 h-5 text-crimson-800" /> Evaluate: {evalTarget.full_name}
            </h3>
            <div className="space-y-2.5">
              {Object.entries(evalScores).map(([criterion, val]) => (
                <div key={criterion} className="flex items-center justify-between gap-3">
                  <label className="text-xs font-semibold text-slate-700">{criterion}</label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={val}
                    onChange={(e) => setEvalScores({ ...evalScores, [criterion]: e.target.value })}
                    className="w-24 px-2.5 py-1.5 text-sm rounded-lg border border-slate-300 text-right"
                  />
                </div>
              ))}
            </div>
            <textarea
              rows={3}
              placeholder="Evaluation remarks..."
              value={evalRemarks}
              onChange={(e) => setEvalRemarks(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300"
            />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setEvalTarget(null)} className="px-4 py-2 text-sm rounded-lg border border-slate-300">Cancel</button>
              <button type="submit" className="px-4 py-2 text-sm rounded-lg bg-crimson-800 text-white font-semibold">Save Score</button>
            </div>
          </form>
        </div>
      )}

      {/* Assign to Official Lineup Modal */}
      {lineupTarget && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <form onSubmit={handleAssignLineup} className="bg-white rounded-2xl max-w-sm w-full p-6 space-y-4 shadow-xl">
            <h3 className="text-lg font-bold text-slate-900">Assign to Official Lineup</h3>
            <p className="text-xs text-slate-600">
              Assigning <strong>{lineupTarget.full_name}</strong> to <strong>{selectedTryout?.sport_name}</strong>.
            </p>
            <input
              placeholder="Jersey Number (optional)"
              value={lineupForm.jersey_number}
              onChange={(e) => setLineupForm({ ...lineupForm, jersey_number: e.target.value })}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300"
            />
            <input
              placeholder="Position (optional)"
              value={lineupForm.position}
              onChange={(e) => setLineupForm({ ...lineupForm, position: e.target.value })}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300"
            />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setLineupTarget(null)} className="px-4 py-2 text-sm rounded-lg border border-slate-300">Cancel</button>
              <button type="submit" className="px-4 py-2 text-sm rounded-lg bg-crimson-800 text-white font-semibold">Confirm Assignment</button>
            </div>
          </form>
        </div>
      )}

      {/* Edit Tryout Event Modal */}
      {editingTryout && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <form onSubmit={handleSaveTryoutEdit} className="bg-white rounded-2xl max-w-lg w-full p-6 space-y-3 shadow-xl max-h-[90vh] overflow-y-auto">
            <h3 className="text-lg font-bold text-slate-900">Edit Tryout Event</h3>
            <input
              required
              value={editingTryout.title}
              onChange={(e) => setEditingTryout({ ...editingTryout, title: e.target.value })}
              placeholder="Tryout Title"
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300"
            />
            {isSuperAdmin && (
              <select
                required
                value={editingTryout.college_id}
                onChange={(e) => setEditingTryout({ ...editingTryout, college_id: e.target.value })}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white"
              >
                {colleges.map((c) => (
                  <option key={c.id} value={c.id}>{c.code} — {c.name}</option>
                ))}
              </select>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <select
                required
                value={editingTryout.sport_id}
                onChange={(e) => setEditingTryout({ ...editingTryout, sport_id: e.target.value })}
                className="px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white"
              >
                {tryoutSports.map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
              <select
                value={editingTryout.venue_id}
                onChange={(e) => setEditingTryout({ ...editingTryout, venue_id: e.target.value })}
                className="px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white"
              >
                <option value="">Venue TBA</option>
                {venues.filter((v) => v.status === 'active').map((v) => (
                  <option key={v.id} value={v.id}>{v.name}{v.court_name ? ` · ${v.court_name}` : ''}</option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <input
                type="date"
                value={editingTryout.tryout_date}
                onChange={(e) => setEditingTryout({ ...editingTryout, tryout_date: e.target.value })}
                className="px-3 py-2 text-sm rounded-lg border border-slate-300"
              />
              <input
                placeholder="Time (e.g. 2:00 PM)"
                value={editingTryout.tryout_time || ''}
                onChange={(e) => setEditingTryout({ ...editingTryout, tryout_time: e.target.value })}
                className="px-3 py-2 text-sm rounded-lg border border-slate-300"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <input
                type="number"
                min={1}
                value={editingTryout.slots}
                onChange={(e) => setEditingTryout({ ...editingTryout, slots: e.target.value })}
                className="px-3 py-2 text-sm rounded-lg border border-slate-300"
              />
              <select
                value={editingTryout.status}
                onChange={(e) => setEditingTryout({ ...editingTryout, status: e.target.value })}
                className="px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white"
              >
                <option value="draft">Draft</option>
                <option value="published">Published</option>
                <option value="open">Open</option>
                <option value="closed">Closed</option>
                <option value="ongoing">Ongoing</option>
                <option value="completed">Completed</option>
                <option value="cancelled">Cancelled</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-500 mb-1">Application Deadline</label>
              <input
                type="datetime-local"
                value={editingTryout.application_deadline}
                onChange={(e) => setEditingTryout({ ...editingTryout, application_deadline: e.target.value })}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300"
              />
            </div>
            <textarea
              rows={2}
              placeholder="Description..."
              value={editingTryout.description || ''}
              onChange={(e) => setEditingTryout({ ...editingTryout, description: e.target.value })}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300"
            />
            <textarea
              rows={2}
              placeholder="Eligibility requirements..."
              value={editingTryout.eligibility_requirements || ''}
              onChange={(e) => setEditingTryout({ ...editingTryout, eligibility_requirements: e.target.value })}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300"
            />
            <textarea
              rows={2}
              placeholder="Instructions..."
              value={editingTryout.instructions || ''}
              onChange={(e) => setEditingTryout({ ...editingTryout, instructions: e.target.value })}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300"
            />
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setEditingTryout(null)} className="px-4 py-2 text-sm rounded-lg border border-slate-300">Cancel</button>
              <button type="submit" className="px-4 py-2 text-sm rounded-lg bg-crimson-800 text-white font-semibold">Save Changes</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

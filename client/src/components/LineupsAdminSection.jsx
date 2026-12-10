import { useEffect, useMemo, useState } from 'react';
import { Check, ClipboardList, Eye, Plus, Send, Trash2, UserPlus, Users, X } from 'lucide-react';
import { api } from '../api/client';
import Modal from './Modal';
import StatusBadge from './StatusBadge';

export default function LineupsAdminSection({
  user,
  isSuperAdmin,
  sports,
  colleges,
  teams,
  users,
  onTeamStatus,
  onRefresh,
  onNotice,
  onError,
  onConfirm,
}) {
  const openSports = useMemo(() => sports.filter((s) => s.registration_open !== false), [sports]);

  const [sportId, setSportId] = useState('');
  const [teamName, setTeamName] = useState('');
  const [creatingTeam, setCreatingTeam] = useState(false);

  const [filterCollegeId, setFilterCollegeId] = useState('');
  const [filterSportId, setFilterSportId] = useState('');
  const [filterStatus, setFilterStatus] = useState('');

  const [activeTeam, setActiveTeam] = useState(null);
  const [members, setMembers] = useState([]);
  const [loadingMembers, setLoadingMembers] = useState(false);
  const [modalError, setModalError] = useState('');

  const [selectedStudentId, setSelectedStudentId] = useState('');
  const [manualName, setManualName] = useState('');
  const [manualStudentId, setManualStudentId] = useState('');
  const [jerseyNumber, setJerseyNumber] = useState('');
  const [position, setPosition] = useState('');
  const [addingMember, setAddingMember] = useState(false);

  const myCollege = useMemo(
    () => colleges.find((c) => Number(c.id) === Number(user?.college_id)) || null,
    [colleges, user?.college_id]
  );

  useEffect(() => {
    if (!sportId && openSports[0]) {
      setSportId(String(openSports[0].id));
    }
  }, [openSports, sportId]);

  useEffect(() => {
    if (isSuperAdmin || !sportId) return;
    const sport = openSports.find((s) => String(s.id) === String(sportId));
    if (sport && myCollege) {
      const moniker = myCollege.moniker ? ` ${myCollege.moniker}` : '';
      setTeamName(`${myCollege.code}${moniker} (${sport.name})`);
    }
  }, [sportId, openSports, myCollege, isSuperAdmin]);

  const collegeStudents = useMemo(
    () =>
      users.filter(
        (u) =>
          u.role === 'student' &&
          u.status === 'active' &&
          (!activeTeam || Number(u.college_id) === Number(activeTeam.college_id))
      ),
    [users, activeTeam]
  );

  const filteredTeams = useMemo(() => {
    return [...teams]
      .filter((t) => {
        if (filterCollegeId && String(t.college_id) !== String(filterCollegeId)) return false;
        if (filterSportId && String(t.sport_id) !== String(filterSportId)) return false;
        if (filterStatus && t.status !== filterStatus) return false;
        return true;
      })
      .sort((a, b) => {
        const aScore = a.status === 'pending' && a.lineup_submitted ? 0 : a.status === 'pending' ? 1 : 2;
        const bScore = b.status === 'pending' && b.lineup_submitted ? 0 : b.status === 'pending' ? 1 : 2;
        if (aScore !== bScore) return aScore - bScore;
        return new Date(b.created_at) - new Date(a.created_at);
      });
  }, [teams, filterCollegeId, filterSportId, filterStatus]);

  async function openLineupModal(team) {
    setActiveTeam(team);
    setModalError('');
    setSelectedStudentId('');
    setManualName('');
    setManualStudentId('');
    setJerseyNumber('');
    setPosition('');
    setLoadingMembers(true);
    try {
      const res = await api.get(`/teams/${team.id}`);
      setMembers(res.members || []);
      if (res.team) setActiveTeam(res.team);
    } catch (err) {
      onError?.(err.message);
      setMembers([]);
    } finally {
      setLoadingMembers(false);
    }
  }

  async function handleCreateTeam(e) {
    e.preventDefault();
    if (!sportId || !teamName.trim()) return;
    setCreatingTeam(true);
    onError?.('');
    try {
      const res = await api.post('/teams', {
        name: teamName.trim(),
        sport_id: Number(sportId),
      });
      onNotice?.('Sport lineup created. Add players and submit it to the Super Admin.');
      await onRefresh?.();
      if (res.team) {
        const enriched = {
          ...res.team,
          sport_name: openSports.find((s) => String(s.id) === String(sportId))?.name || '',
          min_players: openSports.find((s) => String(s.id) === String(sportId))?.min_players || 1,
          max_players: openSports.find((s) => String(s.id) === String(sportId))?.max_players || 15,
          college_code: myCollege?.code || user?.college_code || '',
        };
        await openLineupModal(enriched);
      }
    } catch (err) {
      onError?.(err.message);
    } finally {
      setCreatingTeam(false);
    }
  }

  async function handleAddMember(e) {
    e.preventDefault();
    if (!activeTeam) return;

    const pickedStudent = selectedStudentId
      ? collegeStudents.find((s) => String(s.id) === String(selectedStudentId))
      : null;

    const payload = pickedStudent
      ? {
          user_id: pickedStudent.id,
          player_name: pickedStudent.full_name,
          student_id: pickedStudent.student_id,
          jersey_number: jerseyNumber.trim() || null,
          position: position.trim() || null,
        }
      : {
          player_name: manualName.trim(),
          student_id: manualStudentId.trim() || null,
          jersey_number: jerseyNumber.trim() || null,
          position: position.trim() || null,
        };

    if (!payload.player_name) {
      setModalError('Please select a student or enter a player name.');
      return;
    }

    setAddingMember(true);
    setModalError('');
    onError?.('');
    try {
      await api.post(`/teams/${activeTeam.id}/members`, payload);
      setSelectedStudentId('');
      setManualName('');
      setManualStudentId('');
      setJerseyNumber('');
      setPosition('');
      onNotice?.('Player added to lineup.');
      const res = await api.get(`/teams/${activeTeam.id}`);
      setMembers(res.members || []);
      await onRefresh?.();
    } catch (err) {
      setModalError(err.message);
      onError?.(err.message);
    } finally {
      setAddingMember(false);
    }
  }

  async function handleRemoveMember(memberId) {
    if (!activeTeam) return;
    onError?.('');
    try {
      await api.delete(`/teams/${activeTeam.id}/members/${memberId}`);
      onNotice?.('Player removed from lineup.');
      const res = await api.get(`/teams/${activeTeam.id}`);
      setMembers(res.members || []);
      await onRefresh?.();
    } catch (err) {
      onError?.(err.message);
    }
  }

  async function handleSubmitLineup(team) {
    onError?.('');
    try {
      await api.post(`/teams/${team.id}/submit-lineup`, {});
      onNotice?.(`Official lineup for ${team.name} submitted to Super Admin for review & display.`);
      if (activeTeam?.id === team.id) {
        setActiveTeam((prev) => (prev ? { ...prev, lineup_submitted: true, status: 'pending' } : prev));
      }
      await onRefresh?.();
    } catch (err) {
      onError?.(err.message);
    }
  }

  const canEditActiveRoster =
    activeTeam && (isSuperAdmin || (activeTeam.status !== 'approved' && !activeTeam.lineup_submitted));

  return (
    <div className="space-y-6">
      {/* College Admin: Create Sport Lineup Form */}
      {!isSuperAdmin && (
        <form onSubmit={handleCreateTeam} className="bg-white rounded-xl border border-stone-200 p-5 space-y-4">
          <div>
            <h2 className="font-bold text-slate-900 flex items-center gap-2">
              <Plus className="w-4 h-4 text-crimson-800" /> Create Official Sport Lineup
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Select a sport, add your college’s official players, and submit the lineup to the Super Admin to publish for students.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
            <div className="sm:col-span-5">
              <label htmlFor="lineup-sport" className="block text-xs font-medium text-slate-600 mb-1">
                Sport Event
              </label>
              <select
                id="lineup-sport"
                required
                value={sportId}
                onChange={(e) => setSportId(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-stone-300 bg-white"
              >
                {openSports.length === 0 ? (
                  <option value="">No sports open for registration</option>
                ) : (
                  openSports.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({s.min_players}–{s.max_players} players)
                    </option>
                  ))
                )}
              </select>
            </div>
            <div className="sm:col-span-5">
              <label htmlFor="lineup-team-name" className="block text-xs font-medium text-slate-600 mb-1">
                Official Team / Contingent Label
              </label>
              <input
                id="lineup-team-name"
                required
                value={teamName}
                onChange={(e) => setTeamName(e.target.value)}
                placeholder="e.g. CCS Pythons (Basketball Men)"
                className="w-full px-3 py-2 text-sm rounded-lg border border-stone-300"
              />
            </div>
            <div className="sm:col-span-2 flex items-end">
              <button
                type="submit"
                disabled={creatingTeam || openSports.length === 0}
                className="w-full py-2 px-3 rounded-lg bg-crimson-800 text-white text-sm font-semibold hover:bg-crimson-700 disabled:opacity-50 transition"
              >
                {creatingTeam ? 'Creating...' : 'Create Lineup'}
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Super Admin Filters */}
      {isSuperAdmin && (
        <div className="bg-white rounded-xl border border-stone-200 p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <select
              aria-label="Filter by college"
              value={filterCollegeId}
              onChange={(e) => setFilterCollegeId(e.target.value)}
              className="px-3 py-2 text-sm rounded-lg border border-stone-300 bg-white"
            >
              <option value="">All Colleges</option>
              {colleges.map((c) => (
                <option key={c.id} value={c.id}>{c.code} — {c.name}</option>
              ))}
            </select>
            <select
              aria-label="Filter by sport"
              value={filterSportId}
              onChange={(e) => setFilterSportId(e.target.value)}
              className="px-3 py-2 text-sm rounded-lg border border-stone-300 bg-white"
            >
              <option value="">All Sports</option>
              {sports.map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
            <select
              aria-label="Filter by status"
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              className="px-3 py-2 text-sm rounded-lg border border-stone-300 bg-white"
            >
              <option value="">All Statuses</option>
              <option value="pending">Pending Review</option>
              <option value="approved">Displayed to Students (Approved)</option>
              <option value="rejected">Rejected</option>
            </select>
          </div>
          <span className="text-xs text-slate-500 font-medium">
            Approve submitted lineups to display them to student users.
          </span>
        </div>
      )}

      {/* Lineups Table */}
      <div className="bg-white rounded-xl border border-stone-200 overflow-hidden">
        <div className="px-5 py-3.5 bg-stone-50 border-b border-stone-200 flex items-center justify-between">
          <h3 className="font-bold text-sm text-slate-900 flex items-center gap-2">
            <ClipboardList className="w-4 h-4 text-crimson-800" />
            {isSuperAdmin ? 'Submitted College Lineups' : 'Your College Sport Lineups'} ({filteredTeams.length})
          </h3>
        </div>

        {filteredTeams.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            {isSuperAdmin
              ? 'No college lineups match your current filter.'
              : 'No sport lineups created yet. Use the form above to build and submit your first sport lineup.'}
          </div>
        ) : (
          <div className="divide-y divide-stone-100">
            {filteredTeams.map((t) => (
              <div key={t.id} className="p-4 sm:px-5 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-bold uppercase tracking-wider text-crimson-800">
                      {t.college_code} · {t.sport_name}
                    </span>
                    <StatusBadge status={t.status} />
                    {t.lineup_submitted && t.status === 'pending' && (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-sky-50 text-sky-700 border border-sky-200">
                        Submitted for Review
                      </span>
                    )}
                    {t.status === 'approved' && (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                        Visible to Students
                      </span>
                    )}
                  </div>
                  <div className="font-semibold text-slate-900">{t.name}</div>
                  <div className="text-xs text-slate-500 font-mono tabular-nums">
                    {t.member_count} / {t.max_players} players (minimum {t.min_players} required)
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => openLineupModal(t)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-stone-300 bg-white text-xs font-semibold text-slate-700 hover:bg-stone-50"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    {isSuperAdmin || t.status === 'approved' || t.lineup_submitted ? 'View / Edit Lineup' : 'Manage Players'}
                  </button>

                  {!isSuperAdmin && !t.lineup_submitted && t.status !== 'approved' && (
                    <button
                      type="button"
                      disabled={t.member_count < t.min_players}
                      title={
                        t.member_count < t.min_players
                          ? `Add at least ${t.min_players} players before submitting`
                          : 'Submit official lineup to Super Admin'
                      }
                      onClick={() => handleSubmitLineup(t)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-crimson-800 text-white text-xs font-semibold hover:bg-crimson-700 disabled:opacity-45 disabled:cursor-not-allowed"
                    >
                      <Send className="w-3.5 h-3.5" /> Submit to Super Admin
                    </button>
                  )}

                  {isSuperAdmin && t.status !== 'approved' && (
                    <button
                      type="button"
                      onClick={() => onTeamStatus(t.id, 'approved')}
                      disabled={t.member_count < t.min_players}
                      title={t.member_count < t.min_players ? `Needs at least ${t.min_players} players` : 'Approve and display to students'}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100 disabled:opacity-40 disabled:cursor-not-allowed text-xs font-semibold"
                    >
                      <Check className="w-3.5 h-3.5" /> Approve &amp; Display
                    </button>
                  )}

                  {isSuperAdmin && t.status !== 'rejected' && (
                    <button
                      type="button"
                      onClick={() =>
                        onConfirm({
                          title: t.status === 'approved' ? 'Hide / Reject Lineup' : 'Reject Lineup',
                          message: `Reject ${t.name} (${t.college_code})? It will not be displayed to student users.`,
                          confirmLabel: 'Reject Lineup',
                          variant: 'danger',
                          onConfirm: () => onTeamStatus(t.id, 'rejected'),
                        })
                      }
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-rose-50 text-rose-700 hover:bg-rose-100 text-xs font-semibold"
                    >
                      <X className="w-3.5 h-3.5" /> Reject
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Lineup Roster Modal */}
      <Modal
        open={Boolean(activeTeam)}
        onClose={() => setActiveTeam(null)}
        eyebrow={activeTeam ? `${activeTeam.college_code} · ${activeTeam.sport_name}` : ''}
        title={activeTeam?.name}
        subtitle={
          activeTeam
            ? `${members.length} / ${activeTeam.max_players} players (minimum ${activeTeam.min_players})`
            : undefined
        }
        maxWidth="max-w-2xl"
      >
        {activeTeam && (
          <div className="space-y-5">
            {modalError && (
              <div role="alert" className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs">
                {modalError}
              </div>
            )}
            {canEditActiveRoster && (
              <form onSubmit={handleAddMember} className="rounded-xl border border-stone-200 bg-stone-50 p-4 space-y-3">
                <div className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                  <UserPlus className="w-3.5 h-3.5 text-crimson-800" /> Add Player to Official Lineup
                </div>

                <div className="space-y-2">
                  <label htmlFor="lineup-pick-student" className="block text-xs font-medium text-slate-600">
                    Select Student from {activeTeam.college_code} (or enter manually below)
                  </label>
                  <select
                    id="lineup-pick-student"
                    value={selectedStudentId}
                    onChange={(e) => setSelectedStudentId(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-stone-300 bg-white"
                  >
                    <option value="">-- Enter player manually --</option>
                    {collegeStudents.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.full_name} ({s.student_id})
                      </option>
                    ))}
                  </select>
                </div>

                {!selectedStudentId && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <input
                      required
                      placeholder="Player Full Name"
                      value={manualName}
                      onChange={(e) => setManualName(e.target.value)}
                      className="px-3 py-2 text-sm rounded-lg border border-stone-300 bg-white"
                    />
                    <input
                      placeholder="Student ID (e.g. 2024-00457)"
                      value={manualStudentId}
                      onChange={(e) => setManualStudentId(e.target.value)}
                      className="px-3 py-2 text-sm rounded-lg border border-stone-300 bg-white"
                    />
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <input
                    placeholder="Jersey # (optional)"
                    value={jerseyNumber}
                    onChange={(e) => setJerseyNumber(e.target.value)}
                    className="px-3 py-2 text-sm rounded-lg border border-stone-300 bg-white"
                  />
                  <input
                    placeholder="Position (optional)"
                    value={position}
                    onChange={(e) => setPosition(e.target.value)}
                    className="px-3 py-2 text-sm rounded-lg border border-stone-300 bg-white"
                  />
                  <button
                    type="submit"
                    disabled={addingMember || members.length >= activeTeam.max_players}
                    className="px-4 py-2 rounded-lg bg-crimson-800 text-white text-sm font-semibold hover:bg-crimson-700 disabled:opacity-50"
                  >
                    {addingMember ? 'Adding...' : 'Add Player'}
                  </button>
                </div>
              </form>
            )}

            <div className="space-y-2">
              <div className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5" /> Official Roster ({members.length})
              </div>
              {loadingMembers ? (
                <div className="py-6 text-center text-sm text-slate-500">Loading lineup...</div>
              ) : members.length === 0 ? (
                <div className="py-6 text-center text-sm text-slate-500 border border-dashed border-stone-200 rounded-lg">
                  No players added yet.
                </div>
              ) : (
                <ul className="divide-y divide-stone-100 border border-stone-200 rounded-xl max-h-64 overflow-y-auto">
                  {members.map((m, idx) => (
                    <li key={m.id} className="px-4 py-2.5 flex items-center justify-between gap-3 text-sm">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="w-5 text-xs font-mono text-slate-400">{idx + 1}.</span>
                        <div className="min-w-0">
                          <span className="font-medium text-slate-900">{m.player_name}</span>
                          {m.student_id && (
                            <span className="font-mono text-xs text-slate-500 ml-2">({m.student_id})</span>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {m.position && <span className="text-xs text-slate-500">{m.position}</span>}
                        {m.jersey_number && (
                          <span className="font-mono text-xs font-semibold bg-stone-100 border border-stone-200 px-2 py-0.5 rounded">
                            #{m.jersey_number}
                          </span>
                        )}
                        {canEditActiveRoster && (
                          <button
                            type="button"
                            onClick={() => handleRemoveMember(m.id)}
                            aria-label={`Remove ${m.player_name}`}
                            className="p-1 text-rose-600 hover:bg-rose-50 rounded"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {!isSuperAdmin && !activeTeam.lineup_submitted && activeTeam.status !== 'approved' && (
              <div className="flex justify-end pt-2 border-t border-stone-100">
                <button
                  type="button"
                  disabled={members.length < activeTeam.min_players}
                  onClick={() => handleSubmitLineup(activeTeam)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-crimson-800 text-white text-sm font-semibold hover:bg-crimson-700 disabled:opacity-45"
                >
                  <Send className="w-4 h-4" /> Submit Official Lineup to Super Admin
                </button>
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}

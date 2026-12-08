import { useEffect, useState } from 'react';
import { Trophy, Users, Calendar, Plus, Trash2, Check, X, UserCheck, MapPin, Megaphone, Pin, Medal, KeyRound } from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import StatusBadge from '../components/StatusBadge';
import ConfirmModal from '../components/ConfirmModal';
import TryoutAdminSection from '../components/TryoutAdminSection';
import HighlightsAdminSection from '../components/HighlightsAdminSection';
import ResetUserPasswordModal from '../components/ResetUserPasswordModal';
import PageHeader from '../components/PageHeader';

export default function AdminDashboardPage() {
  const { user } = useAuth();
  const isSuperAdmin = user?.role === 'super_admin';

  const [tab, setTab] = useState('accounts');
  const [sports, setSports] = useState([]);
  const [teams, setTeams] = useState([]);
  const [matches, setMatches] = useState([]);
  const [users, setUsers] = useState([]);
  const [colleges, setColleges] = useState([]);
  const [venues, setVenues] = useState([]);
  const [announcements, setAnnouncements] = useState([]);
  const [medals, setMedals] = useState([]);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  const [newMedal, setNewMedal] = useState({
    sport_id: '',
    college_id: '',
    medal: 'gold',
    notes: '',
  });

  const [newAnnouncement, setNewAnnouncement] = useState({
    title: '',
    category: 'general_news',
    content: '',
    sport_id: '',
    is_pinned: false,
  });
  const [editingAnnouncement, setEditingAnnouncement] = useState(null);
  const [confirmAction, setConfirmAction] = useState(null);
  const [resetPasswordUser, setResetPasswordUser] = useState(null);

  const [newVenue, setNewVenue] = useState({
    name: '',
    court_name: '',
    location: '',
    supported_sports: '',
  });
  const [editingVenue, setEditingVenue] = useState(null);

  const [newAccount, setNewAccount] = useState({
    student_id: '',
    full_name: '',
    email: '',
    password: '',
    role: 'college_admin',
    college_id: '',
  });

  const [newSport, setNewSport] = useState({
    name: '',
    category: 'Ball Games',
    format: 'single_elimination',
    min_players: 5,
    max_players: 15,
  });

  const [bracketSportId, setBracketSportId] = useState('');
  const [editingMatch, setEditingMatch] = useState(null);
  const [editingSport, setEditingSport] = useState(null);

  async function refreshAll() {
    const teamQuery = !isSuperAdmin && user?.college_id ? `/teams?college_id=${user.college_id}` : '/teams';
    const [sRes, tRes, mRes, uRes, cRes, vRes, aRes, medRes] = await Promise.all([
      api.get('/sports'),
      api.get(teamQuery),
      api.get('/matches'),
      api.get('/auth/users'),
      api.get('/colleges'),
      api.get('/venues'),
      api.get('/announcements'),
      api.get('/standings/medals/details'),
    ]);
    setSports(sRes.sports || []);
    setTeams(tRes.teams || []);
    setMatches(mRes.matches || []);
    setUsers(uRes.users || []);
    setColleges(cRes.colleges || []);
    setVenues(vRes.venues || []);
    setAnnouncements(aRes.announcements || []);
    setMedals(medRes.medals || []);
    if (sRes.sports?.[0] && !newMedal.sport_id) {
      setNewMedal((prev) => ({ ...prev, sport_id: String(sRes.sports[0].id) }));
    }
    if (cRes.colleges?.[0] && !newMedal.college_id) {
      setNewMedal((prev) => ({ ...prev, college_id: String(cRes.colleges[0].id) }));
    }
    if (sRes.sports?.[0] && !bracketSportId) {
      setBracketSportId(String(sRes.sports[0].id));
    }
    if (cRes.colleges?.[0] && !newAccount.college_id) {
      setNewAccount((prev) => ({ ...prev, college_id: String(cRes.colleges[0].id) }));
    }
  }

  useEffect(() => {
    refreshAll().catch((err) => setError(err.message));
  }, [user]);

  async function handleUserStatus(userId, status) {
    setError('');
    try {
      await api.patch(`/auth/users/${userId}/status`, { status });
      setNotice(`Account marked as ${status}.`);
      await refreshAll();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleUserRole(userId, role, collegeId) {
    setError('');
    try {
      await api.patch(`/auth/users/${userId}/role`, {
        role,
        college_id: collegeId ? Number(collegeId) : null,
      });
      setNotice(`Updated user role to ${role.replace('_', ' ')}.`);
      await refreshAll();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleCreateAccount(e) {
    e.preventDefault();
    setError('');
    try {
      await api.post('/auth/users', {
        ...newAccount,
        college_id: newAccount.role === 'super_admin' ? null : Number(newAccount.college_id),
      });
      setNewAccount((prev) => ({ ...prev, student_id: '', full_name: '', email: '', password: '' }));
      setNotice('Account created and activated.');
      await refreshAll();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleTeamStatus(teamId, status) {
    setError('');
    try {
      await api.patch(`/teams/${teamId}/status`, { status });
      setNotice(`Team marked as ${status}.`);
      await refreshAll();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleCreateSport(e) {
    e.preventDefault();
    setError('');
    try {
      await api.post('/sports', {
        ...newSport,
        min_players: Number(newSport.min_players),
        max_players: Number(newSport.max_players),
      });
      setNewSport({ name: '', category: 'Ball Games', format: 'single_elimination', min_players: 5, max_players: 15 });
      setNotice('Sport created.');
      await refreshAll();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleDeleteSport(id) {
    setError('');
    try {
      await api.delete(`/sports/${id}`);
      setNotice('Sport deleted.');
      await refreshAll();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleUpdateSport(e) {
    e.preventDefault();
    if (!editingSport) return;
    setError('');
    try {
      await api.patch(`/sports/${editingSport.id}`, {
        name: editingSport.name,
        category: editingSport.category,
        format: editingSport.format,
        min_players: Number(editingSport.min_players),
        max_players: Number(editingSport.max_players),
        status: editingSport.status,
        registration_open: Boolean(editingSport.registration_open),
        tryout_enabled: Boolean(editingSport.tryout_enabled),
      });
      setEditingSport(null);
      setNotice('Sport updated.');
      await refreshAll();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleToggleRegistration(sport) {
    setError('');
    try {
      await api.patch(`/sports/${sport.id}`, { registration_open: !sport.registration_open });
      setNotice(`Registration ${sport.registration_open ? 'closed' : 'opened'} for ${sport.name}.`);
      await refreshAll();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleToggleTryouts(sport) {
    setError('');
    try {
      await api.patch(`/sports/${sport.id}`, { tryout_enabled: !sport.tryout_enabled });
      setNotice(`Tryouts ${sport.tryout_enabled ? 'disabled' : 'enabled'} for ${sport.name}.`);
      await refreshAll();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleGenerateBracket() {
    if (!bracketSportId) return;
    setError('');
    try {
      const res = await api.post('/matches/generate-bracket', { sport_id: Number(bracketSportId) });
      setNotice(`Generated ${res.count} matches.`);
      await refreshAll();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleSaveMatch(e) {
    e.preventDefault();
    if (!editingMatch) return;
    setError('');
    try {
      await api.patch(`/matches/${editingMatch.id}`, {
        venue_id: editingMatch.venue_id ? Number(editingMatch.venue_id) : null,
        scheduled_at: editingMatch.scheduled_at ? new Date(editingMatch.scheduled_at).toISOString() : null,
        status: editingMatch.status,
        score_a: Number(editingMatch.score_a ?? 0),
        score_b: Number(editingMatch.score_b ?? 0),
      });
      if (editingMatch.status === 'completed' || editingMatch.recordResult) {
        await api.patch(`/matches/${editingMatch.id}/result`, {
          score_a: Number(editingMatch.score_a ?? 0),
          score_b: Number(editingMatch.score_b ?? 0),
        });
      }
      setEditingMatch(null);
      setNotice('Match updated.');
      await refreshAll();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleCreateVenue(e) {
    e.preventDefault();
    setError('');
    try {
      await api.post('/venues', newVenue);
      setNewVenue({ name: '', court_name: '', location: '', supported_sports: '' });
      setNotice('Venue / court added.');
      await refreshAll();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleToggleVenueStatus(v) {
    setError('');
    try {
      const nextStatus = v.status === 'active' ? 'maintenance' : 'active';
      await api.patch(`/venues/${v.id}`, { status: nextStatus });
      setNotice(`${v.name} marked as ${nextStatus}.`);
      await refreshAll();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleUpdateVenue(e) {
    e.preventDefault();
    if (!editingVenue) return;
    setError('');
    try {
      await api.patch(`/venues/${editingVenue.id}`, {
        name: editingVenue.name,
        court_name: editingVenue.court_name || null,
        location: editingVenue.location || null,
        supported_sports: editingVenue.supported_sports || null,
        status: editingVenue.status,
      });
      setEditingVenue(null);
      setNotice('Venue updated.');
      await refreshAll();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleDeleteVenue(id) {
    setError('');
    try {
      await api.delete(`/venues/${id}`);
      setNotice('Venue deleted.');
      await refreshAll();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleCreateAnnouncement(e) {
    e.preventDefault();
    setError('');
    try {
      await api.post('/announcements', {
        ...newAnnouncement,
        sport_id: newAnnouncement.sport_id ? Number(newAnnouncement.sport_id) : null,
      });
      setNewAnnouncement({ title: '', category: 'general_news', content: '', sport_id: '', is_pinned: false });
      setNotice('Announcement published.');
      await refreshAll();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleTogglePinAnnouncement(post) {
    setError('');
    try {
      await api.patch(`/announcements/${post.id}`, { is_pinned: !post.is_pinned });
      setNotice(post.is_pinned ? 'Announcement unpinned.' : 'Announcement pinned.');
      await refreshAll();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleUpdateAnnouncement(e) {
    e.preventDefault();
    if (!editingAnnouncement) return;
    setError('');
    try {
      await api.patch(`/announcements/${editingAnnouncement.id}`, {
        title: editingAnnouncement.title,
        category: editingAnnouncement.category,
        content: editingAnnouncement.content,
        sport_id: editingAnnouncement.sport_id ? Number(editingAnnouncement.sport_id) : null,
        is_pinned: Boolean(editingAnnouncement.is_pinned),
      });
      setEditingAnnouncement(null);
      setNotice('Announcement updated.');
      await refreshAll();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleDeleteAnnouncement(id) {
    setError('');
    try {
      await api.delete(`/announcements/${id}`);
      setNotice('Announcement deleted.');
      await refreshAll();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleAwardMedal(e) {
    e.preventDefault();
    setError('');
    try {
      await api.post('/standings/medals', {
        sport_id: Number(newMedal.sport_id),
        college_id: Number(newMedal.college_id),
        medal: newMedal.medal,
        notes: newMedal.notes || null,
      });
      setNewMedal((prev) => ({ ...prev, notes: '' }));
      setNotice('Medal awarded!');
      await refreshAll();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleDeleteMedal(id) {
    setError('');
    try {
      await api.delete(`/standings/medals/${id}`);
      setNotice('Medal removed.');
      await refreshAll();
    } catch (err) {
      setError(err.message);
    }
  }

  const pendingUsersCount = users.filter((u) => u.status === 'pending').length;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Administration"
        title={isSuperAdmin ? 'Super Admin Dashboard' : 'College Department Dashboard'}
        description={
          isSuperAdmin
            ? 'Manage accounts, sports, team approvals, brackets, schedules, and live results.'
            : 'Approve student registrations, verify CORs, and manage tryouts and team entries for your college.'
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-xl border border-stone-200 p-4 flex items-center gap-4">
          <div className="p-3 rounded-lg bg-emerald-50 text-emerald-700"><UserCheck className="w-6 h-6" /></div>
          <div>
            <div className="font-mono tabular-nums text-2xl font-bold">{pendingUsersCount}</div>
            <div className="text-xs text-slate-500">Pending Accounts</div>
          </div>
        </div>
        <div className="bg-white rounded-xl border border-stone-200 p-4 flex items-center gap-4">
          <div className="p-3 rounded-lg bg-crimson-50 text-crimson-800"><Trophy className="w-6 h-6" /></div>
          <div>
            <div className="font-mono tabular-nums text-2xl font-bold">{sports.length}</div>
            <div className="text-xs text-slate-500">Total Sports / Events</div>
          </div>
        </div>
        <div className="bg-white rounded-xl border border-stone-200 p-4 flex items-center gap-4">
          <div className="p-3 rounded-lg bg-amber-50 text-amber-700"><Users className="w-6 h-6" /></div>
          <div>
            <div className="font-mono tabular-nums text-2xl font-bold">{teams.filter((t) => t.status === 'pending').length}</div>
            <div className="text-xs text-slate-500">Pending Teams</div>
          </div>
        </div>
        <div className="bg-white rounded-xl border border-stone-200 p-4 flex items-center gap-4">
          <div className="p-3 rounded-lg bg-sky-50 text-sky-700"><Calendar className="w-6 h-6" /></div>
          <div>
            <div className="font-mono tabular-nums text-2xl font-bold">{matches.length}</div>
            <div className="text-xs text-slate-500">Total Matches</div>
          </div>
        </div>
      </div>

      {error && <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-sm">{error}</div>}
      {notice && <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 text-sm">{notice}</div>}

      <div className="flex gap-2 border-b border-slate-200 overflow-x-auto whitespace-nowrap">
        <button
          onClick={() => setTab('accounts')}
          className={`px-4 py-2 text-sm font-semibold border-b-2 transition ${
            tab === 'accounts' ? 'border-crimson-800 text-crimson-800' : 'border-transparent text-slate-500'
          }`}
        >
          Accounts {pendingUsersCount > 0 ? `(${pendingUsersCount})` : ''}
        </button>
        <button
          onClick={() => setTab('teams')}
          className={`px-4 py-2 text-sm font-semibold border-b-2 transition ${
            tab === 'teams' ? 'border-crimson-800 text-crimson-800' : 'border-transparent text-slate-500'
          }`}
        >
          Team Approvals
        </button>
        <button
          onClick={() => setTab('tryouts')}
          className={`px-4 py-2 text-sm font-semibold border-b-2 transition ${
            tab === 'tryouts' ? 'border-crimson-800 text-crimson-800' : 'border-transparent text-slate-500'
          }`}
        >
          Tryouts & Lineups
        </button>
        {isSuperAdmin && (
          <>
            <button
              onClick={() => setTab('sports')}
              className={`px-4 py-2 text-sm font-semibold border-b-2 transition ${
                tab === 'sports' ? 'border-crimson-800 text-crimson-800' : 'border-transparent text-slate-500'
              }`}
            >
              Sports & Events
            </button>
            <button
              onClick={() => setTab('matches')}
              className={`px-4 py-2 text-sm font-semibold border-b-2 transition ${
                tab === 'matches' ? 'border-crimson-800 text-crimson-800' : 'border-transparent text-slate-500'
              }`}
            >
              Brackets & Matches
            </button>
            <button
              onClick={() => setTab('venues')}
              className={`px-4 py-2 text-sm font-semibold border-b-2 transition ${
                tab === 'venues' ? 'border-crimson-800 text-crimson-800' : 'border-transparent text-slate-500'
              }`}
            >
              Venues & Courts
            </button>
            <button
              onClick={() => setTab('news')}
              className={`px-4 py-2 text-sm font-semibold border-b-2 transition ${
                tab === 'news' ? 'border-crimson-800 text-crimson-800' : 'border-transparent text-slate-500'
              }`}
            >
              News & Announcements
            </button>
            <button
              onClick={() => setTab('medals')}
              className={`px-4 py-2 text-sm font-semibold border-b-2 transition ${
                tab === 'medals' ? 'border-crimson-800 text-crimson-800' : 'border-transparent text-slate-500'
              }`}
            >
              Medal Tally
            </button>
            <button
              onClick={() => setTab('highlights')}
              className={`px-4 py-2 text-sm font-semibold border-b-2 transition ${
                tab === 'highlights' ? 'border-crimson-800 text-crimson-800' : 'border-transparent text-slate-500'
              }`}
            >
              Landing Slideshow
            </button>
          </>
        )}
      </div>

      {tab === 'accounts' && (
        <div className={`grid grid-cols-1 ${isSuperAdmin ? 'lg:grid-cols-3' : ''} gap-6`}>
          {isSuperAdmin && (
            <form onSubmit={handleCreateAccount} className="bg-white rounded-xl border border-slate-200 p-5 space-y-3 h-fit">
              <h2 className="font-bold text-slate-900 flex items-center gap-2">
                <Plus className="w-4 h-4 text-crimson-800" /> Create Admin / Account
              </h2>
              <input
                required
                placeholder="ID (e.g. CCS-ADMIN-2)"
                value={newAccount.student_id}
                onChange={(e) => setNewAccount({ ...newAccount, student_id: e.target.value })}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300"
              />
              <input
                required
                placeholder="Full Name"
                value={newAccount.full_name}
                onChange={(e) => setNewAccount({ ...newAccount, full_name: e.target.value })}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300"
              />
              <input
                type="email"
                required
                placeholder="Email"
                value={newAccount.email}
                onChange={(e) => setNewAccount({ ...newAccount, email: e.target.value })}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300"
              />
              <input
                type="password"
                minLength={6}
                required
                placeholder="Initial Password"
                value={newAccount.password}
                onChange={(e) => setNewAccount({ ...newAccount, password: e.target.value })}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300"
              />
              <select
                value={newAccount.role}
                onChange={(e) => setNewAccount({ ...newAccount, role: e.target.value })}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white"
              >
                <option value="college_admin">College Department Admin</option>
                <option value="student">Student</option>
                <option value="super_admin">Super Admin</option>
              </select>
              {newAccount.role !== 'super_admin' && (
                <select
                  value={newAccount.college_id}
                  onChange={(e) => setNewAccount({ ...newAccount, college_id: e.target.value })}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white"
                >
                  {colleges.map((c) => (
                    <option key={c.id} value={c.id}>{c.code} — {c.name}</option>
                  ))}
                </select>
              )}
              <button
                type="submit"
                className="w-full py-2 rounded-lg bg-crimson-800 text-white text-sm font-semibold hover:bg-crimson-700"
              >
                Create Active Account
              </button>
            </form>
          )}

          <div className={`${isSuperAdmin ? 'lg:col-span-2' : ''} bg-white rounded-xl border border-slate-200 overflow-x-auto`}>
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">User</th>
                  <th className="px-4 py-3">College</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {users.map((u) => (
                  <tr key={u.id}>
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-900">{u.full_name}</div>
                      <div className="text-xs text-slate-500">{u.student_id} · {u.email}</div>
                    </td>
                    <td className="px-4 py-3 text-xs">{u.college_code || 'University'}</td>
                    <td className="px-4 py-3">
                      {isSuperAdmin && u.id !== user.id ? (
                        <select
                          value={u.role}
                          onChange={(e) => handleUserRole(u.id, e.target.value, u.college_id)}
                          className="px-2 py-1 text-xs rounded border border-slate-300 bg-white"
                        >
                          <option value="student">student</option>
                          <option value="college_admin">college_admin</option>
                          <option value="super_admin">super_admin</option>
                        </select>
                      ) : (
                        <span className="text-xs uppercase font-medium text-slate-600">{u.role.replace('_', ' ')}</span>
                      )}
                    </td>
                    <td className="px-4 py-3"><StatusBadge status={u.status} /></td>
                    <td className="px-4 py-3 text-right space-x-1.5 whitespace-nowrap">
                      {u.status !== 'active' && (
                        <button
                          onClick={() => handleUserStatus(u.id, 'active')}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-emerald-50 text-emerald-700 hover:bg-emerald-100 text-xs font-semibold"
                        >
                          <Check className="w-3.5 h-3.5" /> Approve
                        </button>
                      )}
                      {u.status === 'pending' && (
                        <button
                          onClick={() =>
                            setConfirmAction({
                              title: 'Reject Account',
                              message: `Are you sure you want to reject ${u.full_name}'s registration?`,
                              confirmLabel: 'Reject',
                              variant: 'danger',
                              onConfirm: () => handleUserStatus(u.id, 'rejected'),
                            })
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-rose-50 text-rose-700 hover:bg-rose-100 text-xs font-semibold"
                        >
                          <X className="w-3.5 h-3.5" /> Reject
                        </button>
                      )}
                      {u.cor_url && (u.cor_url.startsWith('/api/uploads/') || /^https?:\/\//i.test(u.cor_url)) && (
                        <a
                          href={u.cor_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-stone-100 text-slate-700 hover:bg-stone-200 text-xs font-semibold"
                        >
                          View COR
                        </a>
                      )}
                      {u.cor_url && !u.cor_verified && (
                        <button
                          onClick={async () => {
                            await api.patch(`/auth/users/${u.id}/cor-verify`, { cor_verified: true });
                            setNotice(`COR verified for ${u.full_name}.`);
                            await refreshAll();
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-sky-50 text-sky-700 hover:bg-sky-100 text-xs font-semibold"
                        >
                          Verify COR
                        </button>
                      )}
                      {u.requires_tryout_auth && (
                        <button
                          onClick={async () => {
                            await api.patch(`/auth/users/${u.id}/tryout-auth`, { authorized: true });
                            setNotice(`Authorized ${u.full_name} for new tryout.`);
                            await refreshAll();
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-amber-50 text-amber-800 hover:bg-amber-100 text-xs font-semibold"
                        >
                          Authorize Tryout
                        </button>
                      )}
                      {(isSuperAdmin || (u.role === 'student' && u.college_id === user?.college_id)) && (
                        <button
                          type="button"
                          onClick={() => setResetPasswordUser(u)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-stone-100 text-slate-700 hover:bg-stone-200 text-xs font-semibold"
                        >
                          <KeyRound className="w-3.5 h-3.5" /> Reset Password
                        </button>
                      )}
                      {u.status === 'active' && u.id !== user.id && (
                        <button
                          onClick={() =>
                            setConfirmAction({
                              title: 'Deactivate Account',
                              message: `Are you sure you want to deactivate ${u.full_name}? They will no longer be able to sign in.`,
                              confirmLabel: 'Deactivate',
                              variant: 'danger',
                              onConfirm: () => handleUserStatus(u.id, 'inactive'),
                            })
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-slate-100 text-slate-700 hover:bg-slate-200 text-xs font-semibold"
                        >
                          Deactivate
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

      {tab === 'tryouts' && (
        <TryoutAdminSection
          isSuperAdmin={isSuperAdmin}
          sports={sports}
          venues={venues}
          colleges={colleges}
          teams={teams}
          onRefresh={refreshAll}
          onNotice={(msg) => setNotice(msg)}
          onError={(msg) => setError(msg)}
          onConfirm={(action) => setConfirmAction(action)}
        />
      )}

      {tab === 'teams' && (
        <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Team</th>
                <th className="px-4 py-3">College</th>
                <th className="px-4 py-3">Sport</th>
                <th className="px-4 py-3">Roster</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {teams.map((t) => (
                <tr key={t.id}>
                  <td className="px-4 py-3 font-medium">
                    <div>{t.name}</div>
                    {t.lineup_submitted && (
                      <span className="inline-block mt-0.5 px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
                        Submitted Lineup
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3">{t.college_code}</td>
                  <td className="px-4 py-3">{t.sport_name}</td>
                  <td className="px-4 py-3">
                    <span>{t.member_count} / {t.max_players}</span>
                    <span className="text-xs text-slate-400 ml-1">(min {t.min_players})</span>
                  </td>
                  <td className="px-4 py-3"><StatusBadge status={t.status} /></td>
                  <td className="px-4 py-3 text-right space-x-2">
                    {(!t.lineup_submitted || isSuperAdmin) ? (
                      <>
                        <button
                          onClick={() => handleTeamStatus(t.id, 'approved')}
                          disabled={t.member_count < t.min_players}
                          title={t.member_count < t.min_players ? `Needs at least ${t.min_players} players` : 'Approve team'}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-emerald-50 text-emerald-700 hover:bg-emerald-100 disabled:opacity-40 disabled:cursor-not-allowed text-xs font-semibold"
                        >
                          <Check className="w-3.5 h-3.5" /> Approve
                        </button>
                    <button
                      onClick={() =>
                        setConfirmAction({
                          title: 'Reject Team',
                          message: `Are you sure you want to reject ${t.name} (${t.college_code})?`,
                          confirmLabel: 'Reject Team',
                          variant: 'danger',
                          onConfirm: () => handleTeamStatus(t.id, 'rejected'),
                        })
                      }
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-rose-50 text-rose-700 hover:bg-rose-100 text-xs font-semibold"
                    >
                      <X className="w-3.5 h-3.5" /> Reject
                    </button>
                      </>
                    ) : (
                      <span className="text-xs text-slate-500 italic">Awaiting Super Admin</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'sports' && isSuperAdmin && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <form onSubmit={handleCreateSport} className="bg-white rounded-xl border border-slate-200 p-5 space-y-3 h-fit">
            <h2 className="font-bold text-slate-900 flex items-center gap-2"><Plus className="w-4 h-4" /> Add Sport</h2>
            <input
              required
              placeholder="Sport Name (e.g. Sepak Takraw)"
              value={newSport.name}
              onChange={(e) => setNewSport({ ...newSport, name: e.target.value })}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300"
            />
            <input
              required
              placeholder="Category (e.g. Ball Games)"
              value={newSport.category}
              onChange={(e) => setNewSport({ ...newSport, category: e.target.value })}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300"
            />
            <select
              value={newSport.format}
              onChange={(e) => setNewSport({ ...newSport, format: e.target.value })}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white"
            >
              <option value="single_elimination">Single Elimination</option>
              <option value="double_elimination">Double Elimination</option>
              <option value="round_robin">Round Robin</option>
            </select>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="number"
                min={1}
                value={newSport.min_players}
                onChange={(e) => setNewSport({ ...newSport, min_players: e.target.value })}
                placeholder="Min"
                className="px-3 py-2 text-sm rounded-lg border border-slate-300"
              />
              <input
                type="number"
                min={1}
                value={newSport.max_players}
                onChange={(e) => setNewSport({ ...newSport, max_players: e.target.value })}
                placeholder="Max"
                className="px-3 py-2 text-sm rounded-lg border border-slate-300"
              />
            </div>
            <button type="submit" className="w-full py-2 rounded-lg bg-crimson-800 text-white text-sm font-semibold hover:bg-crimson-700">
              Create Sport
            </button>
          </form>

          <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 divide-y divide-slate-100">
            {sports.map((s) => (
              <div key={s.id} className="p-4 flex items-center justify-between">
                <div>
                  <div className="font-bold text-slate-900">{s.name}</div>
                  <div className="text-xs text-slate-500">
                    {s.category} · {s.format.replace('_', ' ')} · {s.approved_teams_count} approved teams
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    onClick={() => handleToggleTryouts(s)}
                    className={`px-2.5 py-1 rounded text-xs font-semibold border ${
                      s.tryout_enabled !== false
                        ? 'bg-sky-50 text-sky-700 border-sky-200 hover:bg-sky-100'
                        : 'bg-slate-100 text-slate-500 border-slate-200 hover:bg-slate-200'
                    }`}
                  >
                    {s.tryout_enabled !== false ? 'Tryouts On' : 'Tryouts Off'}
                  </button>
                  <button
                    onClick={() => handleToggleRegistration(s)}
                    className={`px-2.5 py-1 rounded text-xs font-semibold border ${
                      s.registration_open !== false
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                        : 'bg-slate-100 text-slate-600 border-slate-200 hover:bg-slate-200'
                    }`}
                  >
                    {s.registration_open !== false ? 'Reg Open' : 'Reg Closed'}
                  </button>
                  <StatusBadge status={s.status} />
                  <button
                    onClick={() => setEditingSport({ ...s })}
                    className="px-2.5 py-1 rounded bg-slate-100 hover:bg-slate-200 text-xs font-semibold"
                  >
                    Edit
                  </button>
                  <button
                    onClick={() =>
                      setConfirmAction({
                        title: 'Delete Sport',
                        message: `Are you sure you want to delete ${s.name}?`,
                        confirmLabel: 'Delete',
                        variant: 'danger',
                        onConfirm: () => handleDeleteSport(s.id),
                      })
                    }
                    className="text-rose-600 hover:text-rose-800 p-1"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'matches' && isSuperAdmin && (
        <div className="space-y-4">
          <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <select
                value={bracketSportId}
                onChange={(e) => setBracketSportId(e.target.value)}
                className="px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white"
              >
                {sports.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
              <button
                onClick={() =>
                  setConfirmAction({
                    title: 'Generate Bracket / Fixtures',
                    message: 'Generating fixtures will replace any existing unplayed matches for this sport. Continue?',
                    confirmLabel: 'Generate',
                    variant: 'primary',
                    onConfirm: handleGenerateBracket,
                  })
                }
                className="px-4 py-2 rounded-lg bg-crimson-800 text-white text-sm font-semibold hover:bg-crimson-700"
              >
                Generate Bracket / Fixtures
              </button>
            </div>
            <span className="text-xs text-slate-500">Requires at least 2 approved teams for the selected sport.</span>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Sport</th>
                  <th className="px-4 py-3">Matchup</th>
                  <th className="px-4 py-3">Score</th>
                  <th className="px-4 py-3">Venue & Time</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Manage</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {matches.map((m) => (
                  <tr key={m.id}>
                    <td className="px-4 py-3">
                      <div className="font-medium">{m.sport_name}</div>
                      <div className="text-xs text-slate-500">R{m.round} · #{m.match_number}</div>
                    </td>
                    <td className="px-4 py-3 font-medium">
                      {m.team_a_name || 'TBD'} vs {m.team_b_name || 'TBD'}
                    </td>
                    <td className="px-4 py-3 font-mono font-bold">{m.score_a} - {m.score_b}</td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      <div>{m.venue || 'TBA'}</div>
                      <div>{m.scheduled_at ? new Date(m.scheduled_at).toLocaleString() : 'TBA'}</div>
                    </td>
                    <td className="px-4 py-3"><StatusBadge status={m.status} /></td>
                    <td className="px-4 py-3 text-right">
                      <button
                        onClick={() => {
                          setEditingMatch({
                            ...m,
                            venue_id: m.venue_id ? String(m.venue_id) : '',
                            scheduled_at: m.scheduled_at ? m.scheduled_at.slice(0, 16) : '',
                            recordResult: m.status === 'completed',
                          });
                        }}
                        className="px-3 py-1 rounded bg-slate-100 hover:bg-slate-200 text-xs font-semibold"
                      >
                        Schedule / Score
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'venues' && isSuperAdmin && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <form onSubmit={handleCreateVenue} className="bg-white rounded-xl border border-slate-200 p-5 space-y-3 h-fit">
            <h2 className="font-bold text-slate-900 flex items-center gap-2">
              <MapPin className="w-4 h-4 text-crimson-800" /> Add Venue / Court
            </h2>
            <input
              required
              placeholder="Venue Name (e.g. WMSU Gymnasium)"
              value={newVenue.name}
              onChange={(e) => setNewVenue({ ...newVenue, name: e.target.value })}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300"
            />
            <input
              placeholder="Court / Area (e.g. Main Court, Court A)"
              value={newVenue.court_name}
              onChange={(e) => setNewVenue({ ...newVenue, court_name: e.target.value })}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300"
            />
            <input
              placeholder="Location (e.g. Main Campus)"
              value={newVenue.location}
              onChange={(e) => setNewVenue({ ...newVenue, location: e.target.value })}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300"
            />
            <input
              placeholder="Supported Sports (e.g. Basketball, Volleyball)"
              value={newVenue.supported_sports}
              onChange={(e) => setNewVenue({ ...newVenue, supported_sports: e.target.value })}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300"
            />
            <button
              type="submit"
              className="w-full py-2 rounded-lg bg-crimson-800 text-white text-sm font-semibold hover:bg-crimson-700"
            >
              Add Venue / Court
            </button>
          </form>

          <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 divide-y divide-slate-100">
            {venues.map((v) => (
              <div key={v.id} className="p-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="font-bold text-slate-900">
                    {v.name}{v.court_name ? ` · ${v.court_name}` : ''}
                  </div>
                  <div className="text-xs text-slate-500">
                    {v.location || 'Campus'} · {v.supported_sports || 'All Sports'} · {v.active_matches_count} active matches
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handleToggleVenueStatus(v)}
                    className={`px-2.5 py-1 rounded text-xs font-semibold border ${
                      v.status === 'active'
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                        : 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100'
                    }`}
                  >
                    {v.status === 'active' ? 'Active' : 'Maintenance'}
                  </button>
                  <button
                    onClick={() => setEditingVenue({ ...v })}
                    className="px-2.5 py-1 rounded bg-slate-100 hover:bg-slate-200 text-xs font-semibold"
                  >
                    Edit
                  </button>
                  <button
                    onClick={() =>
                      setConfirmAction({
                        title: 'Delete Venue',
                        message: `Are you sure you want to delete ${v.name}${v.court_name ? ` · ${v.court_name}` : ''}?`,
                        confirmLabel: 'Delete',
                        variant: 'danger',
                        onConfirm: () => handleDeleteVenue(v.id),
                      })
                    }
                    className="text-rose-600 hover:text-rose-800 p-1"
                    title="Delete venue"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'news' && isSuperAdmin && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <form onSubmit={handleCreateAnnouncement} className="bg-white rounded-xl border border-slate-200 p-5 space-y-3 h-fit">
            <h2 className="font-bold text-slate-900 flex items-center gap-2">
              <Megaphone className="w-4 h-4 text-crimson-800" /> Publish Announcement
            </h2>
            <input
              required
              placeholder="Headline / Title"
              value={newAnnouncement.title}
              onChange={(e) => setNewAnnouncement({ ...newAnnouncement, title: e.target.value })}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300"
            />
            <select
              value={newAnnouncement.category}
              onChange={(e) => setNewAnnouncement({ ...newAnnouncement, category: e.target.value })}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white"
            >
              <option value="general_news">General News</option>
              <option value="schedule_update">Schedule Update</option>
              <option value="result_recap">Result Recap</option>
              <option value="advisory">Advisory</option>
            </select>
            <select
              value={newAnnouncement.sport_id}
              onChange={(e) => setNewAnnouncement({ ...newAnnouncement, sport_id: e.target.value })}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white"
            >
              <option value="">All Sports (General)</option>
              {sports.map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
            <textarea
              required
              rows={4}
              placeholder="Write announcement details..."
              value={newAnnouncement.content}
              onChange={(e) => setNewAnnouncement({ ...newAnnouncement, content: e.target.value })}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300"
            />
            <label className="flex items-center gap-2 text-sm font-medium text-slate-700">
              <input
                type="checkbox"
                checked={newAnnouncement.is_pinned}
                onChange={(e) => setNewAnnouncement({ ...newAnnouncement, is_pinned: e.target.checked })}
              />
              Pin announcement to top
            </label>
            <button
              type="submit"
              className="w-full py-2 rounded-lg bg-crimson-800 text-white text-sm font-semibold hover:bg-crimson-700"
            >
              Publish Post
            </button>
          </form>

          <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 divide-y divide-slate-100">
            {announcements.map((a) => (
              <div key={a.id} className="p-4 flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1 max-w-xl">
                  <div className="flex items-center gap-2">
                    {a.is_pinned && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-crimson-800 text-white">
                        <Pin className="w-3 h-3" /> Pinned
                      </span>
                    )}
                    <span className="text-xs font-semibold uppercase text-crimson-800">
                      {a.category.replace('_', ' ')}
                    </span>
                    {a.sport_name && <span className="text-xs text-slate-500">· {a.sport_name}</span>}
                  </div>
                  <div className="font-bold text-slate-900">{a.title}</div>
                  <p className="text-xs text-slate-500 line-clamp-2">{a.content}</p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handleTogglePinAnnouncement(a)}
                    className="px-2.5 py-1 rounded bg-slate-100 hover:bg-slate-200 text-xs font-semibold"
                  >
                    {a.is_pinned ? 'Unpin' : 'Pin'}
                  </button>
                  <button
                    onClick={() =>
                      setEditingAnnouncement({
                        ...a,
                        sport_id: a.sport_id ? String(a.sport_id) : '',
                      })
                    }
                    className="px-2.5 py-1 rounded bg-slate-100 hover:bg-slate-200 text-xs font-semibold"
                  >
                    Edit
                  </button>
                  <button
                    onClick={() =>
                      setConfirmAction({
                        title: 'Delete Announcement',
                        message: `Are you sure you want to delete "${a.title}"?`,
                        confirmLabel: 'Delete',
                        variant: 'danger',
                        onConfirm: () => handleDeleteAnnouncement(a.id),
                      })
                    }
                    className="text-rose-600 hover:text-rose-800 p-1"
                    title="Delete announcement"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'medals' && isSuperAdmin && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <form onSubmit={handleAwardMedal} className="bg-white rounded-xl border border-slate-200 p-5 space-y-3 h-fit">
            <h2 className="font-bold text-slate-900 flex items-center gap-2">
              <Medal className="w-4 h-4 text-crimson-800" /> Award Palaro Medal
            </h2>
            <select
              required
              value={newMedal.sport_id}
              onChange={(e) => setNewMedal({ ...newMedal, sport_id: e.target.value })}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white"
            >
              {sports.map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
            <select
              required
              value={newMedal.college_id}
              onChange={(e) => setNewMedal({ ...newMedal, college_id: e.target.value })}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white"
            >
              {colleges.map((c) => (
                <option key={c.id} value={c.id}>{c.code} — {c.name}</option>
              ))}
            </select>
            <select
              value={newMedal.medal}
              onChange={(e) => setNewMedal({ ...newMedal, medal: e.target.value })}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white"
            >
              <option value="gold">Gold Medal (1st Place)</option>
              <option value="silver">Silver Medal (2nd Place)</option>
              <option value="bronze">Bronze Medal (3rd Place)</option>
            </select>
            <input
              placeholder="Notes (optional, e.g. Champion)"
              value={newMedal.notes}
              onChange={(e) => setNewMedal({ ...newMedal, notes: e.target.value })}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300"
            />
            <button type="submit" className="w-full py-2 rounded-lg bg-crimson-800 text-white text-sm font-semibold hover:bg-crimson-700">
              Award Medal
            </button>
          </form>

          <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 divide-y divide-slate-100">
            {medals.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">No medals awarded yet.</div>
            ) : (
              medals.map((m) => (
                <div key={m.id} className="p-4 flex items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-bold uppercase text-crimson-800">{m.sport_name}</div>
                    <div className="font-bold text-slate-900">
                      {m.college_code}{m.college_moniker ? ` ${m.college_moniker}` : ''} ·{' '}
                      <span className="uppercase">{m.medal}</span>
                    </div>
                    {m.notes && <div className="text-xs text-slate-500">{m.notes}</div>}
                  </div>
                  <button
                    onClick={() =>
                      setConfirmAction({
                        title: 'Remove Medal',
                        message: `Remove ${m.medal.toUpperCase()} medal for ${m.college_code} in ${m.sport_name}?`,
                        confirmLabel: 'Remove',
                        variant: 'danger',
                        onConfirm: () => handleDeleteMedal(m.id),
                      })
                    }
                    className="text-rose-600 hover:text-rose-800 p-1"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {isSuperAdmin && tab === 'highlights' && (
        <HighlightsAdminSection onNotice={setNotice} onError={setError} onConfirm={setConfirmAction} />
      )}

      {editingMatch && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <form onSubmit={handleSaveMatch} className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl max-h-[90vh] overflow-y-auto">
            <h3 className="text-lg font-bold text-slate-900">
              Update Match: {editingMatch.team_a_name || 'TBD'} vs {editingMatch.team_b_name || 'TBD'}
            </h3>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Venue & Court</label>
              <select
                value={editingMatch.venue_id || ''}
                onChange={(e) => setEditingMatch({ ...editingMatch, venue_id: e.target.value })}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white"
              >
                <option value="">Venue TBA</option>
                {venues.map((v) => (
                  <option key={v.id} value={v.id} disabled={v.status === 'maintenance'}>
                    {v.name}{v.court_name ? ` · ${v.court_name}` : ''}{v.status === 'maintenance' ? ' (Maintenance)' : ''}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Date & Time</label>
              <input
                type="datetime-local"
                value={editingMatch.scheduled_at || ''}
                onChange={(e) => setEditingMatch({ ...editingMatch, scheduled_at: e.target.value })}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Status</label>
              <select
                value={editingMatch.status}
                onChange={(e) => setEditingMatch({ ...editingMatch, status: e.target.value })}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white"
              >
                <option value="scheduled">Scheduled</option>
                <option value="ongoing">Ongoing (Live Score)</option>
                <option value="completed">Completed (Finalize & Advance Winner)</option>
              </select>
            </div>
            {(editingMatch.status === 'ongoing' || editingMatch.status === 'completed') && (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-slate-500 mb-1">{editingMatch.team_a_name || 'Team A'} Score</label>
                  <input
                    type="number"
                    min={0}
                    value={editingMatch.score_a}
                    onChange={(e) => setEditingMatch({ ...editingMatch, score_a: e.target.value })}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-500 mb-1">{editingMatch.team_b_name || 'Team B'} Score</label>
                  <input
                    type="number"
                    min={0}
                    value={editingMatch.score_b}
                    onChange={(e) => setEditingMatch({ ...editingMatch, score_b: e.target.value })}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300"
                  />
                </div>
              </div>
            )}
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingMatch(null)}
                className="px-4 py-2 text-sm rounded-lg border border-slate-300"
              >
                Cancel
              </button>
              <button type="submit" className="px-4 py-2 text-sm rounded-lg bg-crimson-800 text-white font-semibold">
                Save Changes
              </button>
            </div>
          </form>
        </div>
      )}

      {editingSport && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <form onSubmit={handleUpdateSport} className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl max-h-[90vh] overflow-y-auto">
            <h3 className="text-lg font-bold text-slate-900">Edit Sport: {editingSport.name}</h3>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Sport Name</label>
              <input
                required
                value={editingSport.name}
                onChange={(e) => setEditingSport({ ...editingSport, name: e.target.value })}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Category</label>
              <input
                required
                value={editingSport.category}
                onChange={(e) => setEditingSport({ ...editingSport, category: e.target.value })}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Format</label>
                <select
                  value={editingSport.format}
                  onChange={(e) => setEditingSport({ ...editingSport, format: e.target.value })}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white"
                >
                  <option value="single_elimination">Single Elimination</option>
                  <option value="double_elimination">Double Elimination</option>
                  <option value="round_robin">Round Robin</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Status</label>
                <select
                  value={editingSport.status}
                  onChange={(e) => setEditingSport({ ...editingSport, status: e.target.value })}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white"
                >
                  <option value="upcoming">Upcoming</option>
                  <option value="ongoing">Ongoing</option>
                  <option value="completed">Completed</option>
                </select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Min Players</label>
                <input
                  type="number"
                  min={1}
                  value={editingSport.min_players}
                  onChange={(e) => setEditingSport({ ...editingSport, min_players: e.target.value })}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Max Players</label>
                <input
                  type="number"
                  min={1}
                  value={editingSport.max_players}
                  onChange={(e) => setEditingSport({ ...editingSport, max_players: e.target.value })}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300"
                />
              </div>
            </div>
            <label className="flex items-center gap-2 text-sm font-medium text-slate-700">
              <input
                type="checkbox"
                checked={editingSport.registration_open !== false}
                onChange={(e) => setEditingSport({ ...editingSport, registration_open: e.target.checked })}
              />
              Team Registration Open
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingSport(null)}
                className="px-4 py-2 text-sm rounded-lg border border-slate-300"
              >
                Cancel
              </button>
              <button type="submit" className="px-4 py-2 text-sm rounded-lg bg-crimson-800 text-white font-semibold">
                Save Sport
              </button>
            </div>
          </form>
        </div>
      )}

      {editingVenue && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <form onSubmit={handleUpdateVenue} className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl max-h-[90vh] overflow-y-auto">
            <h3 className="text-lg font-bold text-slate-900">Edit Venue / Court</h3>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Venue Name</label>
              <input
                required
                value={editingVenue.name}
                onChange={(e) => setEditingVenue({ ...editingVenue, name: e.target.value })}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Court / Area</label>
              <input
                value={editingVenue.court_name || ''}
                onChange={(e) => setEditingVenue({ ...editingVenue, court_name: e.target.value })}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Location</label>
              <input
                value={editingVenue.location || ''}
                onChange={(e) => setEditingVenue({ ...editingVenue, location: e.target.value })}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Supported Sports</label>
              <input
                value={editingVenue.supported_sports || ''}
                onChange={(e) => setEditingVenue({ ...editingVenue, supported_sports: e.target.value })}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Status</label>
              <select
                value={editingVenue.status}
                onChange={(e) => setEditingVenue({ ...editingVenue, status: e.target.value })}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white"
              >
                <option value="active">Active</option>
                <option value="maintenance">Maintenance</option>
              </select>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingVenue(null)}
                className="px-4 py-2 text-sm rounded-lg border border-slate-300"
              >
                Cancel
              </button>
              <button type="submit" className="px-4 py-2 text-sm rounded-lg bg-crimson-800 text-white font-semibold">
                Save Venue
              </button>
            </div>
          </form>
        </div>
      )}

      {editingAnnouncement && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <form onSubmit={handleUpdateAnnouncement} className="bg-white rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-xl max-h-[90vh] overflow-y-auto">
            <h3 className="text-lg font-bold text-slate-900">Edit Announcement</h3>
            <input
              required
              value={editingAnnouncement.title}
              onChange={(e) => setEditingAnnouncement({ ...editingAnnouncement, title: e.target.value })}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300"
            />
            <div className="grid grid-cols-2 gap-3">
              <select
                value={editingAnnouncement.category}
                onChange={(e) => setEditingAnnouncement({ ...editingAnnouncement, category: e.target.value })}
                className="px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white"
              >
                <option value="general_news">General News</option>
                <option value="schedule_update">Schedule Update</option>
                <option value="result_recap">Result Recap</option>
                <option value="advisory">Advisory</option>
              </select>
              <select
                value={editingAnnouncement.sport_id || ''}
                onChange={(e) => setEditingAnnouncement({ ...editingAnnouncement, sport_id: e.target.value })}
                className="px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white"
              >
                <option value="">All Sports</option>
                {sports.map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
            </div>
            <textarea
              required
              rows={5}
              value={editingAnnouncement.content}
              onChange={(e) => setEditingAnnouncement({ ...editingAnnouncement, content: e.target.value })}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300"
            />
            <label className="flex items-center gap-2 text-sm font-medium text-slate-700">
              <input
                type="checkbox"
                checked={Boolean(editingAnnouncement.is_pinned)}
                onChange={(e) => setEditingAnnouncement({ ...editingAnnouncement, is_pinned: e.target.checked })}
              />
              Pin announcement to top
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingAnnouncement(null)}
                className="px-4 py-2 text-sm rounded-lg border border-slate-300"
              >
                Cancel
              </button>
              <button type="submit" className="px-4 py-2 text-sm rounded-lg bg-crimson-800 text-white font-semibold">
                Save Post
              </button>
            </div>
          </form>
        </div>
      )}

      <ResetUserPasswordModal
        targetUser={resetPasswordUser}
        onClose={() => setResetPasswordUser(null)}
        onSuccess={(msg) => {
          setError('');
          setNotice(msg);
        }}
      />

      <ConfirmModal
        open={Boolean(confirmAction)}
        title={confirmAction?.title}
        message={confirmAction?.message}
        confirmLabel={confirmAction?.confirmLabel}
        variant={confirmAction?.variant || 'danger'}
        onConfirm={async () => {
          const fn = confirmAction?.onConfirm;
          setConfirmAction(null);
          if (fn) await fn();
        }}
        onCancel={() => setConfirmAction(null)}
      />
    </div>
  );
}

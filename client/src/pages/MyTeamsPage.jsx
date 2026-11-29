import { useEffect, useState } from 'react';
import { Plus, Trash2, Users } from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import StatusBadge from '../components/StatusBadge';
import ConfirmModal from '../components/ConfirmModal';

export default function MyTeamsPage() {
  const { user } = useAuth();
  const [teams, setTeams] = useState([]);
  const [sports, setSports] = useState([]);
  const [selectedTeam, setSelectedTeam] = useState(null);
  const [members, setMembers] = useState([]);
  const [teamName, setTeamName] = useState('');
  const [sportId, setSportId] = useState('');
  const [player, setPlayer] = useState({ player_name: '', student_id: '', jersey_number: '', position: '' });
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [memberToRemove, setMemberToRemove] = useState(null);

  async function loadData() {
    if (!user) return;
    const [tRes, sRes] = await Promise.all([
      api.get(`/teams?captain_id=${user.id}`),
      api.get('/sports'),
    ]);
    setTeams(tRes.teams || []);
    setSports(sRes.sports || []);
    if (sRes.sports?.[0] && !sportId) setSportId(String(sRes.sports[0].id));
  }

  useEffect(() => {
    loadData().catch(() => {});
  }, [user]);

  async function handleCreateTeam(e) {
    e.preventDefault();
    setError('');
    setMessage('');
    try {
      await api.post('/teams', {
        name: teamName,
        sport_id: Number(sportId),
      });
      setTeamName('');
      setMessage('Team registered! Awaiting College/Super Admin approval.');
      await loadData();
    } catch (err) {
      setError(err.message);
    }
  }

  async function selectRoster(team) {
    setSelectedTeam(team);
    const res = await api.get(`/teams/${team.id}`);
    setMembers(res.members || []);
  }

  async function handleAddMember(e) {
    e.preventDefault();
    if (!selectedTeam) return;
    setError('');
    try {
      await api.post(`/teams/${selectedTeam.id}/members`, player);
      setPlayer({ player_name: '', student_id: '', jersey_number: '', position: '' });
      await selectRoster(selectedTeam);
      await loadData();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleRemoveMember(memberId) {
    if (!selectedTeam) return;
    await api.delete(`/teams/${selectedTeam.id}/members/${memberId}`);
    await selectRoster(selectedTeam);
    await loadData();
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">My Teams & Roster Management</h1>
        <p className="text-sm text-slate-500">Register a team for your college and manage your official player roster.</p>
      </div>

      {error && <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-sm">{error}</div>}
      {message && <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 text-sm">{message}</div>}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <form onSubmit={handleCreateTeam} className="bg-white rounded-xl border border-slate-200 p-5 space-y-4 h-fit">
          <h2 className="font-bold text-slate-900 flex items-center gap-2">
            <Plus className="w-4 h-4 text-crimson-800" /> Register New Team
          </h2>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Sport / Event</label>
            <select
              required
              value={sportId}
              onChange={(e) => setSportId(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white"
            >
              {sports.map((s) => (
                <option key={s.id} value={s.id} disabled={s.registration_open === false}>
                  {s.name} (Max {s.max_players}){s.registration_open === false ? ' — Closed' : ''}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Team Name</label>
            <input
              required
              value={teamName}
              onChange={(e) => setTeamName(e.target.value)}
              placeholder="e.g. CCS Falcons A"
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300"
            />
          </div>
          <button
            type="submit"
            className="w-full py-2.5 rounded-lg bg-crimson-800 text-white text-sm font-semibold hover:bg-crimson-700"
          >
            Submit Registration
          </button>
        </form>

        <div className="lg:col-span-2 space-y-4">
          <h2 className="font-bold text-slate-900">Your Registered Teams</h2>
          {teams.length === 0 ? (
            <div className="bg-white rounded-xl border border-slate-200 p-8 text-center text-slate-500 text-sm">
              You haven&apos;t registered any teams yet.
            </div>
          ) : (
            <div className="grid sm:grid-cols-2 gap-4">
              {teams.map((t) => (
                <div
                  key={t.id}
                  className={`bg-white rounded-xl border p-4 space-y-3 cursor-pointer transition ${
                    selectedTeam?.id === t.id ? 'border-crimson-700 ring-2 ring-crimson-700/20' : 'border-slate-200'
                  }`}
                  onClick={() => selectRoster(t)}
                >
                  <div className="flex items-start justify-between">
                    <div>
                      <h3 className="font-bold text-slate-900">{t.name}</h3>
                      <p className="text-xs text-slate-500">{t.sport_name} · {t.college_code}</p>
                    </div>
                    <StatusBadge status={t.status} />
                  </div>
                  <div className="text-xs text-slate-600 flex items-center justify-between pt-2 border-t border-slate-100">
                    <span className="inline-flex items-center gap-1">
                      <Users className="w-3.5 h-3.5" /> {t.member_count} / {t.max_players} Players
                    </span>
                    <span className="text-crimson-800 font-semibold">Manage Roster →</span>
                  </div>
                </div>
              ))}
            </div>
          )}

          {selectedTeam && (
            <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-bold text-slate-900">Roster: {selectedTeam.name}</h3>
                  <p className="text-xs text-slate-500">
                    {members.length} / {selectedTeam.max_players} players (min {selectedTeam.min_players} required for approval)
                  </p>
                </div>
                {(selectedTeam.status === 'approved' || selectedTeam.sport_status !== 'upcoming') && (
                  <span className="px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 text-xs font-semibold border border-slate-200">
                    Roster Locked
                  </span>
                )}
              </div>

              {selectedTeam.status !== 'approved' && selectedTeam.sport_status === 'upcoming' && (
                <form onSubmit={handleAddMember} className="grid grid-cols-1 sm:grid-cols-5 gap-2">
                  <input
                    required
                    value={player.player_name}
                    onChange={(e) => setPlayer({ ...player, player_name: e.target.value })}
                    placeholder="Player Name"
                    className="sm:col-span-2 px-3 py-2 text-sm rounded-lg border border-slate-300"
                  />
                  <input
                    value={player.student_id}
                    onChange={(e) => setPlayer({ ...player, student_id: e.target.value })}
                    placeholder="Student ID"
                    className="px-3 py-2 text-sm rounded-lg border border-slate-300"
                  />
                  <input
                    value={player.jersey_number}
                    onChange={(e) => setPlayer({ ...player, jersey_number: e.target.value })}
                    placeholder="# Jersey"
                    className="px-3 py-2 text-sm rounded-lg border border-slate-300"
                  />
                  <button
                    type="submit"
                    className="px-3 py-2 rounded-lg bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800"
                  >
                    Add
                  </button>
                </form>
              )}

              <ul className="divide-y divide-slate-100">
                {members.map((m) => (
                  <li key={m.id} className="py-2 flex items-center justify-between text-sm">
                    <div>
                      <span className="font-medium">{m.player_name}</span>
                      {m.student_id && <span className="text-xs text-slate-500 ml-2">{m.student_id}</span>}
                      {m.jersey_number && <span className="text-xs bg-slate-100 px-2 py-0.5 rounded ml-2">#{m.jersey_number}</span>}
                    </div>
                    {selectedTeam.status !== 'approved' && selectedTeam.sport_status === 'upcoming' && (
                      <button
                        onClick={() => setMemberToRemove(m)}
                        className="text-rose-600 hover:text-rose-800 p-1"
                        title="Remove player"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>

      <ConfirmModal
        open={Boolean(memberToRemove)}
        title="Remove Player"
        message={`Are you sure you want to remove ${memberToRemove?.player_name || 'this player'} from the roster?`}
        confirmLabel="Remove"
        variant="danger"
        onConfirm={async () => {
          const id = memberToRemove.id;
          setMemberToRemove(null);
          await handleRemoveMember(id);
        }}
        onCancel={() => setMemberToRemove(null)}
      />
    </div>
  );
}

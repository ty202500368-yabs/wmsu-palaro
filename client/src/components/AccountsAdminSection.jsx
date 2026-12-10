import { useMemo, useState } from 'react';
import { Building2, Check, Inbox, KeyRound, Plus, Search, Shield, UserCheck, Users, X } from 'lucide-react';
import { api } from '../api/client';
import Modal from './Modal';
import StatusBadge from './StatusBadge';

function AccountActionButtons({
  account,
  currentUser,
  isSuperAdmin,
  onUserStatus,
  onResetPassword,
  onRefresh,
  onNotice,
  onError,
  onConfirm,
}) {
  return (
    <div className="flex flex-wrap items-center justify-start md:justify-end gap-1.5">
      {account.status !== 'active' && (
        <button
          type="button"
          onClick={() => onUserStatus(account.id, 'active')}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-emerald-50 text-emerald-700 hover:bg-emerald-100 text-xs font-semibold"
        >
          <Check className="w-3.5 h-3.5" /> Approve
        </button>
      )}
      {account.status === 'pending' && (
        <button
          type="button"
          onClick={() =>
            onConfirm({
              title: 'Reject Account',
              message: `Are you sure you want to reject ${account.full_name}'s registration?`,
              confirmLabel: 'Reject',
              variant: 'danger',
              onConfirm: () => onUserStatus(account.id, 'rejected'),
            })
          }
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-rose-50 text-rose-700 hover:bg-rose-100 text-xs font-semibold"
        >
          <X className="w-3.5 h-3.5" /> Reject
        </button>
      )}
      {account.cor_url && (account.cor_url.startsWith('/api/uploads/') || /^https?:\/\//i.test(account.cor_url)) && (
        <a
          href={account.cor_url}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-stone-100 text-slate-700 hover:bg-stone-200 text-xs font-semibold"
        >
          View COR
        </a>
      )}
      {account.cor_url && !account.cor_verified && (
        <button
          type="button"
          onClick={async () => {
            try {
              await api.patch(`/auth/users/${account.id}/cor-verify`, { cor_verified: true });
              onNotice(`COR verified for ${account.full_name}.`);
              await onRefresh();
            } catch (err) {
              onError(err.message);
            }
          }}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-sky-50 text-sky-700 hover:bg-sky-100 text-xs font-semibold"
        >
          Verify COR
        </button>
      )}
      {(isSuperAdmin || (account.role === 'student' && account.college_id === currentUser?.college_id)) && (
        <button
          type="button"
          onClick={() => onResetPassword(account)}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-stone-100 text-slate-700 hover:bg-stone-200 text-xs font-semibold"
        >
          <KeyRound className="w-3.5 h-3.5" /> Reset Password
        </button>
      )}
      {account.status === 'active' && account.id !== currentUser?.id && (
        <button
          type="button"
          onClick={() =>
            onConfirm({
              title: 'Deactivate Account',
              message: `Are you sure you want to deactivate ${account.full_name}? They will no longer be able to sign in.`,
              confirmLabel: 'Deactivate',
              variant: 'danger',
              onConfirm: () => onUserStatus(account.id, 'inactive'),
            })
          }
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-slate-100 text-slate-700 hover:bg-slate-200 text-xs font-semibold"
        >
          Deactivate
        </button>
      )}
    </div>
  );
}

export default function AccountsAdminSection({
  user,
  isSuperAdmin,
  users,
  colleges,
  newAccount,
  setNewAccount,
  onCreateAccount,
  onUserStatus,
  onUserRole,
  onResetPassword,
  onRefresh,
  onNotice,
  onError,
  onConfirm,
}) {
  const [inbox, setInbox] = useState('unregistered');
  const [search, setSearch] = useState('');
  const [collegeFilter, setCollegeFilter] = useState('all');
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [creating, setCreating] = useState(false);

  const unregisteredUsers = useMemo(
    () => users.filter((u) => u.status === 'pending' || u.status === 'rejected'),
    [users]
  );
  const registeredUsers = useMemo(
    () => users.filter((u) => u.status === 'active' || u.status === 'inactive'),
    [users]
  );
  const pendingCount = useMemo(
    () => users.filter((u) => u.status === 'pending').length,
    [users]
  );

  const activeInboxUsers = inbox === 'unregistered' ? unregisteredUsers : registeredUsers;

  const groupedColleges = useMemo(() => {
    const queryText = search.trim().toLowerCase();
    const collegeById = new Map(colleges.map((c) => [String(c.id), c]));
    const groups = new Map();

    for (const u of activeInboxUsers) {
      const matchesSearch =
        !queryText ||
        u.full_name?.toLowerCase().includes(queryText) ||
        u.student_id?.toLowerCase().includes(queryText) ||
        u.email?.toLowerCase().includes(queryText) ||
        u.college_code?.toLowerCase().includes(queryText) ||
        u.role?.toLowerCase().includes(queryText);

      if (!matchesSearch) continue;

      const key = u.college_id ? String(u.college_id) : 'university';
      if (collegeFilter !== 'all' && key !== collegeFilter) continue;

      if (!groups.has(key)) {
        if (key === 'university') {
          groups.set(key, {
            key,
            code: 'University',
            name: 'Super Admins & University Accounts',
            moniker: 'WMSU Palaro',
            isUniversity: true,
            items: [],
          });
        } else {
          const college = collegeById.get(key);
          groups.set(key, {
            key,
            code: college?.code || u.college_code || 'College',
            name: college?.name || 'College Contingent',
            moniker: college?.moniker || '',
            isUniversity: false,
            items: [],
          });
        }
      }
      groups.get(key).items.push(u);
    }

    return Array.from(groups.values()).sort((a, b) => {
      const aPending = a.items.some((u) => u.status === 'pending');
      const bPending = b.items.some((u) => u.status === 'pending');
      if (aPending !== bPending) return aPending ? -1 : 1;
      if (a.isUniversity !== b.isUniversity) return a.isUniversity ? -1 : 1;
      return a.code.localeCompare(b.code);
    });
  }, [activeInboxUsers, colleges, search, collegeFilter]);

  const totalMatchingUsers = groupedColleges.reduce((acc, g) => acc + g.items.length, 0);

  async function handleModalSubmit(e) {
    setCreating(true);
    const created = await onCreateAccount(e);
    setCreating(false);
    if (created) {
      setShowCreateModal(false);
      setInbox('registered');
    }
  }

  return (
    <div className="space-y-5">
      {/* Dual Inbox Switcher: Unregistered vs Registered */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3" role="tablist" aria-label="Account inboxes">
        <button
          type="button"
          role="tab"
          aria-selected={inbox === 'unregistered'}
          onClick={() => setInbox('unregistered')}
          className={`rounded-xl border p-4 text-left transition flex items-center justify-between gap-3 ${
            inbox === 'unregistered'
              ? 'bg-crimson-50 border-crimson-800 dark:border-rose-400 ring-1 ring-crimson-800/30'
              : 'bg-white border-stone-200 hover:border-stone-300'
          }`}
        >
          <div className="flex items-center gap-3 min-w-0">
            <span
              className={`p-2.5 rounded-lg shrink-0 ${
                inbox === 'unregistered'
                  ? 'bg-crimson-800 text-white'
                  : 'bg-amber-50 text-amber-700'
              }`}
            >
              <Inbox className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <div className="font-bold text-sm text-slate-900">Unregistered Inbox</div>
              <div className="text-xs text-slate-500 truncate">
                Pending approvals &amp; unverified registrations
              </div>
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {pendingCount > 0 && (
              <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-100 text-amber-800">
                {pendingCount} new
              </span>
            )}
            <span className="font-mono tabular-nums text-sm font-bold text-slate-700 bg-white border border-stone-200 px-2.5 py-0.5 rounded-lg">
              {unregisteredUsers.length}
            </span>
          </div>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={inbox === 'registered'}
          onClick={() => setInbox('registered')}
          className={`rounded-xl border p-4 text-left transition flex items-center justify-between gap-3 ${
            inbox === 'registered'
              ? 'bg-crimson-50 border-crimson-800 dark:border-rose-400 ring-1 ring-crimson-800/30'
              : 'bg-white border-stone-200 hover:border-stone-300'
          }`}
        >
          <div className="flex items-center gap-3 min-w-0">
            <span
              className={`p-2.5 rounded-lg shrink-0 ${
                inbox === 'registered'
                  ? 'bg-crimson-800 text-white'
                  : 'bg-emerald-50 text-emerald-700'
              }`}
            >
              <UserCheck className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <div className="font-bold text-sm text-slate-900">Registered Inbox</div>
              <div className="text-xs text-slate-500 truncate">
                Approved active &amp; deactivated accounts
              </div>
            </div>
          </div>
          <span className="font-mono tabular-nums text-sm font-bold text-slate-700 bg-white border border-stone-200 px-2.5 py-0.5 rounded-lg shrink-0">
            {registeredUsers.length}
          </span>
        </button>
      </div>

      {/* Top Toolbar */}
      <div className="bg-white rounded-xl border border-stone-200 p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-col sm:flex-row sm:items-center gap-3 flex-1">
          <div className="relative flex-1 sm:max-w-xs">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" aria-hidden="true" />
            <input
              aria-label="Search accounts"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, ID, email..."
              className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-stone-300 bg-stone-50/50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-crimson-800/20 focus:border-crimson-800"
            />
          </div>

          {isSuperAdmin && (
            <div className="flex items-center gap-2">
              <Building2 className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />
              <select
                aria-label="Filter accounts by college"
                value={collegeFilter}
                onChange={(e) => setCollegeFilter(e.target.value)}
                className="px-3 py-2 text-sm rounded-lg border border-stone-300 bg-white focus:outline-none focus:ring-2 focus:ring-crimson-800/20 focus:border-crimson-800"
              >
                <option value="all">All Colleges ({activeInboxUsers.length})</option>
                <option value="university">
                  University / Super Admins ({activeInboxUsers.filter((u) => !u.college_id).length})
                </option>
                {colleges.map((c) => {
                  const count = activeInboxUsers.filter((u) => String(u.college_id) === String(c.id)).length;
                  return (
                    <option key={c.id} value={String(c.id)}>
                      {c.code} — {c.name} ({count})
                    </option>
                  );
                })}
              </select>
            </div>
          )}

          <span className="text-xs text-slate-500 font-medium">
            Showing {totalMatchingUsers} {totalMatchingUsers === 1 ? 'account' : 'accounts'} across{' '}
            {groupedColleges.length} {groupedColleges.length === 1 ? 'group' : 'colleges'}
          </span>
        </div>

        {isSuperAdmin && (
          <button
            type="button"
            onClick={() => setShowCreateModal(true)}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-crimson-800 text-white text-sm font-semibold hover:bg-crimson-700 transition shrink-0"
          >
            <Plus className="w-4 h-4" /> Create Admin / Account
          </button>
        )}
      </div>

      {/* Categorized College Sections (Full-Width, Non-Scrollable) */}
      {groupedColleges.length === 0 ? (
        <div className="bg-white rounded-xl border border-stone-200 p-10 text-center space-y-3">
          <div className="text-sm font-medium text-slate-600">
            {inbox === 'unregistered'
              ? 'No unregistered or pending accounts in this view.'
              : 'No registered accounts match your current filter.'}
          </div>
          {inbox === 'unregistered' && registeredUsers.length > 0 && (
            <button
              type="button"
              onClick={() => setInbox('registered')}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg border border-stone-300 text-xs font-semibold text-crimson-800 hover:bg-stone-50 transition"
            >
              View Registered Inbox ({registeredUsers.length})
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-5">
          {groupedColleges.map((group) => {
            const pendingCount = group.items.filter((u) => u.status === 'pending').length;
            return (
              <section
                key={group.key}
                className="bg-white rounded-xl border border-stone-200 overflow-hidden"
                aria-label={`${group.code} accounts`}
              >
                <div className="px-4 sm:px-6 py-3.5 bg-stone-50 border-b border-stone-200 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="p-1.5 rounded-lg bg-crimson-50 text-crimson-800 shrink-0">
                      {group.isUniversity ? <Shield className="w-4 h-4" /> : <Users className="w-4 h-4" />}
                    </span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-sm text-crimson-800">{group.code}</span>
                        {group.moniker && !group.isUniversity && (
                          <span className="text-xs font-semibold text-amber-700">{group.moniker}</span>
                        )}
                      </div>
                      <div className="text-xs text-slate-500 truncate">{group.name}</div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {pendingCount > 0 && (
                      <span className="px-2.5 py-0.5 rounded-md text-[11px] font-semibold bg-amber-50 text-amber-800 border border-amber-200">
                        {pendingCount} pending
                      </span>
                    )}
                    <span className="font-mono tabular-nums text-xs font-semibold text-slate-600 bg-white border border-stone-200 px-2.5 py-0.5 rounded-md">
                      {group.items.length} {group.items.length === 1 ? 'account' : 'accounts'}
                    </span>
                  </div>
                </div>

                {/* Desktop Full-Width Table (No Horizontal Scroll) */}
                <div className="hidden md:block">
                  <table className="w-full table-fixed text-sm text-left">
                    <thead className="bg-slate-50 border-b border-stone-200 text-[11px] uppercase tracking-wider text-slate-500">
                      <tr>
                        <th className="px-5 py-2.5 w-[34%]">User</th>
                        <th className="px-4 py-2.5 w-[16%]">Role</th>
                        <th className="px-4 py-2.5 w-[13%]">Status</th>
                        <th className="px-5 py-2.5 w-[37%] text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-stone-100">
                      {group.items.map((u) => (
                        <tr key={u.id} className="hover:bg-stone-50/70 transition-colors">
                          <td className="px-5 py-3 align-top">
                            <div className="font-semibold text-slate-900 break-words">{u.full_name}</div>
                            <div className="text-xs text-slate-500 break-all mt-0.5">
                              {u.student_id} · {u.email}
                            </div>
                          </td>
                          <td className="px-4 py-3 align-top">
                            {isSuperAdmin && u.id !== user?.id ? (
                              <select
                                aria-label={`Role for ${u.full_name}`}
                                value={u.role}
                                onChange={(e) => onUserRole(u.id, e.target.value, u.college_id)}
                                className="w-full max-w-[140px] px-2 py-1 text-xs rounded border border-slate-300 bg-white"
                              >
                                <option value="student">student</option>
                                <option value="college_admin">college_admin</option>
                                <option value="super_admin">super_admin</option>
                              </select>
                            ) : (
                              <span className="text-xs uppercase font-medium text-slate-600">
                                {u.role.replace('_', ' ')}
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-3 align-top">
                            <StatusBadge status={u.status} />
                          </td>
                          <td className="px-5 py-3 align-top">
                            <AccountActionButtons
                              account={u}
                              currentUser={user}
                              isSuperAdmin={isSuperAdmin}
                              onUserStatus={onUserStatus}
                              onResetPassword={onResetPassword}
                              onRefresh={onRefresh}
                              onNotice={onNotice}
                              onError={onError}
                              onConfirm={onConfirm}
                            />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Mobile Stacked Cards (No Horizontal Scroll) */}
                <div className="md:hidden divide-y divide-stone-100">
                  {group.items.map((u) => (
                    <div key={u.id} className="p-4 space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="font-semibold text-sm text-slate-900 break-words">{u.full_name}</div>
                          <div className="text-xs text-slate-500 break-all mt-0.5">
                            {u.student_id} · {u.email}
                          </div>
                        </div>
                        <StatusBadge status={u.status} />
                      </div>

                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="text-slate-500 font-medium">Role:</span>
                        {isSuperAdmin && u.id !== user?.id ? (
                          <select
                            aria-label={`Role for ${u.full_name}`}
                            value={u.role}
                            onChange={(e) => onUserRole(u.id, e.target.value, u.college_id)}
                            className="px-2 py-1 text-xs rounded border border-slate-300 bg-white"
                          >
                            <option value="student">student</option>
                            <option value="college_admin">college_admin</option>
                            <option value="super_admin">super_admin</option>
                          </select>
                        ) : (
                          <span className="uppercase font-medium text-slate-600">{u.role.replace('_', ' ')}</span>
                        )}
                      </div>

                      <AccountActionButtons
                        account={u}
                        currentUser={user}
                        isSuperAdmin={isSuperAdmin}
                        onUserStatus={onUserStatus}
                        onResetPassword={onResetPassword}
                        onRefresh={onRefresh}
                        onNotice={onNotice}
                        onError={onError}
                        onConfirm={onConfirm}
                      />
                    </div>
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      )}

      {/* Create Admin / Account Modal */}
      {isSuperAdmin && (
        <Modal
          open={showCreateModal}
          onClose={() => setShowCreateModal(false)}
          eyebrow="User Management"
          title="Create Admin / Account"
          maxWidth="max-w-md"
        >
          <form onSubmit={handleModalSubmit} className="space-y-3">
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
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="px-4 py-2 text-sm rounded-lg border border-slate-300 text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={creating}
                className="px-4 py-2 rounded-lg bg-crimson-800 text-white text-sm font-semibold hover:bg-crimson-700 disabled:opacity-50"
              >
                {creating ? 'Creating...' : 'Create Active Account'}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}

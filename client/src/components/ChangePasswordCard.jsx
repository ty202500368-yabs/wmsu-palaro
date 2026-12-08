import { useState } from 'react';
import { Eye, EyeOff, KeyRound } from 'lucide-react';
import { api } from '../api/client';

function PasswordInput({ id, label, value, onChange, show, onToggleShow, autoComplete, minLength }) {
  return (
    <div>
      <label htmlFor={id} className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          type={show ? 'text' : 'password'}
          required
          minLength={minLength}
          maxLength={100}
          autoComplete={autoComplete}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="w-full px-3 py-2 pr-10 text-sm rounded-lg border border-stone-300 bg-white focus:outline-none focus:ring-2 focus:ring-crimson-800/20 focus:border-crimson-800"
        />
        <button
          type="button"
          onClick={onToggleShow}
          aria-label={show ? `Hide ${label.toLowerCase()}` : `Show ${label.toLowerCase()}`}
          className="absolute inset-y-0 right-0 px-3 flex items-center text-slate-400 hover:text-slate-700"
        >
          {show ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
        </button>
      </div>
    </div>
  );
}

export default function ChangePasswordCard() {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPasswords, setShowPasswords] = useState(false);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  function clearAlerts() {
    if (error) setError('');
    if (notice) setNotice('');
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setNotice('');

    if (!currentPassword) {
      setError('Please enter your current password.');
      return;
    }
    if (newPassword.length < 6) {
      setError('New password must be at least 6 characters.');
      return;
    }
    if (newPassword === currentPassword) {
      setError('New password must be different from your current password.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('New password and confirmation do not match.');
      return;
    }

    setSaving(true);
    try {
      const res = await api.patch('/auth/password', {
        current_password: currentPassword,
        new_password: newPassword,
        confirm_password: confirmPassword,
      });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setNotice(res.message || 'Password updated successfully.');
    } catch (err) {
      setError(err.message || 'Failed to update password.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="bg-white rounded-xl border border-stone-200 p-5 sm:p-6">
      <div className="pb-4 mb-5 border-b border-stone-100">
        <h2 className="font-serif text-lg font-bold text-slate-900 flex items-center gap-2">
          <KeyRound className="w-4 h-4 text-crimson-800" /> Account Security
        </h2>
        <p className="text-xs text-slate-500 mt-0.5">
          Update your password. Use at least 6 characters and keep it different from your current password.
        </p>
      </div>

      {error && (
        <div role="alert" className="mb-4 p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-sm">
          {error}
        </div>
      )}
      {notice && (
        <div role="status" className="mb-4 p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 text-sm">
          {notice}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <PasswordInput
          id="password-current"
          label="Current Password"
          value={currentPassword}
          onChange={(val) => {
            setCurrentPassword(val);
            clearAlerts();
          }}
          show={showPasswords}
          onToggleShow={() => setShowPasswords((v) => !v)}
          autoComplete="current-password"
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <PasswordInput
            id="password-new"
            label="New Password"
            value={newPassword}
            onChange={(val) => {
              setNewPassword(val);
              clearAlerts();
            }}
            show={showPasswords}
            onToggleShow={() => setShowPasswords((v) => !v)}
            autoComplete="new-password"
            minLength={6}
          />
          <PasswordInput
            id="password-confirm"
            label="Confirm New Password"
            value={confirmPassword}
            onChange={(val) => {
              setConfirmPassword(val);
              clearAlerts();
            }}
            show={showPasswords}
            onToggleShow={() => setShowPasswords((v) => !v)}
            autoComplete="new-password"
            minLength={6}
          />
        </div>

        <div className="flex justify-end pt-3 border-t border-stone-100">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-white bg-crimson-800 rounded-lg hover:bg-crimson-700 disabled:opacity-60 transition"
          >
            <KeyRound className="w-4 h-4" /> {saving ? 'Updating...' : 'Update Password'}
          </button>
        </div>
      </form>
    </section>
  );
}

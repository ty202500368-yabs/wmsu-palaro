import { useEffect, useState } from 'react';
import { Check, Copy, Eye, EyeOff, KeyRound, RefreshCw } from 'lucide-react';
import { api } from '../api/client';
import Modal from './Modal';

function createTempPassword() {
  const digits = Math.floor(100000 + Math.random() * 900000);
  return `Palaro-${digits}`;
}

export default function ResetUserPasswordModal({ targetUser, onClose, onSuccess }) {
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPasswords, setShowPasswords] = useState(false);
  const [copied, setCopied] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    setNewPassword('');
    setConfirmPassword('');
    setShowPasswords(false);
    setCopied(false);
    setError('');
  }, [targetUser]);

  function handleGenerateTemp() {
    const temp = createTempPassword();
    setNewPassword(temp);
    setConfirmPassword(temp);
    setShowPasswords(true);
    setCopied(false);
    setError('');
  }

  async function handleCopy() {
    if (!newPassword || !navigator.clipboard?.writeText) return;
    try {
      await navigator.clipboard.writeText(newPassword);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard failures in restricted contexts
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');

    if (newPassword.length < 6) {
      setError('Temporary password must be at least 6 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Password and confirmation do not match.');
      return;
    }

    setSaving(true);
    try {
      const res = await api.patch(`/auth/users/${targetUser.id}/password`, {
        new_password: newPassword,
        confirm_password: confirmPassword,
      });
      onSuccess?.(res.message || `Password reset for ${targetUser.full_name}.`);
      onClose?.();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      open={Boolean(targetUser)}
      onClose={onClose}
      eyebrow="Account Recovery"
      title={targetUser ? `Reset Password — ${targetUser.full_name}` : 'Reset Password'}
      subtitle={targetUser ? `${targetUser.student_id || 'Account'} · ${targetUser.email}` : undefined}
      maxWidth="max-w-md"
    >
      {targetUser && (
        <form onSubmit={handleSubmit} className="space-y-4">
          <p className="text-xs text-slate-600 leading-relaxed">
            Set a new or temporary password for this account and share it securely with the user. Students can change it later from <span className="font-semibold">My Profile</span>.
          </p>

          {error && (
            <div role="alert" className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs">
              {error}
            </div>
          )}

          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={handleGenerateTemp}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-stone-300 bg-stone-50 text-xs font-semibold text-slate-700 hover:bg-stone-100 transition"
            >
              <RefreshCw className="w-3.5 h-3.5 text-crimson-800" /> Generate Temp Password
            </button>
            {newPassword && (
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-stone-200 text-xs font-medium text-slate-600 hover:bg-stone-50 transition"
              >
                {copied ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-700" /> Copied
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" /> Copy
                  </>
                )}
              </button>
            )}
          </div>

          <div>
            <label htmlFor="reset-new-password" className="block text-xs font-medium text-slate-600 mb-1">
              New / Temporary Password
            </label>
            <div className="relative">
              <KeyRound className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" aria-hidden="true" />
              <input
                id="reset-new-password"
                type={showPasswords ? 'text' : 'password'}
                required
                minLength={6}
                maxLength={100}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Minimum 6 characters"
                className="w-full pl-9 pr-10 py-2 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-crimson-800/20 focus:border-crimson-800"
              />
              <button
                type="button"
                onClick={() => setShowPasswords((v) => !v)}
                aria-label={showPasswords ? 'Hide password' : 'Show password'}
                className="absolute right-2.5 top-2 text-slate-400 hover:text-slate-700 p-0.5"
              >
                {showPasswords ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div>
            <label htmlFor="reset-confirm-password" className="block text-xs font-medium text-slate-600 mb-1">
              Confirm Password
            </label>
            <input
              id="reset-confirm-password"
              type={showPasswords ? 'text' : 'password'}
              required
              minLength={6}
              maxLength={100}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Re-enter temporary password"
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-crimson-800/20 focus:border-crimson-800"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm rounded-lg border border-slate-300 text-slate-700 hover:bg-stone-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 text-sm rounded-lg bg-crimson-800 text-white font-semibold hover:bg-crimson-700 disabled:opacity-50"
            >
              {saving ? 'Resetting...' : 'Set New Password'}
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
}

import { useEffect, useId, useRef, useState } from 'react';
import { Camera, Lock, RotateCcw, Save, Trash2, UserCheck } from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import PageHeader from '../components/PageHeader';
import StatusBadge from '../components/StatusBadge';
import UserAvatar from '../components/UserAvatar';
import ChangePasswordCard from '../components/ChangePasswordCard';
import AthleteSummaryCard from '../components/AthleteSummaryCard';

const YEAR_LEVEL_OPTIONS = ['1st Year', '2nd Year', '3rd Year', '4th Year'];
const ALLOWED_AVATAR_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_AVATAR_BYTES = 2 * 1024 * 1024;

function buildInitialForm(user) {
  return {
    full_name: user?.full_name || '',
    course_program: user?.course_program || '',
    year_level: user?.year_level || '',
    contact_number: user?.contact_number || '',
    emergency_contact: user?.emergency_contact || '',
  };
}

function formatMemberDate(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
}

export default function ProfilePage() {
  const { user, updateUser, refreshUser } = useAuth();
  const avatarInputId = useId();
  const avatarInputRef = useRef(null);
  const [form, setForm] = useState(() => buildInitialForm(user));
  const [saving, setSaving] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    refreshUser()
      .then((freshUser) => setForm(buildInitialForm(freshUser)))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (user) {
      setForm(buildInitialForm(user));
    }
  }, [user?.id]);

  function handleChange(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }));
    if (error) setError('');
    if (notice) setNotice('');
  }

  function handleReset() {
    setForm(buildInitialForm(user));
    setError('');
    setNotice('');
  }

  async function handleAvatarSelect(e) {
    const file = e.target.files?.[0];
    if (!file) return;

    setError('');
    setNotice('');

    if (!ALLOWED_AVATAR_TYPES.has(file.type)) {
      setError('Profile photo must be a JPG, PNG, or WebP image.');
      e.target.value = '';
      return;
    }
    if (file.size > MAX_AVATAR_BYTES) {
      setError('Profile photo size must be 2 MB or less.');
      e.target.value = '';
      return;
    }

    setUploadingAvatar(true);
    try {
      const res = await api.uploadFile('/auth/avatar', file);
      updateUser(res.user);
      setNotice('Profile photo uploaded successfully.');
    } catch (err) {
      setError(err.message || 'Failed to upload profile photo.');
    } finally {
      setUploadingAvatar(false);
      if (avatarInputRef.current) avatarInputRef.current.value = '';
    }
  }

  async function handleRemoveAvatar() {
    setError('');
    setNotice('');
    setUploadingAvatar(true);
    try {
      const res = await api.delete('/auth/avatar');
      updateUser(res.user);
      setNotice('Profile photo removed.');
    } catch (err) {
      setError(err.message || 'Failed to remove profile photo.');
    } finally {
      setUploadingAvatar(false);
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setNotice('');

    const trimmedName = form.full_name.trim();
    if (trimmedName.length < 2) {
      setError('Full name must be at least 2 characters.');
      return;
    }

    setSaving(true);
    try {
      const res = await api.patch('/auth/profile', {
        full_name: trimmedName,
        course_program: form.course_program,
        year_level: form.year_level,
        contact_number: form.contact_number,
        emergency_contact: form.emergency_contact,
      });
      updateUser(res.user);
      setForm(buildInitialForm(res.user));
      setNotice('Profile updated successfully.');
    } catch (err) {
      setError(err.message || 'Failed to update profile.');
    } finally {
      setSaving(false);
    }
  }

  const collegeLabel = user?.college_name
    ? `${user.college_name}${user.college_code ? ` (${user.college_code})` : ''}`
    : user?.college_code || 'Unassigned';

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Student Athlete Account"
        title="My Profile"
        description="View your university registration details and update your student athlete profile."
        actions={user?.status && <StatusBadge status={user.status} />}
      />

      {error && (
        <div role="alert" className="p-3.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-sm">
          {error}
        </div>
      )}
      {notice && (
        <div role="status" className="p-3.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 text-sm">
          {notice}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Read-only academic & account identity + photo uploader */}
        <section className="bg-white rounded-xl border border-stone-200 p-5 sm:p-6 space-y-5 h-fit">
          <div className="space-y-3 pb-4 border-b border-stone-100">
            <div className="flex items-center gap-4">
              <UserAvatar
                fullName={form.full_name || user?.full_name}
                avatarUrl={user?.avatar_url}
                sizeClass="w-16 h-16 text-lg"
              />
              <div className="min-w-0">
                <h2 className="font-serif text-lg font-bold text-slate-900 truncate">
                  {user?.full_name || 'Student Athlete'}
                </h2>
                <p className="text-xs font-semibold text-crimson-800 uppercase tracking-wider mt-0.5">
                  {user?.college_code || 'WMSU'}
                  {user?.college_moniker ? ` · ${user.college_moniker}` : ''}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <input
                ref={avatarInputRef}
                id={avatarInputId}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleAvatarSelect}
                disabled={uploadingAvatar}
                className="sr-only"
              />
              <label
                htmlFor={avatarInputId}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border transition cursor-pointer ${
                  uploadingAvatar
                    ? 'bg-stone-100 text-slate-500 border-stone-200 cursor-not-allowed'
                    : 'bg-stone-50 text-slate-700 border-stone-300 hover:bg-stone-100'
                }`}
              >
                <Camera className="w-3.5 h-3.5 text-crimson-800" />
                {uploadingAvatar ? 'Uploading...' : user?.avatar_url ? 'Change Photo' : 'Upload Photo'}
              </label>

              {user?.avatar_url && (
                <button
                  type="button"
                  onClick={handleRemoveAvatar}
                  disabled={uploadingAvatar}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-50 rounded-lg border border-transparent hover:border-rose-200 disabled:opacity-50 transition"
                >
                  <Trash2 className="w-3.5 h-3.5" /> Remove
                </button>
              )}
            </div>
            <p className="text-[11px] text-slate-500">JPG, PNG, or WebP up to 2 MB. Falls back to initials when unset.</p>
          </div>

          <div className="space-y-3 text-sm">
            <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-slate-500">
              <span className="flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5 text-slate-400" /> Verified Identity
              </span>
              <span className="text-[11px] font-medium normal-case text-slate-400">Admin-locked</span>
            </div>

            <dl className="space-y-3 pt-1">
              <div>
                <dt className="text-xs text-slate-500">Student ID</dt>
                <dd className="font-mono font-semibold text-slate-900 mt-0.5">{user?.student_id || '—'}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">University Email</dt>
                <dd className="font-medium text-slate-900 break-all mt-0.5">{user?.email || '—'}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">College / Unit</dt>
                <dd className="font-medium text-slate-900 mt-0.5">{collegeLabel}</dd>
              </div>
              <div className="flex items-center justify-between pt-1 border-t border-stone-100">
                <dt className="text-xs text-slate-500">Account Status</dt>
                <dd>{user?.status ? <StatusBadge status={user.status} /> : '—'}</dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-xs text-slate-500">Member Since</dt>
                <dd className="text-xs font-medium text-slate-700">{formatMemberDate(user?.created_at)}</dd>
              </div>
            </dl>
          </div>
        </section>

        {/* Editable profile form & security */}
        <div className="lg:col-span-2 space-y-6">
          <section className="bg-white rounded-xl border border-stone-200 p-5 sm:p-6">
            <div className="flex items-center justify-between pb-4 mb-5 border-b border-stone-100">
              <div>
                <h2 className="font-serif text-lg font-bold text-slate-900 flex items-center gap-2">
                  <UserCheck className="w-4 h-4 text-crimson-800" /> Personal &amp; Athlete Details
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Keep your academic program and contact information up to date.
                </p>
              </div>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label htmlFor="profile-full-name" className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
                    Full Name <span className="text-crimson-700">*</span>
                  </label>
                  <input
                    id="profile-full-name"
                    type="text"
                    required
                    minLength={2}
                    maxLength={150}
                    value={form.full_name}
                    onChange={(e) => handleChange('full_name', e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-stone-300 bg-white focus:outline-none focus:ring-2 focus:ring-crimson-800/20 focus:border-crimson-800"
                  />
                </div>

                <div>
                  <label htmlFor="profile-course" className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
                    Course / Program
                  </label>
                  <input
                    id="profile-course"
                    type="text"
                    maxLength={150}
                    placeholder="e.g. BS Computer Science"
                    value={form.course_program}
                    onChange={(e) => handleChange('course_program', e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-stone-300 bg-white focus:outline-none focus:ring-2 focus:ring-crimson-800/20 focus:border-crimson-800"
                  />
                </div>

                <div>
                  <label htmlFor="profile-year-level" className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
                    Year Level
                  </label>
                  <select
                    id="profile-year-level"
                    value={form.year_level}
                    onChange={(e) => handleChange('year_level', e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-stone-300 bg-white focus:outline-none focus:ring-2 focus:ring-crimson-800/20 focus:border-crimson-800"
                  >
                    <option value="">Select year level</option>
                    {YEAR_LEVEL_OPTIONS.map((year) => (
                      <option key={year} value={year}>
                        {year}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="profile-contact" className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
                    Contact Number
                  </label>
                  <input
                    id="profile-contact"
                    type="tel"
                    maxLength={30}
                    placeholder="e.g. +63 917 123 4567"
                    value={form.contact_number}
                    onChange={(e) => handleChange('contact_number', e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-stone-300 bg-white focus:outline-none focus:ring-2 focus:ring-crimson-800/20 focus:border-crimson-800"
                  />
                </div>

                <div>
                  <label htmlFor="profile-emergency" className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
                    Emergency Contact
                  </label>
                  <input
                    id="profile-emergency"
                    type="text"
                    maxLength={150}
                    placeholder="Name & phone number"
                    value={form.emergency_contact}
                    onChange={(e) => handleChange('emergency_contact', e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-stone-300 bg-white focus:outline-none focus:ring-2 focus:ring-crimson-800/20 focus:border-crimson-800"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2.5 pt-3 border-t border-stone-100">
                <button
                  type="button"
                  onClick={handleReset}
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium text-slate-700 bg-white border border-stone-300 rounded-lg hover:bg-stone-50 disabled:opacity-50 transition"
                >
                  <RotateCcw className="w-4 h-4" /> Reset
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-white bg-crimson-800 rounded-lg hover:bg-crimson-700 disabled:opacity-60 transition"
                >
                  <Save className="w-4 h-4" /> {saving ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </section>

          <ChangePasswordCard />

          <AthleteSummaryCard
            user={user}
            onCorUpdated={(cor) => updateUser((prev) => (prev ? { ...prev, ...cor } : prev))}
          />
        </div>
      </div>
    </div>
  );
}

import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowRight, CheckCircle2, Eye, EyeOff, KeyRound, Lock, Mail, ShieldCheck } from 'lucide-react';
import { api } from '../api/client';

export default function ForgotPasswordPage() {
  const [step, setStep] = useState('email'); // 'email' | 'otp' | 'reset' | 'done'
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [notice, setNotice] = useState('');
  const [devOtpHint, setDevOtpHint] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setTimeout(() => setCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  async function requestOtp(e) {
    if (e) e.preventDefault();
    setError('');
    setNotice('');
    setSubmitting(true);
    try {
      const res = await api.post('/auth/forgot-password', { email: email.trim() });
      setNotice(res.message || 'Verification code sent to your email.');
      setDevOtpHint(res.dev_otp ? String(res.dev_otp) : '');
      setCooldown(60);
      setStep('otp');
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleVerifyOtp(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await api.post('/auth/verify-reset-otp', {
        email: email.trim(),
        otp: otp.trim(),
      });
      setStep('reset');
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleResetPassword(e) {
    e.preventDefault();
    setError('');
    if (newPassword.length < 6) {
      setError('New password must be at least 6 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('New password and confirmation do not match.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.post('/auth/reset-password-otp', {
        email: email.trim(),
        otp: otp.trim(),
        new_password: newPassword,
        confirm_password: confirmPassword,
      });
      setNotice(res.message || 'Password reset successful.');
      setStep('done');
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center px-4 py-8 sm:px-6">
      <div className="max-w-5xl w-full bg-white rounded-2xl border border-stone-200 shadow-lg overflow-hidden grid grid-cols-1 lg:grid-cols-12">
        {/* Left Branded Campus Panel */}
        <div
          className="hidden lg:flex lg:col-span-5 relative flex-col justify-between p-8 text-white bg-cover bg-center"
          style={{ backgroundImage: "url('/wmsu-campus.jpg')" }}
        >
          <div className="absolute inset-0 bg-gradient-to-b from-slate-950/75 via-slate-950/55 to-crimson-950/85" />

          <div className="relative flex items-center gap-3">
            <img src="/wmsu-logo.jpg" alt="WMSU Logo" className="w-10 h-10 rounded-full object-cover ring-2 ring-white/25" />
            <div>
              <div className="font-serif font-bold text-base tracking-tight">WMSU Palaro</div>
              <div className="text-[10px] text-white/75 uppercase tracking-[0.14em] font-semibold">Account Recovery</div>
            </div>
          </div>

          <div className="relative space-y-5 my-8">
            <h2 className="font-serif text-3xl font-bold leading-tight">
              Verify &amp; recover <br />
              <span className="italic text-rose-200">your access.</span>
            </h2>
            <p className="text-sm text-white/85 leading-relaxed">
              Enter your registered email address to receive a one-time 6-digit verification code valid for 10 minutes.
            </p>
            <div className="space-y-3 pt-2 text-xs text-white/90">
              <div className="flex items-center gap-2.5">
                <span className="p-1.5 rounded-lg bg-white/10"><Mail className="w-4 h-4 text-amber-300" /></span>
                Step 1: Request a 6-digit email OTP
              </div>
              <div className="flex items-center gap-2.5">
                <span className="p-1.5 rounded-lg bg-white/10"><ShieldCheck className="w-4 h-4 text-amber-300" /></span>
                Step 2: Enter the verification code
              </div>
              <div className="flex items-center gap-2.5">
                <span className="p-1.5 rounded-lg bg-white/10"><KeyRound className="w-4 h-4 text-amber-300" /></span>
                Step 3: Choose a new password
              </div>
            </div>
          </div>

          <div className="relative text-[11px] text-white/60">
            Western Mindanao State University · Zamboanga City
          </div>
        </div>

        {/* Right Recovery Form */}
        <div className="lg:col-span-7 p-6 sm:p-10 lg:p-12 flex flex-col justify-center">
          <div className="flex items-center gap-2.5 lg:hidden mb-6">
            <img src="/wmsu-logo.jpg" alt="WMSU Logo" className="w-9 h-9 rounded-full object-cover border border-stone-200" />
            <span className="font-serif font-bold text-base text-slate-900">WMSU Palaro</span>
          </div>

          <div>
            <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-crimson-800">
              Password Recovery
            </span>
            <h1 className="font-serif text-2xl sm:text-3xl font-bold text-slate-900 mt-1">
              {step === 'email' && 'Forgot your password?'}
              {step === 'otp' && 'Enter verification code'}
              {step === 'reset' && 'Set a new password'}
              {step === 'done' && 'Password updated'}
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              {step === 'email' && 'We will send a 6-digit OTP verification code to your registered email.'}
              {step === 'otp' && `Enter the 6-digit code sent to ${email}.`}
              {step === 'reset' && 'Create a new password with at least 6 characters.'}
              {step === 'done' && 'Your password has been reset. You can now sign in with your new credentials.'}
            </p>
          </div>

          {error && (
            <div role="alert" className="mt-5 p-3.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-sm">
              {error}
            </div>
          )}

          {notice && step !== 'done' && (
            <div className="mt-5 p-3.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm space-y-1">
              <div>{notice}</div>
              {devOtpHint && (
                <div className="font-mono text-xs font-bold text-emerald-800 dark:text-emerald-200 bg-emerald-100/70 dark:bg-emerald-900/40 px-2.5 py-1.5 rounded">
                  Local Dev OTP (no SMTP/Resend configured): {devOtpHint}
                </div>
              )}
            </div>
          )}

          {step === 'email' && (
            <form onSubmit={requestOtp} className="mt-6 space-y-4">
              <div>
                <label htmlFor="forgot-email" className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
                  Registered Email Address
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" aria-hidden="true" />
                  <input
                    id="forgot-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@wmsu.edu.ph"
                    className="w-full pl-10 pr-4 py-2.5 text-sm rounded-lg border border-stone-300 bg-stone-50/50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-crimson-800/20 focus:border-crimson-800 transition"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-2.5 rounded-lg bg-crimson-800 text-white text-sm font-semibold hover:bg-crimson-700 disabled:opacity-50 transition inline-flex items-center justify-center gap-2"
              >
                {submitting ? 'Sending OTP...' : 'Send OTP Code'}
                {!submitting && <ArrowRight className="w-4 h-4" />}
              </button>
            </form>
          )}

          {step === 'otp' && (
            <form onSubmit={handleVerifyOtp} className="mt-6 space-y-4">
              <div>
                <label htmlFor="reset-otp-input" className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
                  6-Digit OTP Code
                </label>
                <input
                  id="reset-otp-input"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  required
                  value={otp}
                  onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="000000"
                  className="w-full px-4 py-3 text-center font-mono text-2xl font-bold tracking-[0.5em] rounded-lg border border-stone-300 bg-stone-50/50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-crimson-800/20 focus:border-crimson-800 transition"
                />
              </div>

              <button
                type="submit"
                disabled={submitting || otp.length !== 6}
                className="w-full py-2.5 rounded-lg bg-crimson-800 text-white text-sm font-semibold hover:bg-crimson-700 disabled:opacity-50 transition inline-flex items-center justify-center gap-2"
              >
                {submitting ? 'Verifying...' : 'Verify OTP Code'}
                {!submitting && <ArrowRight className="w-4 h-4" />}
              </button>

              <div className="flex items-center justify-between text-xs pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setError('');
                    setOtp('');
                    setStep('email');
                  }}
                  className="text-slate-500 hover:text-slate-800 inline-flex items-center gap-1"
                >
                  <ArrowLeft className="w-3.5 h-3.5" /> Change email
                </button>
                <button
                  type="button"
                  disabled={cooldown > 0 || submitting}
                  onClick={() => requestOtp()}
                  className="font-semibold text-crimson-800 hover:underline disabled:opacity-50 disabled:no-underline"
                >
                  {cooldown > 0 ? `Resend code in ${cooldown}s` : 'Resend OTP code'}
                </button>
              </div>
            </form>
          )}

          {step === 'reset' && (
            <form onSubmit={handleResetPassword} className="mt-6 space-y-4">
              <div>
                <label htmlFor="reset-new-password" className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
                  New Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" aria-hidden="true" />
                  <input
                    id="reset-new-password"
                    type={showNew ? 'text' : 'password'}
                    required
                    minLength={6}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="At least 6 characters"
                    className="w-full pl-10 pr-10 py-2.5 text-sm rounded-lg border border-stone-300 bg-stone-50/50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-crimson-800/20 focus:border-crimson-800 transition"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNew((v) => !v)}
                    className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600 p-0.5"
                    aria-label={showNew ? 'Hide password' : 'Show password'}
                  >
                    {showNew ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label htmlFor="reset-confirm-password" className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
                  Confirm New Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" aria-hidden="true" />
                  <input
                    id="reset-confirm-password"
                    type={showConfirm ? 'text' : 'password'}
                    required
                    minLength={6}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter your new password"
                    className="w-full pl-10 pr-10 py-2.5 text-sm rounded-lg border border-stone-300 bg-stone-50/50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-crimson-800/20 focus:border-crimson-800 transition"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirm((v) => !v)}
                    className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600 p-0.5"
                    aria-label={showConfirm ? 'Hide password' : 'Show password'}
                  >
                    {showConfirm ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-2.5 rounded-lg bg-crimson-800 text-white text-sm font-semibold hover:bg-crimson-700 disabled:opacity-50 transition inline-flex items-center justify-center gap-2"
              >
                {submitting ? 'Updating password...' : 'Reset Password'}
                {!submitting && <ArrowRight className="w-4 h-4" />}
              </button>
            </form>
          )}

          {step === 'done' && (
            <div className="mt-6 space-y-5">
              <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm flex items-start gap-3">
                <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                <div>
                  <div className="font-semibold">Password reset complete</div>
                  <div className="text-xs text-emerald-700 mt-0.5">
                    {notice || 'You can now sign in with your new password.'}
                  </div>
                </div>
              </div>

              <Link
                to="/login"
                className="w-full py-2.5 rounded-lg bg-crimson-800 text-white text-sm font-semibold hover:bg-crimson-700 transition inline-flex items-center justify-center gap-2"
              >
                Back to Sign in <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          )}

          <div className="mt-6 pt-5 border-t border-stone-100 flex items-center justify-between gap-2 text-xs text-slate-500">
            <Link to="/login" className="font-medium text-crimson-800 hover:underline inline-flex items-center gap-1">
              <ArrowLeft className="w-3.5 h-3.5" /> Back to Sign in
            </Link>
            <Link to="/" className="hover:text-slate-800">
              Home
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Calendar, Eye, EyeOff, Lock, Trophy, User, Users } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const user = await login(identifier, password);
      if (user.role === 'super_admin' || user.role === 'college_admin') {
        navigate('/admin');
      } else {
        navigate('/news');
      }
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
          <div className="absolute inset-0 bg-gradient-to-b from-slate-950/75 via-slate-950/50 to-crimson-950/85" />

          <div className="relative flex items-center gap-3">
            <img src="/wmsu-logo.jpg" alt="WMSU Logo" className="w-10 h-10 rounded-full object-cover ring-2 ring-white/25" />
            <div>
              <div className="font-serif font-bold text-base tracking-tight">WMSU Palaro</div>
              <div className="text-[10px] text-white/75 uppercase tracking-[0.14em] font-semibold">University Intramurals</div>
            </div>
          </div>

          <div className="relative space-y-5 my-8">
            <h2 className="font-serif text-3xl font-bold leading-tight">
              Step onto <br />
              <span className="italic text-rose-200">the court.</span>
            </h2>
            <p className="text-sm text-white/85 leading-relaxed">
              Sign in to manage your college team roster, submit your COR for tryouts, and follow every bracket across all 18 WMSU contingents.
            </p>
            <div className="space-y-3 pt-2 text-xs text-white/90">
              <div className="flex items-center gap-2.5">
                <span className="p-1.5 rounded-lg bg-white/10"><Calendar className="w-4 h-4 text-amber-300" /></span>
                Real-time match schedules &amp; venue updates
              </div>
              <div className="flex items-center gap-2.5">
                <span className="p-1.5 rounded-lg bg-white/10"><Trophy className="w-4 h-4 text-amber-300" /></span>
                Live brackets &amp; college gold standings
              </div>
              <div className="flex items-center gap-2.5">
                <span className="p-1.5 rounded-lg bg-white/10"><Users className="w-4 h-4 text-amber-300" /></span>
                Official college team &amp; tryout management
              </div>
            </div>
          </div>

          <div className="relative text-[11px] text-white/60">
            Western Mindanao State University · Zamboanga City
          </div>
        </div>

        {/* Right Login Form */}
        <div className="lg:col-span-7 p-6 sm:p-10 lg:p-12 flex flex-col justify-center">
          <div className="flex items-center gap-2.5 lg:hidden mb-6">
            <img src="/wmsu-logo.jpg" alt="WMSU Logo" className="w-9 h-9 rounded-full object-cover border border-stone-200" />
            <span className="font-serif font-bold text-base text-slate-900">WMSU Palaro</span>
          </div>

          <div>
            <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-crimson-800">Student &amp; Official Access</span>
            <h1 className="font-serif text-2xl sm:text-3xl font-bold text-slate-900 mt-1">Sign in to your account</h1>
            <p className="text-sm text-slate-600 mt-1">Use your WMSU email address or Student ID.</p>
          </div>

          {error && (
            <div role="alert" className="mt-5 p-3.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-sm">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label htmlFor="login-identifier" className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
                Email or Student ID
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" aria-hidden="true" />
                <input
                  id="login-identifier"
                  type="text"
                  required
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="you@wmsu.edu.ph or 2024-00123"
                  className="w-full pl-10 pr-4 py-2.5 text-sm rounded-lg border border-stone-300 bg-stone-50/50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-crimson-800/20 focus:border-crimson-800 transition"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label htmlFor="login-password" className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
                  Password
                </label>
                <Link to="/forgot-password" className="text-xs font-semibold text-crimson-800 hover:underline">
                  Forgot password?
                </Link>
              </div>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" aria-hidden="true" />
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="w-full pl-10 pr-10 py-2.5 text-sm rounded-lg border border-stone-300 bg-stone-50/50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-crimson-800/20 focus:border-crimson-800 transition"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600 p-0.5"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 rounded-lg bg-crimson-800 text-white text-sm font-semibold hover:bg-crimson-700 disabled:opacity-50 transition inline-flex items-center justify-center gap-2"
            >
              {submitting ? 'Signing in...' : 'Sign in'}
              {!submitting && <ArrowRight className="w-4 h-4" />}
            </button>
          </form>

          <p className="mt-4 text-xs text-slate-500">
            Can&apos;t access your email? Contact your College Sports Coordinator or the WMSU Palaro Admin for a temporary password reset.
          </p>

          <div className="mt-6 pt-5 border-t border-stone-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-sm text-slate-600">
            <span>
              New to WMSU Palaro?{' '}
              <Link to="/register" className="text-crimson-800 font-semibold hover:underline">
                Create student account
              </Link>
            </span>
            <Link to="/" className="text-xs font-medium text-slate-500 hover:text-slate-800">
              ← Back to home
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

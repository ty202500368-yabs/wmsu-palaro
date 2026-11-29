import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Eye, EyeOff, Lock, Trophy, User, Calendar, Users } from 'lucide-react';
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
    <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center px-4 py-6 sm:px-6 bg-gradient-to-br from-slate-100 via-[#faf8f6] to-rose-50/50">
      <div className="max-w-5xl w-full bg-white rounded-3xl border border-slate-200 shadow-xl overflow-hidden grid grid-cols-1 lg:grid-cols-12">
      {/* Left Branded Campus Panel */}
      <div
        className="hidden lg:flex lg:col-span-5 relative flex-col justify-between p-8 text-white bg-cover bg-center"
        style={{ backgroundImage: "url('/wmsu-campus.jpg')" }}
      >
        <div className="absolute inset-0 bg-gradient-to-b from-slate-950/65 via-slate-950/40 to-crimson-950/75" />

        <div className="relative flex items-center gap-3">
          <img src="/wmsu-logo.jpg" alt="WMSU Logo" className="w-10 h-10 rounded-full object-cover ring-2 ring-white/25" />
          <div>
            <div className="font-extrabold text-sm tracking-wide">WMSU PALARO</div>
            <div className="text-[11px] text-white/70 uppercase tracking-widest">University Intramurals</div>
          </div>
        </div>

        <div className="relative space-y-5 my-8">
          <h2 className="text-3xl font-black leading-tight">
            Step onto <br />
            <span className="text-rose-300">the court.</span>
          </h2>
          <p className="text-sm text-white/80 leading-relaxed">
            Sign in to manage your college team roster, track live match schedules, and follow every bracket across all 18 WMSU contingents.
          </p>
          <div className="space-y-3 pt-2 text-xs text-white/85">
            <div className="flex items-center gap-2.5">
              <span className="p-1.5 rounded-lg bg-white/10"><Calendar className="w-4 h-4 text-amber-300" /></span>
              Real-time match schedules & venue updates
            </div>
            <div className="flex items-center gap-2.5">
              <span className="p-1.5 rounded-lg bg-white/10"><Trophy className="w-4 h-4 text-amber-300" /></span>
              Live brackets & college gold standings
            </div>
            <div className="flex items-center gap-2.5">
              <span className="p-1.5 rounded-lg bg-white/10"><Users className="w-4 h-4 text-amber-300" /></span>
              Official college team & roster management
            </div>
          </div>
        </div>

        <div className="relative text-[11px] text-white/50">
          Western Mindanao State University · Zamboanga City
        </div>
      </div>

      {/* Right Login Form */}
      <div className="lg:col-span-7 p-6 sm:p-10 lg:p-12 flex flex-col justify-center">
        <div className="flex items-center gap-2.5 lg:hidden mb-6">
          <img src="/wmsu-logo.jpg" alt="WMSU Logo" className="w-9 h-9 rounded-full object-cover" />
          <span className="font-extrabold text-sm text-slate-900">WMSU PALARO</span>
        </div>

        <div>
          <span className="text-[11px] font-bold uppercase tracking-widest text-crimson-800">Welcome Back</span>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 mt-1">Sign in to your account</h1>
          <p className="text-sm text-slate-500 mt-1">Use your WMSU email address or Student ID.</p>
        </div>

        {error && (
          <div className="mt-5 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
              Email or Student ID
            </label>
            <div className="relative">
              <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
              <input
                type="text"
                required
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="you@wmsu.edu.ph or 2024-00123"
                className="w-full pl-10 pr-4 py-2.5 text-sm rounded-xl border border-slate-300 bg-slate-50/50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-crimson-700/25 focus:border-crimson-700 transition"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
              Password
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
              <input
                type={showPassword ? 'text' : 'password'}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                className="w-full pl-10 pr-10 py-2.5 text-sm rounded-xl border border-slate-300 bg-slate-50/50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-crimson-700/25 focus:border-crimson-700 transition"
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
            className="w-full py-3 rounded-xl bg-crimson-800 text-white text-sm font-bold hover:bg-crimson-700 disabled:opacity-50 shadow-sm transition inline-flex items-center justify-center gap-2"
          >
            {submitting ? 'Signing in...' : 'Sign in'}
            {!submitting && <ArrowRight className="w-4 h-4" />}
          </button>
        </form>

        <div className="mt-6 pt-5 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-sm text-slate-600">
          <span>
            New to WMSU Palaro?{' '}
            <Link to="/register" className="text-crimson-800 font-bold hover:underline">
              Create student account
            </Link>
          </span>
          <Link to="/" className="text-xs font-medium text-slate-400 hover:text-slate-700">
            ← Back to home
          </Link>
        </div>
      </div>
      </div>
    </div>
  );
}

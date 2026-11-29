import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  Eye,
  EyeOff,
  IdCard,
  Lock,
  Mail,
  ShieldCheck,
  User,
} from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';

export default function RegisterPage() {
  const { register } = useAuth();
  const [colleges, setColleges] = useState([]);
  const [form, setForm] = useState({
    student_id: '',
    last_name: '',
    first_name: '',
    middle_initial: '',
    email: '',
    password: '',
    college_id: '',
  });
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    api
      .get('/colleges')
      .then((res) => {
        setColleges(res.colleges || []);
        if (res.colleges?.[0]) {
          setForm((prev) => ({ ...prev, college_id: String(res.colleges[0].id) }));
        }
      })
      .catch(() => {});
  }, []);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSuccessMsg('');
    setSubmitting(true);
    try {
      const mi = form.middle_initial.trim().replace(/\.+$/, '');
      const full_name = [form.first_name.trim(), mi ? `${mi}.` : '', form.last_name.trim()]
        .filter(Boolean)
        .join(' ');

      const res = await register({
        student_id: form.student_id,
        full_name,
        email: form.email,
        password: form.password,
        college_id: Number(form.college_id),
      });
      setSuccessMsg(
        res.message ||
          'Registration submitted! Please wait for your College Admin or Super Admin to approve your account.'
      );
      setForm((prev) => ({
        ...prev,
        student_id: '',
        last_name: '',
        first_name: '',
        middle_initial: '',
        email: '',
        password: '',
      }));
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
            Represent <br />
            <span className="text-rose-300">your college.</span>
          </h2>
          <p className="text-sm text-white/80 leading-relaxed">
            Create your student athlete or team captain account to register official teams and manage your college roster.
          </p>
          <div className="rounded-2xl bg-white/10 backdrop-blur-md border border-white/15 p-4 space-y-2 text-xs text-white/85">
            <div className="flex items-center gap-2 font-bold text-amber-300">
              <ShieldCheck className="w-4 h-4" /> Quick Verification Flow
            </div>
            <p className="text-white/75 leading-relaxed">
              After submitting, your College Department Admin or Super Admin will verify and activate your account before you sign in.
            </p>
          </div>
        </div>

        <div className="relative text-[11px] text-white/50">
          17 Colleges · External Studies Unit · WMSU Palaro
        </div>
      </div>

      {/* Right Registration Form */}
      <div className="lg:col-span-7 p-6 sm:p-10 lg:p-12 flex flex-col justify-center">
        <div className="flex items-center gap-2.5 lg:hidden mb-6">
          <img src="/wmsu-logo.jpg" alt="WMSU Logo" className="w-9 h-9 rounded-full object-cover" />
          <span className="font-extrabold text-sm text-slate-900">WMSU PALARO</span>
        </div>

        <div>
          <span className="text-[11px] font-bold uppercase tracking-widest text-crimson-800">Join the Season</span>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 mt-1">Student Registration</h1>
          <p className="text-sm text-slate-500 mt-1">
            Register with your WMSU student details and select your college contingent.
          </p>
        </div>

        {error && (
          <div className="mt-5 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm">
            {error}
          </div>
        )}

        {successMsg ? (
          <div className="mt-6 space-y-5">
            <div className="p-5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 space-y-2">
              <div className="flex items-center gap-2 font-bold text-emerald-800">
                <CheckCircle2 className="w-5 h-5" /> Registration Submitted!
              </div>
              <p className="text-sm text-emerald-800/90 leading-relaxed">{successMsg}</p>
            </div>
            <Link
              to="/login"
              className="w-full py-3 rounded-xl bg-crimson-800 text-white text-sm font-bold hover:bg-crimson-700 transition inline-flex items-center justify-center gap-2"
            >
              Go to Sign in <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
                  Student ID
                </label>
                <div className="relative">
                  <IdCard className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                  <input
                    required
                    value={form.student_id}
                    onChange={(e) => setForm({ ...form, student_id: e.target.value })}
                    placeholder="2024-00123"
                    className="w-full pl-10 pr-3.5 py-2.5 text-sm rounded-xl border border-slate-300 bg-slate-50/50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-crimson-700/25 focus:border-crimson-700 transition"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
                  College / Unit
                </label>
                <div className="relative">
                  <Building2 className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                  <select
                    required
                    value={form.college_id}
                    onChange={(e) => setForm({ ...form, college_id: e.target.value })}
                    className="w-full pl-10 pr-3.5 py-2.5 text-sm rounded-xl border border-slate-300 bg-slate-50/50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-crimson-700/25 focus:border-crimson-700 transition"
                  >
                    {colleges.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.code} — {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-4">
              <div className="sm:col-span-5">
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
                  Last Name
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                  <input
                    required
                    value={form.last_name}
                    onChange={(e) => setForm({ ...form, last_name: e.target.value })}
                    placeholder="Dela Cruz"
                    className="w-full pl-10 pr-3.5 py-2.5 text-sm rounded-xl border border-slate-300 bg-slate-50/50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-crimson-700/25 focus:border-crimson-700 transition"
                  />
                </div>
              </div>

              <div className="sm:col-span-5">
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
                  First Name
                </label>
                <input
                  required
                  value={form.first_name}
                  onChange={(e) => setForm({ ...form, first_name: e.target.value })}
                  placeholder="Juan"
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-300 bg-slate-50/50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-crimson-700/25 focus:border-crimson-700 transition"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
                  M.I.
                </label>
                <input
                  maxLength={5}
                  value={form.middle_initial}
                  onChange={(e) => setForm({ ...form, middle_initial: e.target.value })}
                  placeholder="Opt."
                  className="w-full px-3 py-2.5 text-sm rounded-xl border border-slate-300 bg-slate-50/50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-crimson-700/25 focus:border-crimson-700 transition"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
                Email Address
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                <input
                  type="email"
                  required
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  placeholder="you@wmsu.edu.ph"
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
                  minLength={6}
                  required
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  placeholder="At least 6 characters"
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
              {submitting ? 'Submitting...' : 'Submit Registration'}
              {!submitting && <ArrowRight className="w-4 h-4" />}
            </button>
          </form>
        )}

        <div className="mt-6 pt-5 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-sm text-slate-600">
          <span>
            Already approved?{' '}
            <Link to="/login" className="text-crimson-800 font-bold hover:underline">
              Sign in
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

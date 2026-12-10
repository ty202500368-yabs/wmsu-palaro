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
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [showTermsModal, setShowTermsModal] = useState(false);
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

      if (!acceptedTerms) {
        setError('Please read and accept the Terms and Agreement before submitting.');
        setSubmitting(false);
        return;
      }

      const res = await register({
        student_id: form.student_id,
        full_name,
        email: form.email,
        password: form.password,
        college_id: Number(form.college_id),
        accepted_terms: acceptedTerms,
      });
      setSuccessMsg(
        res.message ||
          'Registration submitted! Please wait for your College Admin or Super Admin to approve your account.'
      );
      setAcceptedTerms(false);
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
              Represent <br />
              <span className="italic text-rose-200">your college.</span>
            </h2>
            <p className="text-sm text-white/85 leading-relaxed">
              Create your student athlete or team captain account to apply for tryouts, register official teams, and manage your college roster.
            </p>
            <div className="rounded-xl bg-white/10 backdrop-blur-sm border border-white/15 p-4 space-y-2 text-xs text-white/90">
              <div className="flex items-center gap-2 font-bold text-amber-300">
                <ShieldCheck className="w-4 h-4" /> Quick Verification Flow
              </div>
              <p className="text-white/80 leading-relaxed">
                After submitting, your College Department Admin or Super Admin will verify and activate your account before you sign in.
              </p>
            </div>
          </div>

          <div className="relative text-[11px] text-white/60">
            17 Colleges · External Studies Unit · WMSU Palaro
          </div>
        </div>

        {/* Right Registration Form */}
        <div className="lg:col-span-7 p-6 sm:p-10 lg:p-12 flex flex-col justify-center">
          <div className="flex items-center gap-2.5 lg:hidden mb-6">
            <img src="/wmsu-logo.jpg" alt="WMSU Logo" className="w-9 h-9 rounded-full object-cover border border-stone-200" />
            <span className="font-serif font-bold text-base text-slate-900">WMSU Palaro</span>
          </div>

          <div>
            <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-crimson-800">Join the Season</span>
            <h1 className="font-serif text-2xl sm:text-3xl font-bold text-slate-900 mt-1">Student Registration</h1>
            <p className="text-sm text-slate-600 mt-1">
              Register with your WMSU student details and select your college contingent.
            </p>
          </div>

          {error && (
            <div role="alert" className="mt-5 p-3.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-sm">
              {error}
            </div>
          )}

          {successMsg ? (
            <div className="mt-6 space-y-5">
              <div className="p-5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 space-y-2">
                <div className="flex items-center gap-2 font-bold text-emerald-800">
                  <CheckCircle2 className="w-5 h-5" /> Registration Submitted!
                </div>
                <p className="text-sm text-emerald-800/90 leading-relaxed">{successMsg}</p>
              </div>
              <Link
                to="/login"
                className="w-full py-2.5 rounded-lg bg-crimson-800 text-white text-sm font-semibold hover:bg-crimson-700 transition inline-flex items-center justify-center gap-2"
              >
                Go to Sign in <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="reg-student-id" className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
                    Student ID
                  </label>
                  <div className="relative">
                    <IdCard className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" aria-hidden="true" />
                    <input
                      id="reg-student-id"
                      required
                      value={form.student_id}
                      onChange={(e) => setForm({ ...form, student_id: e.target.value })}
                      placeholder="2024-00123"
                      className="w-full pl-10 pr-3.5 py-2.5 text-sm rounded-lg border border-stone-300 bg-stone-50/50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-crimson-800/20 focus:border-crimson-800 transition"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="reg-college" className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
                    College / Unit
                  </label>
                  <div className="relative">
                    <Building2 className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" aria-hidden="true" />
                    <select
                      id="reg-college"
                      required
                      value={form.college_id}
                      onChange={(e) => setForm({ ...form, college_id: e.target.value })}
                      className="w-full pl-10 pr-3.5 py-2.5 text-sm rounded-lg border border-stone-300 bg-stone-50/50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-crimson-800/20 focus:border-crimson-800 transition"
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
                  <label htmlFor="reg-last-name" className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
                    Last Name
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" aria-hidden="true" />
                    <input
                      id="reg-last-name"
                      required
                      value={form.last_name}
                      onChange={(e) => setForm({ ...form, last_name: e.target.value })}
                      placeholder="Dela Cruz"
                      className="w-full pl-10 pr-3.5 py-2.5 text-sm rounded-lg border border-stone-300 bg-stone-50/50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-crimson-800/20 focus:border-crimson-800 transition"
                    />
                  </div>
                </div>

                <div className="sm:col-span-5">
                  <label htmlFor="reg-first-name" className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
                    First Name
                  </label>
                  <input
                    id="reg-first-name"
                    required
                    value={form.first_name}
                    onChange={(e) => setForm({ ...form, first_name: e.target.value })}
                    placeholder="Juan"
                    className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-stone-300 bg-stone-50/50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-crimson-800/20 focus:border-crimson-800 transition"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label htmlFor="reg-mi" className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
                    M.I.
                  </label>
                  <input
                    id="reg-mi"
                    maxLength={5}
                    value={form.middle_initial}
                    onChange={(e) => setForm({ ...form, middle_initial: e.target.value })}
                    placeholder="Opt."
                    className="w-full px-3 py-2.5 text-sm rounded-lg border border-stone-300 bg-stone-50/50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-crimson-800/20 focus:border-crimson-800 transition"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="reg-email" className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" aria-hidden="true" />
                  <input
                    id="reg-email"
                    type="email"
                    required
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    placeholder="you@wmsu.edu.ph"
                    className="w-full pl-10 pr-4 py-2.5 text-sm rounded-lg border border-stone-300 bg-stone-50/50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-crimson-800/20 focus:border-crimson-800 transition"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="reg-password" className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
                  Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" aria-hidden="true" />
                  <input
                    id="reg-password"
                    type={showPassword ? 'text' : 'password'}
                    minLength={6}
                    required
                    value={form.password}
                    onChange={(e) => setForm({ ...form, password: e.target.value })}
                    placeholder="At least 6 characters"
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

              <div className="flex items-start gap-2.5 pt-1">
                <input
                  id="reg-terms"
                  type="checkbox"
                  checked={acceptedTerms}
                  onChange={(e) => setAcceptedTerms(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-stone-300 text-crimson-800 focus:ring-crimson-800"
                />
                <label htmlFor="reg-terms" className="text-xs text-slate-600 leading-relaxed">
                  I have read and agree to the{' '}
                  <button
                    type="button"
                    onClick={() => setShowTermsModal(true)}
                    className="text-crimson-800 font-semibold hover:underline"
                  >
                    WMSU Palaro Terms &amp; Agreement and Data Privacy Policy
                  </button>
                  .
                </label>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-2.5 rounded-lg bg-crimson-800 text-white text-sm font-semibold hover:bg-crimson-700 disabled:opacity-50 transition inline-flex items-center justify-center gap-2"
              >
                {submitting ? 'Submitting...' : 'Submit Registration'}
                {!submitting && <ArrowRight className="w-4 h-4" />}
              </button>
            </form>
          )}

          {showTermsModal && (
            <div className="fixed inset-0 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 z-50">
              <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl space-y-4 max-h-[85vh] overflow-y-auto">
                <div className="flex items-start justify-between gap-3 border-b border-stone-100 pb-3">
                  <div>
                    <span className="text-[11px] font-bold uppercase tracking-widest text-crimson-800">
                      WMSU Palaro
                    </span>
                    <h2 className="text-lg font-extrabold text-slate-900">
                      Terms &amp; Agreement and Data Privacy Policy
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowTermsModal(false)}
                    className="text-slate-400 hover:text-slate-700 font-bold"
                  >
                    ✕
                  </button>
                </div>

                <div className="space-y-3 text-xs text-slate-600 leading-relaxed">
                  <div>
                    <h3 className="font-bold text-slate-900 text-sm mb-1">1. Student Eligibility &amp; Verification</h3>
                    <p>
                      You certify that you are a bona fide student of Western Mindanao State University (WMSU) under your selected college or External Studies Unit, and that all registration details and your Certificate of Registration (COR) are true and accurate.
                    </p>
                  </div>
                  <div>
                    <h3 className="font-bold text-slate-900 text-sm mb-1">2. Single-Sport Participation Policy</h3>
                    <p>
                      Applying for a tryout does not guarantee selection. Once selected and assigned to an official college team lineup, you may officially participate in only one (1) sport during the intramural season unless officially released or authorized by your College Department Admin.
                    </p>
                  </div>
                  <div>
                    <h3 className="font-bold text-slate-900 text-sm mb-1">3. Code of Conduct &amp; Sportsmanship</h3>
                    <p>
                      All student-athletes must uphold fair play, respect tournament officials, follow venue and schedule guidelines, and abide by university intramural rules. Violations may result in disqualification or account deactivation.
                    </p>
                  </div>
                  <div>
                    <h3 className="font-bold text-slate-900 text-sm mb-1">4. Data Privacy</h3>
                    <p>
                      Your Student ID, name, college, contact details, and COR will be used solely by authorized WMSU Palaro Super Admins and College Department Admins for eligibility verification, tryout evaluation, and official lineup management.
                    </p>
                  </div>
                </div>

                <div className="flex justify-end gap-2 pt-3 border-t border-stone-100">
                  <button
                    type="button"
                    onClick={() => setShowTermsModal(false)}
                    className="px-4 py-2 text-xs font-semibold rounded-lg border border-stone-300 text-slate-700 hover:bg-stone-50"
                  >
                    Close
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAcceptedTerms(true);
                      setShowTermsModal(false);
                    }}
                    className="px-4 py-2 text-xs font-semibold rounded-lg bg-crimson-800 text-white hover:bg-crimson-700"
                  >
                    I Agree &amp; Close
                  </button>
                </div>
              </div>
            </div>
          )}

          <div className="mt-6 pt-5 border-t border-stone-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-sm text-slate-600">
            <span>
              Already approved?{' '}
              <Link to="/login" className="text-crimson-800 font-semibold hover:underline">
                Sign in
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

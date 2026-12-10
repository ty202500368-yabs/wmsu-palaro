import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { Menu, X, LogOut } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import ConfirmModal from './ConfirmModal';
import UserAvatar from './UserAvatar';
import ThemeToggle from './ThemeToggle';

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);

  const linkClass = ({ isActive }) =>
    `px-2.5 py-2 text-sm font-medium border-b-2 transition whitespace-nowrap ${
      isActive
        ? 'border-crimson-800 text-crimson-800 font-semibold'
        : 'border-transparent text-slate-600 hover:text-slate-900 hover:border-stone-300'
    }`;

  const mobileLinkClass = ({ isActive }) =>
    `block w-full px-3 py-2 rounded-lg text-sm font-medium transition ${
      isActive ? 'text-crimson-800 bg-crimson-50 font-semibold' : 'text-slate-700 hover:text-slate-900 hover:bg-stone-100'
    }`;

  function handleLogout() {
    logout();
    navigate('/');
    setOpen(false);
  }

  const userSummary = (
    <>
      <UserAvatar fullName={user?.full_name} avatarUrl={user?.avatar_url} />
      <div className="leading-tight">
        <div className="text-xs font-semibold text-slate-900">{user?.full_name}</div>
        <div className="text-[11px] text-slate-500 font-medium">
          {user?.college_code || user?.role.replace('_', ' ')}
        </div>
      </div>
    </>
  );

  return (
    <header className="bg-white/95 dark:bg-[#161920]/95 backdrop-blur-md text-slate-900 dark:text-slate-100 border-t-2 border-t-crimson-800 border-b border-stone-200 dark:border-b-slate-800 sticky top-0 z-40 transition-colors duration-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16 gap-4">
          <Link to="/" className="flex items-center gap-3 shrink-0">
            <img
              src="/wmsu-logo.jpg"
              alt="WMSU Logo"
              className="w-9 h-9 rounded-full object-cover border border-stone-200"
            />
            <div className="leading-tight">
              <div className="font-serif font-bold text-base tracking-tight text-slate-900">WMSU Palaro</div>
              <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-500">
                University Intramurals
              </div>
            </div>
          </Link>

          <nav aria-label="Main navigation" className="hidden lg:flex items-center gap-1">
            <NavLink to="/news" className={linkClass}>News</NavLink>
            <NavLink to="/brackets" className={linkClass}>Events</NavLink>
            <NavLink to="/schedules" className={linkClass}>Schedule</NavLink>
            <NavLink to="/medal-tally" className={linkClass}>Medal Tally</NavLink>
            <NavLink to="/teams" className={linkClass}>Teams</NavLink>
            {user && <NavLink to="/tryouts" className={linkClass}>Tryouts</NavLink>}
            {user?.role === 'student' && <NavLink to="/profile" className={linkClass}>My Profile</NavLink>}
            {(user?.role === 'super_admin' || user?.role === 'college_admin') && (
              <NavLink to="/admin" className={linkClass}>Admin</NavLink>
            )}
          </nav>

          <div className="hidden lg:flex items-center gap-3 shrink-0">
            <ThemeToggle />
            {user ? (
              <div className="flex items-center gap-3">
                {user.role === 'student' ? (
                  <Link
                    to="/profile"
                    title="My Profile"
                    className="flex items-center gap-2.5 pl-3 border-l border-stone-200 hover:opacity-80 transition"
                  >
                    {userSummary}
                  </Link>
                ) : (
                  <div className="flex items-center gap-2.5 pl-3 border-l border-stone-200">
                    {userSummary}
                  </div>
                )}
                <button
                  onClick={() => setShowLogoutConfirm(true)}
                  className="p-2 rounded-lg text-slate-500 hover:text-crimson-800 hover:bg-stone-100 transition"
                  title="Log out"
                  aria-label="Log out"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <Link
                  to="/login"
                  className="px-3.5 py-1.5 text-sm font-medium text-slate-700 hover:text-slate-900 rounded-lg hover:bg-stone-100 transition"
                >
                  Sign in
                </Link>
                <Link
                  to="/register"
                  className="px-4 py-1.5 text-sm font-semibold rounded-lg bg-crimson-800 text-white hover:bg-crimson-700 transition"
                >
                  Register
                </Link>
              </div>
            )}
          </div>

          <div className="flex items-center gap-2 lg:hidden">
            <ThemeToggle showAutoReset={false} />
            <button
              onClick={() => setOpen((v) => !v)}
              className="p-2 rounded-lg text-slate-700 hover:bg-stone-100"
              aria-label="Toggle navigation menu"
              aria-expanded={open}
            >
              {open ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>
        </div>
      </div>

      {open && (
        <div className="lg:hidden border-t border-stone-200 px-4 py-3 space-y-1 bg-white">
          <NavLink to="/" end className={mobileLinkClass} onClick={() => setOpen(false)}>Overview</NavLink>
          <NavLink to="/news" className={mobileLinkClass} onClick={() => setOpen(false)}>News</NavLink>
          <NavLink to="/brackets" className={mobileLinkClass} onClick={() => setOpen(false)}>Events</NavLink>
          <NavLink to="/schedules" className={mobileLinkClass} onClick={() => setOpen(false)}>Schedule</NavLink>
          <NavLink to="/medal-tally" className={mobileLinkClass} onClick={() => setOpen(false)}>Medal Tally</NavLink>
          <NavLink to="/teams" className={mobileLinkClass} onClick={() => setOpen(false)}>Teams</NavLink>
          {user && <NavLink to="/tryouts" className={mobileLinkClass} onClick={() => setOpen(false)}>Tryouts</NavLink>}
          {user?.role === 'student' && (
            <NavLink to="/profile" className={mobileLinkClass} onClick={() => setOpen(false)}>My Profile</NavLink>
          )}
          {(user?.role === 'super_admin' || user?.role === 'college_admin') && (
            <NavLink to="/admin" className={mobileLinkClass} onClick={() => setOpen(false)}>Admin Dashboard</NavLink>
          )}
          <div className="pt-2.5 mt-2 border-t border-stone-200 flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-500">Appearance</span>
            <ThemeToggle />
          </div>
          <div className="pt-2.5 mt-2 border-t border-stone-200 flex items-center justify-between">
            {user ? (
              <>
                {user.role === 'student' ? (
                  <Link
                    to="/profile"
                    onClick={() => setOpen(false)}
                    className="flex items-center gap-2 text-sm text-slate-700 font-medium hover:text-crimson-800"
                  >
                    <UserAvatar fullName={user.full_name} avatarUrl={user.avatar_url} sizeClass="w-7 h-7 text-[11px]" />
                    <span>{user.full_name} ({user.college_code || user.role.replace('_', ' ')})</span>
                  </Link>
                ) : (
                  <span className="text-sm text-slate-700 font-medium">{user.full_name} ({user.college_code || user.role.replace('_', ' ')})</span>
                )}
                <button onClick={() => setShowLogoutConfirm(true)} className="text-sm text-crimson-800 font-semibold">Log out</button>
              </>
            ) : (
              <div className="flex gap-2 w-full">
                <Link to="/login" onClick={() => setOpen(false)} className="flex-1 text-center px-3 py-2 text-sm border border-stone-300 rounded-lg font-medium">Sign in</Link>
                <Link to="/register" onClick={() => setOpen(false)} className="flex-1 text-center px-3 py-2 text-sm bg-crimson-800 text-white rounded-lg font-semibold">Register</Link>
              </div>
            )}
          </div>
        </div>
      )}

      <ConfirmModal
        open={showLogoutConfirm}
        title="Log out"
        message="Are you sure you want to log out?"
        confirmLabel="Log out"
        variant="primary"
        onConfirm={() => {
          setShowLogoutConfirm(false);
          handleLogout();
        }}
        onCancel={() => setShowLogoutConfirm(false)}
      />
    </header>
  );
}

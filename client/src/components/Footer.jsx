import { Link } from 'react-router-dom';

export default function Footer() {
  return (
    <footer className="bg-white border-t border-stone-200 mt-12">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
        <div className="flex items-center gap-3">
          <img
            src="/wmsu-logo.jpg"
            alt="WMSU Logo"
            className="w-9 h-9 rounded-full object-cover border border-stone-200"
          />
          <div>
            <div className="font-serif font-bold text-sm text-slate-900">
              WMSU Palaro — University Intramurals
            </div>
            <div className="text-xs text-slate-500">
              Western Mindanao State University · Zamboanga City · 17 Colleges &amp; ESU
            </div>
          </div>
        </div>

        <nav aria-label="Footer navigation" className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-medium text-slate-600">
          <Link to="/news" className="hover:text-crimson-800 transition">News</Link>
          <Link to="/brackets" className="hover:text-crimson-800 transition">Events &amp; Brackets</Link>
          <Link to="/schedules" className="hover:text-crimson-800 transition">Schedules</Link>
          <Link to="/medal-tally" className="hover:text-crimson-800 transition">Medal Tally</Link>
          <Link to="/teams" className="hover:text-crimson-800 transition">Teams</Link>
        </nav>
      </div>
    </footer>
  );
}

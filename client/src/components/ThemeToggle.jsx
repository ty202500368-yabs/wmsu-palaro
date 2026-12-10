import { Moon, Sun } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';

export default function ThemeToggle({ showAutoReset = true }) {
  const { theme, resolvedTheme, setTheme, toggleTheme } = useTheme();
  const isDark = resolvedTheme === 'dark';

  return (
    <div className="inline-flex items-center gap-1.5">
      <button
        type="button"
        role="switch"
        aria-checked={isDark}
        aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
        title={isDark ? 'Dark mode on (click for light mode)' : 'Light mode on (click for dark mode)'}
        onClick={toggleTheme}
        className={`relative inline-flex h-7 w-13 shrink-0 items-center rounded-full border p-0.5 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-crimson-800 ${
          isDark
            ? 'bg-slate-800 border-slate-600'
            : 'bg-stone-200 border-stone-300'
        }`}
      >
        <span
          className={`inline-flex h-5.5 w-5.5 items-center justify-center rounded-full shadow-xs transition-transform duration-200 ${
            isDark
              ? 'translate-x-6 bg-crimson-700 text-amber-200'
              : 'translate-x-0 bg-white text-amber-600'
          }`}
        >
          {isDark ? <Moon className="w-3.5 h-3.5" aria-hidden="true" /> : <Sun className="w-3.5 h-3.5" aria-hidden="true" />}
        </span>
      </button>

      {showAutoReset && theme !== 'system' && (
        <button
          type="button"
          onClick={() => setTheme('system')}
          title="Follow your device/browser theme preference"
          className="px-1.5 py-0.5 rounded text-[10px] font-semibold uppercase tracking-wider text-slate-500 hover:text-crimson-800 hover:bg-stone-100 dark:text-slate-400 dark:hover:text-rose-300 dark:hover:bg-slate-800 transition"
        >
          Auto
        </button>
      )}
    </div>
  );
}

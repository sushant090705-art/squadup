import { useSyncExternalStore } from 'react';
import { Moon, Sun } from 'lucide-react';

import { getTheme, setTheme, subscribeTheme } from '../theme';

function ThemeToggle({ floating = false, className = '' }) {
  const theme = useSyncExternalStore(subscribeTheme, getTheme);
  const isDark = theme === 'dark';
  const label = isDark ? 'Switch to light mode' : 'Switch to dark mode';

  return (
    <button
      type="button"
      onClick={() => setTheme(isDark ? 'light' : 'dark')}
      aria-label={label}
      title={label}
      className={`theme-toggle grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-white/20 bg-white/[0.08] text-gray-100 hover:border-purple-400 hover:text-purple-300 ${
        floating ? 'fixed bottom-5 right-5 z-[120] h-12 w-12 rounded-2xl shadow-lg backdrop-blur-xl' : ''
      } ${className}`}
    >
      {isDark ? <Sun size={18} /> : <Moon size={18} />}
    </button>
  );
}

export default ThemeToggle;

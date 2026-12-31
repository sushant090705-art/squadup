import { useEffect, useState } from 'react';
import { Download } from 'lucide-react';

// Chrome / Edge / Android fire `beforeinstallprompt` once the site counts
// as installable; keep it until the user taps Install.
let deferredPrompt = null;
const listeners = new Set();

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    deferredPrompt = event;
    listeners.forEach((listener) => listener());
  });
  window.addEventListener('appinstalled', () => {
    deferredPrompt = null;
    listeners.forEach((listener) => listener());
  });
}

function isStandalone() {
  return window.matchMedia?.('(display-mode: standalone)').matches || window.navigator.standalone === true;
}

function isIos() {
  return /iphone|ipad|ipod/i.test(window.navigator.userAgent);
}

function InstallAppButton({ className = '' }) {
  const [available, setAvailable] = useState(() => Boolean(deferredPrompt));
  const [showIosHelp, setShowIosHelp] = useState(false);

  useEffect(() => {
    const update = () => setAvailable(Boolean(deferredPrompt));
    listeners.add(update);
    return () => listeners.delete(update);
  }, []);

  if (isStandalone()) return null;

  async function install() {
    if (!deferredPrompt) {
      setShowIosHelp((value) => !value);
      return;
    }
    deferredPrompt.prompt();
    await deferredPrompt.userChoice.catch(() => null);
    deferredPrompt = null;
    setAvailable(false);
  }

  // iPhone Safari has no install prompt; show the manual steps instead.
  if (!available && !isIos()) return null;

  return (
    <div className="relative">
      <button
        type="button"
        onClick={install}
        className={`inline-flex items-center gap-2 rounded-xl border border-purple-300/30 bg-purple-500/10 px-3 py-2 text-xs font-bold text-purple-100 hover:bg-purple-500/20 ${className}`}
      >
        <Download size={15} /> Install app
      </button>
      {showIosHelp && (
        <p className="absolute right-0 top-full z-50 mt-2 w-60 rounded-xl border border-white/15 bg-[#170a31] p-3 text-xs text-gray-200 shadow-xl">
          In Safari, tap the Share button, then <strong>Add to Home Screen</strong>.
        </p>
      )}
    </div>
  );
}

export default InstallAppButton;

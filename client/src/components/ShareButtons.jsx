import { useState } from 'react';
import { Check, Copy, Share2 } from 'lucide-react';

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api';

// The backend serves /share/... pages with link-preview tags.
// kind "leaderboard" shares results, "scrim" shares the scrim invite.
function scrimShareUrl(scrimId, kind) {
  const base = `${API_BASE_URL.replace(/\/api\/?$/, '')}/share/scrims/${scrimId}`;
  return kind === 'scrim' ? `${base}/invite` : base;
}

// Pass url + text to share anything else (e.g. a TDM/WOW lobby).
function ShareButtons({ scrimId, title, kind = 'leaderboard', compact = false, url: customUrl, text: customText }) {
  const [copied, setCopied] = useState(false);
  const url = customUrl || scrimShareUrl(scrimId, kind);
  const text = customText || (kind === 'scrim'
    ? `Join "${title}" scrim on SquadUp 🎮`
    : `${title} leaderboard on SquadUp`);
  const size = compact ? 'px-3 py-2 text-xs' : 'px-4 py-2.5 text-sm';

  async function nativeShare() {
    if (navigator.share) {
      try {
        await navigator.share({ title: text, url });
      } catch {
        // Share sheet closed.
      }
      return;
    }
    copy();
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt('Copy this link', url);
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <a
        href={`https://wa.me/?text=${encodeURIComponent(`${text}: ${url}`)}`}
        target="_blank"
        rel="noopener noreferrer"
        className={`inline-flex items-center gap-2 rounded-xl bg-green-600 ${size} font-bold text-white hover:bg-green-500`}
      >
        WhatsApp
      </a>
      <button type="button" onClick={nativeShare} className={`inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/[0.05] ${size} font-semibold text-gray-200 hover:bg-white/10`}>
        <Share2 size={15} /> Share
      </button>
      <button type="button" onClick={copy} title="Copy link" className={`inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/[0.05] ${size} font-semibold text-gray-200 hover:bg-white/10`}>
        {copied ? <Check size={15} className="text-green-400" /> : <Copy size={15} />}
        {copied ? 'Copied' : 'Copy link'}
      </button>
    </div>
  );
}

export default ShareButtons;

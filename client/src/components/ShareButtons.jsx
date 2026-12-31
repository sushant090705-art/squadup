import { useState } from 'react';
import { Check, Copy, Share2 } from 'lucide-react';

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api';

// The backend serves /share/... pages with link-preview tags.
function scrimShareUrl(scrimId) {
  return `${API_BASE_URL.replace(/\/api\/?$/, '')}/share/scrims/${scrimId}`;
}

function ShareButtons({ scrimId, title }) {
  const [copied, setCopied] = useState(false);
  const url = scrimShareUrl(scrimId);
  const text = `${title} leaderboard on SquadUp`;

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
        className="inline-flex items-center gap-2 rounded-xl bg-green-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-green-500"
      >
        WhatsApp
      </a>
      <button type="button" onClick={nativeShare} className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/[0.05] px-4 py-2.5 text-sm font-semibold text-gray-200 hover:bg-white/10">
        <Share2 size={15} /> Share
      </button>
      <button type="button" onClick={copy} title="Copy link" className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/[0.05] px-3 py-2.5 text-sm font-semibold text-gray-200 hover:bg-white/10">
        {copied ? <Check size={15} className="text-green-400" /> : <Copy size={15} />}
        {copied ? 'Copied' : 'Copy link'}
      </button>
    </div>
  );
}

export default ShareButtons;

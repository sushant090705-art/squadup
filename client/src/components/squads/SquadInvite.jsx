import { useState } from 'react';
import { Check, Copy, Link2, Loader2, RefreshCw, Share2 } from 'lucide-react';

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api';

async function fetchInvite(squadId, regenerate = false) {
  const token = localStorage.getItem('squadup_token');
  const response = await fetch(`${API_BASE_URL}/squads/${squadId}/invite`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ regenerate }),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.message || 'Could not create invite link.');
  return data.code;
}

// Owner-only box: create, copy, share and reset the squad invite link.
function SquadInvite({ squadId, squadName, full = false }) {
  const [link, setLink] = useState('');
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState('');

  async function load(regenerate = false) {
    if (regenerate && !window.confirm('Reset the link? The old link will stop working.')) return;
    setBusy(true);
    setError('');
    try {
      const code = await fetchInvite(squadId, regenerate);
      setLink(`${window.location.origin}/invite/${code}`);
    } catch (loadError) {
      setError(loadError.message);
    } finally {
      setBusy(false);
    }
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setError('Copy failed. Select the link and copy it manually.');
    }
  }

  const shareText = `Join my squad "${squadName}" on SquadUp: ${link}`;

  async function share() {
    if (navigator.share) {
      try {
        await navigator.share({ title: `Join ${squadName} on SquadUp`, text: shareText, url: link });
        return;
      } catch {
        // User closed the share sheet; fall back to WhatsApp below only on error-free paths.
        return;
      }
    }
    window.open(`https://wa.me/?text=${encodeURIComponent(shareText)}`, '_blank', 'noopener');
  }

  return (
    <div className="mt-4 rounded-xl border border-cyan-400/25 bg-cyan-500/[0.06] p-4">
      <div className="flex items-center gap-2">
        <Link2 size={17} className="text-cyan-300" />
        <p className="text-sm font-bold text-white">Invite friends</p>
      </div>
      <p className="mt-1 text-xs text-gray-400">
        {full ? 'Your squad is full right now. The link will work again when a slot opens.' : 'Share this link. Friends who open it can send a join request in one tap.'}
      </p>

      {!link ? (
        <button
          type="button"
          onClick={() => load(false)}
          disabled={busy}
          className="mt-3 inline-flex items-center gap-2 rounded-lg border border-cyan-400/40 px-4 py-2 text-sm font-bold text-cyan-200 hover:bg-cyan-500/10 disabled:opacity-50"
        >
          {busy ? <Loader2 size={15} className="animate-spin" /> : <Link2 size={15} />}
          Get invite link
        </button>
      ) : (
        <>
          <div className="mt-3 flex items-center gap-2">
            <input
              readOnly
              value={link}
              onFocus={(event) => event.target.select()}
              className="min-w-0 flex-1 rounded-lg border border-white/15 bg-[#170a31]/80 px-3 py-2 text-xs text-gray-200"
            />
            <button type="button" onClick={copy} title="Copy link" className="rounded-lg border border-white/15 p-2 text-gray-200 hover:bg-white/10">
              {copied ? <Check size={15} className="text-green-400" /> : <Copy size={15} />}
            </button>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" onClick={share} className="inline-flex items-center gap-2 rounded-lg bg-green-600 px-4 py-2 text-sm font-bold text-white hover:bg-green-500">
              <Share2 size={15} /> Share
            </button>
            <a
              href={`https://wa.me/?text=${encodeURIComponent(shareText)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-lg border border-green-500/40 px-4 py-2 text-sm font-bold text-green-300 hover:bg-green-500/10"
            >
              WhatsApp
            </a>
            <button type="button" onClick={() => load(true)} disabled={busy} className="inline-flex items-center gap-2 rounded-lg border border-white/15 px-3 py-2 text-xs font-semibold text-gray-300 hover:bg-white/10 disabled:opacity-50">
              <RefreshCw size={13} /> Reset link
            </button>
          </div>
        </>
      )}
      {error && <p className="mt-2 text-xs text-red-400">{error}</p>}
    </div>
  );
}

export default SquadInvite;

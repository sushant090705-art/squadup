import { useState } from 'react';
import { Flag, X } from 'lucide-react';

import { REPORT_REASONS, sendReport } from '../../services/safetyService';

// Modal for reporting a player, chat message, squad or scrim.
function ReportDialog({ targetType, targetId, label, onClose }) {
  const [reason, setReason] = useState('');
  const [details, setDetails] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState('');

  async function submit(event) {
    event.preventDefault();
    if (!reason) {
      setError('Choose a reason.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const data = await sendReport({ targetType, targetId, reason, details });
      setDone(data.message || 'Report sent.');
    } catch (sendError) {
      setError(sendError.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/60 p-4" onClick={onClose}>
      <form
        onSubmit={submit}
        onClick={(event) => event.stopPropagation()}
        className="anim-pop w-full max-w-md rounded-2xl border border-white/15 bg-[#170a31] p-5 text-white shadow-2xl"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="flex items-center gap-2 text-xl font-bold"><Flag size={18} className="text-red-400" /> Report</h3>
            {label && <p className="mt-1 text-xs text-gray-400">{label}</p>}
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="rounded-lg p-1 text-gray-400 hover:bg-white/10 hover:text-white"><X size={18} /></button>
        </div>

        {done ? (
          <>
            <p className="mt-5 rounded-xl border border-green-400/30 bg-green-500/10 p-3 text-sm text-green-300">{done}</p>
            <button type="button" onClick={onClose} className="mt-4 w-full rounded-xl bg-purple-600 py-2.5 text-sm font-bold hover:bg-purple-500">Close</button>
          </>
        ) : (
          <>
            <div className="mt-4 grid gap-2">
              {REPORT_REASONS.map((item) => (
                <label key={item.value} className={`flex cursor-pointer items-center gap-3 rounded-xl border px-3 py-2.5 text-sm ${reason === item.value ? 'border-red-400/60 bg-red-500/10' : 'border-white/10 hover:bg-white/[0.04]'}`}>
                  <input type="radio" name="reason" value={item.value} checked={reason === item.value} onChange={() => setReason(item.value)} className="accent-red-500" />
                  {item.label}
                </label>
              ))}
            </div>
            <textarea
              value={details}
              onChange={(event) => setDetails(event.target.value)}
              maxLength={500}
              rows={3}
              placeholder="Anything else the admins should know? (optional)"
              className="mt-3 w-full rounded-xl border border-white/15 bg-black/20 px-3 py-2 text-sm text-white outline-none focus:border-purple-400"
            />
            {error && <p className="mt-2 text-xs text-red-400">{error}</p>}
            <div className="mt-4 flex gap-2">
              <button type="submit" disabled={busy} className="flex-1 rounded-xl bg-red-600 py-2.5 text-sm font-bold hover:bg-red-500 disabled:opacity-50">{busy ? 'Sending...' : 'Send report'}</button>
              <button type="button" onClick={onClose} className="rounded-xl border border-white/15 px-4 py-2.5 text-sm font-semibold text-gray-200 hover:bg-white/10">Cancel</button>
            </div>
          </>
        )}
      </form>
    </div>
  );
}

export default ReportDialog;

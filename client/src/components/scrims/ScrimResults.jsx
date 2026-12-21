import { useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, FileImage, Loader2, ScanSearch, Trophy, Upload, X } from 'lucide-react';
import { createWorker } from 'tesseract.js';
import { getScrimLeaderboard, saveScrimResults } from '../../services/scrimServices';

const PLACEMENT_POINTS = { 1: 10, 2: 6, 3: 5, 4: 4, 5: 3, 6: 2, 7: 1, 8: 1 };

function normalise(value) {
  return String(value || '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]/g, '');
}

function teamLabel(reg) {
  return reg.teamName || reg.squad?.squadName || (reg.players || []).map((player) => player.username || 'Player').join(' + ');
}

function registrationAliases(reg) {
  return [
    reg.teamName,
    reg.squad?.squadName,
    ...(reg.players || []).map((player) => player.username)
  ].filter(Boolean).map(normalise).filter((name) => name.length >= 3);
}

function findNumbersAfterAlias(line, alias) {
  const compact = normalise(line);
  const aliasIndex = compact.indexOf(alias);
  if (aliasIndex < 0) return [];

  const originalIndex = (() => {
    let count = 0;
    for (let index = 0; index < line.length; index += 1) {
      if (/^[a-z0-9]$/i.test(line[index])) count += 1;
      if (count > aliasIndex) return index + 1;
    }
    return 0;
  })();

  const tail = line.slice(originalIndex || 0);
  return (tail.match(/\b\d{1,2}\b/g) || []).map(Number);
}

function parseOcrText(text, registrations) {
  const lines = String(text || '').split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  const detected = [];
  const used = new Set();

  for (const reg of registrations) {
    const aliases = registrationAliases(reg).sort((a, b) => b.length - a.length);
    let match = null;

    for (const line of lines) {
      const compact = normalise(line);
      const alias = aliases.find((candidate) => compact.includes(candidate));
      if (!alias) continue;

      const numbers = findNumbersAfterAlias(line, alias);
      if (numbers.length >= 2) {
        const placement = numbers[0];
        const kills = numbers[1];
        if (placement >= 1 && placement <= registrations.length && kills >= 0 && kills <= 99) {
          match = { placement, kills, sourceLine: line, alias };
          break;
        }
      }
    }

    if (match && !used.has(match.placement)) {
      used.add(match.placement);
      detected.push({ registrationId: String(reg._id), ...match, confidence: 'review' });
    }
  }

  return detected;
}

function ScrimResults({ scrim, isHost, registrations = [] }) {
  const [leaderboard, setLeaderboard] = useState([]);
  const [editing, setEditing] = useState(false);
  const [rows, setRows] = useState({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [files, setFiles] = useState([]);
  const [ocrBusy, setOcrBusy] = useState(false);
  const [ocrProgress, setOcrProgress] = useState('');
  const [ocrText, setOcrText] = useState([]);
  const fileInputRef = useRef(null);

  const started = ['IN_PROGRESS', 'COMPLETED'].includes(scrim.status);
  const confirmed = useMemo(() => registrations.filter((reg) => reg.status === 'CONFIRMED'), [registrations]);

  async function loadLeaderboard() {
    try {
      const data = await getScrimLeaderboard(scrim._id);
      setLeaderboard(data.leaderboard || []);
    } catch {
      setLeaderboard([]);
    }
  }

  useEffect(() => {
    setEditing(false);
    setError('');
    setMessage('');
    setFiles([]);
    setOcrText([]);
    loadLeaderboard();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scrim._id]);

  function startEditing() {
    const initial = {};
    confirmed.forEach((reg) => {
      const saved = leaderboard.find((row) => String(row.registrationId) === String(reg._id));
      initial[reg._id] = {
        placement: saved?.placement ?? reg.placement ?? '',
        kills: saved?.kills ?? reg.kills ?? ''
      };
    });
    setRows(initial);
    setError('');
    setMessage('');
    setFiles([]);
    setOcrText([]);
    setEditing(true);
  }

  function updateRow(registrationId, field, value) {
    setRows((current) => ({
      ...current,
      [registrationId]: { ...current[registrationId], [field]: value }
    }));
  }

  function handleFileSelection(event) {
    const selected = Array.from(event.target.files || []).filter((file) => file.type.startsWith('image/'));
    setFiles((current) => {
      const combined = [...current, ...selected];
      const unique = new Map(combined.map((file) => [`${file.name}-${file.size}-${file.lastModified}`, file]));
      return Array.from(unique.values()).slice(0, 30);
    });
    setError('');
    event.target.value = '';
  }

  function removeFile(index) {
    setFiles((current) => current.filter((_, fileIndex) => fileIndex !== index));
  }

  async function runOcr() {
    if (!files.length) {
      setError('Pehle result screenshots select karo.');
      return;
    }

    setOcrBusy(true);
    setError('');
    setOcrText([]);

    let worker;
    try {
      worker = await createWorker('eng');
      const extracted = [];
      const mergedMatches = new Map();

      for (let index = 0; index < files.length; index += 1) {
        const file = files[index];
        setOcrProgress(`Reading screenshot ${index + 1} of ${files.length}: ${file.name}`);
        const result = await worker.recognize(file);
        const text = result?.data?.text || '';
        extracted.push({ name: file.name, text });

        for (const match of parseOcrText(text, confirmed)) {
          const previous = mergedMatches.get(match.registrationId);
          if (!previous || previous.confidence !== 'verified') mergedMatches.set(match.registrationId, match);
        }
      }

      setOcrText(extracted);
      if (mergedMatches.size) {
        setRows((current) => {
          const next = { ...current };
          for (const match of mergedMatches.values()) {
            next[match.registrationId] = {
              ...next[match.registrationId],
              placement: String(match.placement),
              kills: String(match.kills)
            };
          }
          return next;
        });
        setMessage(`OCR ne ${mergedMatches.size} team(s) ke possible results fill kiye. Har entry verify karna zaroori hai.`);
      } else {
        setMessage('Text extract ho gaya, lekin team rows reliably match nahi hui. Neeche OCR text check karo aur table verify/fill karo.');
      }
    } catch (err) {
      setError(err?.message || 'Screenshot read nahi ho paya. Clear image try karo.');
    } finally {
      if (worker) await worker.terminate();
      setOcrBusy(false);
      setOcrProgress('');
    }
  }

  async function handleSave() {
    const token = localStorage.getItem('squadup_token');
    if (!token) return setError('Your session has expired. Please log in again.');
    if (!confirmed.length) return setError('There are no confirmed teams in this scrim.');

    const results = [];
    for (const reg of confirmed) {
      const placementValue = rows[reg._id]?.placement;
      const killsValue = rows[reg._id]?.kills;
      if (placementValue === '' || placementValue === undefined || killsValue === '' || killsValue === undefined) {
        return setError(`Placement aur kills missing hain: ${teamLabel(reg)}`);
      }
      const placement = Number(placementValue);
      const kills = Number(killsValue);
      if (!Number.isInteger(placement) || placement < 1 || placement > confirmed.length) {
        return setError(`Placement ${teamLabel(reg)} ke liye 1 se ${confirmed.length} ke beech whole number hona chahiye.`);
      }
      if (!Number.isInteger(kills) || kills < 0 || kills > 99) {
        return setError(`Kills ${teamLabel(reg)} ke liye 0 se 99 ke beech whole number hona chahiye.`);
      }
      results.push({ registrationId: reg._id, placement, kills });
    }

    const placements = results.map((item) => item.placement);
    if (new Set(placements).size !== placements.length) return setError('Each team must have a different placement. OCR results ko verify karo.');

    try {
      setSaving(true);
      setError('');
      setMessage('');
      const data = await saveScrimResults(scrim._id, results, token);
      setLeaderboard(data.leaderboard || []);
      setMessage(data.message || 'Results saved successfully.');
      setEditing(false);
    } catch (err) {
      setError(err.message || 'Unable to save results.');
    } finally {
      setSaving(false);
    }
  }

  if (!started && leaderboard.length === 0) return null;

  return (
    <div className="glass anim-pop mt-5 rounded-xl p-4 md:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="flex items-center gap-2 text-2xl text-purple-100">
          <Trophy size={20} className="text-amber-300" /> Leaderboard
        </h3>
        {isHost && started && !editing && confirmed.length > 0 && (
          <button type="button" onClick={startEditing} className="rounded-lg border border-purple-300/50 px-4 py-2 text-sm font-bold text-purple-100 hover:bg-purple-500/20">
            {leaderboard.length ? 'Edit Results' : 'Enter Results'}
          </button>
        )}
      </div>

      {editing ? (
        <div className="mt-4">
          <div className="rounded-xl border border-purple-300/20 bg-purple-500/10 p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h4 className="font-bold text-white">Bulk screenshot result extraction</h4>
                <p className="mt-1 text-xs text-gray-300">BGMI result screenshots ya custom scoreboard images ek saath upload karo. OCR possible team, placement aur kills detect karega.</p>
              </div>
              <button type="button" onClick={() => fileInputRef.current?.click()} className="inline-flex items-center gap-2 rounded-lg bg-purple-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-purple-500">
                <Upload size={16} /> Add screenshots
              </button>
              <input ref={fileInputRef} type="file" accept="image/*" multiple onChange={handleFileSelection} className="hidden" />
            </div>

            {files.length > 0 && (
              <div className="mt-3 space-y-2">
                <div className="flex items-center justify-between text-xs text-gray-300"><span>{files.length} screenshot(s) selected</span><button type="button" onClick={() => setFiles([])} className="text-red-300 hover:text-red-200">Clear all</button></div>
                <div className="grid gap-2 sm:grid-cols-2">
                  {files.map((file, index) => (
                    <div key={`${file.name}-${file.size}-${file.lastModified}`} className="flex min-w-0 items-center gap-2 rounded-lg border border-white/10 bg-black/20 px-3 py-2 text-xs">
                      <FileImage size={16} className="shrink-0 text-purple-300" />
                      <span className="min-w-0 flex-1 truncate text-gray-200">{file.name}</span>
                      <button type="button" onClick={() => removeFile(index)} aria-label={`Remove ${file.name}`} className="rounded p-1 text-gray-400 hover:bg-white/10 hover:text-white"><X size={14} /></button>
                    </div>
                  ))}
                </div>
                <button type="button" disabled={ocrBusy} onClick={runOcr} className="inline-flex items-center gap-2 rounded-lg border border-purple-300/40 px-4 py-2 text-sm font-bold text-purple-100 hover:bg-purple-500/10 disabled:opacity-50">
                  {ocrBusy ? <Loader2 size={16} className="animate-spin" /> : <ScanSearch size={16} />}
                  {ocrBusy ? 'Reading screenshots...' : 'Extract results with OCR'}
                </button>
                {ocrProgress && <p className="text-xs text-purple-200">{ocrProgress}</p>}
              </div>
            )}
            <p className="mt-3 flex items-start gap-2 text-[11px] text-amber-200"><AlertCircle size={14} className="mt-0.5 shrink-0" /> OCR is assisted extraction, not guaranteed truth. Screenshot mein team/player names aur numeric columns clearly visible hone chahiye. Publish se pehle har row verify karo.</p>
          </div>

          <p className="mb-3 mt-4 text-sm text-gray-300"><strong className="text-white">BMPS Scoring:</strong> 1st: 10, 2nd: 6, 3rd: 5, 4th: 4, 5th: 3, 6th: 2, 7th: 1, 8th: 1. 9th onwards: 0. Every kill adds 1 point.</p>

          <div className="overflow-x-auto rounded-lg border border-white/10">
            <table className="w-full min-w-[520px] text-left text-sm">
              <thead className="bg-[#170a31]/80 text-xs uppercase tracking-wider text-gray-300"><tr><th className="px-3 py-3">Slot / Team</th><th className="px-3 py-3">Place</th><th className="px-3 py-3">Kills</th><th className="px-3 py-3">Points</th><th className="px-3 py-3">Review</th></tr></thead>
              <tbody>
                {confirmed.map((reg) => {
                  const placement = Number(rows[reg._id]?.placement || 0);
                  const kills = Number(rows[reg._id]?.kills || 0);
                  const valid = placement >= 1 && placement <= confirmed.length && Number.isInteger(placement) && Number.isInteger(kills) && kills >= 0 && kills <= 99;
                  const points = (PLACEMENT_POINTS[placement] || 0) + (valid ? kills : 0);
                  return (
                    <tr key={reg._id} className="border-t border-white/10 text-gray-200">
                      <td className="max-w-[220px] px-3 py-3"><div className="truncate font-semibold text-white">#{reg.slotNumber} {teamLabel(reg)}</div><div className="text-[10px] text-gray-500">{reg.entryType}</div></td>
                      <td className="px-3 py-3"><input type="number" min="1" max={confirmed.length} step="1" aria-label={`Placement for ${teamLabel(reg)}`} placeholder="Place" value={rows[reg._id]?.placement ?? ''} onChange={(event) => updateRow(reg._id, 'placement', event.target.value)} className="w-20 rounded-md border border-white/20 bg-[#170a31] px-2 py-2 text-white outline-none focus:border-purple-400" /></td>
                      <td className="px-3 py-3"><input type="number" min="0" max="99" step="1" aria-label={`Kills for ${teamLabel(reg)}`} placeholder="Kills" value={rows[reg._id]?.kills ?? ''} onChange={(event) => updateRow(reg._id, 'kills', event.target.value)} className="w-20 rounded-md border border-white/20 bg-[#170a31] px-2 py-2 text-white outline-none focus:border-purple-400" /></td>
                      <td className="px-3 py-3 font-bold text-purple-200">{valid ? points : '—'}</td>
                      <td className="px-3 py-3">{valid ? <span className="inline-flex items-center gap-1 text-xs text-green-300"><CheckCircle2 size={13} /> Ready</span> : <span className="text-xs text-amber-300">Check</span>}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {ocrText.length > 0 && (
            <details className="mt-3 rounded-lg border border-white/10 bg-black/20 p-3">
              <summary className="cursor-pointer text-xs font-semibold text-purple-200">View raw OCR text ({ocrText.length} screenshot(s))</summary>
              <div className="mt-3 space-y-3">{ocrText.map((item) => <div key={item.name}><p className="mb-1 text-xs font-bold text-white">{item.name}</p><pre className="max-h-48 overflow-auto whitespace-pre-wrap break-words rounded bg-black/30 p-2 text-[10px] text-gray-300">{item.text || 'No text detected.'}</pre></div>)}</div>
            </details>
          )}

          <div className="mt-4 flex flex-wrap gap-2">
            <button type="button" disabled={saving || ocrBusy} onClick={handleSave} className="rounded-lg bg-purple-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-purple-500 disabled:opacity-50">{saving ? 'Saving...' : 'Verify & Publish Results'}</button>
            <button type="button" disabled={saving || ocrBusy} onClick={() => { setEditing(false); setError(''); setMessage(''); }} className="rounded-lg border border-white/25 px-5 py-2.5 text-sm font-bold text-gray-200 hover:bg-white/10 disabled:opacity-50">Cancel</button>
          </div>
        </div>
      ) : leaderboard.length === 0 ? (
        <p className="mt-3 text-sm text-gray-300">Results have not been published yet.</p>
      ) : (
        <div className="mt-3 overflow-x-auto rounded-lg border border-white/[0.16]">
          <table className="w-full text-left text-sm">
            <thead className="bg-[#170a31]/80 text-xs uppercase tracking-wider text-gray-300"><tr><th className="px-3 py-2">#</th><th className="px-3 py-2">Team</th><th className="px-3 py-2">Place</th><th className="px-3 py-2">Kills</th><th className="px-3 py-2">Pts</th></tr></thead>
            <tbody>{leaderboard.map((row) => <tr key={row.registrationId} className={`border-t border-white/[0.16] text-gray-200 ${Number(row.rank) === 1 ? 'bg-gradient-to-r from-amber-400/20 to-transparent' : Number(row.rank) <= 3 ? 'bg-white/[0.05]' : ''}`}><td className="px-3 py-2.5"><span className={`inline-flex h-8 w-8 items-center justify-center rounded-lg font-display text-xl font-extrabold ${Number(row.rank) === 1 ? 'bg-amber-400 text-[#2a1550]' : Number(row.rank) === 2 ? 'bg-gray-300 text-[#2a1550]' : Number(row.rank) === 3 ? 'bg-orange-400 text-[#2a1550]' : 'bg-white/10 text-purple-200'}`}>{row.rank}</span></td><td className="max-w-[10rem] truncate px-3 py-2.5 font-semibold text-white">{row.teamName}</td><td className="px-3 py-2.5">{row.placement}</td><td className="px-3 py-2.5">{row.kills}</td><td className="px-3 py-2.5"><span className="score-text text-3xl">{row.points}</span></td></tr>)}</tbody>
          </table>
        </div>
      )}

      {error && <p className="anim-pop mt-3 text-sm text-red-400">{error}</p>}
      {message && !editing && <p className="anim-pop mt-3 text-sm text-green-400">{message}</p>}
      {message && editing && <p className="anim-pop mt-3 text-sm text-green-300">{message}</p>}
    </div>
  );
}

export default ScrimResults;

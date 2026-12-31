import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, CheckCircle2, Loader2, ScanSearch, Sparkles, Trophy, Upload, X } from 'lucide-react';
import { getScrimLeaderboard, saveScrimResults } from '../../services/scrimServices';
import { extractScrimResults } from '../../services/uploadService';

const PLACEMENT_POINTS = { 1: 10, 2: 6, 3: 5, 4: 4, 5: 3, 6: 2, 7: 1, 8: 1 };
const MAX_SCREENSHOTS = 10;
const MAX_SCREENSHOT_MB = 10;

function normalise(value) {
  return String(value || '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]/g, '');
}

function teamLabel(reg) {
  return reg.teamName || reg.squad?.squadName || (reg.players || []).map((player) => player.username || 'Player').join(' + ');
}

function fileKey(file) {
  return `${file.name}-${file.size}-${file.lastModified}`;
}

// ---------- Basic in-browser OCR (used only when the server reader is not configured) ----------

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
      detected.push({ registrationId: String(reg._id), ...match });
    }
  }

  return detected;
}

async function runBrowserOcr(files, confirmed, onProgress) {
  const { createWorker } = await import('tesseract.js');
  const worker = await createWorker('eng');
  const extracted = [];
  const matches = new Map();

  try {
    for (let index = 0; index < files.length; index += 1) {
      onProgress(`Basic OCR: reading screenshot ${index + 1} of ${files.length}`);
      const result = await worker.recognize(files[index]);
      const text = result?.data?.text || '';
      extracted.push({ name: files[index].name, text });

      for (const match of parseOcrText(text, confirmed)) {
        if (!matches.has(match.registrationId)) matches.set(match.registrationId, match);
      }
    }
  } finally {
    await worker.terminate();
  }

  return { extracted, matches: Array.from(matches.values()) };
}

// ---------- Component ----------

function ScrimResults({ scrim, isHost, registrations = [] }) {
  const navigate = useNavigate();
  const [leaderboard, setLeaderboard] = useState([]);
  const [editing, setEditing] = useState(false);
  const [rows, setRows] = useState({});
  const [rowInfo, setRowInfo] = useState({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [files, setFiles] = useState([]);
  const [reading, setReading] = useState(false);
  const [progress, setProgress] = useState('');
  const [autoPublish, setAutoPublish] = useState(true);
  const [readResult, setReadResult] = useState(null);
  const [ocrText, setOcrText] = useState([]);
  const [submittedMatches, setSubmittedMatches] = useState([]);
  const [matchNumber, setMatchNumber] = useState(1);
  const fileInputRef = useRef(null);
  const busy = saving || reading;

  const started = ['IN_PROGRESS', 'COMPLETED'].includes(scrim.status);
  const matchCount = scrim.matchCount || 1;
  const multiMatch = matchCount > 1;
  const confirmed = useMemo(() => registrations.filter((reg) => reg.status === 'CONFIRMED'), [registrations]);

  const previews = useMemo(
    () => files.map((file) => ({ key: fileKey(file), name: file.name, url: URL.createObjectURL(file) })),
    [files]
  );

  useEffect(() => () => previews.forEach((preview) => URL.revokeObjectURL(preview.url)), [previews]);

  useEffect(() => {
    let active = true;
    getScrimLeaderboard(scrim._id)
      .then((data) => {
        if (!active) return;
        setLeaderboard(Array.isArray(data.leaderboard) ? data.leaderboard : []);
        const submitted = data.matchesSubmitted || [];
        setSubmittedMatches(submitted);
        const next = Array.from({ length: data.matchCount || 1 }, (_, i) => i + 1).find((n) => !submitted.includes(n));
        setMatchNumber(next || data.matchCount || 1);
      })
      .catch(() => {
        if (active) setLeaderboard([]);
      });

    setEditing(false);
    setError('');
    setMessage('');
    setFiles([]);
    setOcrText([]);
    setReadResult(null);
    setRows({});
    setRowInfo({});
    return () => { active = false; };
  }, [scrim._id]);

  function resetReading() {
    setFiles([]);
    setOcrText([]);
    setReadResult(null);
    setRowInfo({});
  }

  // Saved values of one match, used to prefill the table when editing it.
  function rowsForMatch(match) {
    const initial = {};
    confirmed.forEach((reg) => {
      const saved = leaderboard.find((row) => String(row.registrationId) === String(reg._id));
      const savedMatch = saved?.matches?.find((item) => item.match === match);
      initial[reg._id] = {
        placement: savedMatch?.placement ?? '',
        kills: savedMatch?.kills ?? ''
      };
    });
    return initial;
  }

  function chooseMatch(match) {
    setMatchNumber(match);
    if (editing) {
      setRows(rowsForMatch(match));
      setError('');
      setMessage('');
      resetReading();
    }
  }

  function startEditing() {
    setRows(rowsForMatch(matchNumber));
    setError('');
    setMessage('');
    resetReading();
    setEditing(true);
  }

  function updateRow(registrationId, field, value) {
    setRows((current) => ({
      ...current,
      [registrationId]: { ...current[registrationId], [field]: value }
    }));
  }

  function handleFileSelection(event) {
    const picked = Array.from(event.target.files || []);
    event.target.value = '';

    const images = picked.filter((file) => file.type.startsWith('image/'));
    const tooLarge = images.filter((file) => file.size > MAX_SCREENSHOT_MB * 1024 * 1024);
    const usable = images.filter((file) => file.size <= MAX_SCREENSHOT_MB * 1024 * 1024);

    const unique = new Map([...files, ...usable].map((file) => [fileKey(file), file]));
    const all = Array.from(unique.values());
    const dropped = all.length > MAX_SCREENSHOTS;
    setFiles(all.slice(0, MAX_SCREENSHOTS));

    if (tooLarge.length) setError(`${tooLarge.length} image(s) ${MAX_SCREENSHOT_MB} MB se bade the, skip kar diye.`);
    else if (dropped) setError(`Ek baar mai max ${MAX_SCREENSHOTS} screenshots.`);
    else setError('');
  }

  function removeFile(key) {
    setFiles((current) => current.filter((file) => fileKey(file) !== key));
  }

  function applyRows(results) {
    setRows((current) => {
      const next = { ...current };
      for (const item of results) {
        if (!item.detected) continue;
        next[item.registrationId] = {
          placement: item.placement ? String(item.placement) : (next[item.registrationId]?.placement ?? ''),
          kills: String(item.kills ?? '')
        };
      }
      return next;
    });

    const info = {};
    for (const item of results) info[item.registrationId] = item;
    setRowInfo(info);
  }

  async function readWithBasicOcr() {
    const { extracted, matches } = await runBrowserOcr(files, confirmed, setProgress);
    setOcrText(extracted);

    if (!matches.length) {
      setMessage('Basic OCR se team rows match nahi hui. Table manually fill karo.');
      return;
    }

    setRows((current) => {
      const next = { ...current };
      for (const match of matches) {
        next[match.registrationId] = { placement: String(match.placement), kills: String(match.kills) };
      }
      return next;
    });
    setMessage(`Basic OCR ne ${matches.length} team(s) fill kiye. Har row verify karke publish karo.`);
  }

  async function readScreenshots() {
    if (!files.length) {
      setError('Pehle result screenshots select karo.');
      return;
    }

    const token = localStorage.getItem('squadup_token');
    if (!token) {
      setError('Your session has expired. Please log in again.');
      return;
    }

    setReading(true);
    setError('');
    setMessage('');
    setOcrText([]);
    setReadResult(null);
    setProgress(`${files.length} screenshot(s) upload ho rahe hain aur padhe ja rahe hain... (aam taur pe 30 sec – 2 min, page band mat karna)`);

    try {
      const data = await extractScrimResults(scrim._id, files, { autoPublish, matchNumber }, token);
      setReadResult(data);
      applyRows(data.results || []);

      if (data.published) {
        setLeaderboard(Array.isArray(data.leaderboard) ? data.leaderboard : []);
        setSubmittedMatches((current) => [...new Set([...current, matchNumber])]);
        setMessage(data.message);
        if (data.final || !multiMatch) {
          navigate(`/scrims/${scrim._id}/leaderboard`);
        } else {
          setEditing(false);
          resetReading();
          setMessage(`Match ${matchNumber} published. Live standings updated.`);
          if (matchNumber < matchCount) setMatchNumber(matchNumber + 1);
        }
        return;
      }

      setMessage(data.publishError ? `${data.message} (${data.publishError})` : data.message);
    } catch (err) {
      if (err.code === 'AI_NOT_CONFIGURED') {
        setMessage('Server pe AI reader set nahi hai, isliye basic OCR try kar rahe hain...');
        try {
          await readWithBasicOcr();
        } catch (ocrError) {
          setError(ocrError?.message || 'Screenshot read nahi ho paya. Table manually fill karo.');
        }
      } else {
        setError(err.message || 'Screenshots read nahi ho paye. Dobara try karo.');
      }
    } finally {
      setReading(false);
      setProgress('');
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
    if (new Set(placements).size !== placements.length) return setError('Har team ki placement alag honi chahiye. Rows verify karo.');

    try {
      setSaving(true);
      setError('');
      setMessage('');
      const data = await saveScrimResults(scrim._id, results, token, matchNumber);
      setLeaderboard(Array.isArray(data.leaderboard) ? data.leaderboard : []);
      setSubmittedMatches(data.matchesSubmitted || []);
      setMessage(data.message || 'Results saved successfully.');
      if (data.final || !multiMatch) {
        navigate(`/scrims/${scrim._id}/leaderboard`);
      } else {
        setEditing(false);
        resetReading();
        if (matchNumber < matchCount) setMatchNumber(matchNumber + 1);
      }
    } catch (err) {
      setError(err.message || 'Unable to save results.');
    } finally {
      setSaving(false);
    }
  }

  if (!started) return null;

  return (
    <div className="glass anim-pop mt-5 rounded-xl p-4 md:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="flex items-center gap-2 text-xl font-bold text-purple-100"><Trophy size={20} className="text-amber-300" /> Match Results</h3>
          <p className="mt-1 text-xs text-gray-400">Result screenshots upload karo — placement aur kills apne aap padh ke leaderboard ban jayega.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link to={`/scrims/${scrim._id}/leaderboard`} className="rounded-lg border border-white/20 px-4 py-2 text-sm font-bold text-gray-200 hover:bg-white/10">View Leaderboard</Link>
          {isHost && !editing && confirmed.length > 0 && (
            <button type="button" onClick={startEditing} className="rounded-lg border border-purple-300/50 px-4 py-2 text-sm font-bold text-purple-100 hover:bg-purple-500/20">{multiMatch ? (submittedMatches.includes(matchNumber) ? `Edit Match ${matchNumber}` : `Enter Match ${matchNumber}`) : scrim.status === 'COMPLETED' ? 'Edit Results' : 'Enter Results'}</button>
          )}
        </div>
      </div>

      {multiMatch && (
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold uppercase tracking-wider text-gray-400">Match</span>
          {Array.from({ length: matchCount }, (_, i) => i + 1).map((n) => {
            const done = submittedMatches.includes(n);
            const active = n === matchNumber;
            return (
              <button
                key={n}
                type="button"
                disabled={busy || !isHost}
                onClick={() => chooseMatch(n)}
                className={`inline-flex items-center gap-1 rounded-lg border px-3 py-1.5 text-sm font-bold disabled:cursor-default ${active ? 'border-purple-400 bg-purple-600 text-white' : done ? 'border-green-400/40 text-green-300' : 'border-white/15 text-gray-300 hover:bg-white/10'}`}
              >
                {done && <CheckCircle2 size={13} />} {n}
              </button>
            );
          })}
          <span className="text-xs text-gray-400">{submittedMatches.length}/{matchCount} done · points add up across matches</span>
        </div>
      )}

      {editing ? (
        <div className="mt-4">
          <div className="rounded-xl border border-purple-300/20 bg-purple-500/10 p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h4 className="flex items-center gap-2 font-bold text-white"><Sparkles size={16} className="text-purple-300" /> Screenshots se automatic results</h4>
                <p className="mt-1 text-xs text-gray-300">{multiMatch ? `Match ${matchNumber} ke` : 'Match ke'} final standings ke saare screenshots (6-7 ya jitne bhi, max {MAX_SCREENSHOTS}) ek saath select karo.</p>
              </div>
              <button type="button" disabled={busy} onClick={() => fileInputRef.current?.click()} className="inline-flex items-center gap-2 rounded-lg bg-purple-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-purple-500 disabled:opacity-50">
                <Upload size={16} /> Add screenshots
              </button>
              <input ref={fileInputRef} type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={handleFileSelection} className="hidden" />
            </div>

            {files.length > 0 && (
              <div className="mt-4 space-y-3">
                <div className="flex items-center justify-between text-xs text-gray-300">
                  <span>{files.length} screenshot(s) selected</span>
                  <button type="button" disabled={busy} onClick={() => setFiles([])} className="text-red-300 hover:text-red-200 disabled:opacity-50">Clear all</button>
                </div>
                <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
                  {previews.map((preview, index) => (
                    <div key={preview.key} className="group relative overflow-hidden rounded-lg border border-white/10 bg-black/30">
                      <img src={preview.url} alt={`Screenshot ${index + 1}`} className="aspect-video w-full object-cover" />
                      <span className="absolute left-1 top-1 rounded bg-black/60 px-1.5 text-[10px] font-bold text-white">{index + 1}</span>
                      <button type="button" disabled={busy} onClick={() => removeFile(preview.key)} aria-label={`Remove ${preview.name}`} className="absolute right-1 top-1 rounded bg-black/60 p-0.5 text-gray-200 hover:text-white disabled:opacity-50"><X size={13} /></button>
                    </div>
                  ))}
                </div>

                <label className="flex cursor-pointer items-start gap-2 text-xs text-gray-200">
                  <input type="checkbox" checked={autoPublish} onChange={(event) => setAutoPublish(event.target.checked)} className="mt-0.5 accent-purple-500" />
                  <span>Agar saari teams clearly read ho jayein toh leaderboard turant publish kar do. Warna table fill karke review ke liye rukega.</span>
                </label>

                <button type="button" disabled={busy} onClick={readScreenshots} className="inline-flex items-center gap-2 rounded-lg bg-gradient-to-r from-purple-600 to-fuchsia-600 px-5 py-2.5 text-sm font-bold text-white hover:from-purple-500 hover:to-fuchsia-500 disabled:opacity-50">
                  {reading ? <Loader2 size={16} className="animate-spin" /> : <ScanSearch size={16} />}
                  {reading ? 'Reading screenshots...' : 'Read results automatically'}
                </button>
                {progress && <p className="text-xs text-purple-200">{progress}</p>}
              </div>
            )}

            <p className="mt-3 flex items-start gap-2 text-[11px] text-amber-200"><AlertCircle size={14} className="mt-0.5 shrink-0" /> Players ki profile mai sahi In-Game Name ho toh matching best hoti hai. Screenshots Cloudinary pe proof ke liye save hote hain.</p>
          </div>

          {readResult && (
            <div className="mt-3 space-y-2 text-xs">
              {(readResult.warnings || []).map((warning) => (
                <p key={warning} className="rounded-lg border border-amber-300/20 bg-amber-400/10 px-3 py-2 text-amber-100">{warning}</p>
              ))}
              {readResult.notes && (
                <p className="rounded-lg border border-white/10 bg-black/20 px-3 py-2 text-gray-300"><strong className="text-white">Reader note:</strong> {readResult.notes}</p>
              )}
              {(readResult.unmatched || []).length > 0 && (
                <div className="rounded-lg border border-white/10 bg-black/20 px-3 py-2 text-gray-300">
                  <p className="font-semibold text-white">Screenshot mai mili par kisi registered team se match nahi hui:</p>
                  <ul className="mt-1 space-y-0.5">
                    {readResult.unmatched.map((team, index) => (
                      <li key={`${team.teamName}-${index}`}>
                        #{team.rank || '?'} {team.teamName || '(no team name)'} · {team.kills} kills
                        {team.players?.length ? ` · ${team.players.map((player) => player.name).join(', ')}` : ''}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}

          <p className="mb-3 mt-4 text-sm text-gray-300"><strong className="text-white">BMPS Scoring:</strong> 1st: 10, 2nd: 6, 3rd: 5, 4th: 4, 5th: 3, 6th: 2, 7th: 1, 8th: 1. 9th onwards: 0. Every kill adds 1 point.</p>

          <div className="overflow-x-auto rounded-lg border border-white/10">
            <table className="w-full min-w-[560px] text-left text-sm">
              <thead className="bg-[#170a31]/80 text-xs uppercase tracking-wider text-gray-300"><tr><th className="px-3 py-3">Slot / Team</th><th className="px-3 py-3">Place</th><th className="px-3 py-3">Kills</th><th className="px-3 py-3">Points</th><th className="px-3 py-3">Review</th></tr></thead>
              <tbody>
                {confirmed.map((reg) => {
                  const placement = Number(rows[reg._id]?.placement || 0);
                  const kills = Number(rows[reg._id]?.kills || 0);
                  const valid = placement >= 1 && placement <= confirmed.length && Number.isInteger(placement) && Number.isInteger(kills) && kills >= 0 && kills <= 99;
                  const points = (PLACEMENT_POINTS[placement] || 0) + (valid ? kills : 0);
                  const info = rowInfo[String(reg._id)];
                  const needsReview = Boolean(readResult) && (!info?.detected || info.confidence === 'low' || !info.placement);
                  return (
                    <tr key={reg._id} className={`border-t border-white/10 text-gray-200 ${needsReview ? 'bg-amber-400/[0.07]' : ''}`}>
                      <td className="max-w-[240px] px-3 py-3">
                        <div className="truncate font-semibold text-white">#{reg.slotNumber} {teamLabel(reg)}</div>
                        {info?.detected ? (
                          <div className="truncate text-[10px] text-purple-200">Read as: {info.detectedName || '—'}{info.gameRank ? ` · rank #${info.gameRank}` : ''}{info.screenshot ? ` · SS ${info.screenshot}` : ''}</div>
                        ) : readResult ? (
                          <div className="text-[10px] text-amber-300">Screenshots mai nahi mili</div>
                        ) : (
                          <div className="text-[10px] text-gray-500">{reg.entryType}</div>
                        )}
                      </td>
                      <td className="px-3 py-3"><input type="number" min="1" max={confirmed.length} step="1" aria-label={`Placement for ${teamLabel(reg)}`} placeholder="Place" value={rows[reg._id]?.placement ?? ''} onChange={(event) => updateRow(reg._id, 'placement', event.target.value)} className="w-20 rounded-md border border-white/20 bg-[#170a31] px-2 py-2 text-white outline-none focus:border-purple-400" /></td>
                      <td className="px-3 py-3"><input type="number" min="0" max="99" step="1" aria-label={`Kills for ${teamLabel(reg)}`} placeholder="Kills" value={rows[reg._id]?.kills ?? ''} onChange={(event) => updateRow(reg._id, 'kills', event.target.value)} className="w-20 rounded-md border border-white/20 bg-[#170a31] px-2 py-2 text-white outline-none focus:border-purple-400" /></td>
                      <td className="px-3 py-3 font-bold text-purple-200">{valid ? points : '—'}</td>
                      <td className="px-3 py-3">
                        {!valid ? <span className="text-xs text-amber-300">Check</span>
                          : needsReview || info?.confidence === 'medium' ? <span className="text-xs text-amber-300">Verify</span>
                            : <span className="inline-flex items-center gap-1 text-xs text-green-300"><CheckCircle2 size={13} /> Ready</span>}
                      </td>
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
            <button type="button" disabled={busy} onClick={handleSave} className="rounded-lg bg-purple-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-purple-500 disabled:opacity-50">{saving ? 'Saving...' : multiMatch ? `Publish Match ${matchNumber}` : 'Verify & Publish Results'}</button>
            <button type="button" disabled={busy} onClick={() => { setEditing(false); setError(''); setMessage(''); resetReading(); }} className="rounded-lg border border-white/25 px-5 py-2.5 text-sm font-bold text-gray-200 hover:bg-white/10 disabled:opacity-50">Cancel</button>
          </div>
        </div>
      ) : (
        <p className="mt-3 text-sm text-gray-300">Results are managed here by the host. Open the dedicated leaderboard page to view published standings.</p>
      )}

      {error && <p className="anim-pop mt-3 text-sm text-red-400">{error}</p>}
      {message && <p className={`anim-pop mt-3 text-sm ${editing ? 'text-green-300' : 'text-green-400'}`}>{message}</p>}
    </div>
  );
}

export default ScrimResults;

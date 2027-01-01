import { useEffect, useRef, useState } from 'react';
import {
  Clock,
  Copy,
  Crosshair,
  Crown,
  Globe2,
  ImagePlus,
  Loader2,
  LogOut,
  MapPin,
  Plus,
  RefreshCw,
  Share2,
  Trash2,
  Trophy,
  Users,
  X,
} from 'lucide-react';

import Avatar from '../media/Avatar';
import ChatPanel from '../chat/ChatPanel';
import ShareButtons from '../ShareButtons';
import { getChatSocket } from '../../services/chatService';
import {
  closePlayLobby,
  createPlayLobby,
  deletePlayResult,
  getMyPlayLobbies,
  getPlayLobbies,
  getPlayLobby,
  joinPlayLobby,
  leavePlayLobby,
  playShareUrl,
  uploadPlayResults,
} from '../../services/playService';

const MAX_RESULTS = 6;
const MAX_PER_UPLOAD = 3;
const MAX_SCREENSHOT_MB = 10;
const ACCEPTED_IMAGES = 'image/jpeg,image/png,image/webp';

// TDM (Arena) formats and how many players the host can invite.
const TDM_FORMATS = { '1v1': 1, '2v2': 3, '4v4': 7, '8v8': 15 };
const TDM_MAPS = ['Any', 'Warehouse', 'Ruins', 'Hangar', 'Santorini'];
const WOW_MAX_PLAYERS = 7;
const DESCRIPTION_MAX = 500;

const MODE_STYLES = {
  TDM: { color: '#FF4D94', badge: 'bg-purple-500/25 text-purple-100', Icon: Crosshair },
  WOW: { color: '#3FD8FF', badge: 'bg-cyan-500/20 text-cyan-200', Icon: Globe2 },
};

const FILTERS = [
  { value: '', label: 'All' },
  { value: 'TDM', label: 'TDM' },
  { value: 'WOW', label: 'WOW' },
];

const INPUT_CLASS =
  'w-full rounded-xl border border-white/20 bg-[#170a31]/80 px-3 py-3 text-[15px] text-white outline-none transition placeholder:text-gray-400 focus:border-purple-400 focus:ring-4 focus:ring-purple-500/20';

const EMPTY_FORM = {
  mode: 'TDM',
  teamSize: '4v4',
  map: 'Any',
  wowMap: '',
  mapCode: '',
  playersNeeded: 3,
  when: 'now',
  startsAt: '',
  description: '',
};

function maxPlayersFor(form) {
  return form.mode === 'TDM' ? TDM_FORMATS[form.teamSize] || 1 : WOW_MAX_PLAYERS;
}

function formatStart(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  if (date.getTime() <= Date.now()) return 'Playing now';
  const sameDay = date.toDateString() === new Date().toDateString();
  return sameDay
    ? `Today ${date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
    : date.toLocaleString([], { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
}

function formatPlayed(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const time = date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  const today = new Date();
  const yesterday = new Date(today.getTime() - 24 * 60 * 60 * 1000);
  if (date.toDateString() === today.toDateString()) return `today ${time}`;
  if (date.toDateString() === yesterday.toDateString()) return `yesterday ${time}`;
  return date.toLocaleString([], { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
}

// Value for <input type="datetime-local"> in the user's own time zone.
function toLocalInput(date) {
  const offset = date.getTimezoneOffset() * 60000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 16);
}

function lobbyTitle(lobby) {
  if (lobby.mode === 'TDM') {
    return `TDM ${lobby.teamSize}${lobby.map && lobby.map !== 'Any' ? ` · ${lobby.map}` : ''}`;
  }
  return lobby.map ? `WOW · ${lobby.map}` : 'WOW custom map';
}

function CopyButton({ text, label }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard can be blocked; the text is still visible to copy by hand.
    }
  }

  return (
    <button
      type="button"
      onClick={copy}
      aria-label={label}
      className="inline-flex items-center gap-1 rounded-md border border-white/20 px-2 py-0.5 text-[11px] font-bold text-gray-200 hover:border-purple-400/60"
    >
      <Copy size={11} /> {copied ? 'Copied' : 'Copy'}
    </button>
  );
}

function MemberRow({ user, isHost }) {
  return (
    <li className="flex items-center justify-between gap-3 rounded-lg bg-[#170a31]/80 px-3 py-2">
      <span className="flex min-w-0 items-center gap-2">
        <Avatar src={user.avatarUrl} name={user.username} size={28} />
        <span className="min-w-0">
          <span className="flex items-center gap-1 truncate text-sm font-semibold text-white">
            {user.username}
            {isHost && <Crown size={12} className="shrink-0 text-yellow-300" />}
          </span>
          {user.bgmi ? (
            <span className="block truncate text-xs text-gray-400">
              {user.bgmi.inGameName} · ID {user.bgmi.playerId}
            </span>
          ) : (
            <span className="block text-xs text-gray-500">No BGMI ID on profile</span>
          )}
        </span>
      </span>
      {user.bgmi?.playerId && <CopyButton text={user.bgmi.playerId} label={`Copy ${user.username}'s BGMI ID`} />}
    </li>
  );
}

function shareText(lobby) {
  if (lobby.results?.length) return `Our BGMI ${lobbyTitle(lobby)} result on SquadUp 🏆`;
  if (lobby.ended) return `BGMI ${lobbyTitle(lobby)} lobby on SquadUp`;
  return `Play BGMI ${lobbyTitle(lobby)} with me on SquadUp 🎮`;
}

function ResultsSection({ lobby, onChanged, onError }) {
  const inputRef = useRef(null);
  const [uploading, setUploading] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [viewing, setViewing] = useState(null);
  const isMember = lobby.isHost || lobby.joined;
  const results = lobby.results || [];
  const spaceLeft = MAX_RESULTS - results.length;

  if (!results.length && !isMember) return null;

  async function handleFiles(event) {
    const files = [...(event.target.files || [])];
    event.target.value = '';
    if (!files.length) return;

    if (files.length > Math.min(MAX_PER_UPLOAD, spaceLeft)) {
      onError(`Choose up to ${Math.min(MAX_PER_UPLOAD, spaceLeft)} screenshot${Math.min(MAX_PER_UPLOAD, spaceLeft) === 1 ? '' : 's'} at a time.`);
      return;
    }
    if (files.some((file) => file.size > MAX_SCREENSHOT_MB * 1024 * 1024)) {
      onError(`Each screenshot must be under ${MAX_SCREENSHOT_MB} MB.`);
      return;
    }

    try {
      setUploading(true);
      const data = await uploadPlayResults(lobby._id, files);
      onChanged(data.message || 'Result added.');
    } catch (err) {
      onError(err.message || 'Could not upload the screenshot.');
    } finally {
      setUploading(false);
    }
  }

  async function remove(result) {
    if (!window.confirm('Remove this screenshot?')) return;
    try {
      setDeletingId(result._id);
      await deletePlayResult(lobby._id, result._id);
      onChanged('Screenshot removed.');
    } catch (err) {
      onError(err.message || 'Could not remove the screenshot.');
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="mt-4">
      <div className="flex items-center justify-between gap-3">
        <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-gray-400">
          <Trophy size={13} className="text-yellow-300" /> Result screenshots
        </p>
        {isMember && spaceLeft > 0 && (
          <>
            <input ref={inputRef} type="file" accept={ACCEPTED_IMAGES} multiple onChange={handleFiles} className="hidden" />
            <button
              type="button"
              disabled={uploading}
              onClick={() => inputRef.current?.click()}
              className="flex items-center gap-1.5 rounded-lg border border-purple-300/40 bg-purple-500/10 px-3 py-1.5 text-xs font-bold text-purple-100 hover:bg-purple-500/20 disabled:opacity-60"
            >
              {uploading ? <Loader2 size={13} className="animate-spin" /> : <ImagePlus size={13} />}
              {uploading ? 'Uploading...' : 'Add result'}
            </button>
          </>
        )}
      </div>

      {results.length === 0 ? (
        <p className="mt-2 text-xs text-gray-400">
          Played already? Add the result screenshot so everyone can see it.
        </p>
      ) : (
        <div className="mt-2 grid grid-cols-3 gap-2">
          {results.map((result) => (
            <div key={result._id} className="relative overflow-hidden rounded-lg border border-white/15">
              <button
                type="button"
                onClick={() => setViewing(result)}
                className="block w-full"
                aria-label={`Open result screenshot from ${result.uploadedBy.username}`}
              >
                <img src={result.url} alt="" loading="lazy" className="aspect-video w-full object-cover" />
              </button>
              {result.canDelete && (
                <button
                  type="button"
                  disabled={deletingId === result._id}
                  onClick={() => remove(result)}
                  aria-label="Remove screenshot"
                  className="absolute right-1 top-1 rounded-md bg-black/60 p-1 text-white hover:bg-red-600 disabled:opacity-60"
                >
                  {deletingId === result._id ? <Loader2 size={12} className="animate-spin" /> : <Trash2 size={12} />}
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {viewing && (
        <div
          className="fixed inset-0 z-[120] flex items-center justify-center bg-[#0b0418]/90 p-4"
          onClick={() => setViewing(null)}
        >
          <div className="relative max-h-full max-w-4xl" onClick={(event) => event.stopPropagation()}>
            <img src={viewing.url} alt="Match result screenshot" className="max-h-[85dvh] w-auto rounded-xl" />
            <p className="mt-2 text-center text-xs text-gray-300">Added by {viewing.uploadedBy.username}</p>
            <button
              type="button"
              onClick={() => setViewing(null)}
              aria-label="Close screenshot"
              className="absolute -right-2 -top-2 rounded-full bg-white/90 p-1.5 text-black"
            >
              <X size={16} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function LobbyCard({ lobby, busy, onJoin, onLeave, onClose, onChanged, onError }) {
  const [sharing, setSharing] = useState(false);
  const style = MODE_STYLES[lobby.mode] || MODE_STYLES.TDM;
  const ModeIcon = style.Icon;
  const isMember = lobby.isHost || lobby.joined;
  const spotsLeft = Math.max(0, lobby.playersNeeded - lobby.playersJoined);

  const status = lobby.ended
    ? { label: 'Ended', className: 'bg-white/10 text-gray-300' }
    : lobby.full
      ? { label: 'Full', className: 'bg-red-500/15 text-red-300' }
      : { label: `${spotsLeft} spot${spotsLeft === 1 ? '' : 's'} left`, className: 'bg-green-500/15 text-green-300' };

  return (
    <div className="lift glass overflow-hidden rounded-2xl p-5 transition hover:border-purple-400/50">
      <div className="game-photo photo-stadium relative -mx-5 -mt-5 mb-4 h-20 overflow-hidden bg-gradient-to-br from-[#5A2A9A] via-[#2A1650] to-[#1A0C38]">
        <div
          className="absolute inset-0"
          style={{ background: `radial-gradient(circle at 85% 30%, ${style.color}66, transparent 60%)` }}
        />
        <span className="pointer-events-none absolute -bottom-3 left-4 max-w-[80%] select-none overflow-hidden whitespace-nowrap font-display text-5xl font-extrabold uppercase leading-none tracking-wide text-white/10">
          {lobby.mode === 'TDM' ? lobby.teamSize : lobby.map || 'WOW'}
        </span>
        <div className="absolute right-4 top-3 rounded-xl bg-white/10 p-2.5 text-white backdrop-blur">
          <ModeIcon size={20} />
        </div>
      </div>

      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <span className={`rounded-md px-2.5 py-1 text-xs font-bold ${style.badge}`}>
            BGMI {lobby.mode}
          </span>
          <h3 className="mt-3 break-words text-2xl">{lobbyTitle(lobby)}</h3>
          <p className="mt-1 flex items-center gap-1.5 text-sm text-gray-300">
            <Clock size={13} /> {lobby.ended ? `Played ${formatPlayed(lobby.startsAt)}` : formatStart(lobby.startsAt)}
          </p>
        </div>
        <span className={`shrink-0 rounded-md px-2.5 py-1 text-xs font-bold ${status.className}`}>
          {status.label}
        </span>
      </div>

      {lobby.mode === 'WOW' && lobby.mapCode && (
        <p className="mt-3 flex flex-wrap items-center gap-2 text-sm text-gray-200">
          <MapPin size={14} className="text-cyan-300" />
          Map code <span className="font-mono font-bold text-white">{lobby.mapCode}</span>
          <CopyButton text={lobby.mapCode} label="Copy WOW map code" />
        </p>
      )}

      {lobby.description && (
        <p className="mt-3 whitespace-pre-line break-words rounded-xl bg-[#170a31]/80 px-3 py-2.5 text-sm text-gray-200">
          {lobby.description}
        </p>
      )}

      <div className="mt-4 flex items-center gap-2 text-sm text-gray-300">
        <Avatar src={lobby.host.avatarUrl} name={lobby.host.username} size={26} />
        <span className="min-w-0 truncate">
          Hosted by <span className="font-semibold text-white">{lobby.host.username}</span>
        </span>
        <span className="ml-auto flex shrink-0 items-center gap-1 text-xs">
          <Users size={13} /> {lobby.playersJoined + 1}/{lobby.playersNeeded + 1}
        </span>
      </div>

      {isMember && (
        <>
          <p className="mt-4 text-xs font-bold uppercase tracking-wide text-gray-400">
            Players · add each other in BGMI
          </p>
          <ul className="mt-2 space-y-2">
            <MemberRow user={lobby.host} isHost />
            {lobby.players.map((player) => (
              <MemberRow key={player._id} user={player} />
            ))}
          </ul>
          {lobby.players.length === 0 && !lobby.ended && (
            <p className="mt-2 text-xs text-gray-400">No one has joined yet. Players who join show up here.</p>
          )}
        </>
      )}

      <ResultsSection lobby={lobby} onChanged={onChanged} onError={onError} />

      <div className="mt-4 flex flex-wrap items-center justify-end gap-2 border-t border-white/[0.16] pt-4">
        <button
          type="button"
          onClick={() => setSharing((value) => !value)}
          className={`mr-auto flex items-center gap-1.5 rounded-lg border px-4 py-2 text-sm font-bold transition ${
            sharing
              ? 'border-purple-400 bg-purple-500/20 text-white'
              : 'border-white/25 text-gray-200 hover:bg-white/[0.08]'
          }`}
        >
          <Share2 size={14} /> Share
        </button>
        {lobby.ended ? null : lobby.isHost ? (
          <button
            type="button"
            disabled={busy}
            onClick={() => onClose(lobby)}
            className="flex items-center gap-1.5 rounded-lg border border-red-400/40 px-4 py-2 text-sm font-bold text-red-300 hover:bg-red-500/10 disabled:opacity-60"
          >
            <X size={14} /> Close lobby
          </button>
        ) : lobby.joined ? (
          <button
            type="button"
            disabled={busy}
            onClick={() => onLeave(lobby)}
            className="flex items-center gap-1.5 rounded-lg border border-white/25 px-4 py-2 text-sm font-bold text-gray-200 hover:bg-white/[0.08] disabled:opacity-60"
          >
            <LogOut size={14} /> Leave
          </button>
        ) : (
          <button
            type="button"
            disabled={busy || lobby.full}
            onClick={() => onJoin(lobby)}
            className="rounded-lg bg-purple-600 px-5 py-2 text-sm font-bold text-white hover:bg-purple-500 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {busy ? 'Joining...' : lobby.full ? 'Lobby full' : 'Join & play'}
          </button>
        )}
      </div>

      {sharing && (
        <div className="anim-pop mt-3">
          <ShareButtons compact url={playShareUrl(lobby._id)} text={shareText(lobby)} />
        </div>
      )}

      {isMember && !lobby.ended && (
        <ChatPanel
          roomType="PLAY"
          roomId={lobby._id}
          title="Lobby chat"
          subtitle="Share room ID, timing or anything else"
        />
      )}
    </div>
  );
}

function CreateLobbyForm({ onCreated, onCancel }) {
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const maxPlayers = maxPlayersFor(form);

  function update(changes) {
    setForm((current) => {
      const next = { ...current, ...changes };
      const max = maxPlayersFor(next);
      if (next.playersNeeded > max) next.playersNeeded = max;
      return next;
    });
  }

  async function submit(event) {
    event.preventDefault();
    setError('');

    let startsAt;
    if (form.when === 'later') {
      if (!form.startsAt) {
        setError('Pick a date and time, or choose "Play now".');
        return;
      }
      startsAt = new Date(form.startsAt).toISOString();
    }

    const payload = {
      mode: form.mode,
      playersNeeded: Number(form.playersNeeded),
      description: form.description.trim(),
      ...(startsAt ? { startsAt } : {}),
      ...(form.mode === 'TDM'
        ? { teamSize: form.teamSize, map: form.map }
        : { map: form.wowMap.trim(), mapCode: form.mapCode.trim() }),
    };

    try {
      setSaving(true);
      const data = await createPlayLobby(payload);
      setForm(EMPTY_FORM);
      onCreated(data.lobby);
    } catch (err) {
      setError(err.message || 'Could not post the lobby.');
    } finally {
      setSaving(false);
    }
  }

  const modeButton = (mode, label, hint) => (
    <button
      type="button"
      onClick={() => update({ mode })}
      className={`rounded-xl border px-4 py-3 text-left transition ${
        form.mode === mode
          ? 'border-purple-400 bg-purple-500/20 text-white'
          : 'border-white/20 bg-[#170a31]/60 text-gray-300 hover:border-purple-400/50'
      }`}
    >
      <span className="block font-display text-xl font-bold uppercase tracking-wide">{label}</span>
      <span className="block text-xs text-gray-400">{hint}</span>
    </button>
  );

  return (
    <form onSubmit={submit} className="anim-pop glass mb-6 rounded-2xl p-5 md:p-6">
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-2xl">Invite players to play</h3>
        <button type="button" onClick={onCancel} aria-label="Close form" className="rounded-lg p-1.5 text-gray-400 hover:bg-white/10 hover:text-white">
          <X size={18} />
        </button>
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        {modeButton('TDM', 'TDM', 'Team Deathmatch in Arena')}
        {modeButton('WOW', 'WOW', 'World of Wonder custom maps')}
      </div>

      {form.mode === 'TDM' ? (
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <label className="block text-xs font-semibold text-gray-300">
            Format
            <select value={form.teamSize} onChange={(e) => update({ teamSize: e.target.value })} className={`mt-2 ${INPUT_CLASS}`}>
              {Object.keys(TDM_FORMATS).map((size) => (
                <option key={size} value={size}>{size}</option>
              ))}
            </select>
          </label>
          <label className="block text-xs font-semibold text-gray-300">
            Map
            <select value={form.map} onChange={(e) => update({ map: e.target.value })} className={`mt-2 ${INPUT_CLASS}`}>
              {TDM_MAPS.map((map) => (
                <option key={map} value={map}>{map === 'Any' ? 'Any map' : map}</option>
              ))}
            </select>
          </label>
        </div>
      ) : (
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <label className="block text-xs font-semibold text-gray-300">
            WOW map name (optional)
            <input
              value={form.wowMap}
              maxLength={60}
              onChange={(e) => update({ wowMap: e.target.value })}
              placeholder="e.g. Dogs of War"
              className={`mt-2 ${INPUT_CLASS}`}
            />
          </label>
          <label className="block text-xs font-semibold text-gray-300">
            Map code (optional)
            <input
              value={form.mapCode}
              maxLength={20}
              onChange={(e) => update({ mapCode: e.target.value.replace(/[^A-Za-z0-9-]/g, '') })}
              placeholder="e.g. 000-010-047"
              className={`mt-2 font-mono ${INPUT_CLASS}`}
            />
          </label>
        </div>
      )}

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <label className="block text-xs font-semibold text-gray-300">
          Players needed (besides you)
          <select
            value={form.playersNeeded}
            onChange={(e) => update({ playersNeeded: Number(e.target.value) })}
            className={`mt-2 ${INPUT_CLASS}`}
          >
            {Array.from({ length: maxPlayers }, (_, index) => index + 1).map((count) => (
              <option key={count} value={count}>{count}</option>
            ))}
          </select>
        </label>
        <div className="text-xs font-semibold text-gray-300">
          When
          <div className="mt-2 flex gap-2">
            {[['now', 'Play now'], ['later', 'Schedule']].map(([value, label]) => (
              <button
                key={value}
                type="button"
                onClick={() => update({
                  when: value,
                  startsAt: value === 'later' && !form.startsAt
                    ? toLocalInput(new Date(Date.now() + 60 * 60 * 1000))
                    : form.startsAt,
                })}
                className={`flex-1 rounded-xl border px-3 py-3 text-sm font-bold transition ${
                  form.when === value
                    ? 'border-purple-400 bg-purple-500/20 text-white'
                    : 'border-white/20 bg-[#170a31]/60 text-gray-300 hover:border-purple-400/50'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {form.when === 'later' && (
        <label className="mt-4 block text-xs font-semibold text-gray-300">
          Start time
          <input
            type="datetime-local"
            value={form.startsAt}
            min={toLocalInput(new Date())}
            onChange={(e) => update({ startsAt: e.target.value })}
            className={`mt-2 ${INPUT_CLASS}`}
          />
        </label>
      )}

      <label className="mt-4 block text-xs font-semibold text-gray-300">
        Description
        <textarea
          rows={4}
          maxLength={DESCRIPTION_MAX}
          value={form.description}
          onChange={(e) => update({ description: e.target.value })}
          placeholder="Say anything: skill level, mic on or off, rules, when you will share the room ID..."
          className={`mt-2 ${INPUT_CLASS}`}
        />
        <span className="mt-1 block text-right text-[11px] text-gray-500">
          {form.description.length}/{DESCRIPTION_MAX}
        </span>
      </label>

      {error && <p className="mt-3 text-sm text-red-400">{error}</p>}

      <div className="mt-4 flex flex-wrap gap-3">
        <button type="submit" disabled={saving} className="rounded-xl bg-purple-600 px-5 py-3 text-sm font-bold text-white hover:bg-purple-500 disabled:opacity-60">
          {saving ? 'Posting...' : 'Post lobby'}
        </button>
        <button type="button" disabled={saving} onClick={onCancel} className="rounded-xl border border-white/[0.16] px-5 py-3 text-sm font-bold text-gray-300">
          Cancel
        </button>
      </div>
    </form>
  );
}

// TDM & WOW: players post casual lobbies and invite others to play.
// focusLobbyId: a lobby opened from a shared link, shown at the top.
function PlayTogether({ focusLobbyId = null }) {
  const [filter, setFilter] = useState('');
  const [shared, setShared] = useState(null);
  const [sharedId, setSharedId] = useState(focusLobbyId);
  const [prevFocus, setPrevFocus] = useState(focusLobbyId);

  // A new shared link was opened while this tab is showing.
  if (focusLobbyId !== prevFocus) {
    setPrevFocus(focusLobbyId);
    setSharedId(focusLobbyId);
  }
  const [lobbies, setLobbies] = useState([]);
  const [mine, setMine] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let active = true;

    (async () => {
      try {
        setLoading(true);
        setError('');
        const [open, own] = await Promise.all([getPlayLobbies(filter), getMyPlayLobbies()]);
        if (!active) return;
        setLobbies(open.lobbies || []);
        setMine(own.lobbies || []);
      } catch (err) {
        if (active) setError(err.message || 'Unable to load lobbies.');
      } finally {
        if (active) setLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [filter, reload]);

  useEffect(() => {
    if (!sharedId) return undefined;
    let active = true;
    getPlayLobby(sharedId)
      .then((data) => {
        if (active) setShared(data.lobby || null);
      })
      .catch((err) => {
        if (!active) return;
        setShared(null);
        setSharedId(null);
        setError(err.message || 'This lobby is no longer available.');
      });
    return () => {
      active = false;
    };
  }, [sharedId, reload]);

  // Someone joined, left or closed a lobby: refresh the lists.
  useEffect(() => {
    const socket = getChatSocket();
    if (!socket) return undefined;
    const handle = (notification) => {
      if (String(notification?.type || '').startsWith('PLAY_')) setReload((value) => value + 1);
    };
    socket.on('notification:new', handle);
    return () => socket.off('notification:new', handle);
  }, []);

  function flash(message) {
    setFeedback(message);
    setTimeout(() => setFeedback(''), 3000);
  }

  async function run(lobby, action, successMessage) {
    try {
      setBusyId(lobby._id);
      setError('');
      await action(lobby._id);
      flash(successMessage);
      setReload((value) => value + 1);
    } catch (err) {
      setError(err.message || 'Something went wrong.');
      setReload((value) => value + 1);
    } finally {
      setBusyId(null);
    }
  }

  const handleJoin = (lobby) => run(lobby, joinPlayLobby, 'You joined! Add the host in BGMI and say hi in the lobby chat.');
  const handleLeave = (lobby) => run(lobby, leavePlayLobby, 'You left the lobby.');
  const handleClose = (lobby) => {
    if (!window.confirm('Close this lobby? Players who joined will be told.')) return;
    run(lobby, closePlayLobby, 'Lobby closed.');
  };

  const cardProps = {
    onJoin: handleJoin,
    onLeave: handleLeave,
    onClose: handleClose,
    onChanged: (message) => {
      flash(message);
      setReload((value) => value + 1);
    },
    onError: (message) => setError(message),
  };

  const sharedLobby = sharedId && shared?._id === sharedId ? shared : null;
  const showShared = sharedLobby && !mine.some((lobby) => lobby._id === sharedLobby._id);
  const openLobbies = showShared ? lobbies.filter((lobby) => lobby._id !== sharedLobby._id) : lobbies;

  return (
    <section>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <h2 className="min-w-0 text-3xl sm:text-4xl md:text-5xl">TDM &amp; WOW</h2>
        <div className="flex shrink-0 gap-2">
          <button
            type="button"
            onClick={() => setShowCreate((value) => !value)}
            className="flex items-center gap-2 rounded-xl bg-purple-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-purple-500"
          >
            <Plus size={15} /> Create lobby
          </button>
          <button
            type="button"
            onClick={() => setReload((value) => value + 1)}
            className="flex items-center gap-2 rounded-xl border border-white/25 bg-white/[0.08] px-4 py-2.5 text-sm font-semibold text-white hover:border-purple-400/60 hover:bg-purple-500/15"
          >
            <RefreshCw size={14} /> Refresh
          </button>
        </div>
      </div>

      <div className="mb-6 grid gap-3 md:grid-cols-2">
        <div className="glass rounded-2xl p-4">
          <p className="flex items-center gap-2 font-display text-xl font-bold uppercase tracking-wide text-purple-100">
            <Crosshair size={18} /> TDM
          </p>
          <p className="mt-1 text-sm text-gray-300">
            Team Deathmatch in BGMI Arena: quick 10-minute fights with respawns. 4v4 on Warehouse, Ruins or Hangar,
            8v8 on Santorini, or 1v1 / 2v2 in a room.
          </p>
        </div>
        <div className="glass rounded-2xl p-4">
          <p className="flex items-center gap-2 font-display text-xl font-bold uppercase tracking-wide text-cyan-200">
            <Globe2 size={18} /> WOW
          </p>
          <p className="mt-1 text-sm text-gray-300">
            World of Wonder: maps made by players. Enter the map code in the WOW tab, invite your squad and play
            together.
          </p>
        </div>
      </div>

      {showCreate && (
        <CreateLobbyForm
          onCancel={() => setShowCreate(false)}
          onCreated={() => {
            setShowCreate(false);
            flash('Lobby posted! Players can join it now.');
            setReload((value) => value + 1);
          }}
        />
      )}

      {feedback && <p className="anim-pop mb-4 rounded-xl border border-green-500/30 bg-green-500/10 px-4 py-3 text-sm text-green-300">{feedback}</p>}
      {error && <p className="anim-pop mb-4 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">{error}</p>}

      {showShared && (
        <div className="mb-8">
          <div className="mb-3 flex items-center justify-between gap-3">
            <h3 className="text-2xl text-purple-100">Shared with you</h3>
            <button
              type="button"
              onClick={() => setSharedId(null)}
              className="rounded-lg px-3 py-1.5 text-xs font-bold text-gray-300 hover:bg-white/10"
            >
              Hide
            </button>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            <LobbyCard lobby={sharedLobby} busy={busyId === sharedLobby._id} {...cardProps} />
          </div>
        </div>
      )}

      {mine.length > 0 && (
        <div className="mb-8">
          <h3 className="mb-3 text-2xl text-purple-100">My lobbies</h3>
          <div className="grid gap-4 md:grid-cols-2">
            {mine.map((lobby) => (
              <LobbyCard key={lobby._id} lobby={lobby} busy={busyId === lobby._id} {...cardProps} />
            ))}
          </div>
        </div>
      )}

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h3 className="text-2xl">Open lobbies</h3>
        <div className="flex gap-2">
          {FILTERS.map((item) => (
            <button
              key={item.value || 'all'}
              type="button"
              onClick={() => setFilter(item.value)}
              className={`rounded-full border px-4 py-1.5 text-sm font-bold transition ${
                filter === item.value
                  ? 'border-purple-400 bg-purple-500/25 text-white'
                  : 'border-white/20 text-gray-300 hover:border-purple-400/50'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="glass rounded-2xl py-12 text-center">
          <RefreshCw className="mx-auto animate-spin text-purple-300" size={28} />
          <p className="mt-3 text-base text-gray-300">Loading lobbies...</p>
        </div>
      ) : openLobbies.length === 0 ? (
        <div className="glass rounded-2xl px-5 py-10 text-center">
          <p className="text-base text-gray-300">
            No open {filter || 'TDM or WOW'} lobbies right now.
          </p>
          <button
            type="button"
            onClick={() => setShowCreate(true)}
            className="mt-4 rounded-xl bg-purple-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-purple-500"
          >
            Create the first one
          </button>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {openLobbies.map((lobby) => (
            <LobbyCard key={lobby._id} lobby={lobby} busy={busyId === lobby._id} {...cardProps} />
          ))}
        </div>
      )}
    </section>
  );
}

export default PlayTogether;

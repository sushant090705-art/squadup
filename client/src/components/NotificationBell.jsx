import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Bell,
  BellRing,
  Crosshair,
  CheckCheck,
  Crown,
  KeyRound,
  Loader2,
  Shield,
  Smartphone,
  Swords,
  Trophy,
  X,
} from 'lucide-react';

import { getChatSocket } from '../services/chatService';
import {
  disablePush,
  enablePush,
  fetchNotifications,
  getPushState,
  markAllNotificationsRead,
  markNotificationRead,
} from '../services/notificationService';

const ICONS = {
  SCRIM_REQUEST: Swords,
  SCRIM_ACCEPTED: Swords,
  SCRIM_REJECTED: Swords,
  SCRIM_CANCELLED: Swords,
  SCRIM_PROMOTED: Crown,
  ROOM_CREDENTIALS: KeyRound,
  SCRIM_RESULTS: Trophy,
  SCRIM_REMINDER: BellRing,
  SQUAD_REQUEST: Shield,
  SQUAD_ACCEPTED: Shield,
  SQUAD_REJECTED: Shield,
  SQUAD_REMOVED: Shield,
  SQUAD_OWNER: Shield,
  PLAY_JOINED: Crosshair,
  PLAY_LEFT: Crosshair,
  PLAY_CLOSED: Crosshair,
  PLAY_RESULT: Trophy,
};

function timeAgo(value) {
  const seconds = Math.max(1, Math.round((Date.now() - new Date(value)) / 1000));
  if (seconds < 60) return 'just now';
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.round(hours / 24)}d ago`;
}

// Bell with unread badge, live updates over the chat socket, a dropdown
// list and a short toast when something new arrives.
function NotificationBell({ onOpenLink }) {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState([]);
  const [unread, setUnread] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState(null);
  const [push, setPush] = useState({ supported: false, enabled: false, serverEnabled: false });
  const [pushBusy, setPushBusy] = useState(false);
  const [pushMessage, setPushMessage] = useState('');
  const wrapperRef = useRef(null);
  const panelRef = useRef(null);
  const toastTimer = useRef(null);

  const load = useCallback(() => fetchNotifications()
    .then((data) => {
      setItems(data.notifications || []);
      setUnread(data.unreadCount || 0);
      setHasMore(Boolean(data.hasMore));
    })
    // Best effort: the bell simply stays empty.
    .catch(() => {})
    .finally(() => setLoading(false)), []);

  useEffect(() => {
    load();
    getPushState().then(setPush).catch(() => {});

    const socket = getChatSocket();
    if (!socket) return undefined;

    function handleNew(notification) {
      setItems((current) => [notification, ...current.filter((item) => item._id !== notification._id)]);
      setUnread((count) => count + 1);
      setToast(notification);
      clearTimeout(toastTimer.current);
      toastTimer.current = setTimeout(() => setToast(null), 6000);
    }

    // Reconnects can miss events; refresh the list when we come back.
    function handleReconnect() {
      load();
    }

    socket.on('notification:new', handleNew);
    socket.io.on('reconnect', handleReconnect);
    return () => {
      socket.off('notification:new', handleNew);
      socket.io.off('reconnect', handleReconnect);
      clearTimeout(toastTimer.current);
    };
  }, [load]);

  useEffect(() => {
    if (!open) return undefined;
    function handleClick(event) {
      if (wrapperRef.current?.contains(event.target) || panelRef.current?.contains(event.target)) return;
      setOpen(false);
    }
    function handleKey(event) {
      if (event.key === 'Escape') setOpen(false);
    }
    document.addEventListener('mousedown', handleClick);
    document.addEventListener('touchstart', handleClick);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleClick);
      document.removeEventListener('touchstart', handleClick);
      document.removeEventListener('keydown', handleKey);
    };
  }, [open]);

  async function openItem(item) {
    setOpen(false);
    setToast(null);
    if (!item.read) {
      setItems((current) => current.map((entry) => (entry._id === item._id ? { ...entry, read: true } : entry)));
      setUnread((count) => Math.max(0, count - 1));
      markNotificationRead(item._id).catch(() => {});
    }
    onOpenLink?.(item.link || {});
  }

  async function readAll() {
    setItems((current) => current.map((item) => ({ ...item, read: true })));
    setUnread(0);
    markAllNotificationsRead().catch(() => {});
  }

  async function loadMore() {
    if (!items.length) return;
    try {
      const data = await fetchNotifications(items[items.length - 1]._id);
      setItems((current) => [...current, ...(data.notifications || [])]);
      setHasMore(Boolean(data.hasMore));
    } catch {
      setHasMore(false);
    }
  }

  async function togglePush() {
    setPushBusy(true);
    setPushMessage('');
    try {
      if (push.enabled) await disablePush();
      else await enablePush();
      setPush(await getPushState());
      setPushMessage(push.enabled ? 'Phone notifications turned off.' : 'Phone notifications are on!');
    } catch (error) {
      setPushMessage(error.message);
    } finally {
      setPushBusy(false);
    }
  }

  const ToastIcon = toast ? ICONS[toast.type] || Bell : Bell;

  return (
    <div ref={wrapperRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-label={unread ? `${unread} unread notifications` : 'Notifications'}
        className="relative rounded-full p-2 text-gray-200 hover:bg-white/10"
      >
        <Bell size={20} />
        {unread > 0 && (
          <span className="absolute -right-0.5 -top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-purple-500 px-1 text-[11px] font-black text-white">
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </button>

      {/* Rendered into <body>: the blurred header would otherwise clip and
          re-anchor these fixed panels. */}
      {open && createPortal(
        <div ref={panelRef} className="anim-pop fixed inset-x-3 top-[88px] z-[105] flex max-h-[calc(100dvh-104px)] flex-col overflow-hidden rounded-2xl border border-white/15 bg-[#170a31] shadow-2xl shadow-black/50 sm:left-auto sm:right-6 sm:w-[380px]">
          <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
            <p className="font-bold text-white">Notifications</p>
            <button
              type="button"
              onClick={readAll}
              disabled={!unread}
              className="inline-flex items-center gap-1 text-xs font-semibold text-purple-300 hover:text-purple-200 disabled:opacity-40"
            >
              <CheckCheck size={14} /> Mark all read
            </button>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
            {loading && !items.length ? (
              <div className="flex justify-center py-8 text-gray-400"><Loader2 size={20} className="animate-spin" /></div>
            ) : items.length === 0 ? (
              <p className="px-4 py-10 text-center text-sm text-gray-400">No notifications yet.</p>
            ) : (
              items.map((item) => {
                const Icon = ICONS[item.type] || Bell;
                return (
                  <button
                    key={item._id}
                    type="button"
                    onClick={() => openItem(item)}
                    className={`flex w-full gap-3 border-b border-white/[0.06] px-4 py-3 text-left hover:bg-white/[0.06] ${item.read ? '' : 'bg-purple-500/[0.08]'}`}
                  >
                    <span className={`mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-xl ${item.read ? 'bg-white/[0.06] text-gray-400' : 'bg-purple-500/20 text-purple-300'}`}>
                      <Icon size={17} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-start justify-between gap-2">
                        <span className={`text-sm ${item.read ? 'font-semibold text-gray-200' : 'font-bold text-white'}`}>{item.title}</span>
                        {!item.read && <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-purple-400" />}
                      </span>
                      {item.body && <span className="mt-0.5 block text-xs leading-5 text-gray-400">{item.body}</span>}
                      <span className="mt-1 block text-[11px] text-gray-500">{timeAgo(item.createdAt)}</span>
                    </span>
                  </button>
                );
              })
            )}
            {hasMore && (
              <button type="button" onClick={loadMore} className="w-full py-3 text-xs font-semibold text-purple-300 hover:bg-white/[0.04]">
                Load older
              </button>
            )}
          </div>

          {push.supported && (
            <div className="border-t border-white/10 px-4 py-3">
              <button
                type="button"
                onClick={togglePush}
                disabled={pushBusy || (!push.serverEnabled && !push.enabled)}
                className="flex w-full items-center justify-between gap-3 text-left disabled:opacity-50"
              >
                <span className="flex items-center gap-2 text-sm font-semibold text-gray-200">
                  <Smartphone size={16} className="text-purple-300" />
                  Phone notifications
                </span>
                <span className={`relative h-6 w-11 rounded-full transition ${push.enabled ? 'bg-purple-500' : 'bg-white/15'}`}>
                  <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${push.enabled ? 'left-[22px]' : 'left-0.5'}`} />
                </span>
              </button>
              <p className="mt-1 text-[11px] text-gray-500">
                {pushMessage || (push.serverEnabled ? 'Get alerts even when SquadUp is closed.' : 'Not available yet: the server needs push keys.')}
              </p>
            </div>
          )}
        </div>,
        document.body,
      )}

      {toast && !open && createPortal(
        <button
          type="button"
          onClick={() => openItem(toast)}
          className="anim-pop fixed bottom-[max(1.25rem,env(safe-area-inset-bottom))] left-1/2 z-[130] flex w-[min(92vw,380px)] -translate-x-1/2 items-start gap-3 rounded-2xl border border-purple-400/40 bg-[#170a31] p-4 text-left shadow-2xl shadow-black/60 sm:left-auto sm:right-5 sm:translate-x-0"
        >
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-purple-500/20 text-purple-300"><ToastIcon size={17} /></span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-bold text-white">{toast.title}</span>
            {toast.body && <span className="mt-0.5 block text-xs leading-5 text-gray-400">{toast.body}</span>}
          </span>
          <span
            role="button"
            tabIndex={0}
            aria-label="Dismiss"
            onClick={(event) => { event.stopPropagation(); setToast(null); }}
            onKeyDown={(event) => { if (event.key === 'Enter') { event.stopPropagation(); setToast(null); } }}
            className="rounded-lg p-1 text-gray-400 hover:bg-white/10"
          >
            <X size={14} />
          </span>
        </button>,
        document.body,
      )}
    </div>
  );
}

export default NotificationBell;

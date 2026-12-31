import { useCallback, useEffect, useRef, useState } from 'react';
import { Ban, ChevronDown, ChevronUp, Flag, Loader2, MessageCircle, MoreVertical, Send } from 'lucide-react';

import Avatar from '../media/Avatar';
import {
  fetchChatMessages,
  getChatSocket,
  joinChatRoom,
  leaveChatRoom,
  sendChatMessage,
} from '../../services/chatService';
import { markRoomRead, setRoomActive, useUnreadCount } from '../../services/chatUnread';
import { blockPlayer, loadBlocked, useBlockedIds } from '../../services/safetyService';
import ReportDialog from '../safety/ReportDialog';

const MAX_LENGTH = 500;

function getCurrentUserId() {
  try {
    const me = JSON.parse(localStorage.getItem('squadup_user') || '{}');
    return String(me._id || me.id || '');
  } catch {
    return '';
  }
}

function mergeMessages(current, incoming) {
  const byId = new Map(current.map((message) => [String(message._id), message]));
  incoming.forEach((message) => byId.set(String(message._id), message));
  return [...byId.values()].sort(
    (a, b) => new Date(a.createdAt) - new Date(b.createdAt)
  );
}

function formatTime(value) {
  const date = new Date(value);
  const sameDay = date.toDateString() === new Date().toDateString();
  return sameDay
    ? date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    : date.toLocaleString([], { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
}

// Live chat for one room. It connects only after the user opens it.
function ChatPanel({ roomType, roomId, title = 'Chat', subtitle = '', defaultOpen = false }) {
  const [open, setOpen] = useState(defaultOpen);
  const unread = useUnreadCount(roomType, roomId);

  return (
    <div className="mt-4 overflow-hidden rounded-xl border border-purple-300/20 bg-white/[0.05]">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left hover:bg-white/[0.04]"
      >
        <span className="flex items-center gap-2">
          <MessageCircle size={18} className="text-purple-300" />
          <span>
            <span className="flex items-center gap-2 text-sm font-bold text-white">
              {title}
              {unread > 0 && !open && (
                <span className="rounded-full bg-cyan-500 px-2 py-0.5 text-[11px] font-black text-white">{unread > 99 ? '99+' : unread} new</span>
              )}
            </span>
            {subtitle && <span className="block text-xs text-gray-400">{subtitle}</span>}
          </span>
        </span>
        {open ? <ChevronUp size={18} className="text-gray-400" /> : <ChevronDown size={18} className="text-gray-400" />}
      </button>

      {open && roomId && <ChatRoom key={`${roomType}:${roomId}`} roomType={roomType} roomId={roomId} />}
    </div>
  );
}

function ChatRoom({ roomType, roomId }) {
  const [messages, setMessages] = useState([]);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [connected, setConnected] = useState(false);
  const [error, setError] = useState('');
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);

  const listRef = useRef(null);
  const stickToBottomRef = useRef(true);
  const myId = getCurrentUserId();
  const blockedIds = useBlockedIds();
  const [menuFor, setMenuFor] = useState(null);
  const [reporting, setReporting] = useState(null);
  const visibleMessages = messages.filter((message) => !blockedIds.has(String(message.sender?._id)));

  useEffect(() => {
    loadBlocked();
  }, []);

  async function handleBlock(sender) {
    setMenuFor(null);
    if (!window.confirm(`Block ${sender.username}? You will stop seeing their chat messages.`)) return;
    try {
      await blockPlayer({ _id: sender._id, username: sender.username, avatarUrl: sender.avatarUrl });
    } catch (blockError) {
      setError(blockError.message);
    }
  }
  const loggedIn = Boolean(localStorage.getItem('squadup_token'));

  const loadLatest = useCallback(async () => {
    const data = await fetchChatMessages(roomType, roomId);
    setMessages((current) => mergeMessages(current, data.messages || []));
    setHasMore((current) => current || Boolean(data.hasMore));
  }, [roomType, roomId]);

  useEffect(() => {
    const socket = getChatSocket();
    let active = true;

    if (!socket) return undefined;

    async function joinAndLoad() {
      const joined = await joinChatRoom(roomType, roomId);
      if (!active) return;

      if (!joined.ok) {
        setError(joined.message || 'Could not join chat.');
        setLoading(false);
        return;
      }

      try {
        await loadLatest();
        if (active) setError('');
      } catch (loadError) {
        if (active) setError(loadError.message);
      } finally {
        if (active) setLoading(false);
      }
    }

    function handleConnect() {
      setConnected(true);
      // Also runs after a reconnect: rejoin and pick up missed messages.
      joinAndLoad();
    }

    function handleDisconnect() {
      setConnected(false);
    }

    function handleConnectError(connectError) {
      setConnected(false);
      setError(connectError.message || 'Chat connection failed.');
      setLoading(false);
    }

    function handleMessage(message) {
      if (message.roomType !== roomType || String(message.roomId) !== String(roomId)) return;
      setMessages((current) => mergeMessages(current, [message]));
    }

    socket.on('connect', handleConnect);
    socket.on('disconnect', handleDisconnect);
    socket.on('connect_error', handleConnectError);
    socket.on('chat:message', handleMessage);

    function handleDeleted({ _id }) {
      setMessages((current) => current.filter((message) => String(message._id) !== String(_id)));
    }
    socket.on('chat:deleted', handleDeleted);

    if (socket.connected) handleConnect();

    return () => {
      active = false;
      socket.off('connect', handleConnect);
      socket.off('disconnect', handleDisconnect);
      socket.off('connect_error', handleConnectError);
      socket.off('chat:message', handleMessage);
      socket.off('chat:deleted', handleDeleted);
      leaveChatRoom(roomType, roomId);
    };
  }, [roomType, roomId, loadLatest]);

  // While the panel is open its room counts as read.
  useEffect(() => {
    setRoomActive(roomType, roomId, true);
    return () => {
      setRoomActive(roomType, roomId, false);
      markRoomRead(roomType, roomId);
    };
  }, [roomType, roomId]);

  useEffect(() => {
    if (messages.length) markRoomRead(roomType, roomId);
  }, [messages.length, roomType, roomId]);

  // Keep the view pinned to the newest message unless the user scrolled up.
  useEffect(() => {
    const list = listRef.current;
    if (list && stickToBottomRef.current) list.scrollTop = list.scrollHeight;
  }, [messages]);

  function handleScroll() {
    const list = listRef.current;
    if (!list) return;
    stickToBottomRef.current = list.scrollHeight - list.scrollTop - list.clientHeight < 60;
  }

  async function loadOlder() {
    if (!messages.length || loadingOlder) return;
    const list = listRef.current;
    const previousHeight = list?.scrollHeight || 0;

    setLoadingOlder(true);
    stickToBottomRef.current = false;
    try {
      const data = await fetchChatMessages(roomType, roomId, messages[0]._id);
      setMessages((current) => mergeMessages(current, data.messages || []));
      setHasMore(Boolean(data.hasMore));
      requestAnimationFrame(() => {
        if (list) list.scrollTop = list.scrollHeight - previousHeight;
      });
    } catch (loadError) {
      setError(loadError.message);
    } finally {
      setLoadingOlder(false);
    }
  }

  async function handleSend(event) {
    event.preventDefault();
    const trimmed = text.trim();
    if (!trimmed || sending) return;

    setSending(true);
    stickToBottomRef.current = true;
    const result = await sendChatMessage(roomType, roomId, trimmed);
    setSending(false);

    if (result.ok) {
      setText('');
      setError('');
      if (result.message) setMessages((current) => mergeMessages(current, [result.message]));
    } else {
      setError(result.message || 'Message could not be sent.');
    }
  }

  if (!loggedIn) {
    return <p className="border-t border-white/[0.1] px-4 py-3 text-xs text-red-400">Please log in again to use chat.</p>;
  }

  return (
    <div className="border-t border-white/[0.1]">
      <div className="flex items-center gap-2 px-4 py-2 text-[11px] text-gray-400">
        <span className={`h-2 w-2 rounded-full ${connected ? 'bg-green-400' : 'bg-yellow-400'}`} />
        {connected ? 'Live' : 'Connecting... (the server may take a moment to wake up)'}
      </div>

      <div
        ref={listRef}
        onScroll={handleScroll}
        className="h-72 space-y-3 overflow-y-auto px-4 pb-3"
      >
        {hasMore && (
          <div className="text-center">
            <button
              type="button"
              onClick={loadOlder}
              disabled={loadingOlder}
              className="rounded-full bg-white/[0.07] px-3 py-1 text-xs text-gray-300 hover:bg-white/[0.12] disabled:opacity-50"
            >
              {loadingOlder ? 'Loading...' : 'Load older messages'}
            </button>
          </div>
        )}

        {loading ? (
          <div className="flex h-full items-center justify-center text-gray-400">
            <Loader2 size={20} className="animate-spin" />
          </div>
        ) : visibleMessages.length === 0 ? (
          <p className="pt-10 text-center text-xs text-gray-400">No messages yet. Say hi!</p>
        ) : (
          visibleMessages.map((message) => {
            const mine = String(message.sender?._id) === myId;
            return (
              <div key={message._id} className={`group relative flex items-end gap-2 ${mine ? 'flex-row-reverse' : ''}`}>
                {!mine && <Avatar src={message.sender?.avatarUrl} name={message.sender?.username} size={28} />}
                <div className={`max-w-[78%] rounded-2xl px-3 py-2 text-sm ${mine ? 'rounded-br-sm bg-purple-600 text-white' : 'rounded-bl-sm bg-[#170a31]/90 text-gray-100'}`}>
                  {!mine && <p className="mb-0.5 text-[11px] font-bold text-purple-300">{message.sender?.username}</p>}
                  <p className="whitespace-pre-wrap break-words">{message.text}</p>
                  <p className={`mt-1 text-right text-[10px] ${mine ? 'text-purple-200' : 'text-gray-500'}`}>{formatTime(message.createdAt)}</p>
                </div>
                {!mine && (
                  <div className="relative self-center">
                    <button
                      type="button"
                      aria-label="Message options"
                      onClick={() => setMenuFor(menuFor === message._id ? null : message._id)}
                      className="rounded-md p-1 text-gray-500 opacity-60 hover:bg-white/10 hover:text-white group-hover:opacity-100"
                    >
                      <MoreVertical size={14} />
                    </button>
                    {menuFor === message._id && (
                      <div className="absolute left-0 top-full z-20 mt-1 w-40 overflow-hidden rounded-xl border border-white/15 bg-[#170a31] text-xs shadow-xl">
                        <button type="button" onClick={() => { setMenuFor(null); setReporting(message); }} className="flex w-full items-center gap-2 px-3 py-2 text-left text-gray-200 hover:bg-white/10">
                          <Flag size={13} className="text-red-400" /> Report message
                        </button>
                        <button type="button" onClick={() => handleBlock(message.sender)} className="flex w-full items-center gap-2 px-3 py-2 text-left text-gray-200 hover:bg-white/10">
                          <Ban size={13} className="text-orange-400" /> Block {message.sender?.username}
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {error && <p className="px-4 pb-2 text-xs text-red-400">{error}</p>}

      {reporting && (
        <ReportDialog
          targetType="MESSAGE"
          targetId={reporting._id}
          label={`Message from ${reporting.sender?.username}: "${reporting.text.slice(0, 80)}"`}
          onClose={() => setReporting(null)}
        />
      )}

      <form onSubmit={handleSend} className="flex items-center gap-2 border-t border-white/[0.1] p-3">
        <input
          value={text}
          onChange={(event) => setText(event.target.value)}
          maxLength={MAX_LENGTH}
          placeholder="Type a message..."
          className="min-w-0 flex-1 rounded-xl border border-white/[0.16] bg-[#170a31]/80 px-3 py-2.5 text-sm text-white placeholder:text-gray-500 focus:border-purple-400 focus:outline-none"
        />
        <button
          type="submit"
          disabled={sending || !text.trim() || !connected}
          className="inline-flex items-center gap-1.5 rounded-xl bg-purple-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-purple-500 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {sending ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}
          Send
        </button>
      </form>
    </div>
  );
}

export default ChatPanel;

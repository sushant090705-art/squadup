import {
  LayoutDashboard,
  Users,
  UserRoundSearch,
  Trophy,
  Medal,
  ShieldCheck,
  Shield,
  UserCircle,
  Search,
  ArrowRight,
  CalendarDays,
  MapPin,
  Clock,
  Crown,
  Gamepad2,
  Swords,
  Target,
  CheckCircle2,
  Menu,
  X,
  LogOut,
  RefreshCw,
  Crosshair,
} from 'lucide-react';

import FindSquads from '../components/squads/FindSquads';
import MySquad from '../components/squads/MySquad';
import MyRegistrations from '../components/scrims/MyRegistrations';
import ScrimResults from '../components/scrims/ScrimResults';
import ScrimMatchControl from '../components/scrims/ScrimMatchControl';
import ChatPanel from '../components/chat/ChatPanel';
import ThemeToggle from '../components/ThemeToggle';
import NotificationBell from '../components/NotificationBell';
import Rankings from '../components/stats/Rankings';
import PlayTogether from '../components/play/PlayTogether';
import InstallAppButton from '../components/InstallAppButton';
import ShareButtons from '../components/ShareButtons';
import ProfileMenu from '../components/ProfileMenu';
import { getCurrentUser } from '../services/authService';
import { updateStoredUser } from '../services/uploadService';
import { disconnectChatSocket } from '../services/chatService';
import { startUnreadTracking, stopUnreadTracking, useUnreadTotal } from '../services/chatUnread';
import { disablePush } from '../services/notificationService';
import Operator from '../components/art/Operator';
import Avatar from '../components/media/Avatar';
import {
  getScrims,
  createScrim,
  registerForScrim,
  updateScrim,
  deleteScrim,
  updateScrimStatus,
  getScrimRegistrations,
  cancelScrimRegistration,
  reviewScrimRegistration,
  getMyRegistrations,
  getScrimById,
} from '../services/scrimServices';

import { useState, useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api';

const roleOptions = [
  'Assaulter',
  'Support',
  'Sniper',
  'IGL',
  'Fragger',
];

const gameOptions = [
  { label: 'All Games', value: '' },
  { label: 'BGMI', value: 'BGMI' },
  { label: 'Free Fire', value: 'FREE_FIRE' },
  { label: 'COD Mobile', value: 'COD_MOBILE' },
];

const modeOptions = [
  { label: 'All Modes', value: '' },
  { label: 'Solo', value: 'Solo' },
  { label: 'Duo', value: 'Duo' },
  { label: 'Squad', value: 'Squad' },
];

// UI-only lookups (accent colour / illustration per game and role)
const GAME_COLORS = {
  BGMI: '#FF4D94',
  FREE_FIRE: '#FF7A2F',
  COD_MOBILE: '#3FD8FF',
};

const GAME_LABELS = {
  BGMI: 'BGMI',
  FREE_FIRE: 'Free Fire',
  COD_MOBILE: 'COD Mobile',
};

const ROLE_VARIANT = {
  Assaulter: 1,
  Support: 3,
  Sniper: 2,
  IGL: 1,
  Fragger: 2,
};

function getStoredAvatarUrl() {
  try {
    return JSON.parse(localStorage.getItem('squadup_user') || '{}').avatarUrl || null;
  } catch {
    return null;
  }
}

function getStoredUserName() {
  try {
    const me = JSON.parse(localStorage.getItem('squadup_user') || '{}');
    return me.username || me.name || 'Player';
  } catch {
    return 'Player';
  }
}

function Dashboard() {
  const navigate = useNavigate();

  // Coming back (e.g. from /profile) restores the tab saved in history.
  const [activeTab, setActiveTab] = useState(() => window.history.state?.suTab || 'Dashboard');
  // TDM/WOW lobby opened from a shared link.
  const [focusLobbyId, setFocusLobbyId] = useState(null);
  const [mobileMenu, setMobileMenu] = useState(false);
  const [search, setSearch] = useState('');

  const [scrims, setScrims] = useState([]);
  const [loadingScrims, setLoadingScrims] = useState(false);
  const [scrimsError, setScrimsError] = useState('');
  const [scrimRefresh, setScrimRefresh] = useState(0);
  const [creatingScrim, setCreatingScrim] = useState(false);
  const [createScrimError, setCreateScrimError] = useState('');
  const [createScrimSuccess, setCreateScrimSuccess] = useState('');
  const [selectedScrim, setSelectedScrim] = useState(null);
  const [scrimJoinBusy, setScrimJoinBusy] = useState(false);
  const [scrimJoinError, setScrimJoinError] = useState('');
  const [scrimJoinSuccess, setScrimJoinSuccess] = useState('');
  const [scrimPartnerId, setScrimPartnerId] = useState('');
  const [scrimSquads, setScrimSquads] = useState([]);
  const [selectedScrimSquadId, setSelectedScrimSquadId] = useState('');
  const [scrimJoinOptionsLoading, setScrimJoinOptionsLoading] = useState(false);
  const [scrimFilter, setScrimFilter] = useState('ALL');
  const [notifCount, setNotifCount] = useState(0);
  const [scrimRegistrations, setScrimRegistrations] = useState([]);
  const [scrimIsHost, setScrimIsHost] = useState(false);
  const [hostBusy, setHostBusy] = useState(false);
  const [showEditScrim, setShowEditScrim] = useState(false);
  const [editingScrim, setEditingScrim] = useState(false);
  const [editScrimError, setEditScrimError] = useState('');
  const [editScrimSuccess, setEditScrimSuccess] = useState('');
  const [editScrimForm, setEditScrimForm] = useState({ title: '', description: '', map: '', region: '', startsAt: '', registrationOpensAt: '', registrationClosesAt: '', matchCount: 1 });

  const [players, setPlayers] = useState([]);
  // Teammate choices for a Duo scrim (kept apart from the Find Players list).
  const [duoCandidates, setDuoCandidates] = useState([]);
  const [loadingPlayers, setLoadingPlayers] = useState(false);
  const [playersError, setPlayersError] = useState('');

  const [squadList, setSquadList] = useState([]);
  const [loadingSquads, setLoadingSquads] = useState(false);
  const [squadsError, setSquadsError] = useState('');
  const [totalSquads, setTotalSquads] = useState(0);
  const [squadRefresh, setSquadRefresh] = useState(0);
  const [squadGameFilter, setSquadGameFilter] = useState('');
  const [squadRegionFilter, setSquadRegionFilter] = useState('');
  const [squadStatusFilter, setSquadStatusFilter] = useState('OPEN');
  const [squadPage, setSquadPage] = useState(1);
  const [squadPagination, setSquadPagination] = useState({ totalPages: 1, currentPage: 1 });
  const [expandedSquadId, setExpandedSquadId] = useState(null);
  const [joiningSquadId, setJoiningSquadId] = useState(null);
  const [joinRequestFeedback, setJoinRequestFeedback] = useState({});

  const [selectedGame, setSelectedGame] = useState('');
  const [selectedRole, setSelectedRole] = useState('');
  const [selectedRegion, setSelectedRegion] = useState('');
  const [selectedMode, setSelectedMode] = useState('');

  const [selectedPlayer, setSelectedPlayer] = useState(null);

  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({
    totalPlayers: 0,
    totalPages: 1,
    currentPage: 1,
  });

  async function handleLogout() {
    // Turn off this device's phone notifications first (needs the token),
    // so the next person signing in here doesn't get this player's alerts.
    if ('serviceWorker' in navigator) {
      await Promise.race([
        disablePush().catch(() => {}),
        new Promise((resolve) => setTimeout(resolve, 2500)),
      ]);
    }
    stopUnreadTracking();
    disconnectChatSocket();
    localStorage.removeItem('squadup_token');
    localStorage.removeItem('squadup_user');
    localStorage.removeItem('squadup_seen_regs');
    navigate('/login', { replace: true });
  }

  const navigation = [
    { name: 'Dashboard', icon: LayoutDashboard },
    { name: 'Find Players', icon: UserRoundSearch },
    { name: 'Find Squads', icon: Users },
    { name: 'Scrims', icon: Trophy },
    { name: 'TDM & WOW', icon: Crosshair },
    { name: 'Rankings', icon: Medal },
    { name: 'My Registrations', icon: CheckCircle2 },
    { name: 'My Squad', icon: Shield },
    { name: 'Profile', icon: UserCircle },
  ];

  // Fetch real player profiles from MongoDB
  useEffect(() => {
    const fetchPlayers = async () => {
      try {
        setLoadingPlayers(true);
        setPlayersError('');

        const params = new URLSearchParams();

        if (search.trim()) params.set('search', search.trim());
        if (selectedGame) params.set('game', selectedGame);
        if (selectedRole) params.set('role', selectedRole);
        if (selectedRegion.trim()) params.set('region', selectedRegion.trim());
        if (selectedMode) params.set('preferredMode', selectedMode);

        params.set('page', String(page));
        params.set('limit', '12');

        const response = await fetch(
          `${API_BASE_URL}/player-profile?${params.toString()}`
        );

        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.message || 'Unable to fetch players.');
        }

        setPlayers(data.players || []);

        setPagination(
          data.pagination || {
            totalPlayers: 0,
            totalPages: 1,
            currentPage: 1,
          }
        );
      } catch (error) {
        console.error('Player fetch error:', error);
        setPlayersError(error.message || 'Something went wrong.');
        setPlayers([]);
      } finally {
        setLoadingPlayers(false);
      }
    };

    const timeout = setTimeout(fetchPlayers, 300);

    return () => clearTimeout(timeout);
  }, [search, selectedGame, selectedRole, selectedRegion, selectedMode, page]);

  async function handleCreateScrim(scrimData) {
    const token = localStorage.getItem('squadup_token');

    if (!token) {
      throw new Error('Your session has expired. Please log in again.');
    }

    setCreatingScrim(true);
    setCreateScrimError('');
    setCreateScrimSuccess('');

    try {
      const response = await createScrim(scrimData, token);
      setCreateScrimSuccess(response.message || 'Scrim published successfully.');
      setScrimRefresh((current) => current + 1);
      return response;
    } catch (error) {
      setCreateScrimError(error.message || 'Unable to publish scrim.');
      throw error;
    } finally {
      setCreatingScrim(false);
    }
  }

  function openScrimDetails(scrim) {
    setSelectedScrim(scrim);
    setScrimJoinError('');
    setScrimJoinSuccess('');
    setScrimPartnerId('');
    setSelectedScrimSquadId('');
    setScrimRegistrations([]);
    setScrimIsHost(false);
    loadScrimRegistrations(scrim._id);
  }

  async function openScrimById(scrimId) {
    try {
      const data = await getScrimById(scrimId);
      const scrim = data.scrim || data.data?.scrim || data.data;
      if (scrim?._id) openScrimDetails(scrim);
    } catch {
      // The scrim may have been deleted; just stay on the tab.
    }
  }

  // Where a notification (bell, toast or phone push) should take the user.
  function openNotificationLink(link = {}) {
    if (link.path) {
      navigate(link.path);
      return;
    }
    if (link.tab === 'Leaderboard' && link.scrimId) {
      navigate(`/scrims/${link.scrimId}/leaderboard`);
      return;
    }
    if (link.tab) changeTab(link.tab);
    if (link.scrimId) openScrimById(link.scrimId);
    if (link.lobbyId) setFocusLobbyId(link.lobbyId);
  }

  const squadChatUnread = useUnreadTotal('SQUAD');
  const scrimChatUnread = useUnreadTotal('SCRIM');

  useEffect(() => {
    startUnreadTracking();
  }, []);

  // Refresh the cached user (admin flag) and sign out banned accounts.
  const [isAdmin, setIsAdmin] = useState(() => {
    try {
      return Boolean(JSON.parse(localStorage.getItem('squadup_user') || '{}').isAdmin);
    } catch {
      return false;
    }
  });

  useEffect(() => {
    const token = localStorage.getItem('squadup_token');
    if (!token) return;
    getCurrentUser(token)
      .then((data) => {
        if (!data?.user) return;
        updateStoredUser({ isAdmin: Boolean(data.user.isAdmin) });
        setIsAdmin(Boolean(data.user.isAdmin));
      })
      .catch((error) => {
        if (/banned/i.test(error.message || '')) {
          window.alert(error.message);
          handleLogout();
        } else if (/invalid or expired token|account not found/i.test(error.message || '')) {
          // The saved login ran out (tokens last 7 days): sign in again.
          handleLogout();
        }
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Phone push notifications open /dashboard?tab=...&scrim=...
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const tab = params.get('tab');
    const scrimId = params.get('scrim');
    const lobbyId = params.get('lobby');
    if (!tab && !scrimId) return;
    window.history.replaceState(null, '', '/dashboard');
    openNotificationLink({ tab, scrimId, lobbyId });
    // Runs once on load; the link handler only reads current state.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function toLocalDateTimeInput(value) {
    if (!value) return '';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return '';
    const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
    return local.toISOString().slice(0, 16);
  }

  function openEditScrim() {
    if (!selectedScrim) return;
    setEditScrimError('');
    setEditScrimSuccess('');
    setEditScrimForm({
      title: selectedScrim.title || '',
      description: selectedScrim.description || '',
      map: selectedScrim.map || '',
      region: selectedScrim.region || '',
      startsAt: toLocalDateTimeInput(selectedScrim.startsAt),
      registrationOpensAt: toLocalDateTimeInput(selectedScrim.registrationOpensAt),
      registrationClosesAt: toLocalDateTimeInput(selectedScrim.registrationClosesAt),
      matchCount: selectedScrim.matchCount || 1,
    });
    setShowEditScrim(true);
  }

  async function handleUpdateScrim(event) {
    event.preventDefault();
    if (!selectedScrim?._id) return;
    const token = localStorage.getItem('squadup_token');
    if (!token) { setEditScrimError('Your session has expired. Please log in again.'); return; }
    const opensAt = new Date(editScrimForm.registrationOpensAt);
    const closesAt = new Date(editScrimForm.registrationClosesAt);
    const startsAt = new Date(editScrimForm.startsAt);
    if (!(opensAt < closesAt && closesAt < startsAt)) {
      setEditScrimError('Date order must be: registration opens, registration closes, then scrim starts.');
      return;
    }
    try {
      setEditingScrim(true);
      setEditScrimError('');
      setEditScrimSuccess('');
      const payload = { title: editScrimForm.title, description: editScrimForm.description, map: editScrimForm.map, region: editScrimForm.region, startsAt: startsAt.toISOString(), registrationOpensAt: opensAt.toISOString(), registrationClosesAt: closesAt.toISOString(), matchCount: Number(editScrimForm.matchCount) || 1 };
      const response = await updateScrim(selectedScrim._id, payload, token);
      const updated = response.scrim || response.data?.scrim || response.data || { ...selectedScrim, ...payload };
      setSelectedScrim(updated);
      setScrims((current) => current.map((item) => item._id === selectedScrim._id ? { ...item, ...updated } : item));
      setEditScrimSuccess(response.message || 'Scrim updated successfully.');
      setShowEditScrim(false);
      setScrimRefresh((current) => current + 1);
    } catch (error) {
      setEditScrimError(error.message || 'Unable to update scrim.');
    } finally {
      setEditingScrim(false);
    }
  }

  // Notification badge: pending requests on my scrims + status changes on my registrations.
  async function refreshNotifications() {
    const token = localStorage.getItem('squadup_token');
    if (!token) return;

    try {
      const data = await getMyRegistrations(token);
      const keys = (data.registrations || []).map((reg) => `${reg._id}:${reg.status}`);

      let seen = null;
      try { seen = JSON.parse(localStorage.getItem('squadup_seen_regs')); } catch { seen = null; }

      if (!Array.isArray(seen)) {
        // First run: treat everything that exists now as already seen.
        localStorage.setItem('squadup_seen_regs', JSON.stringify(keys));
        seen = keys;
      }

      const changed = keys.filter((key) => !seen.includes(key) && !key.endsWith(':PENDING')).length;
      const hostPending = (data.hostPending || []).reduce((total, item) => total + item.count, 0);
      setNotifCount(changed + hostPending);
    } catch {
      // Notifications are best-effort; ignore network errors.
    }
  }

  // Called when the My Registrations tab has loaded: mark statuses as seen.
  function handleRegsLoaded(data) {
    const keys = (data.registrations || []).map((reg) => `${reg._id}:${reg.status}`);
    localStorage.setItem('squadup_seen_regs', JSON.stringify(keys));
    const hostPending = (data.hostPending || []).reduce((total, item) => total + item.count, 0);
    setNotifCount(hostPending);
  }

  function getCurrentUserId() {
    try {
      const me = JSON.parse(localStorage.getItem('squadup_user') || '{}');
      return me._id || me.id || null;
    } catch {
      return null;
    }
  }

  async function loadScrimRegistrations(scrimId) {
    const token = localStorage.getItem('squadup_token');
    if (!token || !scrimId) return;
    try {
      const data = await getScrimRegistrations(scrimId, token);
      setScrimRegistrations(data.registrations || []);
      setScrimIsHost(Boolean(data.isHost));
    } catch {
      setScrimRegistrations([]);
      setScrimIsHost(false);
    }
  }

  async function handleDeleteScrim() {
    if (!selectedScrim?._id) return;
    const ok = window.confirm(`Delete "${selectedScrim.title}"? All registrations will be removed too. This cannot be undone.`);
    if (!ok) return;
    const token = localStorage.getItem('squadup_token');
    if (!token) { setScrimJoinError('Your session has expired. Please log in again.'); return; }
    try {
      setHostBusy(true);
      setScrimJoinError('');
      await deleteScrim(selectedScrim._id, token);
      setScrims((current) => current.filter((item) => item._id !== selectedScrim._id));
      setSelectedScrim(null);
      setScrimRefresh((value) => value + 1);
    } catch (error) {
      setScrimJoinError(error.message || 'Unable to delete scrim.');
    } finally {
      setHostBusy(false);
    }
  }

  async function handleScrimStatus(status) {
    if (!selectedScrim?._id) return;
    const label = status === 'CANCELLED' ? 'cancel' : 'complete';
    if (!window.confirm(`Mark this scrim as ${label}d?`)) return;
    const token = localStorage.getItem('squadup_token');
    if (!token) { setScrimJoinError('Your session has expired. Please log in again.'); return; }
    try {
      setHostBusy(true);
      setScrimJoinError('');
      const response = await updateScrimStatus(selectedScrim._id, status, token);
      if (response.scrim) setSelectedScrim((current) => ({ ...current, status: response.scrim.status }));
      setScrimJoinSuccess(response.message || 'Scrim updated.');
      setScrimRefresh((value) => value + 1);
    } catch (error) {
      setScrimJoinError(error.message || 'Unable to update scrim status.');
    } finally {
      setHostBusy(false);
    }
  }

  async function handleReviewRegistration(registrationId, action) {
    if (!selectedScrim?._id) return;
    if (action === 'REJECT' && !window.confirm('Reject this registration?')) return;
    const token = localStorage.getItem('squadup_token');
    if (!token) { setScrimJoinError('Your session has expired. Please log in again.'); return; }
    try {
      setHostBusy(true);
      setScrimJoinError('');
      const response = await reviewScrimRegistration(selectedScrim._id, registrationId, action, token);
      setScrimJoinSuccess(response.message || 'Registration updated.');
      await loadScrimRegistrations(selectedScrim._id);
      setScrimRefresh((value) => value + 1);
    } catch (error) {
      setScrimJoinError(error.message || 'Unable to update registration.');
    } finally {
      setHostBusy(false);
    }
  }

  async function handleCancelMyRegistration(registrationId) {
    if (!selectedScrim?._id) return;
    if (!window.confirm('Cancel this registration?')) return;
    const token = localStorage.getItem('squadup_token');
    if (!token) { setScrimJoinError('Your session has expired. Please log in again.'); return; }
    try {
      setHostBusy(true);
      setScrimJoinError('');
      const response = await cancelScrimRegistration(selectedScrim._id, registrationId, token);
      setScrimJoinSuccess(response.message || 'Registration cancelled.');
      await loadScrimRegistrations(selectedScrim._id);
      setScrimRefresh((value) => value + 1);
    } catch (error) {
      setScrimJoinError(error.message || 'Unable to cancel registration.');
    } finally {
      setHostBusy(false);
    }
  }

  async function handleJoinScrim() {
    if (!selectedScrim?._id) return;
    const token = localStorage.getItem('squadup_token');
    if (!token) {
      setScrimJoinError('Your session has expired. Please log in again.');
      return;
    }

    let payload = {};
    if (selectedScrim.mode === 'DUO') {
      let currentUser = {};
      try { currentUser = JSON.parse(localStorage.getItem('squadup_user') || '{}'); } catch { currentUser = {}; }
      const currentUserId = currentUser._id || currentUser.id;
      if (!currentUserId || !scrimPartnerId) {
        setScrimJoinError('Select a teammate before registering for this Duo scrim.');
        return;
      }
      payload = { entryType: 'DUO', playerIds: [currentUserId, scrimPartnerId] };
    } else if (selectedScrim.mode === 'SQUAD') {
      if (!selectedScrimSquadId) {
        setScrimJoinError('Select one of your eligible squads first.');
        return;
      }
      payload = { entryType: 'SQUAD', squadId: selectedScrimSquadId };
    }

    try {
      setScrimJoinBusy(true);
      setScrimJoinError('');
      setScrimJoinSuccess('');
      const result = await registerForScrim(selectedScrim._id, payload, token);
      setScrimJoinSuccess(result.message || `Registration ${result.registration?.status?.toLowerCase() || 'submitted'} successfully.`);
      await loadScrimRegistrations(selectedScrim._id);
      setScrimRefresh((value) => value + 1);
    } catch (error) {
      setScrimJoinError(error.message || 'Unable to register for this scrim.');
    } finally {
      setScrimJoinBusy(false);
    }
  }

  // Load Duo teammate profiles or owned squads when a scrim detail is opened.
  useEffect(() => {
    if (!selectedScrim) return;
    let active = true;
    const loadJoinOptions = async () => {
      if (selectedScrim.mode !== 'DUO' && selectedScrim.mode !== 'SQUAD') return;
      try {
        setScrimJoinOptionsLoading(true);
        const token = localStorage.getItem('squadup_token');
        if (selectedScrim.mode === 'DUO') {
          const response = await fetch(`${API_BASE_URL}/player-profile?game=${encodeURIComponent(selectedScrim.game)}&page=1&limit=100`);
          const data = await response.json();
          if (!response.ok) throw new Error(data.message || 'Unable to load teammate profiles.');
          if (active) setDuoCandidates(data.players || []);
        } else {
          const response = await fetch(`${API_BASE_URL}/squads/my-squads`, {
            headers: token ? { Authorization: `Bearer ${token}` } : {},
          });
          const data = await response.json();
          if (!response.ok) throw new Error(data.message || 'Unable to load your squads.');
          if (active) setScrimSquads(data.squads || []);
        }
      } catch (error) {
        if (active) setScrimJoinError(error.message || 'Unable to load registration options.');
      } finally {
        if (active) setScrimJoinOptionsLoading(false);
      }
    };
    loadJoinOptions();
    return () => { active = false; };
  }, [selectedScrim]);

  // Poll for notifications every minute and after any scrim action.
  useEffect(() => {
    refreshNotifications();
    const interval = setInterval(refreshNotifications, 60000);
    return () => clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scrimRefresh]);

  // Fetch real scrims from MongoDB
  useEffect(() => {
    let isMounted = true;

    const fetchScrims = async () => {
      try {
        setLoadingScrims(true);
        setScrimsError('');

        const filters = { page: 1, limit: 20 };
        if (scrimFilter === 'MINE') {
          const myId = getCurrentUserId();
          if (myId) filters.createdBy = myId;
        }
        const data = await getScrims(filters);
        const scrimList = Array.isArray(data.scrims) ? data.scrims : [];

        if (isMounted) {
          setScrims(scrimList);
          setSelectedScrim((current) => {
            if (!current) return current;
            const fresh = scrimList.find((item) => item._id === current._id);
            return fresh ? { ...current, ...fresh } : current;
          });
        }
      } catch (error) {
        console.error('Scrim fetch error:', error);
        if (isMounted) {
          setScrimsError(error.message || 'Unable to load scrims.');
          setScrims([]);
        }
      } finally {
        if (isMounted) setLoadingScrims(false);
      }
    };

    fetchScrims();

    return () => {
      isMounted = false;
    };
  }, [scrimRefresh, scrimFilter]);

  // Fetch real squads from MongoDB for the dashboard discovery section
  useEffect(() => {
    if (activeTab !== 'Dashboard') return;

    const fetchSquads = async () => {
      try {
        setLoadingSquads(true);
        setSquadsError('');

        const params = new URLSearchParams();
        params.set('status', 'OPEN');
        params.set('page', '1');
        params.set('limit', '4');

        if (search.trim()) {
          params.set('search', search.trim());
        }

        const response = await fetch(
          `${API_BASE_URL}/squads?${params.toString()}`
        );
        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.message || 'Unable to fetch squads.');
        }

        setSquadList(data.squads || []);
        setTotalSquads(data.pagination?.totalSquads ?? (data.squads || []).length);
      } catch (error) {
        console.error('Squad fetch error:', error);
        setSquadsError(error.message || 'Something went wrong while loading squads.');
        setSquadList([]);
        setTotalSquads(0);
      } finally {
        setLoadingSquads(false);
      }
    };

    const timeout = setTimeout(fetchSquads, 300);
    return () => clearTimeout(timeout);
  }, [activeTab, search, squadRefresh]);

  // Fetch paginated squads for the Find Squads discovery page
  useEffect(() => {
    if (activeTab !== 'Find Squads') return;

    const fetchFindSquads = async () => {
      try {
        setLoadingSquads(true);
        setSquadsError('');

        const params = new URLSearchParams();
        if (search.trim()) params.set('search', search.trim());
        if (squadGameFilter) params.set('game', squadGameFilter);
        if (squadRegionFilter.trim()) params.set('region', squadRegionFilter.trim());
        if (squadStatusFilter) params.set('status', squadStatusFilter);
        params.set('page', String(squadPage));
        params.set('limit', '9');

        const response = await fetch(`${API_BASE_URL}/squads?${params.toString()}`);
        const data = await response.json();
        if (!response.ok) throw new Error(data.message || 'Unable to fetch squads.');

        setSquadList(data.squads || []);
        setTotalSquads(data.pagination?.totalSquads ?? (data.squads || []).length);
        setSquadPagination(data.pagination || { totalPages: 1, currentPage: 1 });
      } catch (error) {
        console.error('Find Squads fetch error:', error);
        setSquadsError(error.message || 'Something went wrong while loading squads.');
        setSquadList([]);
        setTotalSquads(0);
      } finally {
        setLoadingSquads(false);
      }
    };

    const timeout = setTimeout(fetchFindSquads, 250);
    return () => clearTimeout(timeout);
  }, [activeTab, search, squadGameFilter, squadRegionFilter, squadStatusFilter, squadPage, squadRefresh]);

  function resetSquadFilters() {
    setSearch('');
    setSquadGameFilter('');
    setSquadRegionFilter('');
    setSquadStatusFilter('OPEN');
    setSquadPage(1);
    setExpandedSquadId(null);
  }

  async function handleJoinSquad(squadId) {
    const token = localStorage.getItem('squadup_token');

    if (!token) {
      setJoinRequestFeedback((previous) => ({
        ...previous,
        [squadId]: { type: 'error', message: 'Please log in again to send a join request.' },
      }));
      return;
    }

    try {
      setJoiningSquadId(squadId);
      setJoinRequestFeedback((previous) => ({ ...previous, [squadId]: null }));

      const response = await fetch(`${API_BASE_URL}/squads/${squadId}/join-requests`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ message: '' }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || 'Unable to send join request.');
      }

      setJoinRequestFeedback((previous) => ({
        ...previous,
        [squadId]: { type: 'success', message: data.message || 'Join request sent successfully.' },
      }));
    } catch (error) {
      setJoinRequestFeedback((previous) => ({
        ...previous,
        [squadId]: { type: 'error', message: error.message || 'Unable to send join request.' },
      }));
    } finally {
      setJoiningSquadId(null);
    }
  }

  function resetFilters() {
    setSearch('');
    setSelectedGame('');
    setSelectedRole('');
    setSelectedRegion('');
    setSelectedMode('');
    setPage(1);
  }

  function changeTab(tab) {
    setMobileMenu(false);

    if (tab === 'Profile') {
      navigate('/profile');
      return;
    }

    // Each tab gets a history entry so the phone's back button returns to
    // the previous tab instead of closing the app.
    if (tab !== activeTab) {
      const entry = { ...window.history.state, suTab: tab };
      delete entry.suOverlay;
      if (overlayEntryRef.current) {
        // The menu's entry is reused for the new tab.
        overlayEntryRef.current = false;
        window.history.replaceState(entry, '');
      } else {
        window.history.pushState(entry, '');
      }
    }

    setActiveTab(tab);
  }

  // Popups and the mobile menu also get one history entry, so back closes
  // them first. Closing them with a button removes that entry again.
  const overlayEntryRef = useRef(false);
  const overlayOpen = Boolean(selectedScrim || selectedPlayer || showEditScrim || mobileMenu);

  useEffect(() => {
    if (overlayOpen && !overlayEntryRef.current) {
      window.history.pushState({ ...window.history.state, suOverlay: true }, '');
      overlayEntryRef.current = true;
    } else if (!overlayOpen && overlayEntryRef.current) {
      overlayEntryRef.current = false;
      window.history.back();
    }
  }, [overlayOpen]);

  function handleBack(state) {
    if (overlayEntryRef.current) {
      overlayEntryRef.current = false;
      const layers = [showEditScrim, selectedPlayer, selectedScrim, mobileMenu].filter(Boolean).length;
      // Close only the top-most layer.
      if (showEditScrim) setShowEditScrim(false);
      else if (selectedPlayer) setSelectedPlayer(null);
      else if (selectedScrim) setSelectedScrim(null);
      else setMobileMenu(false);
      if (layers > 1) {
        window.history.pushState({ ...window.history.state, suOverlay: true }, '');
        overlayEntryRef.current = true;
      }
      return;
    }
    setActiveTab(state?.suTab || 'Dashboard');
  }

  const backHandlerRef = useRef(handleBack);
  useEffect(() => {
    backHandlerRef.current = handleBack;
  });

  useEffect(() => {
    function onPopState(event) {
      backHandlerRef.current(event.state);
    }
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const userName = getStoredUserName();
  const userAvatarUrl = getStoredAvatarUrl();

  return (
    <div className="min-h-screen text-white">

      {mobileMenu && (
        <div
          className="fixed inset-0 z-40 bg-[#0b0418]/80 backdrop-blur-sm lg:hidden"
          onClick={() => setMobileMenu(false)}
        />
      )}

      {/* SIDEBAR */}
      <aside
        className={`fixed left-0 top-0 z-50 flex h-dvh w-[260px] flex-col overflow-hidden border-r border-white/[0.14] bg-[#14072b]/95 backdrop-blur-xl transition-transform duration-300 ${
          mobileMenu ? 'translate-x-0' : '-translate-x-full'
        } lg:translate-x-0`}
      >
        <div className="flex h-[82px] shrink-0 items-center justify-between border-b border-white/[0.16] px-7">
          <div className="flex items-center gap-2">
            <div className="rounded-xl bg-gradient-to-br from-purple-500 to-violet-500 p-2.5 shadow-lg shadow-purple-500/40">
              <Gamepad2 size={23} />
            </div>
            <span className="font-display text-3xl font-extrabold tracking-wide">
              SQUAD<span className="text-purple-400">UP</span>
            </span>
          </div>

          <button
            className="rounded-lg p-1.5 text-gray-300 hover:bg-white/10 lg:hidden"
            onClick={() => setMobileMenu(false)}
            aria-label="Close menu"
          >
            <X size={22} />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
          <div className="px-4 py-7">
            <p className="mb-4 px-3 text-xs font-bold uppercase tracking-[2px] text-gray-400">
              Main Menu
            </p>

            <nav className="space-y-2">
              {navigation.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.name;

                return (
                  <button
                    key={item.name}
                    onClick={() => changeTab(item.name)}
                    className={`relative flex w-full items-center gap-3 rounded-xl px-4 py-3 text-[15px] font-semibold transition ${
                      active
                        ? 'bg-gradient-to-r from-purple-500/35 to-purple-500/5 text-white ring-1 ring-purple-400/40'
                        : 'text-gray-300 hover:bg-white/[0.07] hover:text-white'
                    }`}
                  >
                    {active && (
                      <span className="absolute -left-4 top-1/2 h-7 w-1 -translate-y-1/2 rounded-r-full bg-purple-400" />
                    )}
                    <Icon size={19} className={active ? 'text-purple-300' : ''} />
                    {item.name}
                    {item.name === 'My Registrations' && notifCount > 0 && (
                      <span className="ml-auto flex h-5 min-w-5 items-center justify-center rounded-full bg-purple-500 px-1.5 text-[11px] font-black text-white">
                        {notifCount > 9 ? '9+' : notifCount}
                      </span>
                    )}
                    {((item.name === 'My Squad' && squadChatUnread > 0) || (item.name === 'Scrims' && scrimChatUnread > 0)) && (
                      <span title="Unread chat messages" className="ml-auto flex h-5 min-w-5 items-center justify-center gap-0.5 rounded-full bg-cyan-500 px-1.5 text-[11px] font-black text-white">
                        {(() => { const n = item.name === 'My Squad' ? squadChatUnread : scrimChatUnread; return n > 9 ? '9+' : n; })()}
                      </span>
                    )}
                  </button>
                );
              })}
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => navigate('/admin')}
                  className="flex w-full items-center gap-3 rounded-xl px-4 py-3 text-left text-sm font-semibold text-amber-200 transition hover:bg-white/[0.06]"
                >
                  <ShieldCheck size={20} />
                  Admin panel
                </button>
              )}
            </nav>
          </div>

          <div className="game-photo photo-setup relative mx-5 mb-5 overflow-hidden rounded-2xl border border-purple-300/25 bg-gradient-to-br from-[#5A2A9A] to-[#1d0d40] p-5">
            <div
              className="pointer-events-none absolute -right-3 top-0 w-24"
              style={{
                WebkitMaskImage: 'radial-gradient(ellipse 70% 80% at 50% 40%, #000 40%, transparent 80%)',
                maskImage: 'radial-gradient(ellipse 70% 80% at 50% 40%, #000 40%, transparent 80%)',
              }}
            >
              <Operator color="#FF4D94" variant={1} height={96} align="min" backdrop={false} />
            </div>
            <div className="mb-3 inline-flex rounded-xl bg-purple-500/30 p-2 text-purple-100">
              <Crown size={22} />
            </div>

            <h3 className="text-2xl">Host a Scrim</h3>

            <p className="mt-2 text-sm leading-5 text-gray-300">
              Create and manage custom BGMI scrims for your community.
            </p>

            <button
              onClick={() => changeTab('Scrims')}
              className="mt-4 flex w-full items-center justify-center gap-2 rounded-lg bg-purple-500 py-2.5 text-xs font-bold text-white transition hover:bg-purple-400"
            >
              Create Scrim <ArrowRight size={14} />
            </button>
          </div>
        </div>

        <div className="shrink-0 border-t border-white/[0.14] bg-[#14072b] px-5 pb-4 pt-4">
          <button
            onClick={handleLogout}
            className="flex w-full items-center gap-3 rounded-xl border border-red-500/20 bg-red-500/10 px-4 py-3 text-sm font-semibold text-red-400 transition hover:bg-red-500/20"
          >
            <LogOut size={18} />
            Logout
          </button>

          <p className="mt-4 text-center text-[11px] font-semibold tracking-[1.5px] text-gray-500">
            SQUADUP ESPORTS PLATFORM
          </p>
        </div>
      </aside>

      {/* MAIN CONTENT */}
      <main className="min-h-screen lg:ml-[260px]">

        {/* TOPBAR */}
        <header className="sticky top-0 z-30 flex h-[82px] items-center justify-between border-b border-white/[0.14] bg-[#170a31]/75 px-5 backdrop-blur-xl md:px-8">
          <div className="flex min-w-0 items-center gap-4">
            <button
              className="rounded-lg p-1.5 text-gray-200 hover:bg-white/10 lg:hidden"
              onClick={() => setMobileMenu(true)}
              aria-label="Open menu"
            >
              <Menu size={24} />
            </button>

            <div className="min-w-0">
              <h1 className="truncate text-xl sm:text-2xl md:text-3xl">{activeTab}</h1>
              <p className="hidden text-sm text-gray-400 lg:block">
                Welcome to your competitive gaming hub.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 md:gap-5">
            <div className="relative hidden xl:block">
              <Search
                size={17}
                className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500"
              />
              <input
                value={search}
                onChange={(event) => {
                  setSearch(event.target.value);
                  setPage(1);
                }}
                placeholder="Search players, squads..."
                className="w-72 rounded-full border border-white/20 bg-white/[0.08] py-2.5 pl-11 pr-4 text-sm outline-none transition placeholder:text-gray-500 focus:border-purple-400 focus:ring-4 focus:ring-purple-500/20"
              />
            </div>

            <div className="hidden sm:block"><InstallAppButton /></div>

            <ThemeToggle />

            <NotificationBell onOpenLink={openNotificationLink} />

            <ProfileMenu
              name={userName}
              avatarUrl={userAvatarUrl}
              onProfile={() => navigate('/profile')}
              onLogout={handleLogout}
            />
          </div>
        </header>

        <div className="mx-auto max-w-[1600px] space-y-7 p-5 md:p-8">

          {/* MOBILE SEARCH */}
          <div className="relative md:hidden">
            <Search
              size={17}
              className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500"
            />
            <input
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
              placeholder="Search players, squads..."
              className="w-full rounded-xl border border-white/20 bg-white/[0.08] py-3 pl-11 pr-4 text-[15px] outline-none transition placeholder:text-gray-500 focus:border-purple-400 focus:ring-4 focus:ring-purple-500/20"
            />
          </div>

          <div key={activeTab} className="stagger space-y-7">
          {activeTab === 'Dashboard' && (
            <>
              {/* HERO */}
              <section className="game-photo photo-arena photo-wide relative overflow-hidden rounded-[28px] border border-white/[0.16] bg-gradient-to-br from-[#5A2A9A] via-[#2A1650] to-[#1A0C38] p-6 sm:p-8 md:min-h-[360px] md:p-10 lg:p-12">
                <div className="anim-drift absolute -left-20 -top-32 h-96 w-96 rounded-full bg-purple-500/40 blur-[100px]" />
                <div className="anim-drift absolute -bottom-24 right-0 h-80 w-80 rounded-full bg-cyan-400/25 blur-[100px]" style={{ animationDelay: '-6s' }} />

                {/* squad art (tablet / desktop) */}
                <div className="pointer-events-none absolute inset-y-0 right-0 hidden w-[44%] md:block xl:w-[52%]">
                  <div className="anim-orbit absolute right-10 top-1/2 h-[420px] w-[420px] -translate-y-1/2 rounded-full border border-dashed border-white/20" />
                  <div className="anim-orbit-rev absolute right-28 top-1/2 h-[270px] w-[270px] -translate-y-1/2 rounded-full border border-purple-300/30" />

                  <div className="anim-float absolute bottom-0 left-[2%] h-[60%] w-[30%]" style={{ animationDelay: '-1.2s' }}>
                    <Operator color="#3FD8FF" variant={1} height="100%" backdrop={false} />
                  </div>
                  <div className="absolute bottom-0 left-1/2 z-10 h-[90%] w-[40%] -translate-x-1/2">
                    <div className="anim-float h-full" style={{ animationDelay: '-0.4s' }}>
                      <Operator color="#FF4D94" variant={2} height="100%" backdrop={false} />
                    </div>
                  </div>
                  <div className="anim-float absolute bottom-0 right-[1%] h-[64%] w-[30%]" style={{ animationDelay: '-2.6s' }}>
                    <Operator color="#FFB84D" variant={3} height="100%" backdrop={false} />
                  </div>

                  <div className="anim-float absolute left-[6%] top-10 flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-bold backdrop-blur" style={{ animationDelay: '-3s' }}>
                    <Trophy size={14} className="text-amber-300" /> Scrim ready
                  </div>
                  <div className="anim-float absolute right-[6%] top-20 flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-bold backdrop-blur" style={{ animationDelay: '-1.8s' }}>
                    <Users size={14} className="text-cyan-300" /> 4/4 squad
                  </div>
                </div>

                <div className="relative z-10 max-w-md xl:max-w-xl">
                  <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-purple-300/30 bg-purple-500/15 px-4 py-2 text-xs font-bold tracking-[1.5px] text-purple-200">
                    <Target size={14} />
                    BGMI TEAM FINDER & SCRIM PLATFORM
                  </div>

                  <h2 className="text-5xl md:text-6xl">
                    Build Your
                    <span className="block bg-gradient-to-r from-purple-400 to-cyan-300 bg-clip-text text-transparent">Perfect Squad.</span>
                  </h2>

                  <p className="mt-5 max-w-md text-base leading-7 text-gray-300">
                    Discover skilled BGMI players, join competitive squads
                    and register for scrims — all in one place.
                  </p>

                  <div className="mt-7 flex flex-wrap gap-3">
                    <button
                      onClick={() => changeTab('Find Players')}
                      className="flex items-center gap-2 rounded-xl bg-purple-600 px-6 py-3.5 text-[15px] font-bold text-white transition hover:bg-purple-500"
                    >
                      <UserRoundSearch size={18} />
                      Find Players
                      <ArrowRight size={16} />
                    </button>

                    <button
                      onClick={() => changeTab('Find Squads')}
                      className="flex items-center gap-2 rounded-xl border border-white/25 bg-white/[0.08] px-6 py-3.5 text-[15px] font-bold text-white transition hover:bg-white/15"
                    >
                      <Users size={18} />
                      Find Squads
                    </button>
                  </div>
                </div>

                {/* squad art (phones) */}
                <div className="pointer-events-none relative z-0 -mx-6 -mb-6 mt-6 h-[200px] overflow-hidden sm:-mx-8 sm:-mb-8 sm:h-[230px] md:hidden">
                  <div className="absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-[#1A0C38] to-transparent" />
                  <div className="anim-float absolute bottom-0 left-[3%] h-[150px] w-[36%] sm:h-[190px]" style={{ animationDelay: '-1.2s' }}>
                    <Operator color="#3FD8FF" variant={1} height="100%" backdrop={false} />
                  </div>
                  <div className="anim-float absolute bottom-0 right-[2%] h-[150px] w-[36%] sm:h-[190px]" style={{ animationDelay: '-2.6s' }}>
                    <Operator color="#FFB84D" variant={3} height="100%" backdrop={false} />
                  </div>
                  <div className="absolute bottom-0 left-1/2 z-10 h-[185px] w-[46%] -translate-x-1/2 sm:h-[225px]">
                    <div className="anim-float h-full" style={{ animationDelay: '-0.4s' }}>
                      <Operator color="#FF4D94" variant={2} height="100%" backdrop={false} />
                    </div>
                  </div>
                </div>
              </section>

              {/* STATS */}
              <section className="glass grid grid-cols-2 gap-3 rounded-2xl p-3 md:grid-cols-4 md:p-4">
                <Stat icon={<Users />} value={String(pagination.totalPlayers)} label="Registered Players" />
                <Stat icon={<Shield />} value={String(totalSquads)} label="Open Squads" />
                <Stat icon={<CalendarDays />} value="--" label="Scrims Hosted" />
                <Stat icon={<Trophy />} value="--" label="Matches Played" />
              </section>

              {/* DISCOVER PLAYERS AND SQUADS */}
              <section className="grid gap-6 xl:grid-cols-2">

                <div className="min-w-0">
                  <div className="mb-4 flex items-center justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <UserRoundSearch className="text-purple-400" size={22} />
                      <h2 className="text-xl sm:text-2xl">Discover Players</h2>
                    </div>
                    <button
                      onClick={() => changeTab('Find Players')}
                      className="flex shrink-0 items-center gap-1 whitespace-nowrap text-sm font-semibold text-purple-300 hover:text-purple-200"
                    >
                      View All <ArrowRight size={14} />
                    </button>
                  </div>

                  <div className="glass overflow-hidden rounded-2xl p-4 md:p-5">
                    {loadingPlayers ? (
                      <p className="py-8 text-center text-sm text-gray-500">Loading players...</p>
                    ) : playersError ? (
                      <p className="py-8 text-center text-sm text-red-400">{playersError}</p>
                    ) : players.length === 0 ? (
                      <p className="py-8 text-center text-sm text-gray-500">No player profiles found yet.</p>
                    ) : (
                      <div className="divide-y divide-white/10">
                        {players.slice(0, 4).map((player) => (
                          <PlayerRow
                            key={player._id}
                            player={player}
                            onView={() => setSelectedPlayer(player)}
                          />
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                <div className="min-w-0">
                  <div className="mb-4 flex items-center justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <Users className="text-purple-400" size={22} />
                      <h2 className="text-xl sm:text-2xl">Discover Squads</h2>
                    </div>
                    <button
                      onClick={() => changeTab('Find Squads')}
                      className="flex shrink-0 items-center gap-1 whitespace-nowrap text-sm font-semibold text-purple-300 hover:text-purple-200"
                    >
                      View All <ArrowRight size={14} />
                    </button>
                  </div>

                  <div className="glass overflow-hidden rounded-2xl p-4 md:p-5">
                    {loadingSquads ? (
                      <p className="py-8 text-center text-sm text-gray-500">Loading squads...</p>
                    ) : squadsError ? (
                      <div className="py-8 text-center">
                        <p className="text-sm text-red-400">{squadsError}</p>
                        <button
                          onClick={() => setSquadRefresh((current) => current + 1)}
                          className="mt-3 rounded-lg border border-white/25 px-3 py-2 text-xs font-bold text-white hover:border-purple-400 hover:bg-white/[0.07]"
                        >
                          Retry
                        </button>
                      </div>
                    ) : squadList.length === 0 ? (
                      <p className="py-8 text-center text-sm text-gray-500">
                        No open squads found yet.
                      </p>
                    ) : (
                      <div className="divide-y divide-white/10">
                        {squadList.map((squad) => {
                          const squadName = squad.squadName || 'Unnamed Squad';
                          const initials = squadName
                            .split(' ')
                            .filter(Boolean)
                            .map((word) => word[0])
                            .join('')
                            .slice(0, 3)
                            .toUpperCase();
                          const memberCount = squad.members?.length || 0;

                          return (
                            <div key={squad._id} className="flex items-center justify-between gap-3 py-4">
                              <div className="flex min-w-0 items-center gap-3">
                                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-purple-500/40 to-violet-500/20 text-sm font-black text-white ring-1 ring-white/15">
                                  {initials || 'SQ'}
                                </div>
                                <div className="min-w-0">
                                  <p className="truncate text-sm font-bold">{squadName}</p>
                                  <p className="mt-1 text-xs text-gray-400">
                                    {squad.region || 'Region not specified'} · {squad.game} · {memberCount}/4
                                  </p>
                                </div>
                              </div>

                              <button
                                onClick={() => changeTab('Find Squads')}
                                className="shrink-0 rounded-lg border border-white/25 px-3 py-2 text-xs font-bold text-white hover:border-purple-400 hover:bg-white/[0.07]"
                              >
                                View Squad
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              </section>

              {/* FEATURED SCRIMS */}
              <ScrimSection
                scrims={scrims}
                loading={loadingScrims}
                error={scrimsError}
                onRetry={() => setScrimRefresh((current) => current + 1)}
                onView={openScrimDetails}
                scrimFilter={scrimFilter}
                onFilterChange={setScrimFilter}
                onCreateScrim={handleCreateScrim}
                creatingScrim={creatingScrim}
                createScrimError={createScrimError}
                createScrimSuccess={createScrimSuccess}
              />
            </>
          )}

          {/* FIND PLAYERS PAGE */}
          {activeTab === 'Find Players' && (
            <section>
              <div className="mb-7">
                <h2 className="text-4xl md:text-5xl">Find Your Teammates</h2>
                <p className="mt-2 text-base text-gray-300">
                  Discover players and build your perfect squad.
                </p>
              </div>

              {/* FILTERS */}
              <div className="mb-6 rounded-2xl glass p-4 md:p-5">
                <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                  <select
                    value={selectedGame}
                    onChange={(event) => {
                      setSelectedGame(event.target.value);
                      setPage(1);
                    }}
                    className="rounded-xl border border-white/20 bg-[#170a31]/80 px-4 py-3 text-[15px] text-white outline-none transition focus:border-purple-400 focus:ring-4 focus:ring-purple-500/20"
                  >
                    {gameOptions.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>

                  <select
                    value={selectedRole}
                    onChange={(event) => {
                      setSelectedRole(event.target.value);
                      setPage(1);
                    }}
                    className="rounded-xl border border-white/20 bg-[#170a31]/80 px-4 py-3 text-[15px] text-white outline-none transition focus:border-purple-400 focus:ring-4 focus:ring-purple-500/20"
                  >
                    <option value="">All Roles</option>
                    {roleOptions.map((role) => (
                      <option key={role} value={role}>{role}</option>
                    ))}
                  </select>

                  <input
                    value={selectedRegion}
                    onChange={(event) => {
                      setSelectedRegion(event.target.value);
                      setPage(1);
                    }}
                    placeholder="Enter region"
                    className="rounded-xl border border-white/20 bg-[#170a31]/80 px-4 py-3 text-[15px] text-white outline-none transition focus:border-purple-400 focus:ring-4 focus:ring-purple-500/20"
                  />

                  <select
                    value={selectedMode}
                    onChange={(event) => {
                      setSelectedMode(event.target.value);
                      setPage(1);
                    }}
                    className="rounded-xl border border-white/20 bg-[#170a31]/80 px-4 py-3 text-[15px] text-white outline-none transition focus:border-purple-400 focus:ring-4 focus:ring-purple-500/20"
                  >
                    {modeOptions.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                  <p className="text-xs text-gray-400">
                    {pagination.totalPlayers} players found
                  </p>

                  <button
                    onClick={resetFilters}
                    className="flex items-center gap-2 rounded-lg border border-white/[0.16] px-3 py-2 text-xs font-semibold text-gray-300 hover:border-purple-400 hover:text-white"
                  >
                    <RefreshCw size={13} />
                    Reset Filters
                  </button>
                </div>
              </div>

              {/* PLAYER RESULTS */}
              {loadingPlayers ? (
                <div className="rounded-2xl glass py-16 text-center">
                  <RefreshCw className="mx-auto animate-spin text-purple-400" size={30} />
                  <p className="mt-4 text-sm text-gray-400">Finding players...</p>
                </div>
              ) : playersError ? (
                <div className="rounded-2xl border border-red-500/20 bg-red-500/5 py-12 text-center">
                  <p className="text-sm text-red-400">{playersError}</p>
                  <button
                    onClick={() => setPage((previous) => previous)}
                    className="mt-4 rounded-lg bg-purple-600 px-4 py-2 text-xs font-bold"
                  >
                    Retry
                  </button>
                </div>
              ) : players.length === 0 ? (
                <div className="rounded-2xl glass py-16 text-center">
                  <Users className="mx-auto text-gray-500" size={38} />
                  <h3 className="mt-4 text-lg font-bold">No Players Found</h3>
                  <p className="mt-2 text-sm text-gray-400">
                    Try changing your search or filters.
                  </p>
                  <button
                    onClick={resetFilters}
                    className="mt-5 rounded-xl bg-purple-600 px-5 py-2.5 text-xs font-bold"
                  >
                    Clear Filters
                  </button>
                </div>
              ) : (
                <>
                  <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                    {players.map((player) => (
                      <PlayerCard
                        key={player._id}
                        player={player}
                        onView={() => setSelectedPlayer(player)}
                      />
                    ))}
                  </div>

                  {/* PAGINATION */}
                  <div className="mt-7 flex items-center justify-center gap-4">
                    <button
                      disabled={page <= 1}
                      onClick={() => setPage((previous) => previous - 1)}
                      className="rounded-lg border border-white/[0.16] px-4 py-2 text-sm disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      Previous
                    </button>

                    <span className="text-sm text-gray-400">
                      Page {pagination.currentPage || page} of {pagination.totalPages || 1}
                    </span>

                    <button
                      disabled={page >= pagination.totalPages}
                      onClick={() => setPage((previous) => previous + 1)}
                      className="rounded-lg border border-white/[0.16] px-4 py-2 text-sm disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      Next
                    </button>
                  </div>
                </>
              )}
            </section>
          )}

          {activeTab === 'Find Squads' && (
            <FindSquads
              squadList={squadList}
              loadingSquads={loadingSquads}
              squadsError={squadsError}
              totalSquads={totalSquads}
              squadPagination={squadPagination}
              squadPage={squadPage}
              setSquadPage={setSquadPage}
              squadRefresh={squadRefresh}
              setSquadRefresh={setSquadRefresh}
              squadGameFilter={squadGameFilter}
              setSquadGameFilter={setSquadGameFilter}
              squadRegionFilter={squadRegionFilter}
              setSquadRegionFilter={setSquadRegionFilter}
              squadStatusFilter={squadStatusFilter}
              setSquadStatusFilter={setSquadStatusFilter}
              resetSquadFilters={resetSquadFilters}
              expandedSquadId={expandedSquadId}
              setExpandedSquadId={setExpandedSquadId}
              handleJoinSquad={handleJoinSquad}
              joiningSquadId={joiningSquadId}
              joinRequestFeedback={joinRequestFeedback}
            />
          )}

          {activeTab === 'Scrims' && (
            <ScrimSection
              scrims={scrims}
              loading={loadingScrims}
              error={scrimsError}
              onRetry={() => setScrimRefresh((current) => current + 1)}
              onView={openScrimDetails}
              scrimFilter={scrimFilter}
              onFilterChange={setScrimFilter}
              onCreateScrim={handleCreateScrim}
              creatingScrim={creatingScrim}
              createScrimError={createScrimError}
              createScrimSuccess={createScrimSuccess}
            />
          )}

          {activeTab === 'My Registrations' && (
            <MyRegistrations
              onOpenScrim={openScrimDetails}
              onLoaded={handleRegsLoaded}
              refreshKey={scrimRefresh}
            />
          )}

          {activeTab === 'My Squad' && <MySquad />}

          {activeTab === 'Rankings' && <Rankings />}

          {activeTab === 'TDM & WOW' && <PlayTogether focusLobbyId={focusLobbyId} />}
          </div>

          <footer className="border-t border-white/[0.16] py-6 text-center text-xs text-gray-600">
            © 2026 SquadUp. Built for the competitive gaming community.
          </footer>
        </div>
      </main>

      {/* SCRIM DETAILS AND REGISTRATION MODAL */}
      {selectedScrim && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center bg-[#0b0418]/85 p-4 backdrop-blur-sm" onClick={() => setSelectedScrim(null)}>
          <div className="anim-pop max-h-[92dvh] w-full max-w-xl overflow-y-auto rounded-[22px] border border-white/20 bg-[#26124d] p-5 shadow-2xl shadow-black/50 sm:p-6" onClick={(event) => event.stopPropagation()}>
            <div className="game-photo photo-stadium relative -mx-5 -mt-5 mb-5 h-24 overflow-hidden bg-gradient-to-br from-[#5A2A9A] via-[#2A1650] to-[#1A0C38] sm:-mx-6 sm:-mt-6">
              <div
                className="absolute inset-0"
                style={{ background: `radial-gradient(circle at 85% 30%, ${GAME_COLORS[selectedScrim.game] || '#FF4D94'}66, transparent 60%)` }}
              />
              <span className="pointer-events-none absolute -bottom-3 left-5 max-w-[95%] select-none whitespace-nowrap font-display text-6xl font-extrabold uppercase leading-none tracking-wide text-white/10">
                {selectedScrim.map || selectedScrim.game}
              </span>
              <div className="absolute right-5 top-5 rounded-xl bg-white/10 p-3 text-white backdrop-blur">
                <Swords size={22} />
              </div>
            </div>
            <div className="flex items-start justify-between gap-4">
              <div>
                <span className="rounded-md bg-purple-500/15 px-2 py-1 text-xs font-bold text-purple-300">{selectedScrim.game} · {selectedScrim.mode}</span>
                <h2 className="mt-3 text-3xl">{selectedScrim.title}{selectedScrim.scrimNumber ? <span className="ml-2 text-sm font-semibold text-gray-500">#{selectedScrim.scrimNumber}</span> : null}</h2>
                <p className="mt-1 text-sm text-gray-400">{selectedScrim.region || 'Region not specified'} · {selectedScrim.map || 'Map not specified'}{selectedScrim.matchCount > 1 ? ` · ${selectedScrim.matchCount} matches` : ''}</p>
              </div>
              <button onClick={() => setSelectedScrim(null)} className="rounded-lg p-2 text-gray-400 hover:bg-white/10"><X size={20} /></button>
            </div>
            {selectedScrim.status !== 'CANCELLED' && (
              <div className="mt-4 flex flex-wrap items-center gap-2">
                <span className="text-xs font-semibold text-gray-400">Share scrim:</span>
                <ShareButtons kind="scrim" compact scrimId={selectedScrim._id} title={selectedScrim.title} />
              </div>
            )}
            {selectedScrim.description && <p className="mt-4 text-sm leading-6 text-gray-300">{selectedScrim.description}</p>}
            <div className="mt-5 grid grid-cols-2 gap-3 rounded-xl bg-white/[0.07] p-4 text-xs text-gray-300">
              <p>Starts: <span className="text-white">{new Date(selectedScrim.startsAt).toLocaleString()}</span></p>
              <p>Slots: <span className="text-white">{selectedScrim.confirmedSlots || 0}/{selectedScrim.maxSlots}</span></p>
              <p>Registration opens: <span className="text-white">{new Date(selectedScrim.registrationOpensAt).toLocaleString()}</span></p>
              <p>Registration closes: <span className="text-white">{new Date(selectedScrim.registrationClosesAt).toLocaleString()}</span></p>
            </div>
            {selectedScrim.mode === 'DUO' && (
              <label className="mt-5 block text-xs font-semibold text-gray-300">Choose teammate
                <select value={scrimPartnerId} onChange={(event) => setScrimPartnerId(event.target.value)} className="mt-2 w-full rounded-xl border border-white/[0.16] bg-[#170a31]/80 px-3 py-3 text-sm text-white">
                  <option value="">Select a player</option>
                  {duoCandidates.map((player) => {
                    const userId = player.userId || (typeof player.user === 'string' ? player.user : player.user?._id);
                    let me = {};
                    try { me = JSON.parse(localStorage.getItem('squadup_user') || '{}'); } catch { me = {}; }
                    const hostId = typeof selectedScrim.createdBy === 'string' ? selectedScrim.createdBy : selectedScrim.createdBy?._id;
                    // Not yourself, and not the host (they can't play in their own scrim).
                    if (!userId || userId === (me._id || me.id) || userId === hostId) return null;
                    return <option key={userId} value={userId}>{player.displayName || player.user?.username || 'Player'}</option>;
                  })}
                </select>
              </label>
            )}
            {selectedScrim.mode === 'SQUAD' && (
              <label className="mt-5 block text-xs font-semibold text-gray-300">Choose your squad
                <select value={selectedScrimSquadId} onChange={(event) => setSelectedScrimSquadId(event.target.value)} className="mt-2 w-full rounded-xl border border-white/[0.16] bg-[#170a31]/80 px-3 py-3 text-sm text-white">
                  <option value="">Select an eligible squad</option>
                  {scrimSquads.filter((squad) => { let me = {}; try { me = JSON.parse(localStorage.getItem('squadup_user') || '{}'); } catch { me = {}; } const ownerId = typeof squad.owner === 'string' ? squad.owner : squad.owner?._id; return squad.game === selectedScrim.game && ownerId === (me._id || me.id) && (squad.members?.length || 0) === 4; }).map((squad) => <option key={squad._id} value={squad._id}>{squad.squadName || 'Squad'} · 4/4</option>)}
                </select>
              </label>
            )}
            {scrimJoinOptionsLoading && <p className="mt-3 text-xs text-gray-400">Loading registration options...</p>}
            {selectedScrim.mode === 'SQUAD' && !scrimJoinOptionsLoading && scrimSquads.filter((squad) => { let me = {}; try { me = JSON.parse(localStorage.getItem('squadup_user') || '{}'); } catch { me = {}; } const ownerId = typeof squad.owner === 'string' ? squad.owner : squad.owner?._id; return squad.game === selectedScrim.game && ownerId === (me._id || me.id) && (squad.members?.length || 0) === 4; }).length === 0 && <p className="mt-3 text-xs text-yellow-300">No full squad for this game found in your account. Create or complete a squad you own first.</p>}
            {scrimJoinError && <p className="mt-4 text-sm text-red-400">{scrimJoinError}</p>}
            {scrimJoinSuccess && <p className="mt-4 text-sm text-green-400">{scrimJoinSuccess}</p>}
            {(() => {
              const myId = getCurrentUserId();
              const myRegs = scrimRegistrations.filter((reg) => (reg.players || []).some((player) => (player._id || player) === myId));
              const alreadyRegistered = myRegs.length > 0;
              const creatorId = typeof selectedScrim.createdBy === 'string' ? selectedScrim.createdBy : selectedScrim.createdBy?._id;
              const isCreator = Boolean(creatorId && myId && creatorId.toString() === myId.toString());
              const status = selectedScrim.status;
              const canEdit = isCreator && !['CANCELLED', 'COMPLETED', 'IN_PROGRESS'].includes(status);
              const regLabel = (reg) => reg.squad?.squadName || (reg.players || []).map((player) => player.username || 'Player').join(' + ');
              return (
                <>
                  {alreadyRegistered && !isCreator && (
                    <div className="mt-5 rounded-xl border border-green-400/20 bg-green-500/5 p-4 text-xs text-gray-300">
                      {myRegs.map((reg) => (
                        <div key={reg._id} className="flex items-center justify-between gap-3">
                          <span>Your registration: <span className="font-bold text-green-300">{reg.status === 'CONFIRMED' ? `Confirmed · Slot #${reg.slotNumber}` : reg.status === 'PENDING' ? 'Pending · waiting for host approval' : reg.status === 'REJECTED' ? 'Rejected by host' : 'Waitlisted'}</span>{reg.checkedInAt ? ' · Checked in' : ''}</span>
                          {reg.status !== 'REJECTED' && <button disabled={hostBusy} onClick={() => handleCancelMyRegistration(reg._id)} className="rounded-lg border border-red-400/40 px-3 py-1.5 font-bold text-red-300 hover:bg-red-500/10 disabled:opacity-50">Cancel</button>}
                        </div>
                      ))}
                    </div>
                  )}

                  {isCreator && (
                    <div className="mt-5 rounded-xl border border-purple-400/20 bg-white/[0.07] p-4">
                      <div className="flex items-center justify-between">
                        <h3 className="text-sm font-bold text-purple-200">Host panel · Registrations ({scrimRegistrations.length}) · Pending ({scrimRegistrations.filter((reg) => reg.status === 'PENDING').length})</h3>
                        <button onClick={() => loadScrimRegistrations(selectedScrim._id)} className="text-xs text-gray-400 hover:text-white">Refresh</button>
                      </div>
                      {scrimRegistrations.length === 0 ? (
                        <p className="mt-3 text-xs text-gray-400">No registrations yet.</p>
                      ) : (
                        <div className="mt-3 max-h-56 space-y-2 overflow-y-auto pr-1">
                          {scrimRegistrations.map((reg) => (
                            <div key={reg._id} className="flex items-center justify-between gap-3 rounded-lg bg-[#170a31]/80 px-3 py-2 text-xs">
                              <div className="min-w-0">
                                <p className="truncate font-semibold text-white">{regLabel(reg)}</p>
                                <p className="text-gray-400">{reg.status === 'CONFIRMED' ? `Slot #${reg.slotNumber}` : reg.status === 'PENDING' ? 'Pending approval' : 'Waitlisted'}{reg.checkedInAt ? ' · Checked in' : ''}</p>
                              </div>
                              <div className="flex shrink-0 gap-2">
                                {reg.status !== 'CONFIRMED' && (
                                  <button disabled={hostBusy} onClick={() => handleReviewRegistration(reg._id, 'ACCEPT')} className="rounded-md bg-green-600 px-2 py-1 font-bold text-white hover:bg-green-500 disabled:opacity-50">Accept</button>
                                )}
                                {reg.status === 'CONFIRMED' && (
                                  <button disabled={hostBusy} onClick={() => handleReviewRegistration(reg._id, reg.checkedInAt ? 'UNDO_CHECK_IN' : 'CHECK_IN')} className="rounded-md border border-green-400/40 px-2 py-1 font-bold text-green-300 hover:bg-green-500/10 disabled:opacity-50">{reg.checkedInAt ? 'Undo' : 'Check in'}</button>
                                )}
                                <button disabled={hostBusy} onClick={() => handleReviewRegistration(reg._id, 'REJECT')} className="rounded-md border border-red-400/40 px-2 py-1 font-bold text-red-300 hover:bg-red-500/10 disabled:opacity-50">Reject</button>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                      <div className="mt-4 flex flex-wrap gap-2">
                        {status === 'IN_PROGRESS' && <button disabled={hostBusy} onClick={() => handleScrimStatus('COMPLETED')} className="rounded-lg border border-green-400/40 px-3 py-2 text-xs font-bold text-green-300 hover:bg-green-500/10 disabled:opacity-50">Mark Completed</button>}
                        {!['CANCELLED', 'COMPLETED'].includes(status) && <button disabled={hostBusy} onClick={() => handleScrimStatus('CANCELLED')} className="rounded-lg border border-yellow-400/40 px-3 py-2 text-xs font-bold text-yellow-300 hover:bg-yellow-500/10 disabled:opacity-50">Cancel Scrim</button>}
                      </div>
                    </div>
                  )}

                  {(isCreator || myRegs.some((reg) => ['PENDING', 'CONFIRMED', 'WAITLISTED'].includes(reg.status))) && (
                    <ChatPanel
                      roomType="SCRIM"
                      roomId={selectedScrim._id}
                      title="Scrim Lobby Chat"
                      subtitle="Host and registered teams"
                    />
                  )}

                  <ScrimMatchControl
                    scrim={selectedScrim}
                    isHost={isCreator}
                    registrations={scrimRegistrations}
                    onUpdated={() => loadScrimRegistrations(selectedScrim._id)}
                  />

                  <ScrimResults scrim={selectedScrim} isHost={isCreator} registrations={scrimRegistrations} />

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-purple-300/20 bg-purple-500/[0.07] p-4">
                    <div>
                      <h3 className="font-bold text-white">Full match leaderboard</h3>
                      <p className="mt-1 text-xs text-gray-400">Open the dedicated page to view published standings, team points and match statistics.</p>
                    </div>
                    <Link
                      to={`/scrims/${selectedScrim._id}/leaderboard`}
                      className="inline-flex items-center gap-2 rounded-lg bg-purple-600 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-purple-500"
                    >
                      <Trophy size={16} /> View Leaderboard
                    </Link>
                  </div>

                  <div className="mt-6 flex flex-wrap gap-3">
                    {canEdit && <button onClick={openEditScrim} className="rounded-xl border border-purple-400/40 px-5 py-3 text-sm font-bold text-purple-200 hover:bg-purple-500/10">Edit Scrim</button>}
                    {isCreator && <button disabled={hostBusy} onClick={handleDeleteScrim} className="rounded-xl border border-red-400/40 px-5 py-3 text-sm font-bold text-red-300 hover:bg-red-500/10 disabled:opacity-50">{hostBusy ? 'Please wait...' : 'Delete Scrim'}</button>}
                    <button onClick={handleJoinScrim} disabled={scrimJoinBusy || scrimJoinOptionsLoading || status !== 'REGISTRATION_OPEN' || alreadyRegistered} className="flex-1 rounded-xl bg-purple-600 px-5 py-3 text-sm font-bold text-white hover:bg-purple-500 disabled:cursor-not-allowed disabled:opacity-50">{scrimJoinBusy ? 'Registering...' : myRegs.some((reg) => reg.status === 'REJECTED') ? 'Rejected by Host' : alreadyRegistered ? 'Request Sent' : 'Request to Join'}</button>
                    <button onClick={() => setSelectedScrim(null)} className="rounded-xl border border-white/[0.16] px-5 py-3 text-sm font-bold text-gray-300">Close</button>
                  </div>
                  {status !== 'REGISTRATION_OPEN' && <p className="mt-3 text-xs text-yellow-300">Registration is not currently open for this scrim.</p>}
                </>
              );
            })()}
          </div>
        </div>
      )}

      {/* EDIT SCRIM MODAL */}
      {showEditScrim && selectedScrim && (
        <div className="fixed inset-0 z-[130] flex items-center justify-center overflow-y-auto bg-[#0b0418]/90 p-4 backdrop-blur-sm" onClick={() => !editingScrim && setShowEditScrim(false)}>
          <form onSubmit={handleUpdateScrim} onClick={(event) => event.stopPropagation()} className="anim-pop my-6 w-full max-w-2xl rounded-[22px] border border-white/20 bg-[#26124d] p-5 shadow-2xl shadow-black/50 sm:p-6">
            <div className="mb-5 flex items-center justify-between gap-3">
              <div><h2 className="text-3xl">Edit Scrim</h2><p className="mt-1 text-xs text-gray-400">Update the details of your scrim.</p></div>
              <button type="button" disabled={editingScrim} onClick={() => setShowEditScrim(false)} className="rounded-lg p-2 text-gray-400 hover:bg-white/10"><X size={20} /></button>
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              <label className="text-xs font-semibold text-gray-300">Scrim Title<input required maxLength={80} value={editScrimForm.title} onChange={(e) => setEditScrimForm((v) => ({ ...v, title: e.target.value }))} className="mt-2 w-full rounded-xl border border-white/[0.16] bg-[#170a31]/80 px-3 py-3 text-sm text-white outline-none focus:border-purple-400" /></label>
              <label className="text-xs font-semibold text-gray-300">Map<input value={editScrimForm.map} onChange={(e) => setEditScrimForm((v) => ({ ...v, map: e.target.value }))} className="mt-2 w-full rounded-xl border border-white/[0.16] bg-[#170a31]/80 px-3 py-3 text-sm text-white outline-none focus:border-purple-400" /></label>
              <label className="text-xs font-semibold text-gray-300">Region<input value={editScrimForm.region} onChange={(e) => setEditScrimForm((v) => ({ ...v, region: e.target.value }))} className="mt-2 w-full rounded-xl border border-white/[0.16] bg-[#170a31]/80 px-3 py-3 text-sm text-white outline-none focus:border-purple-400" /></label>
              <label className="text-xs font-semibold text-gray-300">Scrim Starts At<input type="datetime-local" required value={editScrimForm.startsAt} onChange={(e) => setEditScrimForm((v) => ({ ...v, startsAt: e.target.value }))} className="mt-2 w-full rounded-xl border border-white/[0.16] bg-[#170a31]/80 px-3 py-3 text-sm text-white [color-scheme:dark]" /></label>
              <label className="text-xs font-semibold text-gray-300">Registration Opens<input type="datetime-local" required value={editScrimForm.registrationOpensAt} onChange={(e) => setEditScrimForm((v) => ({ ...v, registrationOpensAt: e.target.value }))} className="mt-2 w-full rounded-xl border border-white/[0.16] bg-[#170a31]/80 px-3 py-3 text-sm text-white [color-scheme:dark]" /></label>
              <label className="text-xs font-semibold text-gray-300">Registration Closes<input type="datetime-local" required value={editScrimForm.registrationClosesAt} onChange={(e) => setEditScrimForm((v) => ({ ...v, registrationClosesAt: e.target.value }))} className="mt-2 w-full rounded-xl border border-white/[0.16] bg-[#170a31]/80 px-3 py-3 text-sm text-white [color-scheme:dark]" /></label>
              <label className="text-xs font-semibold text-gray-300">Number of Matches<select value={editScrimForm.matchCount} onChange={(e) => setEditScrimForm((v) => ({ ...v, matchCount: e.target.value }))} className="mt-2 w-full rounded-xl border border-white/[0.16] bg-[#170a31]/80 px-3 py-3 text-sm text-white outline-none focus:border-purple-400">{[1, 2, 3, 4, 5, 6].map((n) => <option key={n} value={n}>{n === 1 ? '1 match' : `${n} matches (points add up)`}</option>)}</select></label>
            </div>
            <label className="mt-4 block text-xs font-semibold text-gray-300">Description<textarea rows={4} maxLength={500} value={editScrimForm.description} onChange={(e) => setEditScrimForm((v) => ({ ...v, description: e.target.value }))} className="mt-2 w-full rounded-xl border border-white/[0.16] bg-[#170a31]/80 px-3 py-3 text-sm text-white outline-none focus:border-purple-400" /></label>
            <p className="mt-3 text-[11px] text-gray-500">Game, mode and slot capacity cannot be changed after creation.</p>
            {editScrimError && <p className="mt-3 text-sm text-red-400">{editScrimError}</p>}
            {editScrimSuccess && <p className="mt-3 text-sm text-green-400">{editScrimSuccess}</p>}
            <div className="mt-5 flex flex-wrap gap-3">
              <button type="submit" disabled={editingScrim} className="rounded-xl bg-purple-600 px-5 py-3 text-sm font-bold text-white hover:bg-purple-500 disabled:opacity-60">{editingScrim ? 'Saving...' : 'Save Changes'}</button>
              <button type="button" disabled={editingScrim} onClick={() => setShowEditScrim(false)} className="rounded-xl border border-white/[0.16] px-5 py-3 text-sm font-bold text-gray-300">Cancel</button>
            </div>
          </form>
        </div>
      )}

      {/* PUBLIC PLAYER PROFILE MODAL */}
      {selectedPlayer && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-[#0b0418]/85 p-4 backdrop-blur-sm"
          onClick={() => setSelectedPlayer(null)}
        >
          <div
            className="anim-pop max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-[22px] border border-white/20 bg-[#26124d] p-5 shadow-2xl shadow-black/50 sm:p-6"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-4">
                <Avatar src={selectedPlayer.avatarUrl} name={selectedPlayer.displayName} size={64} className="border-2 border-white/25" />
                <div>
                <h2 className="text-4xl">{selectedPlayer.displayName}</h2>
                <p className="mt-1 text-sm text-purple-300">
                  {selectedPlayer.region || 'Region not specified'}
                </p>
                </div>
              </div>

              <button
                onClick={() => setSelectedPlayer(null)}
                className="rounded-lg p-2 text-gray-400 hover:bg-white/10 hover:text-white"
              >
                <X size={20} />
              </button>
            </div>

            <p className="mt-5 text-sm leading-6 text-gray-300">
              {selectedPlayer.bio || 'No bio added yet.'}
            </p>

            <div className="mt-6">
              <h3 className="mb-3 text-2xl">Gaming Details</h3>

              {selectedPlayer.games?.length ? (
                <div className="space-y-3">
                  {selectedPlayer.games.map((game, index) => (
                    <div
                      key={`${game.game}-${index}`}
                      className="rounded-xl border border-white/[0.16] bg-white/[0.07] p-4"
                    >
                      <p className="font-bold text-purple-300">{game.game}</p>
                      <p className="mt-2 text-sm text-gray-300">
                        IGN: {game.inGameName}
                      </p>
                      <p className="mt-1 text-sm text-gray-400">
                        Role: {game.role || 'Not specified'}
                      </p>
                      <p className="mt-1 text-sm text-gray-400">
                        Mode: {game.preferredMode || 'Not specified'}
                      </p>
                      <p className="mt-1 text-sm text-gray-400">
                        Experience: {game.experienceYears ?? 0} years
                      </p>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-gray-400">No gaming details added.</p>
              )}
            </div>

            {selectedPlayer.languages?.length > 0 && (
              <p className="mt-5 text-sm text-gray-400">
                Languages: {selectedPlayer.languages.join(', ')}
              </p>
            )}

            <button
              onClick={() => setSelectedPlayer(null)}
              className="mt-6 w-full rounded-xl bg-purple-600 py-3 text-sm font-bold hover:bg-purple-500"
            >
              Close Profile
            </button>
          </div>
        </div>
      )}
    </div>
  );
}


// PLAYER CARD
function PlayerCard({ player, onView }) {
  const game = player.games?.[0];
  const accent = GAME_COLORS[game?.game] || '#FF4D94';

  const initials = (player.displayName || 'P')
    .split(' ')
    .map((word) => word[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="lift glass overflow-hidden rounded-2xl transition hover:border-purple-400/50">
      <div className="relative h-32 overflow-hidden bg-gradient-to-br from-[#5A2A9A] via-[#2A1650] to-[#1A0C38]">
        <div
          className="absolute inset-0"
          style={{ background: `radial-gradient(circle at 70% 40%, ${accent}55, transparent 60%)` }}
        />
        <div className="pointer-events-none absolute inset-x-0 top-0 mx-auto w-[200px]">
          <Operator color={accent} variant={ROLE_VARIANT[game?.role] || 1} height={128} align="min" backdrop={false} />
        </div>

        {game?.game && (
          <span className="absolute left-3 top-3 rounded-full bg-black/40 px-3 py-1 text-xs font-bold text-white backdrop-blur">
            {GAME_LABELS[game.game] || game.game}
          </span>
        )}

        <CheckCircle2 className="absolute right-3 top-3 text-purple-200" size={20} />
      </div>

      <div className="p-5">
        {player.avatarUrl ? (
          <Avatar
            src={player.avatarUrl}
            name={player.displayName}
            size={56}
            className="relative z-10 -mt-12 border-2 border-white/30 shadow-lg shadow-purple-950/50"
          />
        ) : (
          <div className="relative z-10 -mt-12 flex h-14 w-14 shrink-0 items-center justify-center rounded-full border-2 border-white/30 bg-gradient-to-br from-purple-500 to-violet-600 text-base font-black text-white shadow-lg shadow-purple-950/50">
            {initials}
          </div>
        )}

        <div className="mt-3 min-w-0">
          <h3 className="truncate text-2xl">{player.displayName}</h3>
          <p className="mt-1 text-xs text-gray-400">
            {player.region || 'Region not specified'}
          </p>
        </div>

        <p className="mt-4 line-clamp-2 min-h-10 text-sm leading-5 text-gray-300">
          {player.bio || 'This player has not added a bio yet.'}
        </p>

        <div className="mt-4 flex flex-wrap gap-2">
          {game?.role && (
            <span className="rounded-md bg-purple-500/20 px-2.5 py-1 text-xs font-bold text-purple-200">
              {game.role}
            </span>
          )}

          {game?.preferredMode && (
            <span className="rounded-md bg-white/10 px-2.5 py-1 text-xs font-semibold text-gray-200">
              {game.preferredMode}
            </span>
          )}
        </div>

        {game?.inGameName && (
          <p className="mt-4 text-sm text-gray-400">
            IGN: <span className="font-semibold text-white">{game.inGameName}</span>
          </p>
        )}

        <button
          onClick={onView}
          className="mt-5 w-full rounded-xl bg-purple-600 py-3 text-sm font-bold text-white transition hover:bg-purple-500"
        >
          View Public Profile
        </button>
      </div>
    </div>
  );
}


// PLAYER ROW
function PlayerRow({ player, onView }) {
  const game = player.games?.[0];

  return (
    <div className="flex items-center justify-between gap-3 py-4">
      <div className="flex min-w-0 items-center gap-3">
        <Avatar
          src={player.avatarUrl}
          name={player.displayName || 'P'}
          size={44}
          className="ring-1 ring-white/15"
          fallbackClassName="bg-purple-500/25 text-purple-100"
        />

        <div className="min-w-0">
          <p className="truncate text-sm font-bold">
            {player.displayName}
            <CheckCircle2 size={13} className="ml-1 inline text-purple-300" />
          </p>
          <p className="mt-1 text-xs text-gray-400">
            {game?.role || 'Player'} · {player.region || 'Region not specified'}
          </p>
        </div>
      </div>

      <button
        onClick={onView}
        className="shrink-0 rounded-lg border border-white/25 px-3 py-2 text-xs font-bold text-white hover:border-purple-400 hover:bg-white/[0.07] transition hover:border-purple-400 hover:text-purple-200"
      >
        View
      </button>
    </div>
  );
}


// STATS
function Stat({ icon, value, label }) {
  return (
    <div className="lift flex items-center gap-4 rounded-xl border border-white/[0.16] bg-white/[0.06] p-4">
      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-purple-500/20 text-purple-300">
        {icon}
      </div>
      <div className="min-w-0">
        <p className="score-text text-4xl">{value}</p>
        <p className="mt-1 text-xs font-medium text-gray-300 md:text-sm">
          {label}
        </p>
      </div>
    </div>
  );
}


// SCRIMS
function ScrimSection({ scrims, loading, error, onRetry, onView, scrimFilter = 'ALL', onFilterChange = () => {}, onCreateScrim, creatingScrim, createScrimError, createScrimSuccess }) {
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [formError, setFormError] = useState('');
  const [formSuccess, setFormSuccess] = useState('');
  const [form, setForm] = useState({
    title: '', description: '', game: 'BGMI', mode: 'SQUAD', map: 'Erangel', region: 'India',
    registrationOpensAt: '', registrationClosesAt: '', startsAt: '', matchCount: 1
  });

  const slotLimits = { SOLO: 100, DUO: 50, SQUAD: 16 };

  const updateForm = (event) => {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
  };

  const submitScrim = async (event) => {
    event.preventDefault();
    setFormError('');
    setFormSuccess('');

    const opensAt = new Date(form.registrationOpensAt);
    const closesAt = new Date(form.registrationClosesAt);
    const startsAt = new Date(form.startsAt);

    if (!form.title.trim()) return setFormError('Scrim title is required.');
    if ([opensAt, closesAt, startsAt].some((date) => Number.isNaN(date.getTime()))) {
      return setFormError('Please select valid registration and scrim dates.');
    }
    if (opensAt >= closesAt || closesAt >= startsAt) {
      return setFormError('Registration must open first, close next, and the scrim must start after registration closes.');
    }

    const payload = {
      title: form.title.trim(),
      description: form.description.trim(),
      game: form.game,
      mode: form.mode,
      map: form.map.trim(),
      region: form.region.trim(),
      registrationOpensAt: opensAt.toISOString(),
      registrationClosesAt: closesAt.toISOString(),
      startsAt: startsAt.toISOString(),
      maxSlots: slotLimits[form.mode],
      matchCount: Number(form.matchCount) || 1
    };

    try {
      await onCreateScrim(payload);
      setFormSuccess('Scrim created successfully.');
      setForm({ title: '', description: '', game: 'BGMI', mode: 'SQUAD', map: 'Erangel', region: 'India', registrationOpensAt: '', registrationClosesAt: '', startsAt: '', matchCount: 1 });
      setShowCreateForm(false);
    } catch (error) {
      setFormError(error.message || 'Could not create scrim.');
    }
  };

  const formatDate = (dateValue) => {
    if (!dateValue) return 'Date not set';
    const date = new Date(dateValue);
    if (Number.isNaN(date.getTime())) return 'Date not set';
    return date.toLocaleDateString([], {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  };

  const formatTime = (dateValue) => {
    if (!dateValue) return 'Time not set';
    const date = new Date(dateValue);
    if (Number.isNaN(date.getTime())) return 'Time not set';
    return date.toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const statusLabel = (status) => {
    const labels = {
      DRAFT: 'Draft',
      SCHEDULED: 'Scheduled',
      REGISTRATION_OPEN: 'Registration Open',
      REGISTRATION_CLOSED: 'Registration Closed',
      IN_PROGRESS: 'In Progress',
      COMPLETED: 'Completed',
      CANCELLED: 'Cancelled',
    };
    return labels[status] || status || 'Status unavailable';
  };

  const statusColor = (status) => {
    if (status === 'REGISTRATION_OPEN') return 'text-green-400';
    if (status === 'CANCELLED') return 'text-red-400';
    if (status === 'COMPLETED') return 'text-gray-400';
    return 'text-yellow-300';
  };

  return (
    <section>
      <div className="mb-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Trophy size={22} className="text-purple-400" />
          <h2 className="text-xl sm:text-2xl">Featured Scrims</h2>
        </div>
        <button
          type="button"
          onClick={() => { setShowCreateForm((value) => !value); setFormError(''); setFormSuccess(''); }}
          className="shrink-0 whitespace-nowrap rounded-xl bg-purple-600 px-4 py-2.5 text-xs font-bold text-white transition hover:bg-purple-500"
        >
          {showCreateForm ? 'Close Form' : '+ Create Scrim'}
        </button>
      </div>

      <div className="mb-4 flex gap-2">
        {[['ALL', 'All Scrims'], ['MINE', 'My Scrims']].map(([value, label]) => (
          <button
            key={value}
            type="button"
            onClick={() => onFilterChange(value)}
            className={`rounded-lg px-4 py-2 text-xs font-bold transition ${scrimFilter === value ? 'bg-purple-600 text-white' : 'border border-white/[0.16] text-gray-300 hover:bg-white/[0.07]'}`}
          >
            {label}
          </button>
        ))}
      </div>

      {showCreateForm && (
        <form onSubmit={submitScrim} className="glass anim-pop mb-6 rounded-2xl p-5 md:p-6">
          <div className="mb-5">
            <h3 className="text-3xl">Publish a New Scrim</h3>
            <p className="mt-1 text-xs text-gray-400">Create a free community scrim. No entry fees or prize pools.</p>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <label className="text-xs font-semibold text-gray-300">Scrim Title
              <input name="title" value={form.title} onChange={updateForm} required maxLength={80} placeholder="e.g. SquadUp Weekend Scrim" className="mt-2 w-full rounded-xl border border-white/[0.16] bg-[#170a31]/80 px-3 py-3 text-sm text-white outline-none focus:border-purple-400" />
            </label>
            <label className="text-xs font-semibold text-gray-300">Game
              <select name="game" value={form.game} onChange={updateForm} className="mt-2 w-full rounded-xl border border-white/[0.16] bg-[#170a31]/80 px-3 py-3 text-sm text-white outline-none focus:border-purple-400">
                <option value="BGMI">BGMI</option><option value="FREE_FIRE">Free Fire</option><option value="COD_MOBILE">COD Mobile</option>
              </select>
            </label>
            <label className="text-xs font-semibold text-gray-300">Mode
              <select name="mode" value={form.mode} onChange={updateForm} className="mt-2 w-full rounded-xl border border-white/[0.16] bg-[#170a31]/80 px-3 py-3 text-sm text-white outline-none focus:border-purple-400">
                <option value="SOLO">Solo — 100 slots</option><option value="DUO">Duo — 50 teams</option><option value="SQUAD">Squad — 16 teams</option>
              </select>
            </label>
            <label className="text-xs font-semibold text-gray-300">Map
              <input name="map" value={form.map} onChange={updateForm} required placeholder="Erangel" className="mt-2 w-full rounded-xl border border-white/[0.16] bg-[#170a31]/80 px-3 py-3 text-sm text-white outline-none focus:border-purple-400" />
            </label>
            <label className="text-xs font-semibold text-gray-300">Region
              <input name="region" value={form.region} onChange={updateForm} placeholder="India / Asia" className="mt-2 w-full rounded-xl border border-white/[0.16] bg-[#170a31]/80 px-3 py-3 text-sm text-white outline-none focus:border-purple-400" />
            </label>
            <label className="text-xs font-semibold text-gray-300">Registration Opens
              <input type="datetime-local" name="registrationOpensAt" value={form.registrationOpensAt} onChange={updateForm} required className="mt-2 w-full rounded-xl border border-white/[0.16] bg-[#170a31]/80 px-3 py-3 text-sm text-white outline-none focus:border-purple-400 [color-scheme:dark]" />
            </label>
            <label className="text-xs font-semibold text-gray-300">Registration Closes
              <input type="datetime-local" name="registrationClosesAt" value={form.registrationClosesAt} onChange={updateForm} required className="mt-2 w-full rounded-xl border border-white/[0.16] bg-[#170a31]/80 px-3 py-3 text-sm text-white outline-none focus:border-purple-400 [color-scheme:dark]" />
            </label>
            <label className="text-xs font-semibold text-gray-300">Scrim Starts At
              <input type="datetime-local" name="startsAt" value={form.startsAt} onChange={updateForm} required className="mt-2 w-full rounded-xl border border-white/[0.16] bg-[#170a31]/80 px-3 py-3 text-sm text-white outline-none focus:border-purple-400 [color-scheme:dark]" />
            </label>
            <label className="text-xs font-semibold text-gray-300">Number of Matches
              <select name="matchCount" value={form.matchCount} onChange={updateForm} className="mt-2 w-full rounded-xl border border-white/[0.16] bg-[#170a31]/80 px-3 py-3 text-sm text-white outline-none focus:border-purple-400">
                {[1, 2, 3, 4, 5, 6].map((n) => <option key={n} value={n}>{n === 1 ? '1 match' : `${n} matches (points add up)`}</option>)}
              </select>
            </label>
          </div>

          <label className="mt-4 block text-xs font-semibold text-gray-300">Description (optional)
            <textarea name="description" value={form.description} onChange={updateForm} rows={3} maxLength={500} placeholder="Rules, match format, and other details..." className="mt-2 w-full rounded-xl border border-white/[0.16] bg-[#170a31]/80 px-3 py-3 text-sm text-white outline-none focus:border-purple-400" />
          </label>

          <p className="mt-3 text-xs text-gray-500">Maximum capacity: <span className="font-bold text-purple-300">{slotLimits[form.mode]} {form.mode === 'SOLO' ? 'players' : 'team registrations'}</span>. Capacity is set automatically based on mode.</p>
          {(formError || createScrimError) && <p className="mt-3 text-sm text-red-400">{formError || createScrimError}</p>}
          {formSuccess && <p className="mt-3 text-sm text-green-400">{formSuccess}</p>}
          {createScrimSuccess && <p className="mt-2 text-xs text-green-400">{createScrimSuccess}</p>}

          <div className="mt-5 flex flex-wrap gap-3">
            <button type="submit" disabled={creatingScrim} className="rounded-xl bg-purple-600 px-5 py-3 text-sm font-bold text-white hover:bg-purple-500 disabled:cursor-not-allowed disabled:opacity-60">
              {creatingScrim ? 'Publishing...' : 'Publish Scrim'}
            </button>
            <button type="button" onClick={() => setShowCreateForm(false)} className="rounded-xl border border-white/[0.16] px-5 py-3 text-sm font-bold text-gray-300 hover:bg-white/[0.07]">Cancel</button>
          </div>
        </form>
      )}

      {loading ? (
        <div className="rounded-2xl glass py-12 text-center">
          <RefreshCw className="mx-auto animate-spin text-purple-400" size={28} />
          <p className="mt-3 text-sm text-gray-400">Loading scrims...</p>
        </div>
      ) : error ? (
        <div className="rounded-2xl border border-red-500/20 bg-red-500/5 py-10 text-center">
          <p className="text-sm text-red-400">{error}</p>
          <button
            onClick={onRetry}
            className="mt-4 rounded-lg bg-purple-600 px-4 py-2 text-xs font-bold text-white hover:bg-purple-500"
          >
            Try Again
          </button>
        </div>
      ) : scrims.length === 0 ? (
        <div className="rounded-2xl glass py-12 text-center">
          <Trophy className="mx-auto text-gray-500" size={30} />
          <p className="mt-3 text-sm text-gray-400">{scrimFilter === 'MINE' ? 'You have not created any scrims yet.' : 'No scrims have been published yet.'}</p>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {scrims.map((scrim) => (
            <div
              key={scrim._id}
              className="lift glass overflow-hidden rounded-2xl p-5 transition hover:border-purple-400/50"
            >
              <div className="game-photo photo-stadium relative -mx-5 -mt-5 mb-4 h-24 overflow-hidden bg-gradient-to-br from-[#5A2A9A] via-[#2A1650] to-[#1A0C38]">
                <div
                  className="absolute inset-0"
                  style={{ background: `radial-gradient(circle at 85% 30%, ${GAME_COLORS[scrim.game] || '#FF4D94'}66, transparent 60%)` }}
                />
                <span className="pointer-events-none absolute -bottom-3 left-4 max-w-[90%] select-none whitespace-nowrap font-display text-6xl font-extrabold uppercase leading-none tracking-wide text-white/10">
                  {scrim.map || scrim.game}
                </span>
                {scrim.status === 'REGISTRATION_OPEN' && (
                  <span className="anim-live absolute left-4 top-4 h-3 w-3 rounded-full bg-cyan-300" title="Registration open" />
                )}
                <div className="absolute right-4 top-4 rounded-xl bg-white/10 p-3 text-white backdrop-blur">
                  <Swords size={22} />
                </div>
              </div>

              <div className="flex items-start justify-between gap-3">
                <div>
                  <span className="rounded-md bg-purple-500/15 px-2 py-1 text-xs font-bold tracking-wide text-purple-300">
                    {scrim.game} {scrim.mode}
                  </span>
                  {(() => {
                    let me = {};
                    try { me = JSON.parse(localStorage.getItem('squadup_user') || '{}'); } catch { me = {}; }
                    const creatorId = typeof scrim.createdBy === 'string' ? scrim.createdBy : scrim.createdBy?._id;
                    const mine = Boolean(creatorId && (me._id || me.id) && creatorId.toString() === (me._id || me.id).toString());
                    return mine ? <span className="ml-2 rounded-md bg-green-500/15 px-2 py-1 text-xs font-bold tracking-wide text-green-300">YOUR SCRIM</span> : null;
                  })()}
                  <h3 className="mt-3 text-2xl">{scrim.title}{scrim.scrimNumber ? <span className="ml-2 text-xs font-semibold text-gray-500">#{scrim.scrimNumber}</span> : null}</h3>
                  <p className="mt-1 text-xs text-gray-400">
                    {scrim.region || 'Region not specified'}{scrim.createdBy?.username ? ` · by ${scrim.createdBy.username}` : ''}
                  </p>
                </div>
              </div>

              <div className="mt-5 grid grid-cols-2 gap-3 text-sm text-gray-300">
                <p className="flex items-center gap-2">
                  <Users size={14} /> {scrim.confirmedSlots || 0}/{scrim.maxSlots} Slots
                </p>
                <p className="flex items-center gap-2">
                  <MapPin size={14} /> {scrim.map || 'Map not specified'}
                </p>
                <p className="flex items-center gap-2">
                  <CalendarDays size={14} /> {formatDate(scrim.startsAt)}
                </p>
                <p className="flex items-center gap-2">
                  <Clock size={14} /> {formatTime(scrim.startsAt)}
                </p>
              </div>

              <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-purple-400 to-cyan-300"
                  style={{ width: `${Math.min(100, ((scrim.confirmedSlots || 0) / (scrim.maxSlots || 1)) * 100)}%` }}
                />
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-white/[0.14] pt-4">
                <span className={`text-xs font-semibold ${statusColor(scrim.status)}`}>
                  {statusLabel(scrim.status)}
                </span>
                <button
                  onClick={() => onView(scrim)}
                  className="flex items-center gap-2 rounded-lg bg-purple-600 px-4 py-2 text-xs font-bold text-white hover:bg-purple-500"
                >
                  View Scrim <ArrowRight size={13} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

// PLACEHOLDER
function Placeholder({ title, description }) {
  return (
    <div className="rounded-2xl glass px-5 py-16 text-center">
      <Gamepad2 className="mx-auto text-purple-400" size={40} />
      <h2 className="mt-4 text-2xl font-bold">{title}</h2>
      <p className="mt-2 text-sm text-gray-400">{description}</p>
    </div>
  );
}

export default Dashboard;
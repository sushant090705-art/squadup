import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Ban, Flag, Loader2, RefreshCw, Search, ShieldCheck, Users } from 'lucide-react';

import Avatar from '../components/media/Avatar';
import { getAdminOverview, getAdminUsers, getReports, reviewReport, setUserBan } from '../services/adminService';

const REASON_LABELS = {
  SPAM: 'Spam',
  ABUSE: 'Abuse',
  CHEATING: 'Cheating',
  FAKE_RESULTS: 'Fake results',
  IMPERSONATION: 'Impersonation',
  OTHER: 'Other',
};

function Card({ label, value, tone = 'text-white' }) {
  return (
    <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-4">
      <p className="text-[11px] font-semibold uppercase tracking-wider text-gray-400">{label}</p>
      <p className={`mt-1 text-3xl font-black ${tone}`}>{value ?? '—'}</p>
    </div>
  );
}

function ReportRow({ report, onDone }) {
  const [note, setNote] = useState(report.adminNote || '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function act(status, extra = {}) {
    if (extra.banUser && !window.confirm(`Ban ${report.targetUser?.username}? They will be logged out and cannot sign in.`)) return;
    setBusy(true);
    setError('');
    try {
      await reviewReport(report._id, { status, adminNote: note, ...extra });
      onDone();
    } catch (actError) {
      setError(actError.message);
      setBusy(false);
    }
  }

  const target = report.targetType === 'MESSAGE'
    ? `Chat message by ${report.targetUser?.username || 'unknown'}`
    : report.targetType === 'SQUAD'
      ? `Squad ${report.squad?.squadName || ''}`
      : report.targetType === 'SCRIM'
        ? `Scrim #${report.scrim?.scrimNumber || ''} ${report.scrim?.title || ''}`
        : `Player ${report.targetUser?.username || ''}`;

  return (
    <div className="rounded-2xl border border-white/10 bg-[#1a0d2d] p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="flex flex-wrap items-center gap-2 text-sm font-bold text-white">
            <span className="rounded-md bg-red-500/15 px-2 py-0.5 text-xs text-red-300">{REASON_LABELS[report.reason] || report.reason}</span>
            {target}
            {report.targetUser?.isBanned && <span className="rounded-md bg-orange-500/15 px-2 py-0.5 text-xs text-orange-300">Banned</span>}
          </p>
          <p className="mt-1 text-xs text-gray-500">By {report.reporter?.username || 'unknown'} · {new Date(report.createdAt).toLocaleString()}</p>
        </div>
        <span className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${report.status === 'OPEN' ? 'bg-amber-400/15 text-amber-200' : report.status === 'ACTION_TAKEN' ? 'bg-emerald-400/15 text-emerald-200' : 'bg-white/10 text-gray-300'}`}>{report.status.replace('_', ' ')}</span>
      </div>

      {report.messageText && (
        <blockquote className="mt-3 rounded-xl border-l-4 border-red-400/50 bg-black/20 px-3 py-2 text-sm text-gray-200">“{report.messageText}”</blockquote>
      )}
      {report.details && <p className="mt-2 text-sm text-gray-300"><strong className="text-white">Details:</strong> {report.details}</p>}

      {report.status === 'OPEN' ? (
        <div className="mt-3">
          <input value={note} onChange={(event) => setNote(event.target.value)} maxLength={500} placeholder="Admin note (also used as the ban reason)" className="w-full rounded-xl border border-white/15 bg-black/20 px-3 py-2 text-sm text-white outline-none focus:border-purple-400" />
          <div className="mt-2 flex flex-wrap gap-2">
            <button type="button" disabled={busy} onClick={() => act('DISMISSED')} className="rounded-lg border border-white/15 px-3 py-1.5 text-xs font-bold text-gray-200 hover:bg-white/10 disabled:opacity-50">Dismiss</button>
            <button type="button" disabled={busy} onClick={() => act('ACTION_TAKEN')} className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-500 disabled:opacity-50">Mark handled</button>
            {report.message && (
              <button type="button" disabled={busy} onClick={() => act('ACTION_TAKEN', { deleteMessage: true })} className="rounded-lg bg-orange-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-orange-500 disabled:opacity-50">Delete message</button>
            )}
            {report.targetUser && !report.targetUser.isBanned && (
              <button type="button" disabled={busy} onClick={() => act('ACTION_TAKEN', { banUser: true, deleteMessage: Boolean(report.message) })} className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-red-500 disabled:opacity-50">Ban user</button>
            )}
          </div>
        </div>
      ) : (
        <p className="mt-2 text-xs text-gray-500">Reviewed by {report.reviewedBy?.username || 'admin'}{report.adminNote ? ` · ${report.adminNote}` : ''}</p>
      )}
      {error && <p className="mt-2 text-xs text-red-400">{error}</p>}
    </div>
  );
}

function ReportsTab({ onChange }) {
  const [status, setStatus] = useState('OPEN');
  const [data, setData] = useState({ loading: true, reports: [], error: '' });

  const load = useCallback(() => {
    getReports(status)
      .then((result) => setData({ loading: false, reports: result.reports || [], error: '' }))
      .catch((error) => setData({ loading: false, reports: [], error: error.message }));
  }, [status]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div>
      <div className="mb-4 flex flex-wrap gap-2">
        {[['OPEN', 'Open'], ['ACTION_TAKEN', 'Handled'], ['DISMISSED', 'Dismissed'], ['ALL', 'All']].map(([value, label]) => (
          <button key={value} type="button" onClick={() => { setData((current) => ({ ...current, loading: true })); setStatus(value); }} className={`rounded-lg px-3 py-1.5 text-xs font-bold ${status === value ? 'bg-purple-600 text-white' : 'border border-white/15 text-gray-300 hover:bg-white/10'}`}>{label}</button>
        ))}
      </div>
      {data.loading ? (
        <div className="flex justify-center py-10 text-purple-300"><Loader2 className="animate-spin" /></div>
      ) : data.error ? (
        <p className="text-sm text-red-400">{data.error}</p>
      ) : data.reports.length === 0 ? (
        <p className="rounded-2xl border border-white/10 bg-white/[0.04] p-8 text-center text-sm text-gray-400">No reports here. 🎉</p>
      ) : (
        <div className="grid gap-3">
          {data.reports.map((report) => (
            <ReportRow key={report._id} report={report} onDone={() => { load(); onChange(); }} />
          ))}
        </div>
      )}
    </div>
  );
}

function UsersTab({ onChange }) {
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [bannedOnly, setBannedOnly] = useState(false);
  const [data, setData] = useState({ loading: true, users: [], error: '' });
  const [message, setMessage] = useState('');

  const load = useCallback(() => {
    getAdminUsers(query, bannedOnly)
      .then((result) => setData({ loading: false, users: result.users || [], error: '' }))
      .catch((error) => setData({ loading: false, users: [], error: error.message }));
  }, [query, bannedOnly]);

  useEffect(() => {
    load();
  }, [load]);

  async function toggleBan(user) {
    const banning = !user.isBanned;
    let reason = '';
    if (banning) {
      reason = window.prompt(`Ban ${user.username}? Reason (shown to them):`, '');
      if (reason === null) return;
    } else if (!window.confirm(`Unban ${user.username}?`)) {
      return;
    }
    try {
      const result = await setUserBan(user._id, banning, reason);
      setMessage(result.message);
      load();
      onChange();
    } catch (error) {
      setMessage(error.message);
    }
  }

  return (
    <div>
      <form
        onSubmit={(event) => { event.preventDefault(); setData((current) => ({ ...current, loading: true })); setQuery(search.trim()); }}
        className="mb-4 flex flex-wrap items-center gap-2"
      >
        <div className="relative min-w-0 flex-1">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" />
          <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search username or email" className="w-full rounded-xl border border-white/15 bg-black/20 py-2 pl-9 pr-3 text-sm text-white outline-none focus:border-purple-400" />
        </div>
        <button type="submit" className="rounded-xl bg-purple-600 px-4 py-2 text-sm font-bold text-white hover:bg-purple-500">Search</button>
        <label className="flex items-center gap-2 text-xs text-gray-300">
          <input type="checkbox" checked={bannedOnly} onChange={(event) => { setData((current) => ({ ...current, loading: true })); setBannedOnly(event.target.checked); }} className="accent-purple-500" /> Banned only
        </label>
      </form>
      {message && <p className="mb-3 text-sm text-green-300">{message}</p>}
      {data.loading ? (
        <div className="flex justify-center py-10 text-purple-300"><Loader2 className="animate-spin" /></div>
      ) : data.error ? (
        <p className="text-sm text-red-400">{data.error}</p>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-white/10 bg-[#1a0d2d]">
          <table className="w-full min-w-[620px] text-left text-sm">
            <thead className="bg-white/[0.04] text-[11px] uppercase tracking-wider text-gray-400">
              <tr><th className="px-4 py-3">User</th><th className="px-4 py-3">Joined</th><th className="px-4 py-3 text-center">Reports</th><th className="px-4 py-3">Status</th><th className="px-4 py-3 text-right">Action</th></tr>
            </thead>
            <tbody>
              {data.users.map((user) => (
                <tr key={user._id} className="border-t border-white/[0.07]">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <Avatar src={user.avatarUrl} name={user.username} size={30} />
                      <div className="min-w-0">
                        <p className="font-semibold text-white">{user.username} {user.isAdmin && <span className="ml-1 rounded bg-purple-500/20 px-1.5 text-[10px] text-purple-200">ADMIN</span>}</p>
                        <p className="truncate text-xs text-gray-500">{user.email}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-xs text-gray-400">{new Date(user.createdAt).toLocaleDateString()}</td>
                  <td className="px-4 py-3 text-center text-gray-300">{user.reports}</td>
                  <td className="px-4 py-3 text-xs">{user.isBanned ? <span className="text-red-300" title={user.banReason}>Banned{user.banReason ? ` · ${user.banReason}` : ''}</span> : <span className="text-green-300">Active</span>}</td>
                  <td className="px-4 py-3 text-right">
                    {!user.isAdmin && (
                      <button type="button" onClick={() => toggleBan(user)} className={`rounded-lg px-3 py-1.5 text-xs font-bold ${user.isBanned ? 'border border-white/15 text-gray-200 hover:bg-white/10' : 'bg-red-600 text-white hover:bg-red-500'}`}>{user.isBanned ? 'Unban' : 'Ban'}</button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {data.users.length === 0 && <p className="p-6 text-center text-sm text-gray-400">No users found.</p>}
        </div>
      )}
    </div>
  );
}

// Admin-only page: overview numbers, report queue and user bans.
function AdminPanel() {
  const [tab, setTab] = useState('reports');
  const [overview, setOverview] = useState(null);
  const [denied, setDenied] = useState('');

  const loadOverview = useCallback(() => {
    getAdminOverview()
      .then((data) => setOverview(data.overview))
      .catch((error) => setDenied(error.status === 403 ? 'This page is only for SquadUp admins.' : error.message));
  }, []);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  return (
    <main className="min-h-screen px-4 py-6 text-white sm:px-8">
      <div className="mx-auto max-w-6xl">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <Link to="/dashboard" className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/[0.05] px-4 py-2.5 text-sm font-semibold text-gray-200 hover:bg-white/10"><ArrowLeft size={16} /> Back to Dashboard</Link>
          {!denied && <button type="button" onClick={loadOverview} className="inline-flex items-center gap-2 rounded-xl border border-white/15 px-4 py-2.5 text-sm font-semibold text-gray-200 hover:bg-white/10"><RefreshCw size={15} /> Refresh</button>}
        </div>

        <header className="game-photo photo-room photo-wide relative mb-6 overflow-hidden rounded-[24px] border border-white/15 bg-gradient-to-br from-[#5A2A9A] via-[#2A1650] to-[#1A0C38] p-6 sm:p-8">
          <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.2em] text-purple-200"><ShieldCheck size={15} /> Admin</p>
          <h1 className="mt-3 text-4xl sm:text-5xl">Admin panel</h1>
          <p className="mt-2 text-sm text-gray-300">Review reports, remove bad messages and ban players who break the rules.</p>
        </header>

        {denied ? (
          <p className="rounded-2xl border border-red-400/25 bg-red-500/10 p-5 text-sm text-red-200">{denied}</p>
        ) : (
          <>
            <section className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-4">
              <Card label="Open reports" value={overview?.openReports} tone="text-amber-200" />
              <Card label="Users" value={overview?.users} />
              <Card label="New this week" value={overview?.newUsers} />
              <Card label="Banned" value={overview?.banned} tone="text-red-300" />
              <Card label="Squads" value={overview?.squads} />
              <Card label="Scrims" value={overview?.scrims} />
              <Card label="Active scrims" value={overview?.activeScrims} />
              <Card label="Chat msgs (7d)" value={overview?.messagesThisWeek} />
            </section>

            <div className="mb-4 flex gap-2">
              <button type="button" onClick={() => setTab('reports')} className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-bold ${tab === 'reports' ? 'bg-purple-600 text-white' : 'border border-white/15 text-gray-300 hover:bg-white/10'}`}><Flag size={15} /> Reports</button>
              <button type="button" onClick={() => setTab('users')} className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-bold ${tab === 'users' ? 'bg-purple-600 text-white' : 'border border-white/15 text-gray-300 hover:bg-white/10'}`}><Users size={15} /> Users</button>
            </div>

            {tab === 'reports' ? <ReportsTab onChange={loadOverview} /> : <UsersTab onChange={loadOverview} />}
            <p className="mt-6 flex items-center gap-2 text-xs text-gray-500"><Ban size={13} /> Banned players are logged out right away and cannot sign in again until unbanned.</p>
          </>
        )}
      </div>
    </main>
  );
}

export default AdminPanel;

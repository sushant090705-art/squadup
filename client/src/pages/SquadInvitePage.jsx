import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { CheckCircle2, Gamepad2, Loader2, MapPin, Users } from 'lucide-react';

import Avatar from '../components/media/Avatar';

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api';

// Public page behind a squad invite link.
function SquadInvitePage() {
  const { code } = useParams();
  const [squad, setSquad] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState('');
  const loggedIn = Boolean(localStorage.getItem('squadup_token'));

  useEffect(() => {
    let active = true;
    fetch(`${API_BASE_URL}/squads/invite/${encodeURIComponent(code)}`)
      .then(async (response) => {
        const data = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(data.message || 'This invite link is invalid.');
        if (active) setSquad(data.squad);
      })
      .catch((loadError) => active && setError(loadError.message))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [code]);

  async function sendRequest() {
    setBusy(true);
    setError('');
    try {
      const response = await fetch(`${API_BASE_URL}/squads/invite/${encodeURIComponent(code)}/join`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${localStorage.getItem('squadup_token')}`,
        },
        body: JSON.stringify({}),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.message || 'Could not send the request.');
      setDone('Request sent! You will get a notification when the owner replies.');
    } catch (sendError) {
      setError(sendError.message);
    } finally {
      setBusy(false);
    }
  }

  const next = encodeURIComponent(`/invite/${code}`);

  return (
    <main className="flex min-h-screen items-center justify-center p-4 text-white">
      <div className="anim-rise glass w-full max-w-md overflow-hidden rounded-[24px]">
        <div className="game-photo photo-squad relative h-32 bg-gradient-to-br from-[#5A2A9A] via-[#2A1650] to-[#1A0C38]">
          <Link to="/" className="absolute left-4 top-4 flex items-center gap-2 font-display text-xl font-extrabold">
            <span className="grid h-8 w-8 place-items-center rounded-lg bg-gradient-to-br from-purple-500 to-violet-500"><Gamepad2 size={17} /></span>
            <span>SQUAD<span className="text-purple-400">UP</span></span>
          </Link>
        </div>

        <div className="p-6">
          {loading ? (
            <div className="flex justify-center py-10 text-gray-400"><Loader2 className="animate-spin" /></div>
          ) : !squad ? (
            <div className="py-6 text-center">
              <h1 className="text-2xl">Invite not found</h1>
              <p className="mt-2 text-sm text-gray-400">{error}</p>
              <Link to="/dashboard" className="mt-5 inline-block text-sm font-bold text-purple-300">Go to SquadUp</Link>
            </div>
          ) : (
            <>
              <div className="relative z-10 -mt-16 mb-3">
                <Avatar src={squad.logoUrl} name={squad.squadName} shape="square" size={76} maxInitials={3} className="border-4 border-white/20" />
              </div>
              <p className="text-xs font-bold uppercase tracking-widest text-purple-300">You are invited to join</p>
              <h1 className="mt-1 text-3xl">{squad.squadName}</h1>
              <div className="mt-2 flex flex-wrap gap-3 text-xs text-gray-400">
                <span className="rounded-md bg-purple-500/15 px-2 py-1 font-bold text-purple-200">{squad.game}</span>
                {squad.region && <span className="inline-flex items-center gap-1"><MapPin size={13} /> {squad.region}</span>}
                <span className="inline-flex items-center gap-1"><Users size={13} /> {squad.members.length}/4 members</span>
              </div>
              {squad.description && <p className="mt-4 text-sm leading-6 text-gray-300">{squad.description}</p>}

              <div className="mt-4 flex -space-x-2">
                {squad.members.map((member) => (
                  <Avatar key={member._id} src={member.avatarUrl} name={member.username} size={34} className="ring-2 ring-[#1a0d2d]" />
                ))}
              </div>
              <p className="mt-2 text-xs text-gray-500">Led by {squad.owner?.username || 'the owner'}</p>

              {done ? (
                <div className="mt-6 flex items-start gap-2 rounded-xl border border-green-400/30 bg-green-500/10 p-4 text-sm text-green-300">
                  <CheckCircle2 size={18} className="mt-0.5 shrink-0" /> {done}
                </div>
              ) : squad.status === 'FULL' ? (
                <p className="mt-6 rounded-xl border border-yellow-400/30 bg-yellow-500/10 p-4 text-sm text-yellow-300">This squad is full right now.</p>
              ) : loggedIn ? (
                <button type="button" onClick={sendRequest} disabled={busy} className="mt-6 w-full rounded-xl bg-purple-600 px-5 py-3 text-sm font-bold text-white hover:bg-purple-500 disabled:opacity-50">
                  {busy ? 'Sending...' : 'Send join request'}
                </button>
              ) : (
                <div className="mt-6 grid gap-2">
                  <Link to={`/login?next=${next}`} className="rounded-xl bg-purple-600 px-5 py-3 text-center text-sm font-bold text-white hover:bg-purple-500">Log in to join</Link>
                  <Link to={`/register?next=${next}`} className="rounded-xl border border-white/20 px-5 py-3 text-center text-sm font-bold text-gray-200 hover:bg-white/10">Create an account</Link>
                </div>
              )}
              {error && <p className="mt-3 text-sm text-red-400">{error}</p>}
              {loggedIn && !done && (
                <p className="mt-3 text-center text-xs text-gray-500">You need a player profile for {squad.game} first. <Link to="/profile" className="text-purple-300">Set it up</Link></p>
              )}
            </>
          )}
        </div>
      </div>
    </main>
  );
}

export default SquadInvitePage;

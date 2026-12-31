import { useEffect, useState } from 'react';
import { Ban } from 'lucide-react';

import Avatar from '../media/Avatar';
import { loadBlocked, unblockPlayer, useBlockedList } from '../../services/safetyService';

// Profile section listing blocked players, with unblock.
function BlockedPlayers() {
  const blocked = useBlockedList();
  const [error, setError] = useState('');

  useEffect(() => {
    loadBlocked(true);
  }, []);

  async function unblock(user) {
    setError('');
    try {
      await unblockPlayer(user._id);
    } catch (unblockError) {
      setError(unblockError.message);
    }
  }

  return (
    <section className="glass anim-rise mt-8 rounded-[24px] p-6">
      <h2 className="flex items-center gap-2 text-2xl"><Ban size={20} className="text-orange-400" /> Blocked players</h2>
      <p className="mt-1 text-sm text-gray-400">You don't see chat messages from players you block. Block someone from the ⋮ menu on their chat message.</p>
      {blocked.length === 0 ? (
        <p className="mt-4 text-sm text-gray-500">You haven't blocked anyone.</p>
      ) : (
        <div className="mt-4 grid gap-2 sm:grid-cols-2">
          {blocked.map((user) => (
            <div key={user._id} className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2">
              <div className="flex min-w-0 items-center gap-2">
                <Avatar src={user.avatarUrl} name={user.username} size={30} />
                <span className="truncate text-sm font-semibold text-white">{user.username}</span>
              </div>
              <button type="button" onClick={() => unblock(user)} className="rounded-lg border border-white/15 px-3 py-1.5 text-xs font-bold text-gray-200 hover:bg-white/10">Unblock</button>
            </div>
          ))}
        </div>
      )}
      {error && <p className="mt-2 text-xs text-red-400">{error}</p>}
    </section>
  );
}

export default BlockedPlayers;

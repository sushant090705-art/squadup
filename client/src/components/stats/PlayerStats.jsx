import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { BarChart3, Crosshair, Loader2, Swords, Target, Trophy } from 'lucide-react';

import { fetchPlayerStats } from '../../services/statsService';

const GAME_LABELS = { BGMI: 'BGMI', FREE_FIRE: 'Free Fire', COD_MOBILE: 'COD Mobile' };

function Stat({ icon: Icon, label, value, sub }) {
  return (
    <div className="rounded-xl border border-white/10 bg-white/[0.04] p-4">
      <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-gray-400"><Icon size={13} /> {label}</p>
      <p className="mt-1.5 text-2xl font-black text-white">{value}</p>
      {sub && <p className="text-[11px] text-gray-500">{sub}</p>}
    </div>
  );
}

// Career numbers for one player, from completed scrims.
function PlayerStats({ playerId }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [view, setView] = useState('overall');

  useEffect(() => {
    if (!playerId) return undefined;
    let active = true;
    fetchPlayerStats(playerId)
      .then((result) => active && setData(result))
      .catch((loadError) => active && setError(loadError.message));
    return () => {
      active = false;
    };
  }, [playerId]);

  if (!playerId) return null;

  const stats = data?.[view];

  return (
    <section className="glass anim-rise mb-8 rounded-[24px] p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 text-2xl"><BarChart3 size={22} className="text-purple-300" /> My Stats</h2>
        <div className="inline-flex rounded-xl border border-white/15 bg-white/[0.04] p-1">
          {[['overall', 'All time'], ['season', 'This season']].map(([value, label]) => (
            <button key={value} type="button" onClick={() => setView(value)} className={`rounded-lg px-3 py-1.5 text-xs font-bold ${view === value ? 'bg-purple-600 text-white' : 'text-gray-300 hover:text-white'}`}>{label}</button>
          ))}
        </div>
      </div>

      {error ? (
        <p className="mt-4 text-sm text-red-300">{error}</p>
      ) : !data ? (
        <div className="flex justify-center py-8 text-purple-300"><Loader2 className="animate-spin" /></div>
      ) : stats.scrims === 0 ? (
        <p className="mt-4 text-sm text-gray-400">No completed scrims {view === 'season' ? 'this season' : 'yet'}. Join a scrim and your stats show up here once results are published.</p>
      ) : (
        <>
          <div className="mt-5 grid grid-cols-2 gap-3 md:grid-cols-4">
            <Stat icon={Trophy} label="Points" value={stats.points} sub={`${stats.avgPoints} per match`} />
            <Stat icon={Crosshair} label="Wins" value={stats.wins} sub={`${stats.matches} matches`} />
            <Stat icon={Swords} label="Team kills" value={stats.kills} sub={`${stats.avgKills} per match`} />
            <Stat icon={Target} label="Scrims" value={stats.scrims} />
          </div>

          {view === 'overall' && data.byGame.length > 1 && (
            <div className="mt-4 flex flex-wrap gap-2 text-xs">
              {data.byGame.map((row) => (
                <span key={row.game} className="rounded-lg border border-white/10 bg-white/[0.04] px-3 py-1.5 text-gray-300">
                  <strong className="text-white">{GAME_LABELS[row.game] || row.game}</strong> · {row.points} pts · {row.wins} wins
                </span>
              ))}
            </div>
          )}

          {data.recent.length > 0 && (
            <div className="mt-5">
              <p className="mb-2 text-xs font-bold uppercase tracking-wider text-gray-400">Recent scrims</p>
              <div className="divide-y divide-white/[0.07] rounded-xl border border-white/10">
                {data.recent.map((row) => (
                  <Link key={row.scrimId} to={`/scrims/${row.scrimId}/leaderboard`} className="flex items-center justify-between gap-3 px-4 py-3 text-sm hover:bg-white/[0.04]">
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-white">#{row.scrimNumber} {row.title}</p>
                      <p className="text-xs text-gray-500">{GAME_LABELS[row.game] || row.game} · {new Date(row.startsAt).toLocaleDateString()}{row.matches > 1 ? ` · ${row.matches} matches` : ''}</p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="font-black text-purple-200">{row.points} pts</p>
                      <p className="text-xs text-gray-500">{row.kills} kills · {row.wins} win(s)</p>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </section>
  );
}

export default PlayerStats;

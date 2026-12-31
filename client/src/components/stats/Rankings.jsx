import { useEffect, useState } from 'react';
import { Crown, Loader2, Medal, Swords, Trophy } from 'lucide-react';

import Avatar from '../media/Avatar';
import { fetchSeasonLeaderboard } from '../../services/statsService';

const GAMES = [
  { value: '', label: 'All games' },
  { value: 'BGMI', label: 'BGMI' },
  { value: 'FREE_FIRE', label: 'Free Fire' },
  { value: 'COD_MOBILE', label: 'COD Mobile' },
];

function rankStyle(rank) {
  if (rank === 1) return 'border-amber-300/60 bg-amber-300/20 text-amber-200';
  if (rank === 2) return 'border-slate-300/50 bg-slate-300/15 text-slate-200';
  if (rank === 3) return 'border-orange-400/50 bg-orange-400/15 text-orange-200';
  return 'border-white/10 bg-white/[0.04] text-gray-300';
}

function Toggle({ options, value, onChange }) {
  return (
    <div className="inline-flex rounded-xl border border-white/15 bg-white/[0.04] p-1">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          onClick={() => onChange(option.value)}
          className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${value === option.value ? 'bg-purple-600 text-white' : 'text-gray-300 hover:text-white'}`}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

// Season / all-time rankings built from completed scrim results.
function Rankings() {
  const [period, setPeriod] = useState('month');
  const [type, setType] = useState('players');
  const [game, setGame] = useState('');
  const [state, setState] = useState({ loading: true, rows: [], error: '' });

  useEffect(() => {
    let active = true;
    fetchSeasonLeaderboard({ period, type, game })
      .then((data) => active && setState({ loading: false, rows: data.leaderboard || [], error: '' }))
      .catch((error) => active && setState({ loading: false, rows: [], error: error.message }));
    return () => {
      active = false;
    };
  }, [period, type, game]);

  function change(setter) {
    return (value) => {
      setState((current) => ({ ...current, loading: true }));
      setter(value);
    };
  }

  const monthName = new Date().toLocaleString(undefined, { month: 'long', year: 'numeric' });
  const top = state.rows.slice(0, 3);

  return (
    <div className="anim-rise">
      <section className="game-photo photo-stadium photo-wide relative mb-6 overflow-hidden rounded-[24px] border border-white/15 bg-gradient-to-br from-[#5A2A9A] via-[#2A1650] to-[#1A0C38] p-6 sm:p-8">
        <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.2em] text-purple-200"><Medal size={15} /> Rankings</p>
        <h2 className="mt-3 text-4xl sm:text-5xl">{period === 'month' ? `Season · ${monthName}` : 'All-time legends'}</h2>
        <p className="mt-2 max-w-xl text-sm text-gray-300">Points from every completed scrim add up here. Play more, place higher, climb the table.</p>
      </section>

      <div className="mb-5 flex flex-wrap items-center gap-3">
        <Toggle options={[{ value: 'month', label: 'This season' }, { value: 'all', label: 'All time' }]} value={period} onChange={change(setPeriod)} />
        <Toggle options={[{ value: 'players', label: 'Players' }, { value: 'squads', label: 'Squads' }]} value={type} onChange={change(setType)} />
        <select
          value={game}
          onChange={(event) => change(setGame)(event.target.value)}
          className="rounded-xl border border-white/15 bg-[#170a31]/80 px-3 py-2 text-xs font-bold text-white outline-none"
        >
          {GAMES.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
        </select>
      </div>

      {state.loading ? (
        <div className="flex justify-center py-16 text-purple-300"><Loader2 className="animate-spin" size={28} /></div>
      ) : state.error ? (
        <p className="rounded-xl border border-red-400/25 bg-red-500/10 p-4 text-sm text-red-300">{state.error}</p>
      ) : state.rows.length === 0 ? (
        <div className="glass rounded-2xl px-5 py-14 text-center">
          <Trophy className="mx-auto text-purple-300" size={34} />
          <p className="mt-3 font-bold">No results yet</p>
          <p className="mt-1 text-sm text-gray-400">Rankings fill up once hosts publish scrim results{type === 'squads' ? ' for squad scrims' : ''}.</p>
        </div>
      ) : (
        <>
          <div className="mb-5 grid gap-3 sm:grid-cols-3">
            {top.map((row) => (
              <div key={row.id} className={`glass flex items-center gap-3 rounded-2xl border p-4 ${row.rank === 1 ? 'border-amber-300/40' : 'border-white/10'}`}>
                <div className="relative">
                  <Avatar src={row.imageUrl} name={row.name} shape={type === 'squads' ? 'square' : 'circle'} size={48} maxInitials={2} />
                  {row.rank === 1 && <Crown size={18} className="absolute -right-2 -top-3 text-amber-300" />}
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-gray-400">#{row.rank}</p>
                  <p className="truncate font-bold text-white">{row.name}</p>
                  <p className="text-xs text-purple-200">{row.points} pts · {row.wins} wins</p>
                </div>
              </div>
            ))}
          </div>

          <div className="overflow-x-auto rounded-2xl border border-white/10 bg-[#1a0d2d]">
            <table className="w-full min-w-[560px] text-left text-sm">
              <thead className="bg-white/[0.04] text-[11px] uppercase tracking-wider text-gray-400">
                <tr>
                  <th className="px-4 py-3">Rank</th>
                  <th className="px-4 py-3">{type === 'squads' ? 'Squad' : 'Player'}</th>
                  <th className="px-3 py-3 text-center">Scrims</th>
                  <th className="px-3 py-3 text-center">Matches</th>
                  <th className="px-3 py-3 text-center">Wins</th>
                  <th className="px-3 py-3 text-center"><span className="inline-flex items-center gap-1"><Swords size={12} /> Kills</span></th>
                  <th className="px-4 py-3 text-right">Points</th>
                </tr>
              </thead>
              <tbody>
                {state.rows.map((row) => (
                  <tr key={row.id} className="border-t border-white/[0.07] hover:bg-white/[0.035]">
                    <td className="px-4 py-3"><span className={`inline-flex h-8 min-w-8 items-center justify-center rounded-lg border px-2 text-sm font-black ${rankStyle(row.rank)}`}>{row.rank}</span></td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <Avatar src={row.imageUrl} name={row.name} shape={type === 'squads' ? 'square' : 'circle'} size={32} maxInitials={2} />
                        <span className="font-semibold text-white">{row.name}</span>
                      </div>
                    </td>
                    <td className="px-3 py-3 text-center text-gray-300">{row.scrims}</td>
                    <td className="px-3 py-3 text-center text-gray-300">{row.matches}</td>
                    <td className="px-3 py-3 text-center text-gray-300">{row.wins}</td>
                    <td className="px-3 py-3 text-center text-gray-300">{row.kills}</td>
                    <td className="px-4 py-3 text-right text-lg font-black text-purple-200">{row.points}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-3 text-[11px] text-gray-500">Kills are team kills from scrim results. Season resets on the 1st of every month.</p>
        </>
      )}
    </div>
  );
}

export default Rankings;

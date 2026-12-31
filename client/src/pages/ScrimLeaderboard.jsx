import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  CalendarDays,
  Crown,
  Gamepad2,
  MapPin,
  RefreshCw,
  Swords,
  Trophy,
  Users,
} from 'lucide-react';
import { getScrimById, getScrimLeaderboard } from '../services/scrimServices';
import Avatar from '../components/media/Avatar';
import ShareButtons from '../components/ShareButtons';

function formatDate(value) {
  if (!value) return 'Date not set';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Date not set';
  return date.toLocaleString([], {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function getRankStyle(rank) {
  if (rank === 1) return 'border-amber-300/40 bg-amber-400/10 text-amber-200';
  if (rank === 2) return 'border-slate-300/30 bg-slate-300/10 text-slate-200';
  if (rank === 3) return 'border-orange-300/30 bg-orange-400/10 text-orange-200';
  return 'border-white/10 bg-white/[0.04] text-purple-100';
}

function ScrimLeaderboard() {
  const { scrimId } = useParams();
  const [scrim, setScrim] = useState(null);
  const [leaderboard, setLeaderboard] = useState([]);
  const [published, setPublished] = useState(false);
  const [meta, setMeta] = useState({ final: false, matchCount: 1, matchesSubmitted: [] });
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const loadData = useCallback(async (isRefresh = false) => {
    if (!scrimId) {
      setError('Scrim ID is missing.');
      setLoading(false);
      return;
    }

    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError('');

    try {
      const [scrimResponse, leaderboardResponse] = await Promise.all([
        getScrimById(scrimId),
        getScrimLeaderboard(scrimId),
      ]);

      const scrimData = scrimResponse?.scrim || scrimResponse?.data?.scrim || null;
      if (!scrimData) throw new Error('Scrim details could not be loaded.');

      setScrim(scrimData);
      setLeaderboard(Array.isArray(leaderboardResponse?.leaderboard) ? leaderboardResponse.leaderboard : []);
      setPublished(Boolean(leaderboardResponse?.published));
      setMeta({
        final: leaderboardResponse?.final ?? Boolean(leaderboardResponse?.published),
        matchCount: leaderboardResponse?.matchCount || scrimData.matchCount || 1,
        matchesSubmitted: leaderboardResponse?.matchesSubmitted || [],
      });
    } catch (loadError) {
      setError(loadError.message || 'Unable to load leaderboard.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [scrimId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const multi = meta.matchCount > 1;
  const matchNumbers = Array.from({ length: meta.matchCount }, (_, i) => i + 1);

  const totalKills = useMemo(
    () => leaderboard.reduce((total, row) => total + (Number(row.kills) || 0), 0),
    [leaderboard],
  );

  const winner = leaderboard[0];

  return (
    <main className="min-h-screen bg-[#10071f] px-4 py-6 text-white sm:px-6 lg:px-8">
      <div className="mx-auto max-w-6xl">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <Link
            to="/dashboard"
            className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/[0.05] px-4 py-2.5 text-sm font-semibold text-gray-200 transition hover:border-purple-400/50 hover:bg-purple-500/10"
          >
            <ArrowLeft size={16} /> Back to Dashboard
          </Link>
          <button
            type="button"
            onClick={() => loadData(true)}
            disabled={loading || refreshing}
            className="inline-flex items-center gap-2 rounded-xl border border-purple-300/25 bg-purple-500/10 px-4 py-2.5 text-sm font-semibold text-purple-100 transition hover:bg-purple-500/20 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <RefreshCw size={15} className={refreshing ? 'animate-spin' : ''} />
            Refresh leaderboard
          </button>
        </div>

        {loading ? (
          <div className="rounded-3xl border border-white/10 bg-white/[0.04] px-5 py-16 text-center">
            <RefreshCw className="mx-auto animate-spin text-purple-300" size={30} />
            <p className="mt-4 text-sm text-gray-300">Loading scrim leaderboard...</p>
          </div>
        ) : error ? (
          <div className="rounded-2xl border border-red-400/25 bg-red-500/10 p-5 text-sm text-red-200">
            {error}
          </div>
        ) : (
          <>
            <section className="game-photo photo-stadium photo-wide relative overflow-hidden rounded-3xl border border-purple-300/20 bg-gradient-to-br from-[#51258a] via-[#281344] to-[#160b2b] p-6 sm:p-8">
              <div className="pointer-events-none absolute -right-16 -top-24 h-72 w-72 rounded-full bg-purple-400/20 blur-3xl" />
              <div className="pointer-events-none absolute -bottom-28 left-1/3 h-64 w-64 rounded-full bg-fuchsia-500/10 blur-3xl" />
              <div className="relative">
                <div className="flex flex-wrap items-center gap-2 text-xs font-bold uppercase tracking-[0.16em] text-purple-200">
                  <Trophy size={15} /> Match leaderboard
                  <span className={`rounded-full px-2.5 py-1 tracking-normal ${published && meta.final ? 'bg-emerald-400/15 text-emerald-200' : published ? 'bg-cyan-400/15 text-cyan-200' : 'bg-amber-300/15 text-amber-200'}`}>
                    {published && meta.final ? 'Final' : published ? `Live · ${meta.matchesSubmitted.length}/${meta.matchCount} matches` : 'Not published'}
                  </span>
                </div>
                <h1 className="mt-4 max-w-3xl break-words text-3xl font-black sm:text-4xl md:text-5xl">
                  {scrim.title || 'Scrim leaderboard'}
                </h1>
                <div className="mt-5 flex flex-wrap gap-x-5 gap-y-3 text-sm text-purple-100/80">
                  <span className="inline-flex items-center gap-2"><Gamepad2 size={16} /> {scrim.game || 'Game'} · {scrim.mode || 'Mode'}</span>
                  {scrim.map && <span className="inline-flex items-center gap-2"><MapPin size={16} /> {scrim.map}</span>}
                  <span className="inline-flex items-center gap-2"><CalendarDays size={16} /> {formatDate(scrim.startsAt)}</span>
                  {multi && <span className="inline-flex items-center gap-2"><Swords size={16} /> {meta.matchCount} matches</span>}
                </div>
                {published && (
                  <div className="mt-6">
                    <ShareButtons scrimId={scrim._id} title={scrim.title} />
                  </div>
                )}
              </div>
            </section>

            {!published || leaderboard.length === 0 ? (
              <section className="mt-6 rounded-2xl border border-white/10 bg-white/[0.04] px-5 py-14 text-center">
                <Trophy className="mx-auto text-purple-300" size={36} />
                <h2 className="mt-4 text-xl font-bold">Leaderboard not available yet</h2>
                <p className="mx-auto mt-2 max-w-lg text-sm leading-6 text-gray-400">
                  The host has not published any match results yet. Check again after the results are submitted.
                </p>
              </section>
            ) : (
              <>
                <section className="mt-6 grid gap-3 sm:grid-cols-3">
                  <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-4">
                    <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-gray-400"><Users size={15} /> Teams scored</div>
                    <p className="mt-2 text-3xl font-black">{leaderboard.length}</p>
                  </div>
                  <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-4">
                    <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-gray-400"><Swords size={15} /> Total kills</div>
                    <p className="mt-2 text-3xl font-black">{totalKills}</p>
                  </div>
                  <div className="rounded-2xl border border-amber-300/20 bg-amber-400/[0.07] p-4">
                    <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-amber-200"><Crown size={15} /> Top team</div>
                    <p className="mt-2 truncate text-xl font-black text-amber-100">{winner?.teamName || '—'}</p>
                    <p className="mt-1 text-xs text-amber-100/70">{winner ? `${winner.points} points` : 'No winner yet'}</p>
                  </div>
                </section>

                {winner && (
                  <section className="mt-6 overflow-hidden rounded-2xl border border-amber-300/25 bg-gradient-to-r from-amber-400/10 via-purple-500/10 to-transparent p-5 sm:p-6">
                    <div className="flex flex-wrap items-center justify-between gap-4">
                      <div className="flex items-center gap-4">
                        {winner.logoUrl ? (
                          <Avatar src={winner.logoUrl} name={winner.teamName} shape="square" size={56} className="ring-2 ring-amber-300" />
                        ) : (
                          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-300 text-[#26133d]"><Crown size={28} /></div>
                        )}
                        <div className="min-w-0">
                          <p className="text-xs font-bold uppercase tracking-widest text-amber-200">{!meta.final ? 'Currently leading' : multi ? 'Overall winner' : 'Match winner'}</p>
                          <h2 className="mt-1 break-words text-2xl font-black text-white">{winner.teamName}</h2>
                          <p className="mt-1 text-sm text-gray-300">{multi ? `${winner.wins || 0} win(s) · ${winner.kills} kills` : `Placement #${winner.placement} · ${winner.kills} kills`}</p>
                        </div>
                      </div>
                      <div className="text-left sm:text-right">
                        <p className="text-4xl font-black text-amber-200">{winner.points}</p>
                        <p className="text-xs font-semibold uppercase tracking-wider text-gray-400">Total points</p>
                      </div>
                    </div>
                  </section>
                )}

                <section className="mt-6 overflow-hidden rounded-2xl border border-white/10 bg-[#1a0d2d]">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-4 py-4 sm:px-6">
                    <div>
                      <h2 className="text-xl font-black">{meta.final ? (multi ? 'Overall standings' : 'Final standings') : 'Live standings'}</h2>
                      <p className="mt-1 text-xs text-gray-400">{multi ? 'Points from every match added together' : 'Official results published by the scrim host'}</p>
                    </div>
                    <span className="rounded-lg bg-purple-500/15 px-3 py-1.5 text-xs font-bold text-purple-200">BMPS scoring · 1 point per kill</span>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[620px] text-left text-sm">
                      <thead className="bg-white/[0.04] text-[11px] uppercase tracking-wider text-gray-400">
                        <tr>
                          <th className="px-4 py-4 sm:px-6">Rank</th>
                          <th className="px-4 py-4">Team / Slot</th>
                          {multi ? (
                            <>
                              {matchNumbers.map((n) => <th key={n} className="px-3 py-4 text-center">M{n}</th>)}
                              <th className="px-3 py-4 text-center">Wins</th>
                            </>
                          ) : (
                            <th className="px-4 py-4 text-center">Place</th>
                          )}
                          <th className="px-4 py-4 text-center">Kills</th>
                          <th className="px-4 py-4 text-right sm:px-6">Points</th>
                        </tr>
                      </thead>
                      <tbody>
                        {leaderboard.map((row, index) => {
                          const rank = Number(row.rank) || index + 1;
                          return (
                            <tr key={row.registrationId || `${rank}-${row.teamName}`} className="border-t border-white/[0.07] transition hover:bg-white/[0.035]">
                              <td className="px-4 py-3.5 sm:px-6">
                                <span className={`inline-flex h-9 min-w-9 items-center justify-center rounded-xl border px-2 font-black ${getRankStyle(rank)}`}>{rank}</span>
                              </td>
                              <td className="px-4 py-3.5">
                                <div className="flex items-center gap-3">
                                  <Avatar src={row.logoUrl || (row.players?.length === 1 ? row.players[0].avatarUrl : null)} name={row.teamName || 'Team'} shape={row.logoUrl ? 'square' : 'circle'} size={36} maxInitials={2} />
                                  <div className="min-w-0">
                                    <p className="font-bold text-white">{row.teamName || 'Unknown team'}</p>
                                    <div className="mt-1 flex items-center gap-2">
                                      {row.players?.length > 1 && (
                                        <div className="flex -space-x-2">
                                          {row.players.map((player) => (
                                            <Avatar key={player._id || player.username} src={player.avatarUrl} name={player.username} size={20} className="ring-2 ring-[#1a0d2d]" />
                                          ))}
                                        </div>
                                      )}
                                      {row.slotNumber ? <p className="text-xs text-gray-500">Slot {row.slotNumber}</p> : null}
                                    </div>
                                  </div>
                                </div>
                              </td>
                              {multi ? (
                                <>
                                  {matchNumbers.map((n) => {
                                    const match = row.matches?.find((item) => item.match === n);
                                    return (
                                      <td key={n} className="px-3 py-3.5 text-center">
                                        {match ? (
                                          <>
                                            <span className="block font-bold text-gray-100">{match.points}</span>
                                            <span className="block text-[10px] text-gray-500">#{match.placement} · {match.kills}k</span>
                                          </>
                                        ) : <span className="text-gray-600">—</span>}
                                      </td>
                                    );
                                  })}
                                  <td className="px-3 py-3.5 text-center font-semibold text-gray-200">{row.wins || 0}</td>
                                </>
                              ) : (
                                <td className="px-4 py-3.5 text-center font-semibold text-gray-200">{row.placement}</td>
                              )}
                              <td className="px-4 py-3.5 text-center font-semibold text-gray-200">{row.kills}</td>
                              <td className="px-4 py-3.5 text-right sm:px-6"><span className="text-xl font-black text-purple-200">{row.points}</span></td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </section>
              </>
            )}
          </>
        )}
      </div>
    </main>
  );
}

export default ScrimLeaderboard;

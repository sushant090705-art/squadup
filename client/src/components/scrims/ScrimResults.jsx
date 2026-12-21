import { useEffect, useState } from 'react';
import { Trophy } from 'lucide-react';
import {
  getScrimLeaderboard,
  saveScrimResults
} from '../../services/scrimServices';

// BMPS-style placement points. Every kill adds 1 point.
const PLACEMENT_POINTS = {
  1: 10,
  2: 6,
  3: 5,
  4: 4,
  5: 3,
  6: 2,
  7: 1,
  8: 1
};

function ScrimResults({ scrim, isHost, registrations = [] }) {
  const [leaderboard, setLeaderboard] = useState([]);
  const [editing, setEditing] = useState(false);
  const [rows, setRows] = useState({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const started = ['IN_PROGRESS', 'COMPLETED'].includes(scrim.status);

  const confirmed = registrations.filter(
    (reg) => reg.status === 'CONFIRMED'
  );

  async function loadLeaderboard() {
    try {
      const data = await getScrimLeaderboard(scrim._id);
      setLeaderboard(data.leaderboard || []);
    } catch {
      setLeaderboard([]);
    }
  }

  useEffect(() => {
    setEditing(false);
    setError('');
    setMessage('');
    loadLeaderboard();

    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scrim._id]);

  function teamLabel(reg) {
    return (
      reg.squad?.squadName ||
      (reg.players || [])
        .map((player) => player.username || 'Player')
        .join(' + ')
    );
  }

  function startEditing() {
    const initial = {};

    confirmed.forEach((reg) => {
      const saved = leaderboard.find(
        (row) => String(row.registrationId) === String(reg._id)
      );

      initial[reg._id] = {
        placement: saved?.placement ?? reg.placement ?? '',
        kills: saved?.kills ?? reg.kills ?? ''
      };
    });

    setRows(initial);
    setError('');
    setMessage('');
    setEditing(true);
  }

  function updateRow(registrationId, field, value) {
    setRows((current) => ({
      ...current,
      [registrationId]: {
        ...current[registrationId],
        [field]: value
      }
    }));
  }

  async function handleSave() {
    const token = localStorage.getItem('squadup_token');

    if (!token) {
      setError('Your session has expired. Please log in again.');
      return;
    }

    if (confirmed.length === 0) {
      setError('There are no confirmed teams in this scrim.');
      return;
    }

    // Every confirmed team must have a placement and kills value.
    for (const reg of confirmed) {
      const placementValue = rows[reg._id]?.placement;
      const killsValue = rows[reg._id]?.kills;

      if (
        placementValue === '' ||
        placementValue === undefined ||
        killsValue === '' ||
        killsValue === undefined
      ) {
        setError(
          'Enter placement and kills for every confirmed team before publishing results.'
        );
        return;
      }

      const placement = Number(placementValue);
      const kills = Number(killsValue);

      if (
        !Number.isInteger(placement) ||
        placement < 1 ||
        placement > confirmed.length
      ) {
        setError(
          `Placement must be a whole number between 1 and ${confirmed.length}.`
        );
        return;
      }

      if (
        !Number.isInteger(kills) ||
        kills < 0 ||
        kills > 99
      ) {
        setError('Kills must be a whole number between 0 and 99.');
        return;
      }
    }

    const results = confirmed.map((reg) => ({
      registrationId: reg._id,
      placement: Number(rows[reg._id].placement),
      kills: Number(rows[reg._id].kills)
    }));

    // A placement can only be assigned to one team.
    const placements = results.map((item) => item.placement);

    if (new Set(placements).size !== placements.length) {
      setError('Each team must have a different placement.');
      return;
    }

    try {
      setSaving(true);
      setError('');
      setMessage('');

      const data = await saveScrimResults(
        scrim._id,
        results,
        token
      );

      setLeaderboard(data.leaderboard || []);
      setMessage(data.message || 'Results saved successfully.');
      setEditing(false);
    } catch (err) {
      setError(err.message || 'Unable to save results.');
    } finally {
      setSaving(false);
    }
  }

  if (!started && leaderboard.length === 0) return null;

  return (
    <div className="glass anim-pop mt-5 rounded-xl p-4 md:p-5">
      <div className="flex items-center justify-between">
        <h3 className="flex items-center gap-2 text-2xl text-purple-100">
          <Trophy size={20} className="text-amber-300" />
          Leaderboard
        </h3>

        {isHost && started && !editing && confirmed.length > 0 && (
          <button
            type="button"
            onClick={startEditing}
            className="rounded-lg border border-purple-300/50 px-4 py-2 text-sm font-bold text-purple-100 hover:bg-purple-500/20"
          >
            {leaderboard.length ? 'Edit Results' : 'Enter Results'}
          </button>
        )}
      </div>

      {editing ? (
        <div className="mt-3">
          <p className="mb-3 text-sm text-gray-300">
            <strong className="text-white">BMPS Scoring:</strong> 1st: 10, 2nd: 6, 3rd: 5, 4th: 4,
            5th: 3, 6th: 2, 7th: 1, 8th: 1. 9th onwards: 0.
            Every kill adds 1 point.
          </p>

          <div className="max-h-64 space-y-2 overflow-y-auto pr-1">
            {confirmed.map((reg) => (
              <div
                key={reg._id}
                className="flex items-center gap-2 rounded-lg bg-[#170a31]/80 px-3 py-2.5 text-sm"
              >
                <span className="min-w-0 flex-1 truncate font-semibold text-white">
                  #{reg.slotNumber} {teamLabel(reg)}
                </span>

                <input
                  type="number"
                  min="1"
                  max={confirmed.length}
                  step="1"
                  placeholder="Place"
                  value={rows[reg._id]?.placement ?? ''}
                  onChange={(event) =>
                    updateRow(reg._id, 'placement', event.target.value)
                  }
                  className="w-20 rounded-md border border-white/20 bg-[#170a31] px-2 py-2 text-white outline-none focus:border-purple-400 focus:ring-4 focus:ring-purple-500/20"
                />

                <input
                  type="number"
                  min="0"
                  max="99"
                  step="1"
                  placeholder="Kills"
                  value={rows[reg._id]?.kills ?? ''}
                  onChange={(event) =>
                    updateRow(reg._id, 'kills', event.target.value)
                  }
                  className="w-20 rounded-md border border-white/20 bg-[#170a31] px-2 py-2 text-white outline-none focus:border-purple-400 focus:ring-4 focus:ring-purple-500/20"
                />
              </div>
            ))}
          </div>

          <div className="mt-3 flex gap-2">
            <button
              type="button"
              disabled={saving}
              onClick={handleSave}
              className="rounded-lg bg-purple-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-purple-500 disabled:opacity-50"
            >
              {saving ? 'Saving...' : 'Save Results'}
            </button>

            <button
              type="button"
              disabled={saving}
              onClick={() => {
                setEditing(false);
                setError('');
              }}
              className="rounded-lg border border-white/25 px-5 py-2.5 text-sm font-bold text-gray-200 hover:bg-white/10"
            >
              Cancel
            </button>
          </div>
        </div>
      ) : leaderboard.length === 0 ? (
        <p className="mt-3 text-sm text-gray-300">
          Results have not been published yet.
        </p>
      ) : (
        <div className="mt-3 overflow-x-auto rounded-lg border border-white/[0.16]">
          <table className="w-full text-left text-sm">
            <thead className="bg-[#170a31]/80 text-xs uppercase tracking-wider text-gray-300">
              <tr>
                <th className="px-3 py-2">#</th>
                <th className="px-3 py-2">Team</th>
                <th className="px-3 py-2">Place</th>
                <th className="px-3 py-2">Kills</th>
                <th className="px-3 py-2">Pts</th>
              </tr>
            </thead>

            <tbody>
              {leaderboard.map((row) => (
                <tr
                  key={row.registrationId}
                  className={`border-t border-white/[0.16] text-gray-200 ${
                    Number(row.rank) === 1
                      ? 'bg-gradient-to-r from-amber-400/20 to-transparent'
                      : Number(row.rank) <= 3
                        ? 'bg-white/[0.05]'
                        : ''
                  }`}
                >
                  <td className="px-3 py-2.5">
                    <span
                      className={`inline-flex h-8 w-8 items-center justify-center rounded-lg font-display text-xl font-extrabold ${
                        Number(row.rank) === 1
                          ? 'bg-amber-400 text-[#2a1550]'
                          : Number(row.rank) === 2
                            ? 'bg-gray-300 text-[#2a1550]'
                            : Number(row.rank) === 3
                              ? 'bg-orange-400 text-[#2a1550]'
                              : 'bg-white/10 text-purple-200'
                      }`}
                    >
                      {row.rank}
                    </span>
                  </td>

                  <td className="max-w-[10rem] truncate px-3 py-2.5 font-semibold text-white">
                    {row.teamName}
                  </td>

                  <td className="px-3 py-2.5">{row.placement}</td>
                  <td className="px-3 py-2.5">{row.kills}</td>

                  <td className="px-3 py-2.5">
                    <span className="score-text text-3xl">{row.points}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {error && (
        <p className="anim-pop mt-3 text-sm text-red-400">{error}</p>
      )}

      {message && !editing && (
        <p className="anim-pop mt-3 text-sm text-green-400">{message}</p>
      )}
    </div>
  );
}

export default ScrimResults;
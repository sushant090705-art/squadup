import { useEffect, useState } from 'react';
import { Trophy } from 'lucide-react';
import { getScrimLeaderboard, saveScrimResults } from '../../services/scrimServices';

// Shows the leaderboard of a scrim. The creator can also enter results
// (placement + kills) once the scrim has started.
function ScrimResults({ scrim, isHost, registrations = [] }) {
  const [leaderboard, setLeaderboard] = useState([]);
  const [editing, setEditing] = useState(false);
  const [rows, setRows] = useState({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const started = ['IN_PROGRESS', 'COMPLETED'].includes(scrim.status);
  const confirmed = registrations.filter((reg) => reg.status === 'CONFIRMED');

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
    return reg.squad?.squadName || (reg.players || []).map((player) => player.username || 'Player').join(' + ');
  }

  function startEditing() {
    const initial = {};
    confirmed.forEach((reg) => {
      const saved = leaderboard.find((row) => String(row.registrationId) === String(reg._id));
      initial[reg._id] = {
        placement: saved?.placement ?? reg.placement ?? '',
        kills: saved?.kills ?? reg.kills ?? '',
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
      [registrationId]: { ...current[registrationId], [field]: value },
    }));
  }

  async function handleSave() {
    const token = localStorage.getItem('squadup_token');

    if (!token) {
      setError('Your session has expired. Please log in again.');
      return;
    }

    // Only send teams that have a placement filled in.
    const results = confirmed
      .filter((reg) => rows[reg._id]?.placement !== '' && rows[reg._id]?.placement !== undefined)
      .map((reg) => ({
        registrationId: reg._id,
        placement: Number(rows[reg._id].placement),
        kills: Number(rows[reg._id].kills || 0),
      }));

    if (results.length === 0) {
      setError('Enter a placement for at least one team.');
      return;
    }

    try {
      setSaving(true);
      setError('');
      const data = await saveScrimResults(scrim._id, results, token);
      setLeaderboard(data.leaderboard || []);
      setMessage(data.message || 'Results saved.');
      setEditing(false);
    } catch (err) {
      setError(err.message || 'Unable to save results.');
    } finally {
      setSaving(false);
    }
  }

  if (!started && leaderboard.length === 0) return null;

  return (
    <div className="mt-5 rounded-xl border border-white/10 bg-white/5 p-4">
      <div className="flex items-center justify-between">
        <h3 className="flex items-center gap-2 text-sm font-bold text-purple-200">
          <Trophy size={16} /> Leaderboard
        </h3>
        {isHost && started && !editing && confirmed.length > 0 && (
          <button
            type="button"
            onClick={startEditing}
            className="rounded-lg border border-purple-400/40 px-3 py-1.5 text-xs font-bold text-purple-200 hover:bg-purple-500/10"
          >
            {leaderboard.length ? 'Edit Results' : 'Enter Results'}
          </button>
        )}
      </div>

      {editing ? (
        <div className="mt-3">
          <p className="mb-2 text-[11px] text-gray-400">
            Points: 1st 15, 2nd 12, 3rd 10, 4th 8, 5th 6, 6th 4, 7th 2, 8th 1, plus 1 per kill.
          </p>
          <div className="max-h-64 space-y-2 overflow-y-auto pr-1">
            {confirmed.map((reg) => (
              <div key={reg._id} className="flex items-center gap-2 rounded-lg bg-[#17151A] px-3 py-2 text-xs">
                <span className="min-w-0 flex-1 truncate font-semibold text-white">
                  #{reg.slotNumber} {teamLabel(reg)}
                </span>
                <input
                  type="number"
                  min="1"
                  placeholder="Place"
                  value={rows[reg._id]?.placement ?? ''}
                  onChange={(event) => updateRow(reg._id, 'placement', event.target.value)}
                  className="w-16 rounded-md border border-white/10 bg-[#242127] px-2 py-1.5 text-white outline-none focus:border-purple-400"
                />
                <input
                  type="number"
                  min="0"
                  placeholder="Kills"
                  value={rows[reg._id]?.kills ?? ''}
                  onChange={(event) => updateRow(reg._id, 'kills', event.target.value)}
                  className="w-16 rounded-md border border-white/10 bg-[#242127] px-2 py-1.5 text-white outline-none focus:border-purple-400"
                />
              </div>
            ))}
          </div>
          <div className="mt-3 flex gap-2">
            <button
              type="button"
              disabled={saving}
              onClick={handleSave}
              className="rounded-lg bg-purple-600 px-4 py-2 text-xs font-bold text-white hover:bg-purple-500 disabled:opacity-50"
            >
              {saving ? 'Saving...' : 'Save Results'}
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => setEditing(false)}
              className="rounded-lg border border-white/10 px-4 py-2 text-xs font-bold text-gray-300"
            >
              Cancel
            </button>
          </div>
        </div>
      ) : leaderboard.length === 0 ? (
        <p className="mt-3 text-xs text-gray-400">Results have not been published yet.</p>
      ) : (
        <div className="mt-3 overflow-hidden rounded-lg border border-white/10">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#17151A] text-gray-400">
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
                <tr key={row.registrationId} className="border-t border-white/10 text-gray-200">
                  <td className="px-3 py-2 font-bold text-purple-300">{row.rank}</td>
                  <td className="max-w-[10rem] truncate px-3 py-2 font-semibold text-white">{row.teamName}</td>
                  <td className="px-3 py-2">{row.placement}</td>
                  <td className="px-3 py-2">{row.kills}</td>
                  <td className="px-3 py-2 font-bold text-white">{row.points}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {error && <p className="mt-3 text-xs text-red-400">{error}</p>}
      {message && !editing && <p className="mt-3 text-xs text-green-400">{message}</p>}
    </div>
  );
}

export default ScrimResults;
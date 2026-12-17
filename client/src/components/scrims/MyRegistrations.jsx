import { useEffect, useState } from 'react';
import { CheckCircle2, Clock, XCircle, RefreshCw } from 'lucide-react';
import { getMyRegistrations, getScrimById } from '../../services/scrimServices';

const STATUS_STYLES = {
  CONFIRMED: { label: 'Confirmed', className: 'bg-green-500/15 text-green-300', Icon: CheckCircle2 },
  PENDING: { label: 'Pending approval', className: 'bg-yellow-500/15 text-yellow-300', Icon: Clock },
  WAITLISTED: { label: 'Waitlisted', className: 'bg-yellow-500/15 text-yellow-300', Icon: Clock },
  REJECTED: { label: 'Rejected', className: 'bg-red-500/15 text-red-300', Icon: XCircle },
};

function formatDateTime(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Date not set';
  return date.toLocaleString([], {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function MyRegistrations({ onOpenScrim, onLoaded, refreshKey = 0 }) {
  const [registrations, setRegistrations] = useState([]);
  const [hostPending, setHostPending] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let active = true;

    const load = async () => {
      const token = localStorage.getItem('squadup_token');

      if (!token) {
        setError('Your session has expired. Please log in again.');
        setLoading(false);
        return;
      }

      try {
        setLoading(true);
        setError('');
        const data = await getMyRegistrations(token);

        if (!active) return;

        setRegistrations(data.registrations || []);
        setHostPending(data.hostPending || []);

        if (onLoaded) onLoaded(data);
      } catch (err) {
        if (active) setError(err.message || 'Unable to load your registrations.');
      } finally {
        if (active) setLoading(false);
      }
    };

    load();

    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [refreshKey, reload]);

  async function openHostedScrim(scrimId) {
    try {
      const data = await getScrimById(scrimId);
      if (data.scrim) onOpenScrim(data.scrim);
    } catch (err) {
      setError(err.message || 'Unable to open this scrim.');
    }
  }

  return (
    <section>
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-xl font-bold">My Registrations</h2>
        <button
          type="button"
          onClick={() => setReload((value) => value + 1)}
          className="flex items-center gap-2 rounded-lg border border-white/10 px-3 py-2 text-xs font-bold text-gray-300 hover:bg-white/5"
        >
          <RefreshCw size={14} /> Refresh
        </button>
      </div>

      {error && <p className="mb-4 text-sm text-red-400">{error}</p>}

      {hostPending.length > 0 && (
        <div className="mb-5 rounded-2xl border border-purple-400/30 bg-purple-500/10 p-4">
          <h3 className="text-sm font-bold text-purple-200">Requests waiting for your approval</h3>
          <div className="mt-3 space-y-2">
            {hostPending.map((item) => (
              <div key={item.scrimId} className="flex items-center justify-between gap-3 rounded-lg bg-[#17151A] px-3 py-2 text-xs">
                <p className="truncate font-semibold text-white">
                  {item.title}
                  {item.scrimNumber ? <span className="ml-2 text-gray-500">#{item.scrimNumber}</span> : null}
                  <span className="ml-2 text-yellow-300">{item.count} pending</span>
                </p>
                <button
                  type="button"
                  onClick={() => openHostedScrim(item.scrimId)}
                  className="shrink-0 rounded-md bg-purple-600 px-3 py-1.5 font-bold text-white hover:bg-purple-500"
                >
                  Review
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {loading ? (
        <p className="text-sm text-gray-400">Loading your registrations...</p>
      ) : registrations.length === 0 ? (
        <div className="rounded-2xl border border-white/10 bg-[#242127] py-12 text-center">
          <p className="text-sm text-gray-400">You have not joined any scrims yet.</p>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {registrations.map((registration) => {
            const style = STATUS_STYLES[registration.status] || STATUS_STYLES.PENDING;
            const StatusIcon = style.Icon;
            const scrim = registration.scrim;

            return (
              <div key={registration._id} className="rounded-2xl border border-white/10 bg-[#242127] p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <span className="rounded-md bg-purple-500/15 px-2 py-1 text-[10px] font-bold text-purple-300">
                      {scrim.game} {scrim.mode}
                    </span>
                    <h3 className="mt-3 truncate text-lg font-bold">
                      {scrim.title}
                      {scrim.scrimNumber ? <span className="ml-2 text-xs font-semibold text-gray-500">#{scrim.scrimNumber}</span> : null}
                    </h3>
                    <p className="mt-1 text-xs text-gray-400">
                      Starts {formatDateTime(scrim.startsAt)}
                      {scrim.createdBy?.username ? ` · by ${scrim.createdBy.username}` : ''}
                    </p>
                  </div>
                  <span className={`flex shrink-0 items-center gap-1 rounded-md px-2 py-1 text-[10px] font-bold ${style.className}`}>
                    <StatusIcon size={12} /> {style.label}
                  </span>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-white/10 pt-4 text-xs text-gray-400">
                  <span>
                    {registration.status === 'CONFIRMED' && registration.slotNumber ? `Slot #${registration.slotNumber}` : ''}
                    {registration.checkedInAt ? ' · Checked in' : ''}
                    {registration.squad?.squadName ? ` ${registration.squad.squadName}` : ''}
                  </span>
                  <button
                    type="button"
                    onClick={() => onOpenScrim(scrim)}
                    className="rounded-lg bg-purple-600 px-4 py-2 font-bold text-white hover:bg-purple-500"
                  >
                    View Scrim
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}

export default MyRegistrations;
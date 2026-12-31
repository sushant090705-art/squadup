import { useEffect, useState } from 'react';
import { CheckCircle2, Clock, XCircle, RefreshCw, Swords } from 'lucide-react';
import { getMyRegistrations, getScrimById } from '../../services/scrimServices';
import Operator from '../art/Operator';
import ScrimMatchControl from './ScrimMatchControl';

// UI-only accent colours per game
const GAME_COLORS = {
  BGMI: '#FF4D94',
  FREE_FIRE: '#FF7A2F',
  COD_MOBILE: '#3FD8FF',
};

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
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <h2 className="min-w-0 text-3xl sm:text-4xl md:text-5xl">My Registrations</h2>
        <button
          type="button"
          onClick={() => setReload((value) => value + 1)}
          className="flex shrink-0 items-center gap-2 rounded-xl border border-white/25 bg-white/[0.08] px-4 py-2.5 text-sm font-semibold text-white hover:border-purple-400/60 hover:bg-purple-500/15"
        >
          <RefreshCw size={14} /> Refresh
        </button>
      </div>

      {error && <p className="anim-pop mb-4 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">{error}</p>}

      {hostPending.length > 0 && (
        <div className="anim-pop glass mb-5 rounded-2xl border-purple-300/40 p-4 md:p-5">
          <h3 className="text-2xl text-purple-100">Requests waiting for your approval</h3>
          <div className="mt-3 space-y-2">
            {hostPending.map((item) => (
              <div key={item.scrimId} className="flex items-center justify-between gap-3 rounded-lg bg-[#170a31]/80 px-3 py-2.5 text-sm">
                <p className="min-w-0 break-words font-semibold text-white">
                  {item.title}
                  {item.scrimNumber ? <span className="ml-2 text-gray-400">#{item.scrimNumber}</span> : null}
                  <span className="ml-2 text-yellow-300">{item.count} pending</span>
                </p>
                <button
                  type="button"
                  onClick={() => openHostedScrim(item.scrimId)}
                  className="shrink-0 rounded-lg bg-purple-600 px-4 py-2 text-sm font-bold text-white hover:bg-purple-500"
                >
                  Review
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {loading ? (
        <div className="glass rounded-2xl py-12 text-center">
          <RefreshCw className="mx-auto animate-spin text-purple-300" size={28} />
          <p className="mt-3 text-base text-gray-300">Loading your registrations...</p>
        </div>
      ) : registrations.length === 0 ? (
        <div className="glass overflow-hidden rounded-2xl px-5 pb-10 pt-6 text-center">
          <div
            className="pointer-events-none mx-auto w-[200px]"
            style={{
              WebkitMaskImage: 'radial-gradient(ellipse 65% 80% at 50% 45%, #000 45%, transparent 85%)',
              maskImage: 'radial-gradient(ellipse 65% 80% at 50% 45%, #000 45%, transparent 85%)',
            }}
          >
            <Operator color="#FF4D94" variant={3} height={140} align="min" />
          </div>
          <p className="mt-2 text-base text-gray-300">You have not joined any scrims yet.</p>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {registrations.map((registration) => {
            const style = STATUS_STYLES[registration.status] || STATUS_STYLES.PENDING;
            const StatusIcon = style.Icon;
            const scrim = registration.scrim;

            return (
              <div key={registration._id} className="lift glass overflow-hidden rounded-2xl p-5 transition hover:border-purple-400/50">
                <div className="game-photo photo-stadium relative -mx-5 -mt-5 mb-4 h-20 overflow-hidden bg-gradient-to-br from-[#5A2A9A] via-[#2A1650] to-[#1A0C38]">
                  <div
                    className="absolute inset-0"
                    style={{ background: `radial-gradient(circle at 85% 30%, ${GAME_COLORS[scrim.game] || '#FF4D94'}66, transparent 60%)` }}
                  />
                  <span className="pointer-events-none absolute -bottom-3 left-4 max-w-[80%] select-none overflow-hidden whitespace-nowrap font-display text-5xl font-extrabold uppercase leading-none tracking-wide text-white/10">
                    {scrim.map || scrim.game}
                  </span>
                  <div className="absolute right-4 top-3 rounded-xl bg-white/10 p-2.5 text-white backdrop-blur">
                    <Swords size={20} />
                  </div>
                </div>

                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <span className="rounded-md bg-purple-500/25 px-2.5 py-1 text-xs font-bold text-purple-100">
                      {scrim.game} {scrim.mode}
                    </span>
                    <h3 className="mt-3 break-words text-2xl">
                      {scrim.title}
                      {scrim.scrimNumber ? <span className="ml-2 text-xs font-semibold text-gray-400">#{scrim.scrimNumber}</span> : null}
                    </h3>
                    <p className="mt-1 text-sm text-gray-300">
                      Starts {formatDateTime(scrim.startsAt)}
                      {scrim.createdBy?.username ? ` · by ${scrim.createdBy.username}` : ''}
                    </p>
                  </div>
                  <span className={`flex shrink-0 items-center gap-1 rounded-md px-2.5 py-1 text-xs font-bold ${style.className}`}>
                    <StatusIcon size={12} /> {style.label}
                  </span>
                </div>

                <div className="mt-4 flex items-center justify-between gap-3 border-t border-white/[0.16] pt-4 text-sm text-gray-300">
                  <span>
                    {registration.status === 'CONFIRMED' && registration.slotNumber ? `Slot #${registration.slotNumber}` : ''}
                    {registration.checkedInAt ? ' · Checked in' : ''}
                    {registration.squad?.squadName ? ` ${registration.squad.squadName}` : ''}
                  </span>
                  <button
                    type="button"
                    onClick={() => onOpenScrim(scrim)}
                    className="shrink-0 rounded-lg bg-purple-600 px-4 py-2 text-sm font-bold text-white hover:bg-purple-500"
                  >
                    View Scrim
                  </button>
                </div>

                {registration.status === 'CONFIRMED' && (
                  <ScrimMatchControl
                    scrim={scrim}
                    isHost={false}
                    registrations={[registration]}
                  />
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}

export default MyRegistrations;
import { useEffect, useMemo, useState } from 'react';

import {
  assignScrimRegistrationSlot,
  getScrimRoomCredentials,
  setScrimRoomCredentials
} from '../../services/scrimServices';

const CREDENTIAL_RELEASE_MINUTES = 15;

function getCurrentUserId() {
  try {
    const user = JSON.parse(
      localStorage.getItem('squadup_user') || '{}'
    );

    return String(user._id || user.id || '');
  } catch {
    return '';
  }
}

function getPlayerNames(registration) {
  if (registration.squad?.squadName) {
    return registration.squad.squadName;
  }

  if (registration.teamName) {
    return registration.teamName;
  }

  return (registration.players || [])
    .map((player) => player.username || 'Player')
    .join(' + ');
}

function getReleaseTime(scrim) {
  if (!scrim?.startsAt) return null;

  const startTime = new Date(scrim.startsAt).getTime();

  if (Number.isNaN(startTime)) return null;

  return startTime - CREDENTIAL_RELEASE_MINUTES * 60 * 1000;
}

function formatCountdown(milliseconds) {
  const totalSeconds = Math.max(
    0,
    Math.floor(milliseconds / 1000)
  );

  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;

  return `${minutes}m ${String(seconds).padStart(2, '0')}s`;
}

function ScrimMatchControl({
  scrim,
  isHost,
  registrations = [],
  onUpdated
}) {
  const [roomId, setRoomId] = useState('');
  const [roomPassword, setRoomPassword] = useState('');

  const [credentials, setCredentials] = useState(null);

  const [loadingCredentials, setLoadingCredentials] =
    useState(false);

  const [savingCredentials, setSavingCredentials] =
    useState(false);

  const [savingSlot, setSavingSlot] = useState('');

  const [slotValues, setSlotValues] = useState({});

  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const [currentTime, setCurrentTime] = useState(Date.now());
  const [checkingCredentials, setCheckingCredentials] =
    useState(false);

  const userId = getCurrentUserId();

  const confirmedRegistrations = useMemo(
    () =>
      registrations.filter(
        (registration) => registration.status === 'CONFIRMED'
      ),
    [registrations]
  );

  const isTeamLeader = useMemo(
    () =>
      confirmedRegistrations.some((registration) => {
        const leaderId =
          registration.teamLeader?._id ||
          registration.teamLeader;

        return String(leaderId || '') === userId;
      }),
    [confirmedRegistrations, userId]
  );

  const credentialsReleaseAt = getReleaseTime(scrim);

  const remainingTime =
    credentialsReleaseAt === null
      ? 0
      : credentialsReleaseAt - currentTime;

  const credentialsReleased = remainingTime <= 0;

  useEffect(() => {
    const initialSlots = {};

    confirmedRegistrations.forEach((registration) => {
      initialSlots[registration._id] = String(
        registration.slotNumber || ''
      );
    });

    setSlotValues(initialSlots);
  }, [confirmedRegistrations]);

  // Keep the countdown current.
  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(Date.now());
    }, 1000);

    return () => clearInterval(timer);
  }, []);

  // Retrieve room credentials only for the host or a confirmed team leader.
  async function loadCredentials(isAutomatic = false) {
    if (!scrim?._id || isHost || !isTeamLeader) {
      return;
    }

    const token = localStorage.getItem('squadup_token');

    if (!token) {
      setError('Your session has expired. Please log in again.');
      return;
    }

    try {
      setLoadingCredentials(true);
      setCheckingCredentials(true);
      setError('');

      const data = await getScrimRoomCredentials(
        scrim._id,
        token
      );

      setCredentials(data);
      setMessage('');
    } catch (err) {
      const errorMessage = (
        err.message || ''
      ).toLowerCase();

      const expectedWaitingResponse =
        errorMessage.includes('15 minutes before') ||
        errorMessage.includes('not been published');

      if (!expectedWaitingResponse) {
        setError(
          err.message || 'Unable to retrieve room credentials.'
        );
      } else {
        setCredentials(null);

        if (!isAutomatic) {
          setMessage(err.message);
        }
      }
    } finally {
      setLoadingCredentials(false);
      setCheckingCredentials(false);
    }
  }

  // Automatically check credentials when the release window begins.
  useEffect(() => {
    if (
      !scrim?._id ||
      isHost ||
      !isTeamLeader ||
      credentials ||
      !credentialsReleased
    ) {
      return;
    }

    loadCredentials(true);

    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    scrim?._id,
    isHost,
    isTeamLeader,
    credentialsReleased,
    credentials
  ]);

  // Check periodically after release in case the host publishes later.
  useEffect(() => {
    if (
      !scrim?._id ||
      isHost ||
      !isTeamLeader ||
      !credentialsReleased ||
      credentials
    ) {
      return;
    }

    const retryTimer = setInterval(() => {
      loadCredentials(true);
    }, 30000);

    return () => clearInterval(retryTimer);

    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    scrim?._id,
    isHost,
    isTeamLeader,
    credentialsReleased,
    credentials
  ]);

  async function handlePublishCredentials(event) {
    event.preventDefault();

    const token = localStorage.getItem('squadup_token');

    if (!token) {
      setError('Your session has expired. Please log in again.');
      return;
    }

    try {
      setSavingCredentials(true);
      setError('');
      setMessage('');

      const data = await setScrimRoomCredentials(
        scrim._id,
        {
          roomId,
          roomPassword
        },
        token
      );

      setMessage(
        data.message || 'Room credentials published successfully.'
      );

      setRoomId('');
      setRoomPassword('');
    } catch (err) {
      setError(
        err.message || 'Unable to publish room credentials.'
      );
    } finally {
      setSavingCredentials(false);
    }
  }

  async function handleAssignSlot(registrationId) {
    const token = localStorage.getItem('squadup_token');

    if (!token) {
      setError('Your session has expired. Please log in again.');
      return;
    }

    try {
      setSavingSlot(registrationId);
      setError('');
      setMessage('');

      const data = await assignScrimRegistrationSlot(
        scrim._id,
        registrationId,
        slotValues[registrationId],
        token
      );

      setMessage(
        data.message || 'Slot number updated successfully.'
      );

      if (onUpdated) {
        await onUpdated();
      }
    } catch (err) {
      setError(
        err.message || 'Unable to assign slot.'
      );
    } finally {
      setSavingSlot('');
    }
  }

  if (!isHost && !isTeamLeader) {
    return null;
  }

  return (
    <section className="glass anim-pop mt-5 rounded-xl border-cyan-300/30 p-4 md:p-5">

      <div className="flex items-center justify-between gap-3">
        <h3 className="text-2xl text-cyan-100">
          {isHost
            ? 'Match Control · Host'
            : 'Your Team Room Details'}
        </h3>

        <span className="rounded-md bg-cyan-500/20 px-2.5 py-1 text-xs font-bold text-cyan-100">
          Single Match
        </span>
      </div>

      {/* HOST CONTROLS */}
      {isHost && (
        <>
          <div className="mt-4">
            <h4 className="mb-2 text-sm font-bold text-gray-200">
              BGMI Custom Room Credentials
            </h4>

            <form
              onSubmit={handlePublishCredentials}
              className="grid gap-2 sm:grid-cols-2"
            >
              <input
                type="text"
                value={roomId}
                onChange={(event) =>
                  setRoomId(event.target.value)
                }
                placeholder="BGMI Room ID"
                maxLength={40}
                required
                className="rounded-lg border border-white/20 bg-[#170a31]/80 px-3 py-2.5 text-[15px] text-white outline-none transition focus:border-cyan-400 focus:ring-4 focus:ring-cyan-500/20"
              />

              <input
                type="text"
                value={roomPassword}
                onChange={(event) =>
                  setRoomPassword(event.target.value)
                }
                placeholder="Room Password"
                maxLength={80}
                required
                className="rounded-lg border border-white/20 bg-[#170a31]/80 px-3 py-2.5 text-[15px] text-white outline-none transition focus:border-cyan-400 focus:ring-4 focus:ring-cyan-500/20"
              />

              <button
                type="submit"
                disabled={savingCredentials}
                className="rounded-lg bg-cyan-600 px-4 py-3 text-sm font-bold text-white hover:bg-cyan-500 disabled:opacity-50 sm:col-span-2"
              >
                {savingCredentials
                  ? 'Publishing...'
                  : 'Publish Room Credentials'}
              </button>
            </form>

            <p className="mt-2 text-xs text-gray-400">
              Credentials are encrypted and can only be retrieved
              by the host and confirmed team leaders during the
              release window.
            </p>
          </div>

          <div className="mt-5">
            <h4 className="mb-2 text-sm font-bold text-gray-200">
              Manual Slot Assignment
            </h4>

            <div className="max-h-64 space-y-2 overflow-y-auto">
              {confirmedRegistrations.map((registration) => (
                <div
                  key={registration._id}
                  className="flex items-center gap-2 rounded-lg bg-[#170a31]/80 p-2.5"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-white">
                      {getPlayerNames(registration)}
                    </p>

                    <p className="text-xs text-gray-400">
                      Current slot: {registration.slotNumber || 'Not assigned'}
                    </p>
                  </div>

                  <input
                    type="number"
                    min="1"
                    max={scrim.maxSlots}
                    value={slotValues[registration._id] || ''}
                    onChange={(event) =>
                      setSlotValues((current) => ({
                        ...current,
                        [registration._id]: event.target.value
                      }))
                    }
                    className="w-20 rounded-md border border-white/20 bg-[#170a31] px-2 py-2 text-sm text-white outline-none focus:border-cyan-400 focus:ring-4 focus:ring-cyan-500/20"
                  />

                  <button
                    type="button"
                    disabled={
                      savingSlot === registration._id ||
                      !slotValues[registration._id]
                    }
                    onClick={() =>
                      handleAssignSlot(registration._id)
                    }
                    className="rounded-md border border-cyan-300/40 px-3 py-2 text-xs font-bold text-cyan-100 hover:bg-cyan-500/15 disabled:opacity-40"
                  >
                    {savingSlot === registration._id
                      ? 'Saving...'
                      : 'Assign'}
                  </button>
                </div>
              ))}

              {confirmedRegistrations.length === 0 && (
                <p className="text-sm text-gray-300">
                  No confirmed teams available.
                </p>
              )}
            </div>
          </div>
        </>
      )}

      {/* TEAM LEADER VIEW */}
      {!isHost && (
        <div className="mt-4">
          {loadingCredentials && (
            <p className="text-sm text-gray-300">
              Checking room credentials...
            </p>
          )}

          {!loadingCredentials && credentials && (
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-lg bg-[#170a31]/80 p-4">
                <p className="text-xs uppercase tracking-wide text-gray-400">
                  Room ID
                </p>

                <p className="mt-1 break-all text-2xl font-black tracking-wide text-white">
                  {credentials.roomId}
                </p>
              </div>

              <div className="rounded-lg bg-[#170a31]/80 p-4">
                <p className="text-xs uppercase tracking-wide text-gray-400">
                  Password
                </p>

                <p className="mt-1 break-all text-2xl font-black tracking-wide text-white">
                  {credentials.roomPassword}
                </p>
              </div>
            </div>
          )}

          {!loadingCredentials && !credentials && (
            <div className="rounded-lg bg-[#170a31]/80 p-4">
              {!credentialsReleased ? (
                <>
                  <p className="text-sm font-semibold text-gray-200">
                    Room credentials will unlock in
                  </p>

                  <p className="mt-2 font-display text-5xl font-extrabold leading-none text-cyan-300">
                    {formatCountdown(remainingTime)}
                  </p>

                  <p className="mt-1 text-xs text-gray-400">
                    Room ID and password become available 15 minutes
                    before the scrim starts.
                  </p>
                </>
              ) : (
                <>
                  <p className="text-sm text-gray-200">
                    Waiting for the host to publish room credentials.
                  </p>

                  <button
                    type="button"
                    disabled={checkingCredentials}
                    onClick={() => loadCredentials(false)}
                    className="mt-3 rounded-lg border border-cyan-300/40 px-4 py-2.5 text-sm font-bold text-cyan-100 hover:bg-cyan-500/15 disabled:opacity-50"
                  >
                    {checkingCredentials
                      ? 'Checking...'
                      : 'Check Room Credentials'}
                  </button>
                </>
              )}
            </div>
          )}
        </div>
      )}

      {error && (
        <p className="anim-pop mt-3 text-sm text-red-400">
          {error}
        </p>
      )}

      {message && (
        <p className="anim-pop mt-3 text-sm text-green-300">
          {message}
        </p>
      )}

    </section>
  );
}

export default ScrimMatchControl;
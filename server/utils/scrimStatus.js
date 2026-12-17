// Scrim status helpers.
//
// The stored `status` only really matters for the two terminal states set by
// the host (CANCELLED / COMPLETED). Everything else is derived from the
// scrim's timestamps so it can never get stuck (for example in DRAFT).

const TERMINAL_STATUSES = ['CANCELLED', 'COMPLETED'];

function computeScrimStatus(scrim, now = new Date()) {
  if (TERMINAL_STATUSES.includes(scrim.status)) return scrim.status;

  const t = now.getTime();

  if (t >= new Date(scrim.startsAt).getTime()) return 'IN_PROGRESS';
  if (t >= new Date(scrim.registrationClosesAt).getTime()) return 'REGISTRATION_CLOSED';
  if (t >= new Date(scrim.registrationOpensAt).getTime()) return 'REGISTRATION_OPEN';
  return 'SCHEDULED';
}

// Returns a plain object whose `status` is the effective status.
function withComputedStatus(scrim, now = new Date()) {
  const plain = typeof scrim.toObject === 'function' ? scrim.toObject() : scrim;
  return { ...plain, status: computeScrimStatus(plain, now) };
}

// Mongo filter fragment for an effective status.
function statusFilter(status, now = new Date()) {
  switch (status) {
    case 'CANCELLED':
    case 'COMPLETED':
      return { status };
    case 'SCHEDULED':
      return {
        status: { $nin: TERMINAL_STATUSES },
        registrationOpensAt: { $gt: now }
      };
    case 'REGISTRATION_OPEN':
      return {
        status: { $nin: TERMINAL_STATUSES },
        registrationOpensAt: { $lte: now },
        registrationClosesAt: { $gt: now }
      };
    case 'REGISTRATION_CLOSED':
      return {
        status: { $nin: TERMINAL_STATUSES },
        registrationClosesAt: { $lte: now },
        startsAt: { $gt: now }
      };
    case 'IN_PROGRESS':
      return {
        status: { $nin: TERMINAL_STATUSES },
        startsAt: { $lte: now }
      };
    default:
      return null;
  }
}

function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

module.exports = {
  TERMINAL_STATUSES,
  computeScrimStatus,
  withComputedStatus,
  statusFilter,
  escapeRegex
};
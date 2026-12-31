import { CheckCircle2, MapPin, Users } from 'lucide-react';

import Operator from '../art/Operator';
import Avatar from '../media/Avatar';

// UI-only lookups
const GAME_COLORS = {
  BGMI: '#FF4D94',
  FREE_FIRE: '#FF7A2F',
  COD_MOBILE: '#3FD8FF',
};

const GAME_LABELS = {
  BGMI: 'BGMI',
  FREE_FIRE: 'Free Fire',
  COD_MOBILE: 'COD Mobile',
};

function SquadCard({
  squad,
  expanded,
  onToggleDetails,
  onJoin,
  joining,
  requestFeedback,
}) {
  const name = squad.squadName || 'Unnamed Squad';
  const initials = name
    .split(' ')
    .filter(Boolean)
    .map((word) => word[0])
    .join('')
    .slice(0, 3)
    .toUpperCase();
  const memberCount = squad.members?.length || 0;
  const accent = GAME_COLORS[squad.game] || '#FF4D94';
  const variant = (name.length % 3) + 1;

  return (
    <article className="glass overflow-hidden rounded-2xl transition hover:border-purple-400/50">
      {/* banner */}
      <div className="game-photo photo-squad relative h-28 overflow-hidden bg-gradient-to-br from-[#5A2A9A] via-[#2A1650] to-[#1A0C38]">
        <div
          className="absolute inset-0"
          style={{ background: `radial-gradient(circle at 70% 40%, ${accent}55, transparent 60%)` }}
        />
        <span className="pointer-events-none absolute -bottom-3 left-4 max-w-[70%] select-none whitespace-nowrap font-display text-6xl font-extrabold uppercase leading-none tracking-wide text-white/10">
          {initials || 'SQ'}
        </span>
        <div className="pointer-events-none absolute -right-2 top-0 w-[170px]">
          <Operator color={accent} variant={variant} height={112} align="min" backdrop={false} />
        </div>
        <span className="absolute left-4 top-4 rounded-full bg-black/40 px-3 py-1 text-xs font-bold text-white backdrop-blur">
          {GAME_LABELS[squad.game] || squad.game || 'Game not specified'}
        </span>
      </div>

      <div className="p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            {squad.logo?.url ? (
              <Avatar
                src={squad.logo.url}
                name={name}
                shape="square"
                size={56}
                className="relative z-10 -mt-10 border-2 border-white/30 shadow-lg shadow-purple-950/50"
              />
            ) : (
              <div className="relative z-10 -mt-10 flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border-2 border-white/30 bg-gradient-to-br from-purple-500 to-violet-600 text-base font-black text-white shadow-lg shadow-purple-950/50">
                {initials || 'SQ'}
              </div>
            )}
          </div>
          <span className={`shrink-0 rounded-full px-3 py-1 text-xs font-bold ${squad.status === 'FULL' ? 'bg-gray-500/20 text-gray-300' : 'bg-green-500/15 text-green-300'}`}>
            {squad.status === 'FULL' ? 'FULL' : 'RECRUITING'}
          </span>
        </div>

        <div className="mt-3 min-w-0">
          <h3 className="truncate text-2xl text-white">{name}</h3>
          <p className="mt-1 text-xs text-gray-400">{squad.game || 'Game not specified'}</p>
        </div>

        <p className="mt-4 min-h-10 text-sm leading-5 text-gray-300">
          {squad.description || 'This squad has not added a description yet.'}
        </p>

        <div className="mt-4 grid grid-cols-2 gap-3 border-y border-white/[0.14] py-3 text-sm text-gray-300">
          <p className="flex items-center gap-2">
            <MapPin size={15} className="text-purple-300" />
            {squad.region || 'Region not set'}
          </p>
          <p className="flex items-center gap-2">
            <Users size={15} className="text-purple-300" />
            {memberCount}/4 members
          </p>
        </div>

        {/* slot indicator */}
        <div className="mt-3 flex gap-1.5" aria-hidden="true">
          {[0, 1, 2, 3].map((slot) => (
            <span
              key={slot}
              className={`h-1.5 flex-1 rounded-full ${slot < memberCount ? 'bg-gradient-to-r from-purple-400 to-cyan-300' : 'bg-white/10'}`}
            />
          ))}
        </div>

        <div className="mt-4">
          <p className="text-xs font-bold uppercase tracking-wider text-gray-400">Roles needed</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {(squad.requiredRoles || []).length ? (
              squad.requiredRoles.map((role) => (
                <span key={role} className="rounded-lg bg-purple-500/20 px-2.5 py-1 text-xs font-semibold text-purple-200">
                  {role}
                </span>
              ))
            ) : (
              <span className="text-xs text-gray-400">Not specified</span>
            )}
          </div>
        </div>

        {expanded && (
          <div className="anim-pop mt-4 rounded-xl bg-black/25 p-4 text-sm text-gray-300">
            <p><span className="font-semibold text-white">Owner:</span> {squad.owner?.username || 'Not available'}</p>
            <p className="mt-2"><span className="font-semibold text-white">Languages:</span> {squad.languages?.length ? squad.languages.join(', ') : 'Not specified'}</p>
            <p className="mt-2"><span className="font-semibold text-white">Members:</span> {squad.members?.map((member) => member.username).filter(Boolean).join(', ') || 'No member details available'}</p>
          </div>
        )}

        <button
          onClick={onToggleDetails}
          className="mt-4 w-full rounded-xl border border-purple-300/40 bg-purple-500/15 px-4 py-3 text-sm font-bold text-purple-100 transition hover:bg-purple-500/30"
        >
          {expanded ? 'Hide Details' : 'View Details'}
        </button>

        {squad.status === 'OPEN' && (
          <button
            onClick={onJoin}
            disabled={joining || requestFeedback?.type === 'success'}
            className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl bg-purple-600 px-4 py-3 text-sm font-bold text-white transition hover:bg-purple-500 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {joining ? 'Sending Request...' : requestFeedback?.type === 'success' ? <><CheckCircle2 size={16} /> Request Sent</> : 'Send Join Request'}
          </button>
        )}

        {requestFeedback && (
          <p className={`anim-pop mt-2 text-sm ${requestFeedback.type === 'success' ? 'text-green-400' : 'text-red-300'}`}>
            {requestFeedback.message}
          </p>
        )}
      </div>
    </article>
  );
}

export default SquadCard;
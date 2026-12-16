import { CheckCircle2, MapPin, Users } from 'lucide-react';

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

  return (
    <article className="rounded-2xl border border-white/10 bg-[#211E24] p-5 transition hover:border-purple-400/40">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-purple-500/15 text-sm font-black text-purple-300">
            {initials || 'SQ'}
          </div>
          <div className="min-w-0">
            <h3 className="truncate font-bold text-white">{name}</h3>
            <p className="mt-1 text-xs text-gray-500">{squad.game || 'Game not specified'}</p>
          </div>
        </div>
        <span className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-bold ${squad.status === 'FULL' ? 'bg-gray-500/15 text-gray-400' : 'bg-green-500/10 text-green-400'}`}>
          {squad.status === 'FULL' ? 'FULL' : 'RECRUITING'}
        </span>
      </div>

      <p className="mt-4 min-h-10 text-sm leading-5 text-gray-400">
        {squad.description || 'This squad has not added a description yet.'}
      </p>

      <div className="mt-4 grid grid-cols-2 gap-3 border-y border-white/10 py-3 text-xs text-gray-400">
        <p className="flex items-center gap-2">
          <MapPin size={14} className="text-purple-300" />
          {squad.region || 'Region not set'}
        </p>
        <p className="flex items-center gap-2">
          <Users size={14} className="text-purple-300" />
          {memberCount}/4 members
        </p>
      </div>

      <div className="mt-3">
        <p className="text-[10px] font-bold uppercase tracking-wider text-gray-500">Roles needed</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {(squad.requiredRoles || []).length ? (
            squad.requiredRoles.map((role) => (
              <span key={role} className="rounded-lg bg-white/5 px-2.5 py-1 text-[11px] text-gray-300">
                {role}
              </span>
            ))
          ) : (
            <span className="text-xs text-gray-500">Not specified</span>
          )}
        </div>
      </div>

      {expanded && (
        <div className="mt-4 rounded-xl bg-black/20 p-3 text-xs text-gray-400">
          <p><span className="font-semibold text-gray-300">Owner:</span> {squad.owner?.username || 'Not available'}</p>
          <p className="mt-2"><span className="font-semibold text-gray-300">Languages:</span> {squad.languages?.length ? squad.languages.join(', ') : 'Not specified'}</p>
          <p className="mt-2"><span className="font-semibold text-gray-300">Members:</span> {squad.members?.map((member) => member.username).filter(Boolean).join(', ') || 'No member details available'}</p>
        </div>
      )}

      <button
        onClick={onToggleDetails}
        className="mt-4 w-full rounded-xl border border-purple-400/30 bg-purple-500/10 px-4 py-2.5 text-sm font-bold text-purple-200 transition hover:bg-purple-500/20"
      >
        {expanded ? 'Hide Details' : 'View Details'}
      </button>

      {squad.status === 'OPEN' && (
        <button
          onClick={onJoin}
          disabled={joining || requestFeedback?.type === 'success'}
          className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl bg-purple-600 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-purple-500 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {joining ? 'Sending Request...' : requestFeedback?.type === 'success' ? <><CheckCircle2 size={16} /> Request Sent</> : 'Send Join Request'}
        </button>
      )}

      {requestFeedback && (
        <p className={`mt-2 text-xs ${requestFeedback.type === 'success' ? 'text-green-400' : 'text-red-300'}`}>
          {requestFeedback.message}
        </p>
      )}
    </article>
  );
}

export default SquadCard;

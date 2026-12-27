import { useId } from 'react';

/**
 * Original, generic scenes for the three game genres SquadUp supports.
 * Pure SVG. No logos, characters or assets from any game.
 */
const uidOf = (raw) => raw.replace(/[^a-zA-Z0-9]/g, '');

function Parachute({ x, y, s = 1, color = '#FF4D94' }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <path d="M-26 0 Q0 -34 26 0 Q13 -6 0 0 Q-13 -6 -26 0Z" fill={color} />
      <path d="M-26 0 L0 30 M26 0 L0 30 M0 0 L0 30" stroke="#fff" strokeOpacity=".55" strokeWidth="1.2" fill="none" />
      <rect x="-4" y="30" width="8" height="12" rx="3" fill="#2a1760" />
    </g>
  );
}

/* Battle royale: plane, parachutes, island and the closing zone */
export function BattleRoyaleScene({ className = '' }) {
  const id = uidOf(useId());
  return (
    <svg viewBox="0 0 400 260" preserveAspectRatio="xMidYMid slice" className={className} role="img" aria-label="Battle royale drop scene">
      <defs>
        <linearGradient id={`${id}s`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#2b1070" /><stop offset=".6" stopColor="#8a2a8f" /><stop offset="1" stopColor="#ff6aa8" />
        </linearGradient>
        <linearGradient id={`${id}l`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#3b2b7a" /><stop offset="1" stopColor="#170a35" />
        </linearGradient>
        <radialGradient id={`${id}z`} cx=".5" cy=".5" r=".5">
          <stop offset=".6" stopColor="#ff4d94" stopOpacity="0" /><stop offset="1" stopColor="#ff4d94" stopOpacity=".5" />
        </radialGradient>
      </defs>
      <rect width="400" height="260" fill={`url(#${id}s)`} />
      <circle cx="320" cy="70" r="34" fill="#ffd1e6" opacity=".35" />
      {/* clouds */}
      <g fill="#fff" opacity=".18">
        <ellipse cx="70" cy="60" rx="46" ry="11" /><ellipse cx="110" cy="52" rx="30" ry="10" />
        <ellipse cx="300" cy="120" rx="52" ry="12" />
      </g>
      {/* plane */}
      <g transform="translate(40 34)" fill="#1a0c3d">
        <path d="M0 14 L64 6 L74 12 L64 18Z" />
        <path d="M26 10 L40 -4 L46 -4 L40 12Z" /><path d="M26 14 L40 28 L46 28 L40 12Z" />
        <path d="M60 8 L68 -2 L72 -2 L68 8Z" />
      </g>
      <path d="M118 48 L190 64" stroke="#fff" strokeOpacity=".35" strokeDasharray="3 5" />
      <Parachute x={170} y={92} s={1} />
      <Parachute x={250} y={78} s={.75} color="#8B5CF6" />
      <Parachute x={300} y={120} s={.9} color="#22D3EE" />
      {/* land */}
      <path d="M0 200 Q60 150 120 176 Q190 120 260 170 Q330 140 400 190 L400 260 L0 260Z" fill={`url(#${id}l)`} />
      <path d="M0 226 Q90 196 180 224 Q280 198 400 230 L400 260 L0 260Z" fill="#0f0626" opacity=".7" />
      {/* zone */}
      <g transform="translate(205 212)">
        <ellipse rx="130" ry="30" fill={`url(#${id}z)`} />
        <ellipse rx="130" ry="30" fill="none" stroke="#ff4d94" strokeWidth="1.6" strokeDasharray="5 5" opacity=".9" />
        <ellipse rx="70" ry="16" fill="none" stroke="#fff" strokeOpacity=".5" strokeDasharray="3 5" />
      </g>
      {/* airdrop */}
      <g transform="translate(335 160)">
        <path d="M-18 -30 Q0 -58 18 -30Z" fill="#FFD166" />
        <path d="M-18 -30 L-7 -6 M18 -30 L7 -6 M0 -30 L0 -6" stroke="#fff" strokeOpacity=".6" />
        <rect x="-10" y="-6" width="20" height="16" rx="2" fill="#ff4d94" stroke="#fff" strokeOpacity=".7" />
      </g>
    </svg>
  );
}

/* Fast survival: sunset city, zone timer, flares */
export function SurvivalScene({ className = '' }) {
  const id = uidOf(useId());
  return (
    <svg viewBox="0 0 400 260" preserveAspectRatio="xMidYMid slice" className={className} role="img" aria-label="Fast survival city scene">
      <defs>
        <linearGradient id={`${id}s`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#3a1170" /><stop offset=".55" stopColor="#c2377a" /><stop offset="1" stopColor="#ffa24d" />
        </linearGradient>
      </defs>
      <rect width="400" height="260" fill={`url(#${id}s)`} />
      <circle cx="130" cy="150" r="52" fill="#ffd9a3" opacity=".55" />
      <circle cx="130" cy="150" r="34" fill="#fff1d6" opacity=".7" />
      {/* skyline back */}
      <g fill="#4a1d6e" opacity=".85">
        <rect x="10" y="130" width="34" height="130" /><rect x="52" y="100" width="28" height="160" /><rect x="88" y="145" width="40" height="115" />
        <rect x="250" y="112" width="30" height="148" /><rect x="288" y="140" width="44" height="120" /><rect x="340" y="96" width="36" height="164" />
      </g>
      {/* skyline front */}
      <g fill="#1d0a3d">
        <rect x="0" y="170" width="58" height="90" /><rect x="66" y="150" width="46" height="110" /><rect x="120" y="182" width="64" height="78" />
        <rect x="196" y="160" width="40" height="100" /><rect x="244" y="188" width="60" height="72" /><rect x="312" y="165" width="88" height="95" />
      </g>
      <g fill="#ffd166" opacity=".85">
        {[[12, 184], [30, 200], [74, 166], [92, 184], [74, 204], [206, 176], [220, 196], [322, 182], [346, 182], [370, 204], [330, 208]].map(([x, y], i) => (
          <rect key={i} x={x} y={y} width="7" height="9" rx="1" />
        ))}
      </g>
      {/* timer ring */}
      <g transform="translate(300 62)">
        <circle r="34" fill="#170a35" fillOpacity=".55" stroke="#fff" strokeOpacity=".5" strokeWidth="2" />
        <circle r="34" fill="none" stroke="#ffd166" strokeWidth="4" strokeDasharray="150 214" transform="rotate(-90)" strokeLinecap="round" />
        <text textAnchor="middle" y="6" fill="#fff" fontSize="19" fontWeight="800" fontFamily="Barlow Condensed, sans-serif">10:00</text>
      </g>
      {/* flares / sparks */}
      <g fill="#fff" opacity=".9">
        {[[60, 60], [90, 30], [200, 40], [170, 90], [240, 70], [30, 110]].map(([x, y], i) => (
          <path key={i} transform={`translate(${x} ${y})`} d="M0 -6 L1.6 -1.6 L6 0 L1.6 1.6 L0 6 L-1.6 1.6 L-6 0 L-1.6 -1.6Z" />
        ))}
      </g>
      {/* medkit */}
      <g transform="translate(214 214)">
        <rect width="30" height="22" rx="4" fill="#fff" /><rect x="12" y="4" width="6" height="14" fill="#ff4d94" /><rect x="8" y="8" width="14" height="6" fill="#ff4d94" />
      </g>
    </svg>
  );
}

/* Tactical shooter: scope, tracers, ruined skyline */
export function TacticalScene({ className = '' }) {
  const id = uidOf(useId());
  return (
    <svg viewBox="0 0 400 260" preserveAspectRatio="xMidYMid slice" className={className} role="img" aria-label="Tactical scope scene">
      <defs>
        <linearGradient id={`${id}s`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#06233a" /><stop offset=".7" stopColor="#0f4c68" /><stop offset="1" stopColor="#1a7a8a" />
        </linearGradient>
        <pattern id={`${id}h`} width="22" height="19" patternUnits="userSpaceOnUse" patternTransform="scale(1.1)">
          <path d="M11 0 L22 6 L22 13 L11 19 L0 13 L0 6Z" fill="none" stroke="#22D3EE" strokeOpacity=".16" />
        </pattern>
        <clipPath id={`${id}c`}><circle cx="200" cy="125" r="92" /></clipPath>
      </defs>
      <rect width="400" height="260" fill={`url(#${id}s)`} />
      <rect width="400" height="260" fill={`url(#${id}h)`} />
      <g clipPath={`url(#${id}c)`}>
        <rect width="400" height="260" fill="#0a3550" />
        <g fill="#04121f">
          <rect x="120" y="120" width="30" height="100" /><rect x="156" y="92" width="26" height="130" /><path d="M188 224 L188 110 L214 96 L214 224Z" />
          <rect x="222" y="132" width="34" height="90" /><rect x="262" y="108" width="24" height="114" />
        </g>
        <g fill="#22D3EE" opacity=".5"><rect x="160" y="104" width="6" height="8" /><rect x="228" y="144" width="6" height="8" /><rect x="268" y="122" width="6" height="8" /></g>
        {/* target */}
        <g transform="translate(204 150)" fill="none" stroke="#ff4d94" strokeWidth="2">
          <rect x="-12" y="-12" width="24" height="24" rx="2" /><path d="M-12 -12 L-4 -12 M12 12 L4 12" />
        </g>
      </g>
      {/* scope */}
      <circle cx="200" cy="125" r="92" fill="none" stroke="#22D3EE" strokeWidth="3" />
      <circle cx="200" cy="125" r="100" fill="none" stroke="#fff" strokeOpacity=".25" strokeDasharray="2 6" />
      <g stroke="#fff" strokeOpacity=".85" strokeWidth="1.4">
        <path d="M200 33 L200 112 M200 138 L200 217 M108 125 L187 125 M213 125 L292 125" />
      </g>
      <g stroke="#ff4d94" strokeWidth="1.6"><circle cx="200" cy="125" r="4" fill="none" /></g>
      {[-60, -40, -20, 20, 40, 60].map((d) => (
        <g key={d} stroke="#fff" strokeOpacity=".7">
          <path d={`M${200 + d} 121 L${200 + d} 129`} /><path d={`M196 ${125 + d} L204 ${125 + d}`} />
        </g>
      ))}
      {/* tracers */}
      <g stroke="#FFD166" strokeLinecap="round" strokeWidth="2">
        <path d="M0 250 L86 200" opacity=".7" /><path d="M26 262 L120 214" opacity=".45" /><path d="M400 246 L316 202" opacity=".6" />
      </g>
    </svg>
  );
}
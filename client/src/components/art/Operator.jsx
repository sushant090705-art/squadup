import { useId } from 'react';

/**
 * Original illustrated "operator" used as avatar / banner art.
 * Pure SVG, no image files. Colour follows the accent passed in.
 *
 * variant: 1 = hood, 2 = helmet, 3 = beanie + goggles
 * align:   'min' crops from the top (head shots), 'max' anchors to the bottom
 */
function Operator({
  color = '#FF4D94',
  variant = 1,
  height = 320,
  align = 'max',
    backdrop = true,
  className = '',
}) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const id = (name) => `${uid}-${name}`;
  const ref = (name) => `url(#${id(name)})`;
  const v = Number(variant) || 1;

  return (
    <svg
      viewBox="0 0 400 420"
      preserveAspectRatio={`xMid${align === 'min' ? 'YMin' : 'YMax'} slice`}
      style={{ display: 'block', width: '100%', height }}
      className={className}
      role="img"
      aria-label="Illustrated squad operator"
    >
      <defs>
        <radialGradient id={id('glow')} cx=".5" cy=".42" r=".55">
          <stop offset="0" stopColor={color} stopOpacity=".7" />
          <stop offset="1" stopColor={color} stopOpacity="0" />
        </radialGradient>
        <linearGradient id={id('body')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#4A3585" />
          <stop offset="1" stopColor="#150B2B" />
        </linearGradient>
        <linearGradient id={id('head')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#5B43A3" />
          <stop offset="1" stopColor="#1C1038" />
        </linearGradient>
        <filter id={id('blur')} x="-60%" y="-60%" width="220%" height="220%">
          <feGaussianBlur stdDeviation="5" />
        </filter>
      </defs>

            {backdrop && (
        <g>
          <circle cx="200" cy="190" r="210" fill={ref('glow')} />
          <polygon points="14,340 140,34 338,96 392,300" fill={color} opacity=".9" />
          <polygon points="0,170 100,70 70,260" fill="#7C3AED" opacity=".85" />
          <polygon points="300,20 400,60 372,200" fill="#3FD8FF" opacity=".5" />
        </g>
      )}

      <path d="M20 420 L40 322 C62 286 112 270 150 264 L250 264 C288 270 338 286 360 322 L380 420Z" fill={ref('body')} />
      <path d="M118 420 L134 332 L266 332 L282 420Z" fill="#1B0F36" />
      <path d="M150 264 L134 420 M250 264 L266 420" stroke={color} strokeWidth="3.5" opacity=".75" fill="none" />
      <path d="M40 322 C62 286 112 270 150 264 M360 322 C338 286 288 270 250 264" fill="none" stroke={color} strokeWidth="3" opacity=".95" />
      <rect x="168" y="226" width="64" height="52" fill="#0B0618" />

      {v === 1 && (
        <g>
          <path d="M200 38 C124 38 90 104 96 170 C100 216 78 252 48 296 L130 272 L270 272 L352 296 C322 252 300 216 304 170 C310 104 276 38 200 38Z" fill={ref('head')} />
          <path d="M200 104 C152 104 132 144 136 190 C140 232 164 260 200 260 C236 260 260 232 264 190 C268 144 248 104 200 104Z" fill="#07030F" />
          <path d="M138 214 C168 230 232 230 262 214 L258 252 C236 270 164 270 142 252Z" fill="#2E1A5C" stroke={color} strokeOpacity=".6" />
          <path d="M158 182 L192 190 L188 201 L156 192Z M242 182 L208 190 L212 201 L244 192Z" fill={color} filter={ref('blur')} />
          <path d="M158 182 L192 190 L188 201 L156 192Z M242 182 L208 190 L212 201 L244 192Z" fill="#fff" />
          <path d="M96 170 C90 104 124 38 200 38" fill="none" stroke={color} strokeWidth="2.5" opacity=".9" />
        </g>
      )}

      {v === 2 && (
        <g>
          <path d="M116 192 C110 98 150 50 200 50 C250 50 290 98 284 192 L284 216 L116 216Z" fill={ref('head')} />
          <path d="M130 216 L270 216 L250 264 L150 264Z" fill="#241448" />
          <path d="M130 166 L270 166 L264 208 L136 208Z" fill="#08040F" stroke={color} strokeWidth="2.5" />
          <path d="M146 184 L254 184" stroke={color} strokeWidth="9" strokeLinecap="round" filter={ref('blur')} />
          <path d="M146 184 L254 184" stroke="#fff" strokeWidth="4" strokeLinecap="round" />
          <path d="M200 50 L200 118" stroke="#fff" strokeOpacity=".25" strokeWidth="3" />
          <circle cx="112" cy="192" r="18" fill="#2E1A5C" stroke={color} strokeWidth="2" />
          <circle cx="288" cy="192" r="18" fill="#2E1A5C" stroke={color} strokeWidth="2" />
          <path d="M116 192 C110 98 150 50 200 50" fill="none" stroke={color} strokeWidth="2.5" opacity=".9" />
        </g>
      )}

      {v === 3 && (
        <g>
          <path d="M122 154 C122 82 160 54 200 54 C240 54 278 82 278 154Z" fill={ref('head')} />
          <rect x="114" y="142" width="172" height="28" rx="9" fill="#2B1853" stroke={color} strokeOpacity=".7" />
          <path d="M130 168 H270 V216 C270 252 240 270 200 270 C160 270 130 252 130 216Z" fill="#C79A74" />
          <path d="M130 224 H270 V234 C270 262 240 272 200 272 C160 272 130 262 130 234Z" fill="#2E1A5C" />
          <rect x="136" y="176" width="128" height="36" rx="15" fill="#08040F" stroke={color} strokeWidth="3" />
          <circle cx="170" cy="194" r="11" fill={color} filter={ref('blur')} />
          <circle cx="230" cy="194" r="11" fill={color} filter={ref('blur')} />
          <circle cx="170" cy="194" r="9" fill="#fff" />
          <circle cx="230" cy="194" r="9" fill="#fff" />
        </g>
      )}
    </svg>
  );
}

export default Operator;
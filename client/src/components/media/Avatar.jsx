import { useState } from 'react';

function initialsOf(name, max = 2) {
  return String(name || '')
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => word[0])
    .join('')
    .slice(0, max)
    .toUpperCase();
}

// Round profile photo / square squad logo with an initials fallback.
function Avatar({
  src,
  name,
  size = 40,
  shape = 'circle',
  maxInitials = 2,
  className = '',
  fallbackClassName = 'bg-gradient-to-br from-purple-500 to-violet-600 text-white',
}) {
  const [failedSrc, setFailedSrc] = useState(null);
  const radius = shape === 'circle' ? 'rounded-full' : 'rounded-2xl';
  const style = { width: size, height: size, fontSize: Math.max(10, Math.round(size * 0.36)) };

  if (src && failedSrc !== src) {
    return (
      <img
        src={src}
        alt={name ? `${name}` : ''}
        width={size}
        height={size}
        loading="lazy"
        onError={() => setFailedSrc(src)}
        className={`shrink-0 object-cover ${radius} ${className}`}
        style={style}
      />
    );
  }

  return (
    <div
      aria-hidden="true"
      className={`flex shrink-0 items-center justify-center font-black ${radius} ${fallbackClassName} ${className}`}
      style={style}
    >
      {initialsOf(name, maxInitials) || '?'}
    </div>
  );
}

export default Avatar;

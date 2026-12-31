// Render's free plan puts the service to sleep after ~15 minutes without
// incoming traffic, which would also pause scrim reminders. Pinging our own
// public URL counts as incoming traffic and keeps the service awake.
// Render sets RENDER_EXTERNAL_URL automatically; KEEP_ALIVE_URL overrides it
// and KEEP_ALIVE_DISABLED=true turns this off.

const DEFAULT_INTERVAL_MINUTES = 10;

function keepAliveTarget() {
  if (process.env.KEEP_ALIVE_DISABLED === 'true') return null;
  const base = (process.env.KEEP_ALIVE_URL || process.env.RENDER_EXTERNAL_URL || '').trim();
  if (!base) return null;
  return `${base.replace(/\/+$/, '')}/api/health`;
}

function startKeepAlive() {
  const target = keepAliveTarget();
  if (!target || typeof fetch !== 'function') return null;

  const minutes = Number(process.env.KEEP_ALIVE_INTERVAL_MINUTES) || DEFAULT_INTERVAL_MINUTES;
  const intervalMs = Math.max(1, minutes) * 60 * 1000;

  const ping = async () => {
    try {
      const response = await fetch(target, { signal: AbortSignal.timeout(30000) });
      if (!response.ok) console.warn(`Keep-alive ping returned ${response.status}`);
    } catch (error) {
      console.warn('Keep-alive ping failed:', error.message);
    }
  };

  const timer = setInterval(ping, intervalMs);
  timer.unref();
  console.log(`Keep-alive: pinging ${target} every ${minutes} min`);
  return timer;
}

module.exports = { startKeepAlive, keepAliveTarget };

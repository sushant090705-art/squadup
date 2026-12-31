const mongoose = require('mongoose');

const Scrim = require('../models/Scrim');
const { buildLeaderboard } = require('./scrimResultsController');
const allowedOrigins = require('../config/allowedOrigins');
const { computeScrimStatus } = require('../utils/scrimStatus');

let sharp = null;
try {
  // Optional: without sharp the preview falls back to a stock photo.
  sharp = require('sharp');
} catch {
  sharp = null;
}

const FALLBACK_IMAGE =
  'https://images.unsplash.com/photo-1542751371-adc38448a05e?auto=format&fit=crop&w=1200&h=630&q=80';

const GAME_LABELS = { BGMI: 'BGMI', FREE_FIRE: 'Free Fire', COD_MOBILE: 'COD Mobile' };

function clientUrl() {
  return (allowedOrigins[0] || 'http://localhost:5173').replace(/\/$/, '');
}

function publicBase(req) {
  const proto = String(req.get('x-forwarded-proto') || req.protocol).split(',')[0].trim();
  return `${proto}://${req.get('host')}`;
}

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function clip(value, max) {
  const text = String(value ?? '');
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}

async function loadShareData(id) {
  if (!mongoose.Types.ObjectId.isValid(id)) return null;

  const scrim = await Scrim.findById(id)
    .select('title scrimNumber game mode map startsAt status matchCount matchesSubmitted')
    .lean();
  if (!scrim) return null;

  const live = (scrim.matchesSubmitted || []).length > 0;
  const final = scrim.status === 'COMPLETED';
  const leaderboard = final || live ? await buildLeaderboard(id) : [];

  return { scrim, leaderboard, final };
}

function describe({ scrim, leaderboard, final }) {
  if (!leaderboard.length) {
    return `${GAME_LABELS[scrim.game] || scrim.game} ${scrim.mode} scrim on SquadUp. Results coming soon.`;
  }
  const top = leaderboard.slice(0, 3)
    .map((row) => `#${row.rank} ${row.teamName} (${row.points} pts)`)
    .join(' · ');
  return `${final ? 'Final results' : 'Live standings'}: ${top}`;
}

// @route GET /share/scrims/:id
// A tiny page whose Open Graph tags give WhatsApp / Instagram / Discord a
// rich preview; people who open it are sent on to the real leaderboard.
exports.scrimSharePage = async (req, res, next) => {
  try {
    const data = await loadShareData(req.params.id);
    const target = `${clientUrl()}/scrims/${encodeURIComponent(req.params.id)}/leaderboard`;

    if (!data) return res.redirect(302, clientUrl());

    const title = `${data.scrim.title} · Leaderboard | SquadUp`;
    const description = describe(data);
    const image = `${publicBase(req)}/share/scrims/${data.scrim._id}/image.png?v=${(data.scrim.matchesSubmitted || []).length}${data.final ? 'f' : ''}`;

    res.set('Cache-Control', 'public, max-age=300');
    return res.status(200).type('html').send(`<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>${escapeHtml(title)}</title>
<meta name="description" content="${escapeHtml(description)}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="SquadUp">
<meta property="og:title" content="${escapeHtml(title)}">
<meta property="og:description" content="${escapeHtml(description)}">
<meta property="og:image" content="${escapeHtml(image)}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:url" content="${escapeHtml(target)}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${escapeHtml(title)}">
<meta name="twitter:description" content="${escapeHtml(description)}">
<meta name="twitter:image" content="${escapeHtml(image)}">
<meta http-equiv="refresh" content="0; url=${escapeHtml(target)}">
</head>
<body style="background:#0b0616;color:#fff;font-family:sans-serif;text-align:center;padding:40px">
<p>Opening the leaderboard…</p>
<p><a style="color:#c4b5fd" href="${escapeHtml(target)}">Tap here if nothing happens</a></p>
</body>
</html>`);
  } catch (error) {
    return next(error);
  }
};

function renderSvg({ scrim, leaderboard, final }) {
  const rows = leaderboard.slice(0, 5);
  const subtitle = [
    GAME_LABELS[scrim.game] || scrim.game,
    scrim.mode,
    scrim.map,
    scrim.matchCount > 1 ? `${scrim.matchCount} matches` : null
  ].filter(Boolean).join('  ·  ');
  const badge = !leaderboard.length ? 'RESULTS SOON' : final ? 'FINAL RESULTS' : 'LIVE STANDINGS';
  const medal = ['#fcd34d', '#e2e8f0', '#fdba74'];

  const rowSvg = rows.map((row, index) => {
    const y = 268 + index * 66;
    const color = medal[index] || '#c4b5fd';
    return `
    <rect x="60" y="${y}" width="1080" height="54" rx="12" fill="#ffffff" fill-opacity="${index === 0 ? 0.14 : 0.07}"/>
    <text x="92" y="${y + 37}" font-size="28" font-weight="800" fill="${color}">#${row.rank}</text>
    <text x="170" y="${y + 37}" font-size="28" font-weight="700" fill="#ffffff">${escapeHtml(clip(row.teamName, 34))}</text>
    <text x="900" y="${y + 37}" font-size="22" fill="#c4b5fd" text-anchor="end">${row.kills} kills</text>
    <text x="1110" y="${y + 37}" font-size="30" font-weight="800" fill="#ffffff" text-anchor="end">${row.points} pts</text>`;
  }).join('');

  const empty = rows.length ? '' : `
    <text x="600" y="420" font-size="34" fill="#c4b5fd" text-anchor="middle">Results will appear here after the match</text>`;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630" font-family="DejaVu Sans, Arial, Helvetica, sans-serif">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#5a2a9a"/>
      <stop offset="0.55" stop-color="#2a1650"/>
      <stop offset="1" stop-color="#0b0616"/>
    </linearGradient>
  </defs>
  <rect width="1200" height="630" fill="url(#bg)"/>
  <circle cx="1120" cy="40" r="220" fill="#a855f7" fill-opacity="0.18"/>
  <text x="60" y="78" font-size="34" font-weight="800" fill="#ffffff">SQUAD<tspan fill="#c084fc">UP</tspan></text>
  <rect x="${1140 - badge.length * 13 - 36}" y="44" width="${badge.length * 13 + 36}" height="44" rx="22" fill="${final ? '#10b981' : '#06b6d4'}" fill-opacity="0.25"/>
  <text x="${1140 - 18}" y="74" font-size="20" font-weight="800" fill="#ffffff" text-anchor="end">${badge}</text>
  <text x="60" y="160" font-size="54" font-weight="800" fill="#ffffff">${escapeHtml(clip(scrim.title, 32))}</text>
  <text x="60" y="210" font-size="26" fill="#d8b4fe">#${scrim.scrimNumber}  ·  ${escapeHtml(subtitle)}</text>
  ${rowSvg}${empty}
</svg>`;
}

// @route GET /share/scrims/:id/image.png
exports.scrimShareImage = async (req, res, next) => {
  try {
    if (!sharp) return res.redirect(302, FALLBACK_IMAGE);

    const data = await loadShareData(req.params.id);
    if (!data) return res.redirect(302, FALLBACK_IMAGE);

    const png = await sharp(Buffer.from(renderSvg(data))).png().toBuffer();

    res.set('Cache-Control', 'public, max-age=600');
    res.set('Cross-Origin-Resource-Policy', 'cross-origin');
    return res.status(200).type('png').send(png);
  } catch (error) {
    console.error('Share image error:', error.message);
    return res.redirect(302, FALLBACK_IMAGE);
  }
};

// ---------- Scrim invite (share the scrim itself, before it is played) ----------

// Times on the card are shown in Indian time; set SHARE_TIMEZONE to change.
function formatWhen(date) {
  return new Date(date).toLocaleString('en-IN', {
    timeZone: process.env.SHARE_TIMEZONE || 'Asia/Kolkata',
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true
  });
}

const STATUS_TEXT = {
  SCHEDULED: 'REGISTRATION SOON',
  REGISTRATION_OPEN: 'REGISTRATION OPEN',
  REGISTRATION_CLOSED: 'REGISTRATION CLOSED',
  IN_PROGRESS: 'LIVE NOW',
  COMPLETED: 'COMPLETED',
  CANCELLED: 'CANCELLED'
};

async function loadInviteData(id) {
  if (!mongoose.Types.ObjectId.isValid(id)) return null;
  const scrim = await Scrim.findById(id)
    .select('title scrimNumber game mode map region startsAt registrationOpensAt registrationClosesAt status maxSlots confirmedSlots matchCount')
    .lean();
  if (!scrim) return null;
  return { scrim, status: computeScrimStatus(scrim) };
}

function inviteDescription({ scrim, status }) {
  const slotsLeft = Math.max(0, (scrim.maxSlots || 0) - (scrim.confirmedSlots || 0));
  const parts = [
    `${GAME_LABELS[scrim.game] || scrim.game} ${scrim.mode}`,
    scrim.map,
    `Starts ${formatWhen(scrim.startsAt)}`,
    status === 'REGISTRATION_OPEN' ? `${slotsLeft} slots left` : (STATUS_TEXT[status] || '').toLowerCase()
  ].filter(Boolean);
  const joinable = ['SCHEDULED', 'REGISTRATION_OPEN'].includes(status);
  return `${parts.join(' · ')}. ${joinable ? 'Join' : 'View it'} on SquadUp!`;
}

// @route GET /share/scrims/:id/invite
exports.scrimInvitePage = async (req, res, next) => {
  try {
    const data = await loadInviteData(req.params.id);
    if (!data) return res.redirect(302, clientUrl());

    const target = `${clientUrl()}/dashboard?tab=Scrims&scrim=${encodeURIComponent(req.params.id)}`;
    const title = `${data.scrim.title} · Scrim #${data.scrim.scrimNumber} | SquadUp`;
    const description = inviteDescription(data);
    const image = `${publicBase(req)}/share/scrims/${data.scrim._id}/invite.png?v=${data.status}-${data.scrim.confirmedSlots || 0}`;

    res.set('Cache-Control', 'public, max-age=300');
    return res.status(200).type('html').send(`<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>${escapeHtml(title)}</title>
<meta name="description" content="${escapeHtml(description)}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="SquadUp">
<meta property="og:title" content="${escapeHtml(title)}">
<meta property="og:description" content="${escapeHtml(description)}">
<meta property="og:image" content="${escapeHtml(image)}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:url" content="${escapeHtml(target)}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${escapeHtml(title)}">
<meta name="twitter:description" content="${escapeHtml(description)}">
<meta name="twitter:image" content="${escapeHtml(image)}">
<meta http-equiv="refresh" content="0; url=${escapeHtml(target)}">
</head>
<body style="background:#0b0616;color:#fff;font-family:sans-serif;text-align:center;padding:40px">
<p>Opening the scrim…</p>
<p><a style="color:#c4b5fd" href="${escapeHtml(target)}">Tap here if nothing happens</a></p>
</body>
</html>`);
  } catch (error) {
    return next(error);
  }
};

function renderInviteSvg({ scrim, status }) {
  const slotsLeft = Math.max(0, (scrim.maxSlots || 0) - (scrim.confirmedSlots || 0));
  const filled = scrim.maxSlots ? Math.min(1, (scrim.confirmedSlots || 0) / scrim.maxSlots) : 0;
  const badge = STATUS_TEXT[status] || status;
  const open = status === 'REGISTRATION_OPEN';
  const details = [
    ['GAME', `${GAME_LABELS[scrim.game] || scrim.game} · ${scrim.mode}`],
    ['MAP', scrim.map || '—'],
    ['STARTS', formatWhen(scrim.startsAt)],
    ['MATCHES', String(scrim.matchCount || 1)]
  ];

  const detailSvg = details.map(([label, value], index) => {
    const x = 60 + (index % 2) * 540;
    const y = 270 + Math.floor(index / 2) * 100;
    return `
    <text x="${x}" y="${y}" font-size="20" font-weight="700" fill="#c4b5fd" letter-spacing="3">${label}</text>
    <text x="${x}" y="${y + 42}" font-size="34" font-weight="800" fill="#ffffff">${escapeHtml(clip(value, 26))}</text>`;
  }).join('');

  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630" font-family="DejaVu Sans, Arial, Helvetica, sans-serif">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#5a2a9a"/>
      <stop offset="0.55" stop-color="#2a1650"/>
      <stop offset="1" stop-color="#0b0616"/>
    </linearGradient>
    <linearGradient id="bar" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#ec4899"/>
      <stop offset="1" stop-color="#a855f7"/>
    </linearGradient>
  </defs>
  <rect width="1200" height="630" fill="url(#bg)"/>
  <circle cx="1120" cy="40" r="220" fill="#a855f7" fill-opacity="0.18"/>
  <text x="60" y="78" font-size="34" font-weight="800" fill="#ffffff">SQUAD<tspan fill="#c084fc">UP</tspan></text>
  <rect x="${1140 - badge.length * 13 - 36}" y="44" width="${badge.length * 13 + 36}" height="44" rx="22" fill="${open ? '#10b981' : '#a855f7'}" fill-opacity="0.28"/>
  <text x="${1140 - 18}" y="74" font-size="20" font-weight="800" fill="#ffffff" text-anchor="end">${badge}</text>
  <text x="60" y="160" font-size="56" font-weight="800" fill="#ffffff">${escapeHtml(clip(scrim.title, 32))}</text>
  <text x="60" y="206" font-size="26" fill="#d8b4fe">Scrim #${scrim.scrimNumber}${scrim.region ? `  ·  ${escapeHtml(clip(scrim.region, 24))}` : ''}</text>
  ${detailSvg}
  <text x="60" y="512" font-size="22" font-weight="700" fill="#ffffff">${scrim.confirmedSlots || 0}/${scrim.maxSlots} slots filled${open ? `  ·  ${slotsLeft} left` : ''}</text>
  <rect x="60" y="530" width="1080" height="18" rx="9" fill="#ffffff" fill-opacity="0.12"/>
  <rect x="60" y="530" width="${Math.max(18, Math.round(1080 * filled))}" height="18" rx="9" fill="url(#bar)"/>
  <text x="1140" y="595" font-size="24" font-weight="800" fill="#f9a8d4" text-anchor="end">${open ? 'Tap to register →' : 'Tap to view →'}</text>
</svg>`;
}

// @route GET /share/scrims/:id/invite.png
exports.scrimInviteImage = async (req, res) => {
  try {
    if (!sharp) return res.redirect(302, FALLBACK_IMAGE);
    const data = await loadInviteData(req.params.id);
    if (!data) return res.redirect(302, FALLBACK_IMAGE);

    const png = await sharp(Buffer.from(renderInviteSvg(data))).png().toBuffer();
    res.set('Cache-Control', 'public, max-age=300');
    res.set('Cross-Origin-Resource-Policy', 'cross-origin');
    return res.status(200).type('png').send(png);
  } catch (error) {
    console.error('Share invite image error:', error.message);
    return res.redirect(302, FALLBACK_IMAGE);
  }
};

exports.renderSvg = renderSvg;
exports.renderInviteSvg = renderInviteSvg;

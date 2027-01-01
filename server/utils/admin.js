// Admins: ADMIN_USER_IDS (comma-separated user ids) when set, otherwise
// ADMIN_EMAILS. Emails are not verified at sign-up, so whoever registers an
// admin email first gets admin; user ids cannot be claimed that way.
function adminIds() {
  return (process.env.ADMIN_USER_IDS || '')
    .split(',')
    .map((id) => id.trim())
    .filter(Boolean);
}

function adminEmails() {
  return (process.env.ADMIN_EMAILS || '')
    .split(',')
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean);
}

function isAdmin(user) {
  const ids = adminIds();
  if (ids.length) return Boolean(user?._id) && ids.includes(String(user._id));
  return Boolean(user?.email) && adminEmails().includes(String(user.email).toLowerCase());
}

function requireAdmin(req, res, next) {
  if (!isAdmin(req.user)) {
    return res.status(403).json({ success: false, message: 'Admin access only.' });
  }
  return next();
}

module.exports = { isAdmin, requireAdmin };

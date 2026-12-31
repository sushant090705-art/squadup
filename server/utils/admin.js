// Admins are listed by email in ADMIN_EMAILS (comma-separated).
function adminEmails() {
  return (process.env.ADMIN_EMAILS || '')
    .split(',')
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean);
}

function isAdmin(user) {
  return Boolean(user?.email) && adminEmails().includes(String(user.email).toLowerCase());
}

function requireAdmin(req, res, next) {
  if (!isAdmin(req.user)) {
    return res.status(403).json({ success: false, message: 'Admin access only.' });
  }
  return next();
}

module.exports = { isAdmin, requireAdmin };

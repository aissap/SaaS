import { db, nowISO, deleteExpiredSessions } from './db.js';
import { randomToken, daysFromNow } from './util.js';

const SESSION_COOKIE = 'facturi_session';
const SESSION_DAYS = 30;

export { SESSION_COOKIE };

export function createSession(res, userId) {
  const token = randomToken(32);
  db.prepare(
    'INSERT INTO sessions (token, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)'
  ).run(token, userId, nowISO(), daysFromNow(SESSION_DAYS));
  res.cookie(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    maxAge: SESSION_DAYS * 24 * 60 * 60 * 1000,
    secure: process.env.NODE_ENV === 'production'
  });
  return token;
}

export function destroySession(res, token) {
  if (token) db.prepare('DELETE FROM sessions WHERE token = ?').run(token);
  res.clearCookie(SESSION_COOKIE);
}

export function getSessionUser(req) {
  const token = req.cookies?.[SESSION_COOKIE];
  if (!token) return null;
  const row = db
    .prepare(
      `SELECT s.token, s.expires_at, u.* FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.token = ?`
    )
    .get(token);
  if (!row) return null;
  if (new Date(row.expires_at).getTime() < Date.now()) {
    db.prepare('DELETE FROM sessions WHERE token = ?').run(token);
    return null;
  }
  return row;
}

export function requireAuth(req, res, next) {
  deleteExpiredSessions();
  const user = getSessionUser(req);
  if (!user) return res.redirect('/login');
  req.user = user;
  next();
}

// A user is "active" (product keeps working) while subscribed OR inside trial.
export function isActive(user) {
  if (!user) return false;
  if (user.plan === 'pro' || user.plan === 'business') return true;
  if (user.plan === 'trial' && user.trial_ends_at) {
    return new Date(user.trial_ends_at).getTime() > Date.now();
  }
  return false;
}

export function trialDaysLeft(user) {
  if (!user?.trial_ends_at) return 0;
  const ms = new Date(user.trial_ends_at).getTime() - Date.now();
  return Math.max(0, Math.ceil(ms / (1000 * 60 * 60 * 24)));
}

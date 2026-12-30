import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const scryptAsync = promisify(scrypt);
const DAY_MS = 24 * 3600 * 1000;
const SESSION_MS = 30 * 24 * 3600 * 1000;
// The __Host- prefix makes browsers refuse the cookie from sibling domains or plain HTTP.
export const cookieName = (secure) => (secure ? '__Host-galui' : 'galui_session');

export const newSalt = () => randomBytes(16);

// Hashing is deliberately expensive, so a flood of it must not queue up without end.
let pending = 0;
export async function slowHash(secret, salt) {
  if (pending >= 200) throw Object.assign(new Error('busy'), { status: 503 });
  pending += 1;
  try { return await hash(secret, salt); } finally { pending -= 1; }
}
const hash = (secret, salt) => scryptAsync(secret.normalize('NFC'), salt, 32, { N: 2 ** 15, r: 8, p: 1, maxmem: 64 * 1024 * 1024 });
export const same = (a, b) => timingSafeEqual(Buffer.from(a), Buffer.from(b));

const sha = (token) => createHash('sha256').update(token).digest();

export function createSession(db, userId, now) {
  const token = randomBytes(32).toString('base64url');
  db.prepare('DELETE FROM sessions WHERE expires_at < ?').run(now);
  db.prepare('INSERT INTO sessions VALUES (?, ?, ?)').run(sha(token), userId, Math.ceil((now + SESSION_MS) / DAY_MS) * DAY_MS); // whole days: the exact minute of a visit is not kept
  return token;
}
export function sessionToken(req, name) {
  for (const part of (req.headers.cookie || '').split(';')) {
    const [k, v] = part.trim().split('=');
    if (k === name && /^[\w-]+$/.test(v ?? '')) return v;
  }
  return null;
}
export function sessionUser(db, token, now) {
  if (!token) return null;
  return db.prepare(`SELECT u.* FROM sessions s JOIN users u ON u.id = s.user_id
    WHERE s.token_hash = ? AND s.expires_at > ?`).get(sha(token), now) ?? null;
}
export const dropSession = (db, token) => db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(sha(token));
export const cookieOptions = (secure) => ({ httpOnly: true, sameSite: 'lax', secure, path: '/', maxAge: SESSION_MS });

/** In-memory attempt counter; addresses are never written to disk. */
export function limiter(max, windowMs) {
  const hits = new Map();
  const take = (key, now) => {
    let h = hits.get(key);
    if (!h || h.until <= now) hits.set(key, h = { n: 0, until: now + windowMs });
    h.n += 1;
    return h.n <= max;
  };
  take.forget = (key) => hits.delete(key);
  take.sweep = (now) => { for (const [k, h] of hits) if (h.until <= now) hits.delete(k); };
  return take;
}

/** One key per visitor: an IPv4 address, or the /64 network of an IPv6 one. */
export function addressKey(ip = '') {
  if (!ip.includes(':') || ip.includes('.')) return ip;
  const [head, tail] = ip.split('::').map((s) => (s ? s.split(':') : []));
  const full = tail ? [...head, ...Array(Math.max(0, 8 - head.length - tail.length)).fill('0'), ...tail] : head;
  return full.slice(0, 4).map((x) => parseInt(x, 16).toString(16)).join(':');
}

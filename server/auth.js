import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const scryptAsync = promisify(scrypt);
const SESSION_MS = 30 * 24 * 3600 * 1000;
export const COOKIE = 'galui_session';

export const newSalt = () => randomBytes(16);
export const slowHash = (secret, salt) =>
  scryptAsync(secret.normalize('NFC'), salt, 32, { N: 2 ** 15, r: 8, p: 1, maxmem: 64 * 1024 * 1024 });
export const same = (a, b) => timingSafeEqual(Buffer.from(a), Buffer.from(b));

const sha = (token) => createHash('sha256').update(token).digest();

export function createSession(db, userId, now) {
  const token = randomBytes(32).toString('base64url');
  db.prepare('DELETE FROM sessions WHERE expires_at < ?').run(now);
  db.prepare('INSERT INTO sessions VALUES (?, ?, ?)').run(sha(token), userId, now + SESSION_MS);
  return token;
}
export const sessionToken = (req) =>
  /(?:^|;\s*)galui_session=([\w-]+)/.exec(req.headers.cookie || '')?.[1] ?? null;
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
  return (key, now) => {
    if (hits.size > 10000) for (const [k, h] of hits) if (h.until <= now) hits.delete(k);
    let h = hits.get(key);
    if (!h || h.until <= now) hits.set(key, h = { n: 0, until: now + windowMs });
    h.n += 1;
    return h.n <= max;
  };
}

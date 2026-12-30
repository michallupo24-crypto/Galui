import { createHash, createHmac, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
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

const dayOf = (now) => Math.floor(now / DAY_MS);
export async function createSession(q, userId, now) {
  const token = randomBytes(32).toString('base64url');
  await q('DELETE FROM galui.sessions WHERE expires_day <= $1', [dayOf(now)]);
  // Whole days: the exact minute of a visit is not kept.
  await q('INSERT INTO galui.sessions (token_hash, user_id, expires_day) VALUES ($1, $2, $3)', [sha(token), userId, Math.ceil((now + SESSION_MS) / DAY_MS)]);
  return token;
}
export function sessionToken(req, name) {
  for (const part of (req.headers.cookie || '').split(';')) {
    const [k, v] = part.trim().split('=');
    if (k === name && /^[\w-]+$/.test(v ?? '')) return v;
  }
  return null;
}
export async function sessionUser(q, token, now) {
  if (!token) return null;
  const [user] = await q('SELECT u.* FROM galui.sessions s JOIN galui.users u ON u.id = s.user_id WHERE s.token_hash = $1 AND s.expires_day > $2', [sha(token), dayOf(now)]);
  return user ?? null;
}
export const dropSession = (q, token) => q('DELETE FROM galui.sessions WHERE token_hash = $1', [sha(token)]);
export const cookieOptions = (secure) => ({ httpOnly: true, sameSite: 'lax', secure, path: '/', maxAge: SESSION_MS });

/**
 * Counts attempts in the database, so that all server instances count together.
 * What is counted (an address, a handle) is stored only as a keyed hash.
 */
export function attempts(q, secret) {
  const keyOf = (name, what) => createHmac('sha256', secret).update(`${name}:${what}`).digest('base64url');
  return {
    async take(name, what, max, windowMs, now) {
      await q('DELETE FROM galui.attempts WHERE until <= $1', [now]);
      const [{ n }] = await q(`INSERT INTO galui.attempts AS a (key, n, until) VALUES ($1, 1, $2)
        ON CONFLICT (key) DO UPDATE SET n = a.n + 1 RETURNING n`, [keyOf(name, what), now + windowMs]);
      return n <= max;
    },
    forget: (name, what) => q('DELETE FROM galui.attempts WHERE key = $1', [keyOf(name, what)]),
  };
}

/** A light brake on reading, in the memory of one instance. */
export function limiter(max, windowMs) {
  let hits = new Map();
  let until = 0;
  return (key, now) => {
    if (now >= until) { hits = new Map(); until = now + windowMs; }
    hits.set(key, (hits.get(key) ?? 0) + 1);
    return hits.get(key) <= max;
  };
}

/** One key per visitor: an IPv4 address, or the /64 network of an IPv6 one. */
export function addressKey(ip = '') {
  if (!ip.includes(':') || ip.includes('.')) return ip;
  const [head, tail] = ip.split('::').map((s) => (s ? s.split(':') : []));
  const full = tail ? [...head, ...Array(Math.max(0, 8 - head.length - tail.length)).fill('0'), ...tail] : head;
  return full.slice(0, 4).map((x) => parseInt(x, 16).toString(16)).join(':');
}

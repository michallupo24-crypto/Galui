import { createHash } from 'node:crypto';
import { createApp } from './app.js';
import { openDb } from './db.js';
import { seedDemo } from './demo.js';

/** The app as the environment describes it; shared by the plain server and the Vercel function. */
export async function appFromEnv(env = process.env, more = {}) {
  // POSTGRES_URL is what the Supabase integration of Vercel fills in.
  const url = env.DATABASE_URL || env.POSTGRES_URL || 'data/pg';
  const production = env.NODE_ENV === 'production';
  if (production && url === 'data/pg') throw new Error('DATABASE_URL is missing.');
  const demo = env.GALUI_DEMO === '1';
  const db = await openDb(url, { ca: env.DATABASE_CA });
  if (demo) { await db.migrate(); await seedDemo(db); }
  const app = createApp({
    db,
    demo,
    secureCookies: production,
    trustProxy: Number(env.TRUST_PROXY || (env.VERCEL ? 1 : 0)),
    signupsPerDay: Number(env.SIGNUPS_PER_DAY || 5),
    // Keys the attempt counters. The address of the database holds its password, so it is secret and shared by all instances.
    ...(production && { secret: createHash('sha256').update(`attempts:${url}`).digest() }),
    ...more,
  });
  return { app, db, demo };
}

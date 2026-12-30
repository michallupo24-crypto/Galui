import { fileURLToPath } from 'node:url';
import { createApp } from './app.js';
import { openDb } from './db.js';
import { seedDemo } from './demo.js';

const env = process.env;
const demo = env.GALUI_DEMO === '1';
const db = openDb(env.GALUI_DB || 'data/galui.db');
if (demo) seedDemo(db);

const app = createApp({
  db,
  demo,
  secureCookies: env.NODE_ENV === 'production',
  trustProxy: Number(env.TRUST_PROXY || 0),
  signupsPerDay: Number(env.SIGNUPS_PER_DAY || 5),
  distDir: fileURLToPath(new URL('../dist', import.meta.url)),
});
if (env.NODE_ENV === 'production' && !env.TRUST_PROXY) console.warn('TRUST_PROXY is not set: behind a proxy, all visitors would share one rate limit.');
const port = Number(env.PORT || 3000);
const server = app.listen(port, (err) => {
  if (err) throw err;
  console.log(`galui: http://localhost:${port}${demo ? ' (demo data)' : ''}`);
});
for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => { server.close(() => { db.close(); process.exit(0); }); server.closeIdleConnections(); });

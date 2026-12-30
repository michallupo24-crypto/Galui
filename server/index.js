import { fileURLToPath } from 'node:url';
import { appFromEnv } from './config.js';

const env = process.env;
if (env.NODE_ENV === 'production' && !env.TRUST_PROXY) console.warn('TRUST_PROXY is not set: behind a proxy, all visitors would share one rate limit.');
const { app, db, demo } = await appFromEnv(env, { distDir: fileURLToPath(new URL('../dist', import.meta.url)) });
const port = Number(env.PORT || 3000);
const server = app.listen(port, (err) => {
  if (err) throw err;
  console.log(`galui: http://localhost:${port}${demo ? ' (demo data)' : ''}`);
});
for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => { server.close(async () => { await db.close(); process.exit(0); }); server.closeIdleConnections(); });

// API server (with demo data, in its own database) and Vite together.
import { spawn } from 'node:child_process';

const env = { GALUI_DEMO: '1', DATABASE_URL: 'data/pg-demo', ...process.env, PORT: '3000' };
const run = (...args) => spawn(process.execPath, args, { stdio: 'inherit', env });
const children = [run('--watch', 'server/index.js'), run('node_modules/vite/bin/vite.js')];
const stop = () => { children.forEach((c) => c.kill()); process.exit(); };
children.forEach((c) => c.on('exit', stop));
process.on('SIGINT', stop);
process.on('SIGTERM', stop);

// Creates or completes the tables of the database in DATABASE_URL.
import { openDb } from '../server/db.js';

const url = process.env.DATABASE_URL || process.env.POSTGRES_URL;
if (!url) throw new Error('DATABASE_URL is missing.');
const db = await openDb(url, { ca: process.env.DATABASE_CA });
await db.migrate();
console.log('tables:', (await db.q("SELECT table_name FROM information_schema.tables WHERE table_schema = 'galui' ORDER BY 1")).map((r) => r.table_name).join(', '));
await db.close();

import { SCHEMA } from './schema.js';
import { SUPABASE_CA } from './supabase-ca.js';

/**
 * One small interface over two databases: `q(sql, params)` gives rows, `tx(fn)` runs fn in a transaction.
 * url: a postgres:// address (Supabase), or a folder / ':memory:' for the Postgres built into development and tests.
 */
export async function openDb(url, { ca } = {}) {
  if (/^postgres(ql)?:/.test(url)) {
    const { default: pg } = await import('pg');
    const local = /@(localhost|127\.0\.0\.1)[:/]/.test(url);
    // The certificate is always checked. Supabase signs its own, so its root comes with the code.
    const root = ca?.replaceAll('\\n', '\n') ?? (/\.supabase\.(com|co)[:/]/.test(url) ? SUPABASE_CA : undefined);
    const pool = new pg.Pool({ connectionString: url.replace(/[?&]sslmode=[^&]*/, ''), ssl: local ? false : { rejectUnauthorized: true, ...(root && { ca: root }) }, max: 5, idleTimeoutMillis: 10_000, connectionTimeoutMillis: 8_000 });
    pool.on('error', (e) => console.error('database connection lost:', e.message));
    const on = (c) => async (sql, params) => (await c.query(sql, params)).rows;
    return {
      q: on(pool),
      migrate: () => pool.query(SCHEMA),
      close: () => pool.end(),
      async tx(fn) {
        const c = await pool.connect();
        let broken;
        try {
          await c.query('BEGIN');
          const out = await fn(on(c));
          await c.query('COMMIT');
          return out;
        } catch (e) {
          await c.query('ROLLBACK').catch((x) => { broken = x; });
          throw e;
        } finally { c.release(broken); }
      },
    };
  }
  const { PGlite } = await import('@electric-sql/pglite');
  if (url !== ':memory:') (await import('node:fs')).mkdirSync(url, { recursive: true });
  const lite = await PGlite.create(url === ':memory:' ? undefined : url);
  await lite.exec(SCHEMA);
  const on = (c) => async (sql, params) => (await c.query(sql, params)).rows;
  return { q: on(lite), migrate: () => lite.exec(SCHEMA), close: () => lite.close(), tx: (fn) => lite.transaction((t) => fn(on(t))) };
}

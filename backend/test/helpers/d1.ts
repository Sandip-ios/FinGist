import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createRequire } from 'node:module';

// Loaded at run time: the test bundler does not know the built-in 'node:sqlite' module yet.
const { DatabaseSync } = createRequire(__filename)('node:sqlite') as typeof import('node:sqlite');

/** Minimal in-memory D1 (Node's built-in SQLite) with all migrations applied, for testing real SQL. */
export function testD1(): D1Database {
  const db = new DatabaseSync(':memory:');
  const dir = join(__dirname, '../../migrations');
  for (const f of readdirSync(dir).filter((f) => f.endsWith('.sql')).sort()) db.exec(readFileSync(join(dir, f), 'utf8'));
  const stmt = (sql: string, args: unknown[] = []) => ({
    sql, args,
    bind: (...a: unknown[]) => stmt(sql, a),
    all: async () => ({ results: db.prepare(sql).all(...(args as never[])), success: true, meta: {} }),
    first: async () => db.prepare(sql).get(...(args as never[])) ?? null,
    run: async () => { const r = db.prepare(sql).run(...(args as never[])); return { success: true, meta: { changes: Number(r.changes) } }; },
  });
  return {
    prepare: (sql: string) => stmt(sql),
    batch: async (list: ReturnType<typeof stmt>[]) => {
      const out = [];
      for (const s of list) out.push(/^\s*(select|with)/i.test(s.sql) || /returning/i.test(s.sql) ? await s.all() : await s.run());
      return out;
    },
    exec: async (sql: string) => { db.exec(sql); return { count: 0, duration: 0 }; },
  } as unknown as D1Database;
}

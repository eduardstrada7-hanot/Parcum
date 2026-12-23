import { mkdirSync, readFileSync, readdirSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import pg from 'pg';

const databaseUrl = process.env.DATABASE_URL?.trim() ?? '';
const published = (process.env.CURSOR_APP_ID?.trim() ?? '') !== '';

type Row = Record<string, unknown>;

let sqlite: DatabaseSync | null = null;
let pool: pg.Pool | null = null;

function toSqlite(sql: string, params: unknown[]): { sql: string; values: Array<string | number | bigint | null> } {
  const values: Array<string | number | bigint | null> = [];
  const converted = sql.replace(/\$(\d+)/g, (_, index: string) => {
    values.push((params[Number(index) - 1] ?? null) as string | number | bigint | null);
    return '?';
  });
  return { sql: converted, values };
}

export async function query<T extends Row = Row>(sql: string, params: unknown[] = []): Promise<T[]> {
  if (databaseUrl) {
    pool ??= new pg.Pool({ connectionString: databaseUrl, max: 5 });
    const result = await pool.query(sql, params);
    return result.rows as T[];
  }
  if (published) {
    throw new Error('DATABASE_URL is not set');
  }
  if (!sqlite) throw new Error('database not started');
  const converted = toSqlite(sql, params);
  const stmt = sqlite.prepare(converted.sql);
  const values = converted.values;
  const trimmed = sql.trim().toLowerCase();
  if (trimmed.startsWith('select') || trimmed.startsWith('with')) {
    return stmt.all(...values) as T[];
  }
  stmt.run(...values);
  return [];
}

export async function exec(sql: string): Promise<void> {
  if (databaseUrl) {
    pool ??= new pg.Pool({ connectionString: databaseUrl, max: 5 });
    await pool.query(sql);
    return;
  }
  if (!sqlite) throw new Error('database not started');
  sqlite.exec(sql);
}

export async function startDatabase(): Promise<void> {
  if (!databaseUrl) {
    if (published) throw new Error('DATABASE_URL is not set');
    mkdirSync('data', { recursive: true });
    sqlite = new DatabaseSync('data/parcum.db');
    sqlite.exec('PRAGMA busy_timeout = 5000');
  }
  const files = readdirSync('migrations').filter((file) => file.endsWith('.sql')).sort();
  await exec('CREATE TABLE IF NOT EXISTS schema_migrations (name TEXT PRIMARY KEY)');
  const done = new Set((await query<{ name: string }>('SELECT name FROM schema_migrations')).map((row) => row.name));
  for (const file of files) {
    if (done.has(file)) continue;
    const sql = readFileSync(`migrations/${file}`, 'utf8');
    if (databaseUrl) {
      await exec(sql);
    } else {
      sqlite!.exec(sql);
    }
    await query('INSERT INTO schema_migrations (name) VALUES ($1)', [file]);
  }
}

export function databaseKind(): 'postgres' | 'sqlite' {
  return databaseUrl ? 'postgres' : 'sqlite';
}

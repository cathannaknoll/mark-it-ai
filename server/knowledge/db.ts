/**
 * Minimal SQL interface. Production uses postgres.js against the Supabase
 * pooled connection (SUPABASE_DB_URL, transaction mode); tests use PGlite with
 * the same migrations, so the SQL that ships is the SQL that is tested.
 */
export interface Db {
  query<T = Record<string, unknown>>(text: string, params?: unknown[]): Promise<T[]>;
}

let shared: Db | null = null;

export async function postgresDb(url: string): Promise<Db> {
  if (shared) return shared;
  const { default: postgres } = await import('postgres');
  const sql = postgres(url, { prepare: false, max: 3, idle_timeout: 20, connect_timeout: 10, ssl: 'require' });
  shared = {
    async query<T>(text: string, params: unknown[] = []) {
      return (await sql.unsafe(text, params as never[])) as unknown as T[];
    },
  };
  return shared;
}

/** Adapter for PGlite (tests and local development). */
export function pgliteDb(pg: { query: (t: string, p?: unknown[]) => Promise<{ rows: unknown[] }> }): Db {
  return {
    async query<T>(text: string, params: unknown[] = []) {
      return (await pg.query(text, params)).rows as T[];
    },
  };
}

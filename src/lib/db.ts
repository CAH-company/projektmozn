import postgres from "postgres";

export interface Db {
  query<T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<T[]>;
  tx<T>(fn: (db: Db) => Promise<T>): Promise<T>;
}

type Param = postgres.ParameterOrJSON<never>;

export function connectPostgres(url: string): Db & { end(): Promise<void> } {
  // prepare: false, bo Supabase udostępnia pooler w trybie transakcyjnym.
  const sql = postgres(url, { prepare: false, max: 4, idle_timeout: 20, ssl: "require" });
  const wrap = (s: postgres.Sql | postgres.TransactionSql): Db => ({
    query: async <T>(text: string, params: unknown[] = []) => [...(await s.unsafe(text, params as Param[]))] as T[],
    tx: (fn) => fn(wrap(s)),
  });
  return {
    ...wrap(sql),
    tx: async <T>(fn: (db: Db) => Promise<T>) => (await sql.begin((t) => fn(wrap(t)))) as T,
    end: () => sql.end(),
  };
}

/** Lokalna baza deweloperska w pliku (bez Dockera), tworzona przez `npm run db:local`. */
export async function connectLocal(dir: string): Promise<Db & { exec(sql: string): Promise<unknown> }> {
  const { PGlite } = await import("@electric-sql/pglite");
  const pg = await PGlite.create(dir);
  type Runner = { query(sql: string, params?: unknown[]): Promise<{ rows: unknown[] }> };
  const wrap = (r: Runner): Db => ({
    query: async <T>(text: string, params: unknown[] = []) => (await r.query(text, params)).rows as T[],
    tx: (fn) => fn(wrap(r)),
  });
  return {
    ...wrap(pg),
    tx: <T>(fn: (db: Db) => Promise<T>) => pg.transaction((t) => fn(wrap(t))) as Promise<T>,
    exec: (sql) => pg.exec(sql),
  };
}

const store = globalThis as unknown as { __db?: Promise<Db> };

export function db(): Promise<Db> {
  if (!store.__db) {
    const url = process.env.DATABASE_URL;
    if (!url && process.env.NODE_ENV === "production" && !process.env.LOCAL_DB) {
      throw new Error("Brak zmiennej DATABASE_URL.");
    }
    store.__db = url ? Promise.resolve(connectPostgres(url)) : connectLocal("./data/pglite");
  }
  return store.__db;
}

export const query = async <T>(sql: string, params: unknown[] = []): Promise<T[]> => (await db()).query<T>(sql, params);

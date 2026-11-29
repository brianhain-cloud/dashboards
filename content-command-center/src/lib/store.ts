import { mkdir, readFile, rename, writeFile } from "fs/promises";
import path from "path";
import type { Database } from "./types";
import { buildNotionDb } from "./seed-data";
import { buildSampleDb } from "./sample";

type Sql = import("postgres").Sql;

const globalSql = globalThis as unknown as { __cccSql?: Sql };

function dataset(): "notion" | "sample" {
  return process.env.CCC_DATASET === "sample" ? "sample" : "notion";
}

function rowId(): number {
  return dataset() === "sample" ? 2 : 1;
}

function filePath(): string {
  const name = dataset() === "sample" ? "store.sample.json" : "store.json";
  return path.join(process.cwd(), "data", name);
}

function initialDb(): Database {
  return dataset() === "sample" ? buildSampleDb() : buildNotionDb();
}

export async function loadDb(): Promise<Database> {
  if (process.env.DATABASE_URL) return loadPg();
  const existing = await readRaw();
  if (existing?.initialized) return existing;
  const db = initialDb();
  await writeRaw(db);
  return db;
}

export async function updateDb(mutator: (db: Database) => void): Promise<Database> {
  if (process.env.DATABASE_URL) return updatePg(mutator);
  return updateFile(mutator);
}

export async function forceWrite(db: Database): Promise<void> {
  db.initialized = true;
  db.updatedAt = new Date().toISOString();
  if (process.env.DATABASE_URL) {
    const sql = await getSql();
    await ensureSchema(sql);
    await sql`
      INSERT INTO content_command_center (id, doc)
      VALUES (${rowId()}, ${sql.json(db as never)})
      ON CONFLICT (id) DO UPDATE SET doc = EXCLUDED.doc, updated_at = now()
    `;
    return;
  }
  await writeRaw(db);
}

let chain: Promise<unknown> = Promise.resolve();

function updateFile(mutator: (db: Database) => void): Promise<Database> {
  const run = chain.then(async () => {
    const db = await loadDb();
    mutator(db);
    db.updatedAt = new Date().toISOString();
    await writeRaw(db);
    return db;
  });
  chain = run.then(
    () => undefined,
    () => undefined,
  );
  return run;
}

async function readRaw(): Promise<Database | null> {
  try {
    const text = await readFile(filePath(), "utf8");
    return JSON.parse(text) as Database;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw error;
  }
}

async function writeRaw(db: Database): Promise<void> {
  const file = filePath();
  await mkdir(path.dirname(file), { recursive: true });
  const tmp = `${file}.tmp`;
  await writeFile(tmp, JSON.stringify(db));
  await rename(tmp, file);
}

async function getSql(): Promise<Sql> {
  if (!globalSql.__cccSql) {
    const postgres = (await import("postgres")).default;
    const url = process.env.DATABASE_URL as string;
    const ssl = /localhost|127\.0\.0\.1/.test(url) ? false : "require";
    globalSql.__cccSql = postgres(url, { ssl, max: 1 });
  }
  return globalSql.__cccSql;
}

async function ensureSchema(sql: Sql): Promise<void> {
  await sql`
    CREATE TABLE IF NOT EXISTS content_command_center (
      id integer PRIMARY KEY,
      doc jsonb NOT NULL,
      updated_at timestamptz NOT NULL DEFAULT now()
    )
  `;
}

async function loadPg(): Promise<Database> {
  const sql = await getSql();
  await ensureSchema(sql);
  const rows = await sql<{ doc: Database }[]>`
    SELECT doc FROM content_command_center WHERE id = ${rowId()}
  `;
  const doc = rows[0]?.doc;
  if (doc?.initialized) return doc;
  const db = initialDb();
  await sql`
    INSERT INTO content_command_center (id, doc)
    VALUES (${rowId()}, ${sql.json(db as never)})
    ON CONFLICT (id) DO UPDATE SET doc = EXCLUDED.doc, updated_at = now()
  `;
  return db;
}

async function updatePg(mutator: (db: Database) => void): Promise<Database> {
  const sql = await getSql();
  await ensureSchema(sql);
  return sql.begin(async (tx) => {
    const rows = await tx<{ doc: Database }[]>`
      SELECT doc FROM content_command_center WHERE id = ${rowId()} FOR UPDATE
    `;
    const db = rows[0]?.doc?.initialized ? rows[0].doc : initialDb();
    mutator(db);
    db.updatedAt = new Date().toISOString();
    await tx`
      INSERT INTO content_command_center (id, doc)
      VALUES (${rowId()}, ${tx.json(db as never)})
      ON CONFLICT (id) DO UPDATE SET doc = EXCLUDED.doc, updated_at = now()
    `;
    return db;
  });
}

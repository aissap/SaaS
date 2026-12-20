import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
import path from "node:path";
import { hashPassword } from "./crypto";

const DB_PATH = path.join(process.cwd(), "data", "app.db");
const SCHEMA_PATH = path.join(process.cwd(), "src", "lib", "schema.sql");
const SEED_PATH = path.join(process.cwd(), "src", "lib", "seed.sql");

let db: DatabaseSync | null = null;

export function getDb(): DatabaseSync {
  if (db) return db;
  fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
  db = new DatabaseSync(DB_PATH);
  db.exec("PRAGMA journal_mode = WAL");
  db.exec("PRAGMA foreign_keys = ON");
  return db;
}

export function closeDb(): void {
  if (db) {
    db.close();
    db = null;
  }
}

export function initDb(): void {
  const database = getDb();
  const schema = fs.readFileSync(SCHEMA_PATH, "utf8");
  database.exec(schema);
}

export function seedDb(): void {
  const database = getDb();
  const seed = fs.readFileSync(SEED_PATH, "utf8");
  database.exec(seed);
}

export function resetDb(): void {
  closeDb();
  if (fs.existsSync(DB_PATH)) fs.rmSync(DB_PATH, { force: true });
  initDb();
  seedDb();
}

// Row normalization: node:sqlite returns null-prototype rows; convert to plain objects.
export function normalizeRow<T = Record<string, unknown>>(row: unknown): T {
  if (row === null || row === undefined) return null as unknown as T;
  return JSON.parse(JSON.stringify(row)) as T;
}

export function normalizeRows<T = Record<string, unknown>>(rows: unknown[]): T[] {
  return rows.map((row) => normalizeRow<T>(row));
}

export { hashPassword };

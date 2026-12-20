import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.join(__dirname, '..', 'data');
fs.mkdirSync(DATA_DIR, { recursive: true });

const DB_PATH = process.env.DB_PATH || path.join(DATA_DIR, 'facturi.db');
export const db = new DatabaseSync(DB_PATH);

db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');

db.exec(`
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  business_name TEXT,
  plan TEXT NOT NULL DEFAULT 'trial',
  trial_ends_at TEXT,
  stripe_customer_id TEXT,
  stripe_subscription_id TEXT,
  lang TEXT NOT NULL DEFAULT 'fr',
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
  token TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL,
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS clients (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  nom TEXT NOT NULL,
  ice TEXT,
  if_number TEXT,
  rc TEXT,
  patente TEXT,
  adresse TEXT,
  telephone TEXT,
  email TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS documents (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  client_id INTEGER NOT NULL,
  type TEXT NOT NULL,                 -- devis | facture | avoir
  number TEXT,                        -- DEV-2026-0001 / FAC-2026-0001 / AV-2026-0001
  status TEXT NOT NULL DEFAULT 'brouillon',
  date_emission TEXT,
  due_date TEXT,
  notes TEXT,
  total_ht_cents INTEGER NOT NULL DEFAULT 0,
  total_tva_cents INTEGER NOT NULL DEFAULT 0,
  total_ttc_cents INTEGER NOT NULL DEFAULT 0,
  source_document_id INTEGER,         -- facture<->devis, avoir<->facture
  reminders_sent INTEGER NOT NULL DEFAULT 0,
  last_reminder_at TEXT,
  paid_at TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS document_lines (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  document_id INTEGER NOT NULL,
  designation TEXT NOT NULL,
  quantite REAL NOT NULL DEFAULT 1,
  prix_unitaire_ht_cents INTEGER NOT NULL DEFAULT 0,
  taux_tva REAL NOT NULL DEFAULT 20,
  total_ht_cents INTEGER NOT NULL DEFAULT 0,
  total_tva_cents INTEGER NOT NULL DEFAULT 0,
  total_ttc_cents INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS payments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  document_id INTEGER NOT NULL,
  amount_cents INTEGER NOT NULL,
  method TEXT NOT NULL,               -- especes | cheque | virement | cmi
  reference TEXT,
  paid_at TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  document_id INTEGER,
  client_id INTEGER,
  channel TEXT NOT NULL,              -- whatsapp | email | sms
  kind TEXT NOT NULL,
  lang TEXT,
  subject TEXT,
  body TEXT,
  status TEXT NOT NULL,
  provider TEXT,
  provider_id TEXT,
  error TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS settings (
  user_id INTEGER PRIMARY KEY,
  company_name TEXT,
  ice TEXT,
  if_number TEXT,
  rc TEXT,
  patente TEXT,
  adresse TEXT,
  telephone TEXT,
  logo_text TEXT,
  from_email TEXT,
  reply_to TEXT,
  payment_link TEXT,
  default_tva REAL NOT NULL DEFAULT 20,
  reminder_offsets TEXT NOT NULL DEFAULT '[3,7,14]',
  lang TEXT NOT NULL DEFAULT 'fr',
  email_enabled INTEGER NOT NULL DEFAULT 1,
  sms_enabled INTEGER NOT NULL DEFAULT 0,
  whatsapp_enabled INTEGER NOT NULL DEFAULT 1,
  currency TEXT NOT NULL DEFAULT 'MAD'
);

CREATE TABLE IF NOT EXISTS sequences (
  user_id INTEGER NOT NULL,
  type TEXT NOT NULL,
  year INTEGER NOT NULL,
  last_number INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (user_id, type, year)
);

CREATE TABLE IF NOT EXISTS events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER,
  type TEXT NOT NULL,
  meta TEXT,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_documents_user_status ON documents(user_id, status);
CREATE INDEX IF NOT EXISTS idx_documents_user_type ON documents(user_id, type);
CREATE INDEX IF NOT EXISTS idx_lines_document ON document_lines(document_id);
CREATE INDEX IF NOT EXISTS idx_payments_document ON payments(document_id);
CREATE INDEX IF NOT EXISTS idx_messages_user ON messages(user_id, created_at);
CREATE INDEX IF NOT EXISTS idx_clients_user ON clients(user_id);
`);

export function nowISO() {
  return new Date().toISOString();
}

export function logEvent(userId, type, meta = {}) {
  db.prepare(
    'INSERT INTO events (user_id, type, meta, created_at) VALUES (?, ?, ?, ?)'
  ).run(userId ?? null, type, JSON.stringify(meta), nowISO());
}

// Attach default settings row on first access.
export function ensureSettings(userId) {
  const existing = db.prepare('SELECT * FROM settings WHERE user_id = ?').get(userId);
  if (existing) return existing;
  db.prepare(
    `INSERT INTO settings (user_id, company_name, from_email, adresse, lang, currency)
     VALUES (?, ?, ?, ?, 'fr', 'MAD')`
  ).run(userId, '', '', '');
  return db.prepare('SELECT * FROM settings WHERE user_id = ?').get(userId);
}

const SEQ_PREFIX = { devis: 'DEV', facture: 'FAC', avoir: 'AV' };

// Locked sequential numbering per user/type/year, e.g. DEV-2026-0001.
// No gaps, no duplicates: the counter lives in its own table and is bumped
// atomically in a single transaction before the number is handed out.
export function nextNumber(userId, type, year = new Date().getFullYear()) {
  const prefix = SEQ_PREFIX[type] || 'DOC';
  db.exec('BEGIN IMMEDIATE');
  try {
    const row = db
      .prepare('SELECT last_number FROM sequences WHERE user_id=? AND type=? AND year=?')
      .get(userId, type, year);
    const next = (row ? Number(row.last_number) : 0) + 1;
    if (row) {
      db.prepare('UPDATE sequences SET last_number=? WHERE user_id=? AND type=? AND year=?')
        .run(next, userId, type, year);
    } else {
      db.prepare('INSERT INTO sequences (user_id, type, year, last_number) VALUES (?,?,?,?)')
        .run(userId, type, year, next);
    }
    db.exec('COMMIT');
    return `${prefix}-${year}-${String(next).padStart(4, '0')}`;
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

export function deleteExpiredSessions() {
  db.prepare('DELETE FROM sessions WHERE expires_at < ?').run(nowISO());
}

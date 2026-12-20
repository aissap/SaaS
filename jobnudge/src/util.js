import crypto from 'node:crypto';

export function nowISO() {
  return new Date().toISOString();
}

export function daysFromNow(days) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString();
}

export function formatMoney(cents, currency = 'USD') {
  const value = (cents || 0) / 100;
  try {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency
    }).format(value);
  } catch {
    return `$${value.toFixed(2)}`;
  }
}

export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

export function verifyPassword(password, stored) {
  if (!stored || !stored.includes(':')) return false;
  const [salt, hash] = stored.split(':');
  const candidate = crypto.scryptSync(password, salt, 64).toString('hex');
  const a = Buffer.from(hash, 'hex');
  const b = Buffer.from(candidate, 'hex');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export function randomToken(bytes = 32) {
  return crypto.randomBytes(bytes).toString('hex');
}

export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// Simple {{variable}} templating for message bodies.
export function renderTemplate(template, vars) {
  return String(template ?? '').replace(/\{\{\s*(\w+)\s*\}\}/g, (_, key) =>
    key in vars ? String(vars[key]) : ''
  );
}

const LEVELS = { debug: 10, info: 20, warn: 30, error: 40 };

export function log(level, msg, meta = {}) {
  const line = JSON.stringify({
    ts: nowISO(),
    level,
    msg,
    ...meta
  });
  if (LEVELS[level] >= LEVELS.warn) process.stderr.write(line + '\n');
  else process.stdout.write(line + '\n');
}

export function daysBetween(aIso, bIso) {
  const a = new Date(aIso).getTime();
  const b = new Date(bIso).getTime();
  return Math.floor((b - a) / (1000 * 60 * 60 * 24));
}

// Minimal RFC-4180-ish CSV parser: handles quoted fields, escaped quotes,
// embedded commas/newlines. Returns an array of rows (arrays of cells).
export function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;
  const s = String(text || '');
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (inQuotes) {
      if (c === '"') {
        if (s[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += c;
      }
    } else if (c === '"') {
      inQuotes = true;
    } else if (c === ',') {
      row.push(field);
      field = '';
    } else if (c === '\n') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else if (c !== '\r') {
      field += c;
    }
  }
  if (field.length || row.length) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((r) => r.some((cell) => String(cell).trim() !== ''));
}

// Map arbitrary CSV headers to our job fields, so users can paste a messy export.
export function mapImportRows(rows) {
  if (!rows.length) return [];
  const header = rows[0].map((h) => String(h || '').trim().toLowerCase());
  const find = (...names) => header.findIndex((h) => names.some((n) => h.includes(n)));
  const iName = find('customer', 'client', 'name');
  const iEmail = find('email');
  const iPhone = find('phone', 'mobile', 'tel');
  const iTitle = find('job', 'title', 'description', 'service', 'work');
  const iAmount = find('amount', 'total', 'price', 'cost', 'invoice', 'due amount');
  const iDue = find('due date', 'due', 'date');
  const get = (r, i) => (i >= 0 ? String(r[i] ?? '').trim() : '');
  return rows
    .slice(1)
    .map((r) => ({
      customer_name: get(r, iName),
      email: get(r, iEmail),
      phone: get(r, iPhone),
      title: get(r, iTitle) || 'Service job',
      amount: (parseFloat(get(r, iAmount).replace(/[^0-9.\-]/g, '')) || 0),
      due_date: get(r, iDue)
    }))
    .filter((x) => x.customer_name);
}

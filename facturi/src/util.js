import crypto from 'node:crypto';

export function nowISO() {
  return new Date().toISOString();
}

export function daysFromNow(days) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString();
}

// Money is stored everywhere in integer centimes. The default currency is MAD.
export function formatMoney(cents, currency = 'MAD') {
  const value = (cents || 0) / 100;
  try {
    return new Intl.NumberFormat('fr-MA', {
      style: 'currency',
      currency,
      currencyDisplay: 'code'
    }).format(value);
  } catch {
    return `${value.toFixed(2)} ${currency}`;
  }
}

export function formatNumber(value, digits = 2) {
  const n = Number(value) || 0;
  return new Intl.NumberFormat('fr-MA', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits
  }).format(n);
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

// Build a click-to-chat WhatsApp link (works with no API / no credentials).
export function waLink(phone, text) {
  const digits = String(phone || '').replace(/[^\d]/g, '');
  const base = digits ? `https://wa.me/${digits}` : 'https://wa.me/';
  return `${base}?text=${encodeURIComponent(String(text || ''))}`;
}

const FR_UNITS = [
  'zéro', 'un', 'deux', 'trois', 'quatre', 'cinq', 'six', 'sept', 'huit', 'neuf',
  'dix', 'onze', 'douze', 'treize', 'quatorze', 'quinze', 'seize',
  'dix-sept', 'dix-huit', 'dix-neuf'
];
const FR_TENS = ['', '', 'vingt', 'trente', 'quarante', 'cinquante', 'soixante', 'soixante', 'quatre-vingt', 'quatre-vingt'];

// Convert an integer to French words (0..999,999,999).
function frBelow1000(n) {
  let out = '';
  const hundreds = Math.floor(n / 100);
  const rest = n % 100;
  if (hundreds > 0) {
    out += (hundreds === 1 ? '' : FR_UNITS[hundreds] + ' ') + 'cent';
    if (rest === 0 && hundreds > 1) out += 's';
    if (rest > 0) out += ' ';
  }
  if (rest < 20) {
    if (rest > 0) out += FR_UNITS[rest];
    else if (hundreds > 0 && out.endsWith('cent') && hundreds > 1) out = out.replace(/cents?$/, 'cents');
    else if (hundreds > 1 && out === FR_UNITS[hundreds] + ' cent') out += 's';
  } else {
    const t = Math.floor(rest / 10);
    const u = rest % 10;
    if (t === 7 || t === 9) {
      out += FR_TENS[t] + '-' + FR_UNITS[10 + u];
    } else {
      out += FR_TENS[t];
      if (u === 1 && t !== 8) out += ' et un';
      else if (u > 0) out += '-' + FR_UNITS[u];
    }
  }
  return out.trim();
}

function frInt(n) {
  if (n === 0) return 'zéro';
  const millions = Math.floor(n / 1000000);
  const thousands = Math.floor((n % 1000000) / 1000);
  const rest = n % 1000;
  let out = '';
  if (millions > 0) out += frBelow1000(millions) + (millions > 1 ? ' millions ' : ' million ');
  if (thousands > 0) out += frBelow1000(thousands) + ' mille ';
  if (rest > 0) out += frBelow1000(rest);
  return out.trim();
}

// Amount in words for MAD (dirhams + centimes). Best-effort French phrasing.
export function amountInWordsMAD(cents, lang = 'fr') {
  const total = Math.round(Number(cents) || 0);
  const dirhams = Math.floor(total / 100);
  const centimes = total % 100;
  if (lang === 'ar') {
    return `${formatNumber(dirhams, 0)} درهم` + (centimes ? ` و ${formatNumber(centimes, 0)} سنتيم` : '');
  }
  let out = `${frInt(dirhams)} dirham${dirhams >= 2 ? 's' : ''}`;
  if (centimes > 0) out += ` et ${frInt(centimes)} centime${centimes >= 2 ? 's' : ''}`;
  return out.charAt(0).toUpperCase() + out.slice(1);
}

// Compute per-line and document totals (all in integer centimes).
export function computeLine({ quantite, prix_unitaire_ht_cents, taux_tva }) {
  const qty = Number(quantite) || 0;
  const pu = Math.round(Number(prix_unitaire_ht_cents) || 0);
  const tva = Number(taux_tva) || 0;
  const ht = Math.round(qty * pu);
  const tvaCents = Math.round((ht * tva) / 100);
  return { ht, tvaCents, ttc: ht + tvaCents };
}

export function sumTotals(lines) {
  return lines.reduce(
    (acc, l) => ({
      ht: acc.ht + l.ht,
      tva: acc.tva + l.tvaCents,
      ttc: acc.ttc + l.ttc
    }),
    { ht: 0, tva: 0, ttc: 0 }
  );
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

// Map arbitrary CSV headers to client fields, so users can paste a messy export.
export function mapClientRows(rows) {
  if (!rows.length) return [];
  const header = rows[0].map((h) => String(h || '').trim().toLowerCase());
  const find = (...names) => header.findIndex((h) => names.some((n) => h.includes(n)));
  const iName = find('nom', 'client', 'name', 'raison');
  const iIce = find('ice');
  const iIf = find('if', 'identifiant fiscal');
  const iRc = find('rc', 'registre');
  const iPatente = find('patente', 'taxe');
  const iAddr = find('adresse', 'address');
  const iPhone = find('telephone', 'téléphone', 'phone', 'mobile', 'tel', 'whatsapp');
  const iEmail = find('email', 'mail');
  const get = (r, i) => (i >= 0 ? String(r[i] ?? '').trim() : '');
  return rows
    .slice(1)
    .map((r) => ({
      nom: get(r, iName),
      ice: get(r, iIce),
      if_number: get(r, iIf),
      rc: get(r, iRc),
      patente: get(r, iPatente),
      adresse: get(r, iAddr),
      telephone: get(r, iPhone),
      email: get(r, iEmail)
    }))
    .filter((x) => x.nom);
}

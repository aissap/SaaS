import 'dotenv/config';
import express from 'express';
import cookieParser from 'cookie-parser';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { db, nowISO, logEvent, ensureSettings, nextNumber } from './db.js';
import {
  hashPassword,
  verifyPassword,
  formatMoney,
  formatNumber,
  escapeHtml,
  daysFromNow,
  daysBetween,
  computeLine,
  sumTotals,
  amountInWordsMAD,
  waLink,
  parseCsv,
  mapClientRows,
  log
} from './util.js';
import {
  createSession,
  destroySession,
  getSessionUser,
  requireAuth,
  isActive,
  trialDaysLeft,
  SESSION_COOKIE
} from './auth.js';
import { makeT, isRTL, LANGS } from './i18n.js';
import { providerStatus } from './providers.js';
import { runTick, startScheduler, sendReminderNow } from './scheduler.js';
import { buildDocumentMessage } from './messaging.js';
import { PLANS, FREE_DOC_LIMIT, billingMode, createCheckoutSession, activatePlan, cancelPlan, handleWebhook } from './billing.js';
import { seedSampleForUser } from './seed.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, '..', 'views'));
app.use(express.static(path.join(__dirname, '..', 'public')));
app.use(cookieParser());

// Stripe webhook needs the raw body, so register it before body parsers.
app.post('/billing/webhook', express.raw({ type: 'application/json' }), wrap(async (req, res) => {
  const ok = await handleWebhook(req.body, req.headers['stripe-signature']);
  res.json({ received: ok });
}));

app.use(express.urlencoded({ extended: true }));
app.use(express.json());

app.use((req, res, next) => {
  const user = getSessionUser(req);
  const lang = user?.lang === 'ar' ? 'ar' : (process.env.DEFAULT_LANG === 'ar' ? 'ar' : 'fr');
  res.locals.user = user;
  res.locals.lang = lang;
  res.locals.dir = isRTL(lang) ? 'rtl' : 'ltr';
  res.locals.t = makeT(lang);
  res.locals.LANGS = LANGS;
  res.locals.formatMoney = formatMoney;
  res.locals.formatNumber = formatNumber;
  res.locals.escapeHtml = escapeHtml;
  res.locals.amountInWordsMAD = amountInWordsMAD;
  res.locals.waLink = waLink;
  res.locals.isActive = isActive;
  res.locals.trialDaysLeft = trialDaysLeft;
  res.locals.providerStatus = providerStatus();
  res.locals.billingMode = billingMode();
  res.locals.path = req.path;
  next();
});

// Turn a possibly-scalar body value into an array (handles repeated fields).
function toArray(v) {
  if (v === undefined || v === null) return [];
  return Array.isArray(v) ? v : [v];
}

function parseLines(body) {
  const designation = toArray(body.designation);
  const quantite = toArray(body.quantite);
  const prix = toArray(body.prix_unitaire_ht);
  const tva = toArray(body.taux_tva);
  const lines = [];
  for (let i = 0; i < designation.length; i++) {
    const name = String(designation[i] || '').trim();
    if (!name) continue;
    const q = parseFloat(String(quantite[i] ?? '1').replace(',', '.')) || 0;
    const p = Math.round((parseFloat(String(prix[i] ?? '0').replace(',', '.')) || 0) * 100);
    const t = parseFloat(String(tva[i] ?? '20').replace(',', '.')) || 0;
    const c = computeLine({ quantite: q, prix_unitaire_ht_cents: p, taux_tva: t });
    lines.push({ designation: name, quantite: q, prix_unitaire_ht_cents: p, taux_tva: t, ...c });
  }
  return lines;
}

function insertDocument(userId, { clientId, type, status, issueDate, dueDate, notes, lines, sourceDocumentId = null }) {
  const totals = sumTotals(lines);
  const issue = issueDate || nowISO();
  const year = new Date(issue).getFullYear();
  const number = nextNumber(userId, type, year);
  const info = db
    .prepare(
      `INSERT INTO documents
        (user_id, client_id, type, number, status, date_emission, due_date, notes,
         total_ht_cents, total_tva_cents, total_ttc_cents, source_document_id, created_at)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`
    )
    .run(
      userId, clientId, type, number, status, issue, dueDate || daysFromNow(30), notes || '',
      totals.ht, totals.tva, totals.ttc, sourceDocumentId, nowISO()
    );
  const docId = Number(info.lastInsertRowid);
  const insLine = db.prepare(
    `INSERT INTO document_lines
       (document_id, designation, quantite, prix_unitaire_ht_cents, taux_tva,
        total_ht_cents, total_tva_cents, total_ttc_cents)
     VALUES (?,?,?,?,?,?,?,?)`
  );
  for (const l of lines) {
    insLine.run(docId, l.designation, l.quantite, l.prix_unitaire_ht_cents, l.taux_tva, l.ht, l.tvaCents, l.ttc);
  }
  return docId;
}

function docPaid(docId) {
  return db.prepare('SELECT COALESCE(SUM(amount_cents),0) AS s FROM payments WHERE document_id=?').get(docId).s;
}

function getDocument(userId, id) {
  const doc = db
    .prepare(
      `SELECT d.*, c.nom AS client_nom, c.ice AS client_ice, c.if_number AS client_if,
              c.rc AS client_rc, c.patente AS client_patente, c.adresse AS client_adresse,
              c.telephone AS client_telephone, c.email AS client_email
       FROM documents d JOIN clients c ON c.id = d.client_id
       WHERE d.user_id=? AND d.id=?`
    )
    .get(userId, id);
  if (!doc) return null;
  doc.lines = db.prepare('SELECT * FROM document_lines WHERE document_id=? ORDER BY id').all(doc.id);
  doc.payments = db.prepare('SELECT * FROM payments WHERE document_id=? ORDER BY id DESC').all(doc.id);
  doc.paid = doc.payments.reduce((s, p) => s + p.amount_cents, 0);
  doc.balance = Math.max(0, doc.total_ttc_cents - doc.paid);
  return doc;
}

function documentsThisMonth(userId) {
  const start = new Date();
  start.setDate(1);
  start.setHours(0, 0, 0, 0);
  return db
    .prepare("SELECT COUNT(*) AS c FROM documents WHERE user_id=? AND created_at >= ?")
    .get(userId, start.toISOString()).c;
}

// ---------------------------------------------------------------- marketing
app.get('/', (req, res) => {
  res.render('landing', { title: 'Facturi — Facturation & relances pour artisans au Maroc' });
});

app.get('/pricing', (req, res) => {
  res.render('pricing', { title: 'Tarifs — Facturi', plans: PLANS });
});

// ---------------------------------------------------------------- auth
app.get('/signup', (req, res) => {
  if (res.locals.user) return res.redirect('/app');
  res.render('signup', { title: 'Essai gratuit — Facturi', err: req.query.err, msg: req.query.msg });
});

app.post('/signup', wrap((req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase();
  const password = String(req.body.password || '');
  const business_name = String(req.body.business_name || '').trim();
  if (!email.includes('@')) return res.redirect('/signup?err=' + encodeURIComponent('Entrez un e-mail valide.'));
  if (password.length < 8) return res.redirect('/signup?err=' + encodeURIComponent('Le mot de passe doit contenir au moins 8 caractères.'));
  if (db.prepare('SELECT id FROM users WHERE email = ?').get(email)) {
    return res.redirect('/signup?err=' + encodeURIComponent('Cet e-mail est déjà enregistré. Essayez de vous connecter.'));
  }
  const info = db
    .prepare(
      `INSERT INTO users (email, password_hash, business_name, plan, trial_ends_at, lang, created_at)
       VALUES (?, ?, ?, 'trial', ?, 'fr', ?)`
    )
    .run(email, hashPassword(password), business_name || 'Mon entreprise', daysFromNow(14), nowISO());
  const userId = Number(info.lastInsertRowid);
  ensureSettings(userId);
  seedSampleForUser(userId);
  logEvent(userId, 'signup', { email });
  createSession(res, userId);
  res.redirect('/app');
}));

app.get('/login', (req, res) => {
  if (res.locals.user) return res.redirect('/app');
  res.render('login', { title: 'Connexion — Facturi', err: req.query.err, msg: req.query.msg });
});

app.post('/login', wrap((req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase();
  const password = String(req.body.password || '');
  const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
  if (!user || !verifyPassword(password, user.password_hash)) {
    return res.redirect('/login?err=' + encodeURIComponent('E-mail ou mot de passe invalide.'));
  }
  createSession(res, user.id);
  res.redirect('/app');
}));

app.post('/logout', (req, res) => {
  destroySession(res, req.cookies?.[SESSION_COOKIE]);
  res.redirect('/');
});

app.post('/app/lang', requireAuth, (req, res) => {
  const lang = req.body.lang === 'ar' ? 'ar' : 'fr';
  db.prepare('UPDATE users SET lang=? WHERE id=?').run(lang, req.user.id);
  db.prepare('UPDATE settings SET lang=? WHERE user_id=?').run(lang, req.user.id);
  const back = String(req.body.next || '/app');
  res.redirect(back.startsWith('/') ? back : '/app');
});

// ---------------------------------------------------------------- dashboard
function dashboardData(userId) {
  const received = db
    .prepare('SELECT COALESCE(SUM(amount_cents),0) AS s FROM payments WHERE user_id=?')
    .get(userId).s;

  const open = db
    .prepare(`SELECT id, total_ttc_cents FROM documents WHERE user_id=? AND type='facture' AND status IN ('envoye','impaye')`)
    .all(userId);
  let outstanding = 0;
  for (const r of open) outstanding += Math.max(0, r.total_ttc_cents - docPaid(r.id));

  const openQuotes = db
    .prepare(`SELECT COALESCE(SUM(total_ttc_cents),0) AS s FROM documents WHERE user_id=? AND type='devis' AND status IN ('brouillon','envoye')`)
    .get(userId).s;

  const remindersSent = db
    .prepare("SELECT COUNT(*) AS c FROM messages WHERE user_id=? AND kind='reminder'")
    .get(userId).c;

  const recovered = db
    .prepare(
      `SELECT COALESCE(SUM(p.amount_cents),0) AS s FROM payments p
       JOIN documents d ON d.id=p.document_id
       WHERE p.user_id=? AND d.reminders_sent > 0`
    )
    .get(userId).s;

  const paidCount = db
    .prepare("SELECT COUNT(*) AS c FROM documents WHERE user_id=? AND type='facture' AND status='paye'")
    .get(userId).c;
  const overdueCount = db
    .prepare("SELECT COUNT(*) AS c FROM documents WHERE user_id=? AND type='facture' AND status IN ('envoye','impaye') AND due_date < ?")
    .get(userId, nowISO()).c;
  const docCount = db.prepare('SELECT COUNT(*) AS c FROM documents WHERE user_id=?').get(userId).c;

  const recentMessages = db
    .prepare(
      `SELECT m.*, c.nom AS client_nom FROM messages m
       LEFT JOIN clients c ON c.id = m.client_id
       WHERE m.user_id=? ORDER BY m.id DESC LIMIT 6`
    )
    .all(userId);

  return {
    received,
    outstanding,
    outstandingCount: open.length,
    overdueCount,
    openQuotes,
    remindersSent,
    recovered,
    paidCount,
    docCount,
    recentMessages
  };
}

app.get('/app', requireAuth, (req, res) => {
  res.render('dashboard', {
    title: 'Tableau de bord — Facturi',
    data: dashboardData(req.user.id),
    msg: req.query.msg,
    err: req.query.err
  });
});

// ---------------------------------------------------------------- clients
app.get('/app/clients', requireAuth, (req, res) => {
  const clients = db
    .prepare(
      `SELECT c.*,
              COUNT(d.id) AS doc_count,
              COALESCE(SUM(CASE WHEN d.type='facture' AND d.status IN ('envoye','impaye') THEN d.total_ttc_cents ELSE 0 END),0) AS billed
       FROM clients c LEFT JOIN documents d ON d.client_id = c.id
       WHERE c.user_id=? GROUP BY c.id ORDER BY c.nom`
    )
    .all(req.user.id);
  for (const c of clients) {
    const paid = db
      .prepare(
        `SELECT COALESCE(SUM(p.amount_cents),0) AS s FROM payments p
         JOIN documents d ON d.id=p.document_id
         WHERE d.client_id=? AND d.user_id=?`
      )
      .get(c.id, req.user.id).s;
    c.owed = Math.max(0, c.billed - paid);
  }
  res.render('clients', {
    title: 'Clients — Facturi',
    clients,
    settings: ensureSettings(req.user.id),
    msg: req.query.msg,
    err: req.query.err
  });
});

app.post('/app/clients', requireAuth, (req, res) => {
  const nom = String(req.body.nom || '').trim();
  if (!nom) return res.redirect('/app/clients?err=' + encodeURIComponent('Le nom est obligatoire.'));
  db.prepare(
    `INSERT INTO clients (user_id, nom, ice, if_number, rc, patente, adresse, telephone, email, created_at)
     VALUES (?,?,?,?,?,?,?,?,?,?)`
  ).run(
    req.user.id, nom,
    String(req.body.ice || '').trim(), String(req.body.if_number || '').trim(),
    String(req.body.rc || '').trim(), String(req.body.patente || '').trim(),
    String(req.body.adresse || '').trim(), String(req.body.telephone || '').trim(),
    String(req.body.email || '').trim(), nowISO()
  );
  logEvent(req.user.id, 'client_created', { nom });
  res.redirect('/app/clients?msg=' + encodeURIComponent('Client ajouté.'));
});

app.post('/app/clients/:id/delete', requireAuth, (req, res) => {
  db.prepare('DELETE FROM document_lines WHERE document_id IN (SELECT id FROM documents WHERE client_id=? AND user_id=?)').run(req.params.id, req.user.id);
  db.prepare('DELETE FROM payments WHERE document_id IN (SELECT id FROM documents WHERE client_id=? AND user_id=?)').run(req.params.id, req.user.id);
  db.prepare('DELETE FROM documents WHERE client_id=? AND user_id=?').run(req.params.id, req.user.id);
  db.prepare('DELETE FROM clients WHERE id=? AND user_id=?').run(req.params.id, req.user.id);
  res.redirect('/app/clients?msg=' + encodeURIComponent('Client supprimé.'));
});

// ---------------------------------------------------------------- import
app.get('/app/import', requireAuth, (req, res) => {
  res.render('import', {
    title: 'Importer des clients — Facturi',
    msg: req.query.msg,
    err: req.query.err
  });
});

app.post('/app/import', requireAuth, (req, res) => {
  const rows = parseCsv(req.body.csv || '');
  const records = mapClientRows(rows);
  if (!records.length) {
    return res.redirect(
      '/app/import?err=' +
        encodeURIComponent('Aucune ligne valide. Entête attendue : Nom, ICE, IF, RC, Patente, Adresse, Téléphone, Email')
    );
  }
  let created = 0;
  for (const r of records) {
    const exists = r.email
      ? db.prepare('SELECT id FROM clients WHERE user_id=? AND lower(email)=lower(?)').get(req.user.id, r.email)
      : db.prepare('SELECT id FROM clients WHERE user_id=? AND lower(nom)=lower(?)').get(req.user.id, r.nom);
    if (exists) continue;
    db.prepare(
      `INSERT INTO clients (user_id, nom, ice, if_number, rc, patente, adresse, telephone, email, created_at)
       VALUES (?,?,?,?,?,?,?,?,?,?)`
    ).run(req.user.id, r.nom, r.ice, r.if_number, r.rc, r.patente, r.adresse, r.telephone, r.email, nowISO());
    created++;
  }
  logEvent(req.user.id, 'clients_imported', { count: created });
  res.redirect('/app/clients?msg=' + encodeURIComponent(`${created} client(s) importé(s).`));
});

// ---------------------------------------------------------------- documents
app.get('/app/documents', requireAuth, (req, res) => {
  const typeFilter = ['devis', 'facture', 'avoir'].includes(req.query.type) ? req.query.type : null;
  const rows = db
    .prepare(
      `SELECT d.*, c.nom AS client_nom FROM documents d JOIN clients c ON c.id = d.client_id
       WHERE d.user_id=? ${typeFilter ? 'AND d.type=?' : ''}
       ORDER BY d.id DESC`
    )
    .all(...(typeFilter ? [req.user.id, typeFilter] : [req.user.id]));
  for (const d of rows) {
    d.paid = docPaid(d.id);
    d.balance = Math.max(0, d.total_ttc_cents - d.paid);
    d.overdueDays = d.due_date && d.status !== 'paye' ? Math.max(0, daysBetween(d.due_date, nowISO())) : 0;
  }
  const clients = db.prepare('SELECT * FROM clients WHERE user_id=? ORDER BY nom').all(req.user.id);
  res.render('documents', {
    title: 'Documents — Facturi',
    documents: rows,
    clients,
    settings: ensureSettings(req.user.id),
    typeFilter,
    msg: req.query.msg,
    err: req.query.err
  });
});

app.get('/app/documents/new', requireAuth, (req, res) => {
  const type = ['devis', 'facture', 'avoir'].includes(req.query.type) ? req.query.type : 'devis';
  const clients = db.prepare('SELECT * FROM clients WHERE user_id=? ORDER BY nom').all(req.user.id);
  res.render('document_new', {
    title: 'Nouveau document — Facturi',
    docType: type,
    clients,
    settings: ensureSettings(req.user.id),
    err: req.query.err
  });
});

app.post('/app/documents', requireAuth, (req, res) => {
  const type = ['devis', 'facture', 'avoir'].includes(req.body.type) ? req.body.type : 'devis';
  if (req.user.plan === 'free' && documentsThisMonth(req.user.id) >= FREE_DOC_LIMIT) {
    return res.redirect('/app/documents?err=' + encodeURIComponent(`Plan Gratuit limité à ${FREE_DOC_LIMIT} documents/mois. Passez au plan Pro.`));
  }
  let clientId = req.body.client_id ? Number(req.body.client_id) : null;
  if (!clientId) {
    const nom = String(req.body.client_nom || '').trim();
    if (!nom) return res.redirect('/app/documents/new?type=' + type + '&err=' + encodeURIComponent('Choisissez un client ou saisissez un nom.'));
    const info = db.prepare(
      `INSERT INTO clients (user_id, nom, ice, if_number, rc, patente, adresse, telephone, email, created_at)
       VALUES (?,?,?,?,?,?,?,?,?,?)`
    ).run(req.user.id, nom, '', '', '', '', String(req.body.client_adresse || '').trim(), String(req.body.client_telephone || '').trim(), String(req.body.client_email || '').trim(), nowISO());
    clientId = Number(info.lastInsertRowid);
  }
  const lines = parseLines(req.body);
  if (!lines.length) {
    return res.redirect('/app/documents/new?type=' + type + '&err=' + encodeURIComponent('Ajoutez au moins une ligne.'));
  }
  const issueDate = req.body.date_emission ? new Date(`${req.body.date_emission}T12:00:00`).toISOString() : nowISO();
  const dueDate = req.body.due_date ? new Date(`${req.body.due_date}T12:00:00`).toISOString() : daysFromNow(30);
  const docId = insertDocument(req.user.id, {
    clientId, type, status: 'brouillon', issueDate, dueDate,
    notes: String(req.body.notes || '').trim(), lines
  });
  logEvent(req.user.id, 'document_created', { docId, type });
  res.redirect('/app/documents/' + docId + '?msg=' + encodeURIComponent('Document créé.'));
});

app.get('/app/documents/:id', requireAuth, (req, res) => {
  const doc = getDocument(req.user.id, req.params.id);
  if (!doc) return res.status(404).render('404', { title: 'Introuvable — Facturi' });
  const settings = ensureSettings(req.user.id);
  const base = process.env.BASE_URL || `http://localhost:${process.env.PORT || 3001}`;
  const shareText = buildDocumentMessage({ doc, settings, lang: res.locals.lang, url: `${base}/app/documents/${doc.id}` });
  const shareLink = waLink(doc.client_telephone, shareText);
  res.render('document', {
    title: `${doc.number} — Facturi`,
    doc,
    settings,
    shareLink,
    msg: req.query.msg,
    err: req.query.err
  });
});

app.post('/app/documents/:id/status', requireAuth, (req, res) => {
  const status = ['brouillon', 'envoye', 'accepte', 'paye', 'impaye'].includes(req.body.status) ? req.body.status : null;
  const doc = db.prepare('SELECT * FROM documents WHERE id=? AND user_id=?').get(req.params.id, req.user.id);
  if (!doc || !status) return res.redirect('/app/documents?err=' + encodeURIComponent('Action invalide.'));
  const paidAt = status === 'paye' ? nowISO() : null;
  db.prepare('UPDATE documents SET status=?, paid_at=? WHERE id=?').run(status, paidAt, doc.id);
  logEvent(req.user.id, 'document_status', { docId: doc.id, status });
  res.redirect('/app/documents/' + doc.id + '?msg=' + encodeURIComponent('Statut mis à jour.'));
});

app.post('/app/documents/:id/convert', requireAuth, (req, res) => {
  const doc = getDocument(req.user.id, req.params.id);
  if (!doc || doc.type !== 'devis') return res.redirect('/app/documents?err=' + encodeURIComponent('Seul un devis peut être converti.'));
  const lines = doc.lines.map((l) => ({
    designation: l.designation, quantite: l.quantite,
    prix_unitaire_ht_cents: l.prix_unitaire_ht_cents, taux_tva: l.taux_tva,
    ht: l.total_ht_cents, tvaCents: l.total_tva_cents, ttc: l.total_ttc_cents
  }));
  const newId = insertDocument(req.user.id, {
    clientId: doc.client_id, type: 'facture', status: 'envoye',
    issueDate: nowISO(), dueDate: daysFromNow(15),
    notes: `Facture issue du devis ${doc.number}.`, lines, sourceDocumentId: doc.id
  });
  db.prepare("UPDATE documents SET status='accepte' WHERE id=?").run(doc.id);
  logEvent(req.user.id, 'devis_converted', { devisId: doc.id, factureId: newId });
  res.redirect('/app/documents/' + newId + '?msg=' + encodeURIComponent('Devis converti en facture.'));
});

app.post('/app/documents/:id/avoir', requireAuth, (req, res) => {
  const doc = getDocument(req.user.id, req.params.id);
  if (!doc || doc.type !== 'facture') return res.redirect('/app/documents?err=' + encodeURIComponent('Un avoir est émis contre une facture.'));
  const lines = doc.lines.map((l) => ({
    designation: `Avoir — ${l.designation}`, quantite: l.quantite,
    prix_unitaire_ht_cents: l.prix_unitaire_ht_cents, taux_tva: l.taux_tva,
    ht: l.total_ht_cents, tvaCents: l.total_tva_cents, ttc: l.total_ttc_cents
  }));
  const newId = insertDocument(req.user.id, {
    clientId: doc.client_id, type: 'avoir', status: 'envoye',
    issueDate: nowISO(), dueDate: nowISO(),
    notes: `Avoir sur facture ${doc.number}.`, lines, sourceDocumentId: doc.id
  });
  logEvent(req.user.id, 'avoir_created', { factureId: doc.id, avoirId: newId });
  res.redirect('/app/documents/' + newId + '?msg=' + encodeURIComponent('Avoir créé.'));
});

app.post('/app/documents/:id/payments', requireAuth, (req, res) => {
  const doc = db.prepare('SELECT * FROM documents WHERE id=? AND user_id=?').get(req.params.id, req.user.id);
  if (!doc || doc.type !== 'facture') return res.redirect('/app/documents?err=' + encodeURIComponent('Paiement possible sur une facture.'));
  const amount = Math.round((parseFloat(String(req.body.amount || '0').replace(',', '.')) || 0) * 100);
  if (amount <= 0) return res.redirect('/app/documents/' + doc.id + '?err=' + encodeURIComponent('Montant invalide.'));
  const method = ['especes', 'cheque', 'virement', 'cmi'].includes(req.body.method) ? req.body.method : 'especes';
  const paidAt = req.body.paid_at ? new Date(`${req.body.paid_at}T12:00:00`).toISOString() : nowISO();
  db.prepare(
    `INSERT INTO payments (user_id, document_id, amount_cents, method, reference, paid_at, created_at)
     VALUES (?,?,?,?,?,?,?)`
  ).run(req.user.id, doc.id, amount, method, String(req.body.reference || '').trim(), paidAt, nowISO());
  const paid = docPaid(doc.id);
  if (paid >= doc.total_ttc_cents) {
    db.prepare("UPDATE documents SET status='paye', paid_at=? WHERE id=?").run(nowISO(), doc.id);
  } else {
    db.prepare("UPDATE documents SET status=CASE WHEN status='brouillon' THEN 'envoye' ELSE status END WHERE id=?").run(doc.id);
  }
  logEvent(req.user.id, 'payment_recorded', { docId: doc.id, amount, method });
  const fully = paid >= doc.total_ttc_cents;
  res.redirect('/app/documents/' + doc.id + '?msg=' + encodeURIComponent(fully ? 'Facture payée. Quittance disponible.' : 'Paiement partiel enregistré.'));
});

app.get('/app/documents/:id/quittance', requireAuth, (req, res) => {
  const doc = getDocument(req.user.id, req.params.id);
  if (!doc || doc.type !== 'facture' || doc.paid <= 0) return res.status(404).render('404', { title: 'Introuvable — Facturi' });
  res.render('quittance', {
    title: `Quittance ${doc.number} — Facturi`,
    doc,
    settings: ensureSettings(req.user.id)
  });
});

app.post('/app/documents/:id/remind', requireAuth, wrap(async (req, res) => {
  const r = await sendReminderNow(req.user.id, req.params.id);
  const note = r.ok ? 'Relance envoyée.' : 'Impossible d’envoyer — document introuvable ou client sans moyen de contact.';
  res.redirect('/app/documents/' + req.params.id + '?msg=' + encodeURIComponent(note));
}));

app.post('/app/documents/:id/delete', requireAuth, (req, res) => {
  db.prepare('DELETE FROM document_lines WHERE document_id=?').run(req.params.id);
  db.prepare('DELETE FROM payments WHERE document_id=?').run(req.params.id);
  db.prepare('DELETE FROM documents WHERE id=? AND user_id=?').run(req.params.id, req.user.id);
  res.redirect('/app/documents?msg=' + encodeURIComponent('Document supprimé.'));
});

// ---------------------------------------------------------------- activity
app.get('/app/messages', requireAuth, (req, res) => {
  const messages = db
    .prepare(
      `SELECT m.*, d.number AS doc_number, c.nom AS client_nom FROM messages m
       LEFT JOIN documents d ON d.id = m.document_id
       LEFT JOIN clients c ON c.id = m.client_id
       WHERE m.user_id=? ORDER BY m.id DESC LIMIT 200`
    )
    .all(req.user.id);
  res.render('messages', { title: 'Relances — Facturi', messages });
});

// ---------------------------------------------------------------- settings
app.get('/app/settings', requireAuth, (req, res) => {
  res.render('settings', {
    title: 'Paramètres — Facturi',
    settings: ensureSettings(req.user.id),
    msg: req.query.msg
  });
});

app.post('/app/settings', requireAuth, (req, res) => {
  const b = req.body;
  let offsets = '[3,7,14]';
  try {
    offsets = JSON.stringify(
      String(b.reminder_offsets || '')
        .split(',')
        .map((x) => Number(x.trim()))
        .filter((n) => !Number.isNaN(n) && n >= 0)
    );
  } catch { /* keep default */ }
  const lang = b.lang === 'ar' ? 'ar' : 'fr';
  const tva = parseFloat(String(b.default_tva || '20').replace(',', '.'));
  db.prepare(
    `UPDATE settings SET company_name=?, ice=?, if_number=?, rc=?, patente=?, adresse=?, telephone=?,
       logo_text=?, from_email=?, reply_to=?, payment_link=?, default_tva=?, reminder_offsets=?,
       email_enabled=?, sms_enabled=?, whatsapp_enabled=?, lang=?, currency='MAD' WHERE user_id=?`
  ).run(
    String(b.company_name || '').trim(),
    String(b.ice || '').trim(),
    String(b.if_number || '').trim(),
    String(b.rc || '').trim(),
    String(b.patente || '').trim(),
    String(b.adresse || '').trim(),
    String(b.telephone || '').trim(),
    String(b.logo_text || '').trim(),
    String(b.from_email || '').trim(),
    String(b.reply_to || '').trim(),
    String(b.payment_link || '').trim(),
    Number.isNaN(tva) ? 20 : tva,
    offsets,
    b.email_enabled ? 1 : 0,
    b.sms_enabled ? 1 : 0,
    b.whatsapp_enabled ? 1 : 0,
    lang,
    req.user.id
  );
  db.prepare('UPDATE users SET lang=? WHERE id=?').run(lang, req.user.id);
  res.redirect('/app/settings?msg=' + encodeURIComponent('Paramètres enregistrés.'));
});

app.post('/app/sample', requireAuth, (req, res) => {
  seedSampleForUser(req.user.id);
  res.redirect('/app?msg=' + encodeURIComponent('Données de démo chargées.'));
});

app.post('/app/run-now', requireAuth, wrap(async (req, res) => {
  const { sent } = await runTick();
  res.redirect('/app?msg=' + encodeURIComponent(`Relances envoyées : ${sent}.`));
}));

// ---------------------------------------------------------------- billing
app.get('/billing', requireAuth, (req, res) => {
  res.render('billing', {
    title: 'Abonnement — Facturi',
    plans: PLANS,
    msg: req.query.msg,
    err: req.query.err
  });
});

app.post('/billing/checkout', requireAuth, wrap(async (req, res) => {
  const planKey = String(req.body.plan || '');
  if (!PLANS[planKey] || planKey === 'free') return res.redirect('/billing?err=' + encodeURIComponent('Formule inconnue.'));
  const { url } = await createCheckoutSession(req.user, planKey);
  res.redirect(url);
}));

app.get('/billing/mock', requireAuth, (req, res) => {
  if (billingMode() === 'stripe') return res.redirect('/billing');
  const planKey = String(req.query.plan || '');
  if (PLANS[planKey]) activatePlan(req.user.id, planKey);
  res.redirect('/billing?msg=' + encodeURIComponent('Abonnement activé (mode test).'));
});

app.get('/billing/success', requireAuth, wrap(async (req, res) => {
  const sessionId = req.query.session_id;
  if (billingMode() === 'stripe' && sessionId) {
    try {
      const Stripe = (await import('stripe')).default;
      const s = new Stripe(process.env.STRIPE_SECRET_KEY);
      const session = await s.checkout.sessions.retrieve(sessionId);
      const plan = session.metadata?.plan;
      if (plan && PLANS[plan]) activatePlan(req.user.id, plan, { subscriptionId: session.subscription });
    } catch (err) {
      log('warn', 'billing.success_lookup_failed', { error: String(err.message || err) });
    }
  }
  res.redirect('/billing?msg=' + encodeURIComponent('Abonnement activé. Merci.'));
}));

app.post('/billing/cancel', requireAuth, (req, res) => {
  cancelPlan(req.user.id);
  res.redirect('/billing?msg=' + encodeURIComponent('Abonnement résilié.'));
});

// ---------------------------------------------------------------- ops
app.get('/health', (req, res) => {
  let dbOk = true;
  try {
    db.prepare('SELECT 1').get();
  } catch {
    dbOk = false;
  }
  res.status(dbOk ? 200 : 503).json({
    status: dbOk ? 'ok' : 'degraded',
    db: dbOk,
    uptimeSeconds: Math.round(process.uptime()),
    billing: billingMode(),
    providers: providerStatus()
  });
});

app.get('/metrics', (req, res) => {
  const token = process.env.METRICS_TOKEN;
  if (token && req.query.token !== token) return res.status(401).json({ error: 'unauthorized' });
  const users = db.prepare('SELECT plan, COUNT(*) AS c FROM users GROUP BY plan').all();
  const planCounts = Object.fromEntries(users.map((r) => [r.plan, r.c]));
  const pro = planCounts.pro || 0;
  const business = planCounts.business || 0;
  const mrrCents = pro * PLANS.pro.priceCents + business * PLANS.business.priceCents;
  res.json({
    users: planCounts,
    activeSubs: pro + business,
    mrrMAD: formatMoney(mrrCents, 'MAD'),
    mrrCents,
    documents: db.prepare('SELECT COUNT(*) AS c FROM documents').get().c,
    quotes: db.prepare("SELECT COUNT(*) AS c FROM documents WHERE type='devis'").get().c,
    invoices: db.prepare("SELECT COUNT(*) AS c FROM documents WHERE type='facture'").get().c,
    remindersSent: db.prepare("SELECT COUNT(*) AS c FROM messages WHERE kind='reminder'").get().c,
    amountRecoveredCents: db
      .prepare(
        `SELECT COALESCE(SUM(p.amount_cents),0) AS s FROM payments p
         JOIN documents d ON d.id=p.document_id WHERE d.reminders_sent > 0`
      )
      .get().s,
    uptimeSeconds: Math.round(process.uptime())
  });
});

// ---------------------------------------------------------------- errors
app.use((req, res) => res.status(404).render('404', { title: 'Introuvable — Facturi' }));
app.use((err, req, res, next) => {
  log('error', 'request.error', { path: req.path, error: String(err.message || err) });
  res.status(500).send('Une erreur est survenue.');
});

const PORT = Number(process.env.PORT || 3001);
app.listen(PORT, () => {
  log('info', 'server.started', { port: PORT, billing: billingMode(), providers: providerStatus() });
  startScheduler();
});

import { db, nowISO, ensureSettings, nextNumber } from './db.js';
import { hashPassword, daysFromNow, computeLine, sumTotals } from './util.js';

function isoDaysAgo(days) {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return d.toISOString();
}

function insertDoc(userId, opts) {
  const {
    clientId, type, status, issuedDaysAgo, dueDaysFromNow,
    lines, notes = '', remindersSent = 0, sourceDocumentId = null, paidDaysAgo = null
  } = opts;
  const computed = lines.map((l) => ({ ...l, ...computeLine(l) }));
  const totals = sumTotals(computed);
  const issue = isoDaysAgo(issuedDaysAgo);
  const year = new Date(issue).getFullYear();
  const number = nextNumber(userId, type, year);
  const info = db
    .prepare(
      `INSERT INTO documents
        (user_id, client_id, type, number, status, date_emission, due_date, notes,
         total_ht_cents, total_tva_cents, total_ttc_cents, source_document_id,
         reminders_sent, last_reminder_at, paid_at, created_at)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`
    )
    .run(
      userId, clientId, type, number, status, issue, daysFromNow(dueDaysFromNow), notes,
      totals.ht, totals.tva, totals.ttc, sourceDocumentId,
      remindersSent,
      remindersSent > 0 ? isoDaysAgo(Math.max(1, remindersSent)) : null,
      paidDaysAgo != null ? isoDaysAgo(paidDaysAgo) : null,
      issue
    );
  const docId = Number(info.lastInsertRowid);
  const insLine = db.prepare(
    `INSERT INTO document_lines
       (document_id, designation, quantite, prix_unitaire_ht_cents, taux_tva,
        total_ht_cents, total_tva_cents, total_ttc_cents)
     VALUES (?,?,?,?,?,?,?,?)`
  );
  for (const l of computed) {
    insLine.run(docId, l.designation, l.quantite, l.prix_unitaire_ht_cents, l.taux_tva, l.ht, l.tvaCents, l.ttc);
  }
  return { docId, totals };
}

function addPayment(userId, documentId, amountCents, method, daysAgo, reference = '') {
  db.prepare(
    `INSERT INTO payments (user_id, document_id, amount_cents, method, reference, paid_at, created_at)
     VALUES (?,?,?,?,?,?,?)`
  ).run(userId, documentId, amountCents, method, reference, isoDaysAgo(daysAgo), isoDaysAgo(daysAgo));
}

export function seedSampleForUser(userId) {
  const settings = ensureSettings(userId);
  db.prepare(
    `UPDATE settings SET company_name=?, ice=?, if_number=?, rc=?, patente=?, adresse=?, telephone=?,
       logo_text=?, from_email=?, reply_to=?, lang=? WHERE user_id=?`
  ).run(
    settings.company_name || 'Atelier Casablanca',
    settings.ice || '001987654000075',
    settings.if_number || '40218763',
    settings.rc || '452871',
    settings.patente || '81234567',
    settings.adresse || '45 Rue Mohammed V, Quartier Habous, Casablanca',
    settings.telephone || '+212661234567',
    settings.logo_text || 'ATELIER CASA',
    settings.from_email || 'contact@ateliercasa.ma',
    settings.reply_to || 'contact@ateliercasa.ma',
    settings.lang || 'fr',
    userId
  );

  const clients = [
    { nom: 'Café Al Bahja', ice: '001234567000012', if_number: '12345678', rc: '12345', patente: '34567890', adresse: '12 Rue Ibn Batouta, Casablanca', telephone: '+212661000101', email: 'contact@albahja.ma' },
    { nom: 'Résidence Anfa', ice: '002234567000023', if_number: '22345678', rc: '22345', patente: '44567890', adresse: 'Bd d’Anfa, Casablanca', telephone: '+212661000102', email: 'syndic@residence-anfa.ma' },
    { nom: 'Snack Zine (Auto-entrepreneur)', ice: '', if_number: '', rc: '', patente: '', adresse: 'Rue 11, Derb Sultan, Casablanca', telephone: '+212661000103', email: '' },
    { nom: 'Menuiserie Alami SARL', ice: '003234567000034', if_number: '32345678', rc: '32345', patente: '54567890', adresse: 'Zone industrielle Sidi Bernoussi, Casablanca', telephone: '+212661000104', email: 'alami.menuiserie@gmail.com' },
    { nom: 'Immobilière Maarif', ice: '004234567000045', if_number: '42345678', rc: '42345', patente: '64567890', adresse: 'Rue Jean Jaurès, Maârif, Casablanca', telephone: '+212661000105', email: 'contact@immo-maarif.ma' },
    { nom: 'Pharmacie Centrale', ice: '005234567000056', if_number: '52345678', rc: '52345', patente: '74567890', adresse: 'Avenue Hassan II, Casablanca', telephone: '+212661000106', email: 'pharmacie.centrale@casa.ma' },
    { nom: 'Atelier Cuisine Moderne (Auto-entrepreneur)', ice: '', if_number: '', rc: '', patente: '', adresse: 'Hay Mohammadi, Casablanca', telephone: '+212661000107', email: 'cuisine.moderne@gmail.com' },
    { nom: 'Dr. Bennani — Cabinet dentaire', ice: '006234567000067', if_number: '62345678', rc: '62345', patente: '84567890', adresse: 'Rue Mustapha El Maani, Casablanca', telephone: '+212661000108', email: 'cabinet.bennani@gmail.com' }
  ];
  const insertClient = db.prepare(
    `INSERT INTO clients (user_id, nom, ice, if_number, rc, patente, adresse, telephone, email, created_at)
     VALUES (?,?,?,?,?,?,?,?,?,?)`
  );
  const id = clients.map(
    (c) =>
      Number(
        insertClient.run(userId, c.nom, c.ice, c.if_number, c.rc, c.patente, c.adresse, c.telephone, c.email, nowISO()).lastInsertRowid
      )
  );

  const L = (designation, quantite, prix, tva = 20) => ({
    designation, quantite, prix_unitaire_ht_cents: prix, taux_tva: tva
  });

  // -- Devis -------------------------------------------------------------
  insertDoc(userId, {
    clientId: id[0], type: 'devis', status: 'brouillon', issuedDaysAgo: 3, dueDaysFromNow: 27,
    notes: 'Validité 30 jours.',
    lines: [L('Fourniture et pose comptoir inox', 1, 850000), L('Vaisselle professionnelle (lot)', 4, 45000, 20)]
  });
  insertDoc(userId, {
    clientId: id[1], type: 'devis', status: 'envoye', issuedDaysAgo: 5, dueDaysFromNow: 25,
    lines: [L('Rénovation hall d’entrée — peinture', 1, 1200000, 20)]
  });
  insertDoc(userId, {
    clientId: id[2], type: 'devis', status: 'accepte', issuedDaysAgo: 8, dueDaysFromNow: 22,
    lines: [L('Rideau métallique magasin', 1, 380000), L('Main d’œuvre pose', 1, 120000, 20)]
  });
  insertDoc(userId, {
    clientId: id[5], type: 'devis', status: 'envoye', issuedDaysAgo: 2, dueDaysFromNow: 28,
    lines: [L('Vitrine réfrigérée pharmacie', 1, 1450000, 20)]
  });

  // -- Factures ----------------------------------------------------------
  const f1 = insertDoc(userId, {
    clientId: id[3], type: 'facture', status: 'paye', issuedDaysAgo: 30, dueDaysFromNow: -16,
    paidDaysAgo: 18,
    lines: [L('Étagères sur mesure atelier', 6, 95000), L('Transport et installation', 1, 60000, 20)]
  });
  addPayment(userId, f1.docId, f1.totals.ttc, 'virement', 18, 'VIR-2201');

  const f2 = insertDoc(userId, {
    clientId: id[5], type: 'facture', status: 'paye', issuedDaysAgo: 40, dueDaysFromNow: -26,
    remindersSent: 1, paidDaysAgo: 20,
    lines: [L('Comptoir de vente — fabrication', 1, 720000), L('Éclairage LED intégré', 1, 180000, 20)]
  });
  addPayment(userId, f2.docId, f2.totals.ttc, 'cheque', 20, 'CHQ-55231');

  const f3 = insertDoc(userId, {
    clientId: id[4], type: 'facture', status: 'impaye', issuedDaysAgo: 25, dueDaysFromNow: -10,
    remindersSent: 2,
    lines: [L('Aménagement local commercial', 1, 2400000, 20)]
  });
  addPayment(userId, f3.docId, 500000, 'especes', 12, 'Acompte espèces');

  insertDoc(userId, {
    clientId: id[6], type: 'facture', status: 'envoye', issuedDaysAgo: 20, dueDaysFromNow: -5,
    lines: [L('Plans de travail cuisine', 1, 680000), L('Pose et finitions', 1, 220000, 20)]
  });

  const f5 = insertDoc(userId, {
    clientId: id[7], type: 'facture', status: 'envoye', issuedDaysAgo: 12, dueDaysFromNow: -2,
    lines: [L('Mobilier salle d’attente cabinet', 1, 560000, 20)]
  });
  addPayment(userId, f5.docId, 200000, 'cmi', 5, 'CMI-88231');

  insertDoc(userId, {
    clientId: id[1], type: 'facture', status: 'envoye', issuedDaysAgo: 2, dueDaysFromNow: 10,
    lines: [L('Réparation portail automatique', 1, 240000, 20)]
  });

  const f7 = insertDoc(userId, {
    clientId: id[2], type: 'facture', status: 'paye', issuedDaysAgo: 15, dueDaysFromNow: -5,
    paidDaysAgo: 6,
    lines: [L('Petit mobilier terrasse snack', 3, 90000, 20)]
  });
  addPayment(userId, f7.docId, f7.totals.ttc, 'especes', 6, '');

  // -- Avoir against f2 (partially returned stock) -----------------------
  insertDoc(userId, {
    clientId: id[5], type: 'avoir', status: 'envoye', issuedDaysAgo: 15, dueDaysFromNow: 0,
    sourceDocumentId: f2.docId, notes: 'Retour d’un éclairage défectueux.',
    lines: [L('Avoir — retour éclairage LED', 1, 90000, 20)]
  });
}

export function seedDemoUser() {
  const email = 'demo@facturi.ma';
  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
  if (existing) {
    // Idempotent: only load sample data if the demo account is still empty.
    const hasData = db.prepare('SELECT COUNT(*) AS c FROM clients WHERE user_id=?').get(existing.id).c > 0;
    if (!hasData) seedSampleForUser(existing.id);
    return existing.id;
  }
  const res = db
    .prepare(
      `INSERT INTO users (email, password_hash, business_name, plan, trial_ends_at, lang, created_at)
       VALUES (?, ?, ?, 'trial', ?, 'fr', ?)`
    )
    .run(email, hashPassword('demo1234'), 'Atelier Casablanca', daysFromNow(14), nowISO());
  const userId = Number(res.lastInsertRowid);
  seedSampleForUser(userId);
  return userId;
}

// Allow `npm run seed`
if (import.meta.url === `file://${process.argv[1]}`) {
  const id = seedDemoUser();
  console.log(`Seeded demo user (id ${id}): demo@facturi.ma / demo1234`);
}

import { db, nowISO, ensureSettings } from './db.js';
import { hashPassword, daysFromNow } from './util.js';

function isoDaysAgo(days) {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return d.toISOString();
}

export function seedSampleForUser(userId) {
  const settings = ensureSettings(userId);
  db.prepare('UPDATE settings SET from_name = ?, from_email = ?, review_link = ? WHERE user_id = ?')
    .run(
      settings.from_name || 'Bright Star Plumbing',
      settings.from_email || 'billing@brightstarplumbing.com',
      settings.review_link || 'https://g.page/r/your-business/review',
      userId
    );

  const customers = [
    { name: 'Marcus Lee', email: 'marcus.lee@example.com', phone: '+15551230001' },
    { name: 'Dana Whitfield', email: 'dana.w@example.com', phone: '+15551230002' },
    { name: 'Rivera Family', email: 'rivera.home@example.com', phone: '+15551230003' },
    { name: 'Oak Street Cafe', email: 'owner@oakstreetcafe.example', phone: '+15551230004' }
  ];
  const insertCustomer = db.prepare(
    'INSERT INTO customers (user_id, name, email, phone, created_at) VALUES (?, ?, ?, ?, ?)'
  );
  const ids = customers.map(
    (c) => insertCustomer.run(userId, c.name, c.email, c.phone, nowISO()).lastInsertRowid
  );

  const jobs = [
    { c: 0, title: 'Water heater replacement', amount: 89000, status: 'unpaid', due: -6 },   // overdue -> reminders fire
    { c: 1, title: 'Drain cleaning', amount: 28500, status: 'unpaid', due: -2 },
    { c: 2, title: 'Bathroom re-pipe', amount: 245000, status: 'unpaid', due: 4 },           // not yet due
    { c: 3, title: 'Emergency leak repair', amount: 42000, status: 'paid', due: -12 },
    { c: 1, title: 'Faucet install', amount: 19500, status: 'paid', due: -20 }
  ];
  const insertJob = db.prepare(
    `INSERT INTO jobs (user_id, customer_id, title, amount_cents, status, completed_at, due_date, paid_at, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );
  for (const j of jobs) {
    insertJob.run(
      userId,
      ids[j.c],
      j.title,
      j.amount,
      j.status,
      isoDaysAgo(Math.abs(j.due)),
      daysFromNow(j.due),
      j.status === 'paid' ? isoDaysAgo(Math.abs(j.due) - 1) : null,
      isoDaysAgo(Math.abs(j.due) + 1)
    );
  }
}

export function seedDemoUser() {
  const email = 'demo@jobnudge.local';
  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
  if (existing) {
    seedSampleForUser(existing.id);
    return existing.id;
  }
  const res = db
    .prepare(
      `INSERT INTO users (email, password_hash, business_name, plan, trial_ends_at, created_at)
       VALUES (?, ?, ?, 'trial', ?, ?)`
    )
    .run(email, hashPassword('demo1234'), 'Bright Star Plumbing', daysFromNow(14), nowISO());
  const userId = Number(res.lastInsertRowid);
  seedSampleForUser(userId);
  return userId;
}

// Allow `npm run seed`
if (import.meta.url === `file://${process.argv[1]}`) {
  const id = seedDemoUser();
  console.log(`Seeded demo user (id ${id}): demo@jobnudge.local / demo1234`);
}

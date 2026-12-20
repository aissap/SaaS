import 'dotenv/config';
import express from 'express';
import cookieParser from 'cookie-parser';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { db, nowISO, logEvent, ensureSettings } from './db.js';
import {
  hashPassword,
  verifyPassword,
  formatMoney,
  escapeHtml,
  daysFromNow,
  daysBetween,
  parseCsv,
  mapImportRows,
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
import { providerStatus } from './providers.js';
import { runTick, startScheduler, sendReminderNow, sendReviewRequestNow } from './scheduler.js';
import { PLANS, billingMode, createCheckoutSession, activatePlan, cancelPlan, handleWebhook } from './billing.js';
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
  res.locals.user = getSessionUser(req);
  res.locals.formatMoney = formatMoney;
  res.locals.escapeHtml = escapeHtml;
  res.locals.trialDaysLeft = trialDaysLeft;
  res.locals.isActive = isActive;
  res.locals.providerStatus = providerStatus();
  res.locals.billingMode = billingMode();
  res.locals.path = req.path;
  next();
});

// ---------------------------------------------------------------- marketing
app.get('/', (req, res) => {
  res.render('landing', { title: 'JobNudge — Get paid faster, get more 5-star reviews' });
});

app.get('/pricing', (req, res) => {
  res.render('pricing', { title: 'Pricing — JobNudge', plans: PLANS });
});

// ---------------------------------------------------------------- auth
app.get('/signup', (req, res) => {
  if (res.locals.user) return res.redirect('/app');
  res.render('signup', { title: 'Start your free trial — JobNudge', err: req.query.err, msg: req.query.msg });
});

app.post('/signup', wrap((req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase();
  const password = String(req.body.password || '');
  const business_name = String(req.body.business_name || '').trim();
  if (!email.includes('@')) return res.redirect('/signup?err=' + encodeURIComponent('Enter a valid email.'));
  if (password.length < 8) return res.redirect('/signup?err=' + encodeURIComponent('Password must be at least 8 characters.'));
  if (db.prepare('SELECT id FROM users WHERE email = ?').get(email)) {
    return res.redirect('/signup?err=' + encodeURIComponent('That email is already registered. Try logging in.'));
  }
  const info = db
    .prepare(
      `INSERT INTO users (email, password_hash, business_name, plan, trial_ends_at, created_at)
       VALUES (?, ?, ?, 'trial', ?, ?)`
    )
    .run(email, hashPassword(password), business_name || 'My Business', daysFromNow(14), nowISO());
  const userId = Number(info.lastInsertRowid);
  ensureSettings(userId);
  seedSampleForUser(userId);
  logEvent(userId, 'signup', { email });
  createSession(res, userId);
  res.redirect('/app');
}));

app.get('/login', (req, res) => {
  if (res.locals.user) return res.redirect('/app');
  res.render('login', { title: 'Log in — JobNudge', err: req.query.err, msg: req.query.msg });
});

app.post('/login', wrap((req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase();
  const password = String(req.body.password || '');
  const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
  if (!user || !verifyPassword(password, user.password_hash)) {
    return res.redirect('/login?err=' + encodeURIComponent('Invalid email or password.'));
  }
  createSession(res, user.id);
  res.redirect('/app');
}));

app.post('/logout', (req, res) => {
  destroySession(res, req.cookies?.[SESSION_COOKIE]);
  res.redirect('/');
});

// ---------------------------------------------------------------- dashboard
function dashboardData(userId) {
  const outstanding = db
    .prepare(`SELECT COALESCE(SUM(amount_cents),0) AS s, COUNT(*) AS c FROM jobs WHERE user_id=? AND status='unpaid'`)
    .get(userId);
  const overdue = db
    .prepare(`SELECT COUNT(*) AS c FROM jobs WHERE user_id=? AND status='unpaid' AND due_date < ?`)
    .get(userId, nowISO());
  const recovered = db
    .prepare(`SELECT COALESCE(SUM(amount_cents),0) AS s FROM jobs WHERE user_id=? AND status='paid' AND reminders_sent > 0`)
    .get(userId);
  const paidAll = db
    .prepare(`SELECT COALESCE(SUM(amount_cents),0) AS s, COUNT(*) AS c FROM jobs WHERE user_id=? AND status='paid'`)
    .get(userId);
  const remindersSent = db
    .prepare(`SELECT COUNT(*) AS c FROM messages WHERE user_id=? AND kind='reminder'`)
    .get(userId);
  const reviewsRequested = db
    .prepare(`SELECT COUNT(*) AS c FROM messages WHERE user_id=? AND kind='review_request'`)
    .get(userId);
  const recentMessages = db
    .prepare(
      `SELECT m.*, c.name AS customer_name FROM messages m
       LEFT JOIN customers c ON c.id = m.customer_id
       WHERE m.user_id=? ORDER BY m.id DESC LIMIT 6`
    )
    .all(userId);
  return {
    outstanding: outstanding.s,
    outstandingCount: outstanding.c,
    overdueCount: overdue.c,
    recovered: recovered.s,
    paidTotal: paidAll.s,
    paidCount: paidAll.c,
    remindersSent: remindersSent.c,
    reviewsRequested: reviewsRequested.c,
    recentMessages
  };
}

app.get('/app', requireAuth, (req, res) => {
  res.render('dashboard', {
    title: 'Dashboard — JobNudge',
    data: dashboardData(req.user.id),
    msg: req.query.msg,
    err: req.query.err
  });
});

// ---------------------------------------------------------------- jobs
function jobRow(job) {
  return {
    ...job,
    overdueDays: job.due_date ? Math.max(0, daysBetween(job.due_date, nowISO())) : 0
  };
}

app.get('/app/jobs', requireAuth, (req, res) => {
  const jobs = db
    .prepare(
      `SELECT j.*, c.name AS customer_name FROM jobs j
       JOIN customers c ON c.id = j.customer_id
       WHERE j.user_id=? ORDER BY (j.status='unpaid') DESC, j.due_date ASC, j.id DESC`
    )
    .all(req.user.id)
    .map(jobRow);
  const customers = db
    .prepare('SELECT * FROM customers WHERE user_id=? ORDER BY name')
    .all(req.user.id);
  res.render('jobs', {
    title: 'Jobs — JobNudge',
    jobs,
    customers,
    settings: ensureSettings(req.user.id),
    msg: req.query.msg,
    err: req.query.err
  });
});

app.post('/app/jobs', requireAuth, wrap((req, res) => {
  const b = req.body;
  const amountCents = Math.round((parseFloat(b.amount || '0') || 0) * 100);
  let cid = b.customer_id ? Number(b.customer_id) : null;
  if (!cid) {
    const name = String(b.customer_name || '').trim();
    if (!name) return res.redirect('/app/jobs?err=' + encodeURIComponent('Pick a customer or enter a name.'));
    const info = db
      .prepare('INSERT INTO customers (user_id, name, email, phone, created_at) VALUES (?,?,?,?,?)')
      .run(req.user.id, name, String(b.customer_email || '').trim(), String(b.customer_phone || '').trim(), nowISO());
    cid = Number(info.lastInsertRowid);
  }
  const due = b.due_date ? new Date(`${b.due_date}T12:00:00`).toISOString() : daysFromNow(7);
  db.prepare(
    `INSERT INTO jobs (user_id, customer_id, title, amount_cents, status, completed_at, due_date, created_at)
     VALUES (?,?,?,?, 'unpaid', ?, ?, ?)`
  ).run(req.user.id, cid, String(b.title || '').trim() || 'Service job', amountCents, nowISO(), due, nowISO());
  logEvent(req.user.id, 'job_created', { amountCents });
  res.redirect('/app/jobs?msg=' + encodeURIComponent('Job added.'));
}));

app.post('/app/jobs/:id/pay', requireAuth, wrap(async (req, res) => {
  const job = db.prepare('SELECT * FROM jobs WHERE id=? AND user_id=?').get(req.params.id, req.user.id);
  if (!job) return res.redirect('/app/jobs?err=' + encodeURIComponent('Job not found.'));
  db.prepare(`UPDATE jobs SET status='paid', paid_at=? WHERE id=?`).run(nowISO(), job.id);
  logEvent(req.user.id, 'job_paid', { jobId: job.id, amountCents: job.amount_cents });
  const review = await sendReviewRequestNow(req.user.id, job.id);
  const note = review.ok ? 'Payment recorded — review request sent.' : 'Payment recorded.';
  res.redirect('/app/jobs?msg=' + encodeURIComponent(note));
}));

app.post('/app/jobs/:id/unpay', requireAuth, (req, res) => {
  db.prepare(`UPDATE jobs SET status='unpaid', paid_at=NULL, review_requested_at=NULL WHERE id=? AND user_id=?`)
    .run(req.params.id, req.user.id);
  res.redirect('/app/jobs?msg=' + encodeURIComponent('Marked unpaid.'));
});

app.post('/app/jobs/:id/remind', requireAuth, wrap(async (req, res) => {
  const r = await sendReminderNow(req.user.id, req.params.id);
  const note = r.ok ? 'Reminder sent.' : 'Could not send — job missing or customer has no reachable channel.';
  res.redirect('/app/jobs?msg=' + encodeURIComponent(note));
}));

app.post('/app/jobs/:id/delete', requireAuth, (req, res) => {
  db.prepare('DELETE FROM jobs WHERE id=? AND user_id=?').run(req.params.id, req.user.id);
  res.redirect('/app/jobs?msg=' + encodeURIComponent('Job deleted.'));
});

// ---------------------------------------------------------------- customers
app.get('/app/customers', requireAuth, (req, res) => {
  const customers = db
    .prepare(
      `SELECT c.*, COUNT(j.id) AS job_count, COALESCE(SUM(CASE WHEN j.status='unpaid' THEN j.amount_cents ELSE 0 END),0) AS owed
       FROM customers c LEFT JOIN jobs j ON j.customer_id = c.id
       WHERE c.user_id=? GROUP BY c.id ORDER BY c.name`
    )
    .all(req.user.id);
  res.render('customers', {
    title: 'Customers — JobNudge',
    customers,
    msg: req.query.msg,
    err: req.query.err
  });
});

app.post('/app/customers', requireAuth, (req, res) => {
  const name = String(req.body.name || '').trim();
  if (!name) return res.redirect('/app/customers?err=' + encodeURIComponent('Name is required.'));
  db.prepare('INSERT INTO customers (user_id, name, email, phone, created_at) VALUES (?,?,?,?,?)')
    .run(req.user.id, name, String(req.body.email || '').trim(), String(req.body.phone || '').trim(), nowISO());
  res.redirect('/app/customers?msg=' + encodeURIComponent('Customer added.'));
});

app.post('/app/customers/:id/delete', requireAuth, (req, res) => {
  db.prepare('DELETE FROM jobs WHERE customer_id=? AND user_id=?').run(req.params.id, req.user.id);
  db.prepare('DELETE FROM customers WHERE id=? AND user_id=?').run(req.params.id, req.user.id);
  res.redirect('/app/customers?msg=' + encodeURIComponent('Customer removed.'));
});

// ---------------------------------------------------------------- import
function findOrCreateCustomer(userId, name, email, phone) {
  let existing = null;
  if (email) {
    existing = db
      .prepare('SELECT id FROM customers WHERE user_id=? AND lower(email)=lower(?)')
      .get(userId, email);
  }
  if (!existing && name) {
    existing = db
      .prepare('SELECT id FROM customers WHERE user_id=? AND lower(name)=lower(?)')
      .get(userId, name);
  }
  if (existing) return Number(existing.id);
  const info = db
    .prepare('INSERT INTO customers (user_id, name, email, phone, created_at) VALUES (?,?,?,?,?)')
    .run(userId, name, email || '', phone || '', nowISO());
  return Number(info.lastInsertRowid);
}

function parseDue(value) {
  if (!value) return daysFromNow(7);
  const direct = new Date(value);
  if (!Number.isNaN(direct.getTime())) return direct.toISOString();
  const d = new Date(`${value}T12:00:00`);
  return Number.isNaN(d.getTime()) ? daysFromNow(7) : d.toISOString();
}

app.get('/app/import', requireAuth, (req, res) => {
  res.render('import', {
    title: 'Import jobs — JobNudge',
    settings: ensureSettings(req.user.id),
    msg: req.query.msg,
    err: req.query.err
  });
});

app.post('/app/import', requireAuth, (req, res) => {
  const rows = parseCsv(req.body.csv || '');
  const records = mapImportRows(rows);
  if (!records.length) {
    return res.redirect(
      '/app/import?err=' +
        encodeURIComponent('No valid rows found. Include a header row: Customer, Email, Phone, Job, Amount, Due Date')
    );
  }
  let created = 0;
  for (const r of records) {
    const cid = findOrCreateCustomer(req.user.id, r.customer_name, r.email, r.phone);
    db.prepare(
      `INSERT INTO jobs (user_id, customer_id, title, amount_cents, status, completed_at, due_date, created_at)
       VALUES (?,?,?,?, 'unpaid', ?, ?, ?)`
    ).run(req.user.id, cid, r.title, Math.round(r.amount * 100), nowISO(), parseDue(r.due_date), nowISO());
    created++;
  }
  logEvent(req.user.id, 'jobs_imported', { count: created });
  res.redirect('/app/jobs?msg=' + encodeURIComponent(`Imported ${created} job(s).`));
});

// ---------------------------------------------------------------- messages
app.get('/app/messages', requireAuth, (req, res) => {
  const messages = db
    .prepare(
      `SELECT m.*, c.name AS customer_name FROM messages m
       LEFT JOIN customers c ON c.id = m.customer_id
       WHERE m.user_id=? ORDER BY m.id DESC LIMIT 200`
    )
    .all(req.user.id);
  res.render('messages', { title: 'Activity — JobNudge', messages });
});

// ---------------------------------------------------------------- settings
app.get('/app/settings', requireAuth, (req, res) => {
  res.render('settings', {
    title: 'Settings — JobNudge',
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
  db.prepare(
    `UPDATE settings SET from_name=?, from_email=?, reply_to=?, review_link=?, payment_link=?,
       email_enabled=?, sms_enabled=?, reminder_offsets=?, currency=? WHERE user_id=?`
  ).run(
    String(b.from_name || '').trim(),
    String(b.from_email || '').trim(),
    String(b.reply_to || '').trim(),
    String(b.review_link || '').trim(),
    String(b.payment_link || '').trim(),
    b.email_enabled ? 1 : 0,
    b.sms_enabled ? 1 : 0,
    offsets,
    String(b.currency || 'USD').trim() || 'USD',
    req.user.id
  );
  res.redirect('/app/settings?msg=' + encodeURIComponent('Settings saved.'));
});

app.post('/app/sample', requireAuth, (req, res) => {
  seedSampleForUser(req.user.id);
  res.redirect('/app?msg=' + encodeURIComponent('Sample data loaded.'));
});

app.post('/app/run-now', requireAuth, wrap(async (req, res) => {
  const { sent } = await runTick();
  res.redirect('/app?msg=' + encodeURIComponent(`Follow-up pass complete — ${sent} message(s) sent.`));
}));

// ---------------------------------------------------------------- billing
app.get('/billing', requireAuth, (req, res) => {
  res.render('billing', {
    title: 'Billing — JobNudge',
    plans: PLANS,
    msg: req.query.msg,
    err: req.query.err
  });
});

app.post('/billing/checkout', requireAuth, wrap(async (req, res) => {
  const planKey = String(req.body.plan || '');
  if (!PLANS[planKey]) return res.redirect('/billing?err=' + encodeURIComponent('Unknown plan.'));
  const { url } = await createCheckoutSession(req.user, planKey);
  res.redirect(url);
}));

app.get('/billing/mock', requireAuth, (req, res) => {
  if (billingMode() === 'stripe') return res.redirect('/billing');
  const planKey = String(req.query.plan || '');
  if (PLANS[planKey]) activatePlan(req.user.id, planKey);
  res.redirect('/billing?msg=' + encodeURIComponent('Subscription activated (test mode).'));
});

app.get('/billing/success', requireAuth, wrap(async (req, res) => {
  // In Stripe mode the webhook is the source of truth, but activate optimistically
  // when we can read the session back (helps local testing without a public URL).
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
  res.redirect('/billing?msg=' + encodeURIComponent('You are subscribed. Thank you.'));
}));

app.post('/billing/cancel', requireAuth, (req, res) => {
  cancelPlan(req.user.id);
  res.redirect('/billing?msg=' + encodeURIComponent('Subscription canceled.'));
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
  const starter = planCounts.starter || 0;
  const pro = planCounts.pro || 0;
  const mrrCents = starter * PLANS.starter.priceCents + pro * PLANS.pro.priceCents;
  res.json({
    users: planCounts,
    activeSubs: starter + pro,
    mrr: formatMoney(mrrCents),
    mrrCents,
    messagesSent: db.prepare("SELECT COUNT(*) AS c FROM messages WHERE status='sent'").get().c,
    jobs: db.prepare('SELECT COUNT(*) AS c FROM jobs').get().c,
    recoveredCents: db
      .prepare("SELECT COALESCE(SUM(amount_cents),0) AS s FROM jobs WHERE status='paid' AND reminders_sent > 0")
      .get().s,
    uptimeSeconds: Math.round(process.uptime())
  });
});

// ---------------------------------------------------------------- errors
app.use((req, res) => res.status(404).render('404', { title: 'Not found — JobNudge' }));
app.use((err, req, res, next) => {
  log('error', 'request.error', { path: req.path, error: String(err.message || err) });
  res.status(500).send('Something went wrong.');
});

const PORT = Number(process.env.PORT || 3000);
app.listen(PORT, () => {
  log('info', 'server.started', { port: PORT, billing: billingMode(), providers: providerStatus() });
  startScheduler();
});

import { db, nowISO, logEvent, ensureSettings } from './db.js';
import { isActive } from './auth.js';
import { sendEmail, sendSms } from './providers.js';
import { buildReminder, buildReviewRequest } from './messaging.js';
import { daysBetween, log } from './util.js';

function recordMessage({ userId, job, customer, channel, kind, subject, body, result }) {
  db.prepare(
    `INSERT INTO messages
       (user_id, job_id, customer_id, channel, kind, subject, body, status, provider, provider_id, error, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    userId,
    job.id,
    customer.id,
    channel,
    kind,
    subject || null,
    body,
    result.error ? 'failed' : 'sent',
    result.provider,
    result.providerId || null,
    result.error || null,
    nowISO()
  );
}

function parseOffsets(raw) {
  try {
    const arr = JSON.parse(raw || '[3,7,14]');
    return Array.isArray(arr) ? arr.map(Number).filter((n) => !Number.isNaN(n)) : [3, 7, 14];
  } catch {
    return [3, 7, 14];
  }
}

export async function deliver({ userId, job, customer, settings, kind }) {
  const useEmail = !!settings.email_enabled && !!customer.email;
  const useSms = !!settings.sms_enabled && !!customer.phone;
  if (!useEmail && !useSms) return null;

  const ctx = { job, customer, settings, overdueDays: 0 };
  let subject = '';
  let body = '';
  if (kind === 'reminder') {
    ctx.overdueDays = job.due_date ? Math.max(0, daysBetween(job.due_date, nowISO())) : 0;
    ({ subject, body } = buildReminder(ctx));
  } else {
    ({ subject, body } = buildReviewRequest(ctx));
  }

  if (useEmail) {
    const result = await sendEmail({
      to: customer.email,
      subject,
      body,
      fromName: settings.from_name,
      fromEmail: settings.from_email,
      replyTo: settings.reply_to
    });
    recordMessage({ userId, job, customer, channel: 'email', kind, subject, body, result });
    return { channel: 'email', ok: !result.error };
  }

  const result = await sendSms({ to: customer.phone, body: subject ? `${subject}\n\n${body}` : body });
  recordMessage({ userId, job, customer, channel: 'sms', kind, subject, body, result });
  return { channel: 'sms', ok: !result.error };
}

// One pass of the follow-up engine.
export async function runTick() {
  const users = db.prepare('SELECT * FROM users').all();
  let sent = 0;

  for (const user of users) {
    if (!isActive(user)) continue; // trial ended / canceled -> product stops working
    const settings = ensureSettings(user.id);
    const offsets = parseOffsets(settings.reminder_offsets);

    // 1) Payment reminders on overdue, unpaid jobs.
    const unpaid = db
      .prepare(
        `SELECT j.*, c.name AS customer_name, c.email AS customer_email, c.phone AS customer_phone
         FROM jobs j JOIN customers c ON c.id = j.customer_id
         WHERE j.user_id = ? AND j.status = 'unpaid' AND j.due_date IS NOT NULL
               AND j.due_date <= ? AND j.reminders_sent < ?`
      )
      .all(user.id, nowISO(), offsets.length);

    for (const job of unpaid) {
      const overdueDays = Math.max(0, daysBetween(job.due_date, nowISO()));
      const nextOffset = offsets[job.reminders_sent];
      if (nextOffset == null || overdueDays < nextOffset) continue;
      const customer = { id: job.customer_id, name: job.customer_name, email: job.customer_email, phone: job.customer_phone };
      const res = await deliver({ userId: user.id, job, customer, settings, kind: 'reminder' });
      if (!res) {
        // No reachable channel; advance the counter so we don't loop forever.
        db.prepare('UPDATE jobs SET reminders_sent = reminders_sent + 1 WHERE id = ?').run(job.id);
        continue;
      }
      db.prepare(
        'UPDATE jobs SET reminders_sent = reminders_sent + 1, last_reminder_at = ? WHERE id = ?'
      ).run(nowISO(), job.id);
      logEvent(user.id, 'reminder_sent', { jobId: job.id, channel: res.channel });
      sent++;
    }

    // 2) Review requests on jobs that have been paid.
    const paid = db
      .prepare(
        `SELECT j.*, c.name AS customer_name, c.email AS customer_email, c.phone AS customer_phone
         FROM jobs j JOIN customers c ON c.id = j.customer_id
         WHERE j.user_id = ? AND j.status = 'paid' AND j.review_requested_at IS NULL`
      )
      .all(user.id);

    for (const job of paid) {
      const customer = { id: job.customer_id, name: job.customer_name, email: job.customer_email, phone: job.customer_phone };
      const res = await deliver({ userId: user.id, job, customer, settings, kind: 'review_request' });
      if (!res) continue;
      db.prepare('UPDATE jobs SET review_requested_at = ? WHERE id = ?').run(nowISO(), job.id);
      logEvent(user.id, 'review_requested', { jobId: job.id, channel: res.channel });
      sent++;
    }
  }
  return { sent };
}

let timer = null;
export function startScheduler(intervalMs = 60 * 1000) {
  if (timer) return;
  const tick = async () => {
    try {
      const { sent } = await runTick();
      if (sent) log('info', 'scheduler.tick', { sent });
    } catch (err) {
      log('error', 'scheduler.error', { error: String(err.message || err) });
    }
  };
  timer = setInterval(tick, intervalMs);
  timer.unref?.();
  // Kick once shortly after boot so overdue jobs get handled promptly.
  setTimeout(tick, 3000).unref?.();
  log('info', 'scheduler.started', { intervalMs });
}

function loadJobContext(userId, jobId) {
  const job = db
    .prepare(
      `SELECT j.*, c.name AS customer_name, c.email AS customer_email, c.phone AS customer_phone
       FROM jobs j JOIN customers c ON c.id = j.customer_id
       WHERE j.user_id = ? AND j.id = ?`
    )
    .get(userId, jobId);
  if (!job) return null;
  const settings = ensureSettings(userId);
  const customer = {
    id: job.customer_id,
    name: job.customer_name,
    email: job.customer_email,
    phone: job.customer_phone
  };
  return { job, settings, customer };
}

// Trigger an action immediately from the UI instead of waiting for the tick.
export async function sendReminderNow(userId, jobId) {
  const ctx = loadJobContext(userId, jobId);
  if (!ctx) return { ok: false, reason: 'not_found' };
  const res = await deliver({ userId, ...ctx, kind: 'reminder' });
  if (!res) return { ok: false, reason: 'no_channel' };
  db.prepare(
    'UPDATE jobs SET reminders_sent = reminders_sent + 1, last_reminder_at = ? WHERE id = ?'
  ).run(nowISO(), jobId);
  logEvent(userId, 'reminder_sent_manual', { jobId, channel: res.channel });
  return { ok: res.ok, channel: res.channel };
}

export async function sendReviewRequestNow(userId, jobId) {
  const ctx = loadJobContext(userId, jobId);
  if (!ctx) return { ok: false, reason: 'not_found' };
  const res = await deliver({ userId, ...ctx, kind: 'review_request' });
  if (!res) return { ok: false, reason: 'no_channel' };
  db.prepare('UPDATE jobs SET review_requested_at = ? WHERE id = ?').run(nowISO(), jobId);
  logEvent(userId, 'review_requested_manual', { jobId, channel: res.channel });
  return { ok: res.ok, channel: res.channel };
}

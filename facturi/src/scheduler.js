import { db, nowISO, logEvent, ensureSettings } from './db.js';
import { isActive } from './auth.js';
import { sendEmail, sendSms, sendWhatsApp } from './providers.js';
import { buildReminder } from './messaging.js';
import { daysBetween, log } from './util.js';

function recordMessage({ userId, doc, client, channel, kind, lang, subject, body, result }) {
  db.prepare(
    `INSERT INTO messages
       (user_id, document_id, client_id, channel, kind, lang, subject, body, status, provider, provider_id, error, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    userId,
    doc.id,
    client.id,
    channel,
    kind,
    lang || null,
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

// Pick the best reachable channel for a client, honouring settings toggles.
function pickChannel(settings, client) {
  if (settings.whatsapp_enabled && client.telephone) return 'whatsapp';
  if (settings.email_enabled && client.email) return 'email';
  if (settings.sms_enabled && client.telephone) return 'sms';
  return null;
}

export async function deliver({ userId, doc, client, settings, kind, stage = 0 }) {
  const channel = pickChannel(settings, client);
  if (!channel) return null;

  const lang = settings.lang === 'ar' ? 'ar' : 'fr';
  const overdueDays = doc.due_date ? Math.max(0, daysBetween(doc.due_date, nowISO())) : 0;
  const { subject, body } = buildReminder({ doc, client, settings, overdueDays, stage, lang });

  let result;
  if (channel === 'email') {
    result = await sendEmail({
      to: client.email,
      subject,
      body,
      fromName: settings.company_name,
      fromEmail: settings.from_email,
      replyTo: settings.reply_to
    });
  } else if (channel === 'sms') {
    result = await sendSms({ to: client.telephone, body: subject ? `${subject}\n\n${body}` : body });
  } else {
    result = await sendWhatsApp({ to: client.telephone, body });
  }
  recordMessage({ userId, doc, client, channel, kind, lang, subject, body, result });
  return { channel, ok: !result.error };
}

// One pass of the reminder engine. Only overdue, not-yet-paid factures are
// chased; devis and avoirs are never auto-chased.
export async function runTick() {
  const users = db.prepare('SELECT * FROM users').all();
  let sent = 0;

  for (const user of users) {
    if (!isActive(user)) continue; // trial ended / canceled -> automations pause
    const settings = ensureSettings(user.id);
    const offsets = parseOffsets(settings.reminder_offsets);

    const overdue = db
      .prepare(
        `SELECT d.*, c.nom AS client_nom, c.telephone AS client_telephone, c.email AS client_email
         FROM documents d JOIN clients c ON c.id = d.client_id
         WHERE d.user_id = ? AND d.type = 'facture'
               AND d.status IN ('envoye','impaye')
               AND d.due_date IS NOT NULL AND d.due_date <= ?
               AND d.reminders_sent < ?`
      )
      .all(user.id, nowISO(), offsets.length);

    for (const doc of overdue) {
      const overdueDays = Math.max(0, daysBetween(doc.due_date, nowISO()));
      const nextOffset = offsets[doc.reminders_sent];
      if (nextOffset == null || overdueDays < nextOffset) continue;
      const client = { id: doc.client_id, nom: doc.client_nom, telephone: doc.client_telephone, email: doc.client_email };
      const res = await deliver({ userId: user.id, doc, client, settings, kind: 'reminder', stage: doc.reminders_sent });
      if (!res) {
        // No reachable channel; advance so we don't loop forever.
        db.prepare('UPDATE documents SET reminders_sent = reminders_sent + 1 WHERE id = ?').run(doc.id);
        continue;
      }
      db.prepare(
        `UPDATE documents SET reminders_sent = reminders_sent + 1, last_reminder_at = ?,
           status = CASE WHEN status = 'envoye' THEN 'impaye' ELSE status END
         WHERE id = ?`
      ).run(nowISO(), doc.id);
      logEvent(user.id, 'reminder_sent', { documentId: doc.id, channel: res.channel });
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
  // Kick once shortly after boot so overdue factures get handled promptly.
  setTimeout(tick, 3000).unref?.();
  log('info', 'scheduler.started', { intervalMs });
}

function loadContext(userId, docId) {
  const doc = db
    .prepare(
      `SELECT d.*, c.nom AS client_nom, c.telephone AS client_telephone, c.email AS client_email
       FROM documents d JOIN clients c ON c.id = d.client_id
       WHERE d.user_id = ? AND d.id = ?`
    )
    .get(userId, docId);
  if (!doc) return null;
  const settings = ensureSettings(userId);
  const client = { id: doc.client_id, nom: doc.client_nom, telephone: doc.client_telephone, email: doc.client_email };
  return { doc, settings, client };
}

// Trigger a reminder immediately from the UI instead of waiting for the tick.
export async function sendReminderNow(userId, docId) {
  const ctx = loadContext(userId, docId);
  if (!ctx) return { ok: false, reason: 'not_found' };
  const res = await deliver({ userId, ...ctx, kind: 'reminder', stage: ctx.doc.reminders_sent });
  if (!res) return { ok: false, reason: 'no_channel' };
  db.prepare(
    `UPDATE documents SET reminders_sent = reminders_sent + 1, last_reminder_at = ?,
       status = CASE WHEN status = 'envoye' THEN 'impaye' ELSE status END
     WHERE id = ?`
  ).run(nowISO(), docId);
  logEvent(userId, 'reminder_sent_manual', { documentId: docId, channel: res.channel });
  return { ok: res.ok, channel: res.channel };
}

import nodemailer from 'nodemailer';
import { log, waLink } from './util.js';

// ---------------------------------------------------------------------------
// Provider abstraction.
// If credentials are configured, real messages are delivered (SMTP via
// nodemailer, SMS via the Twilio REST API). If not, the provider runs in
// DRY-RUN mode: nothing leaves the machine, but the attempt is recorded so the
// whole product is fully demoable and testable with zero external accounts.
//
// WhatsApp is delivered as a click-to-chat link (https://wa.me/...) which needs
// no API at all; automated "whatsapp" sends are recorded as dry-run and expose
// the prefilled link on the document page.
// ---------------------------------------------------------------------------

let mailer = null;
function getMailer() {
  if (mailer) return mailer;
  if (!process.env.SMTP_HOST) return null;
  mailer = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT || 587),
    secure: String(process.env.SMTP_SECURE) === 'true',
    auth:
      process.env.SMTP_USER && process.env.SMTP_PASS
        ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
        : undefined
  });
  return mailer;
}

export async function sendEmail({ to, subject, body, fromName, fromEmail, replyTo }) {
  const from = fromEmail
    ? `${fromName || ''} <${fromEmail}>`.trim()
    : 'Facturi <no-reply@facturi.local>';
  const transport = getMailer();
  if (!transport || !to) {
    const id = `dry-${Date.now()}`;
    log('info', 'email.dryrun', { to, subject });
    return { provider: 'dry-run', providerId: id };
  }
  try {
    const info = await transport.sendMail({
      from,
      to,
      replyTo: replyTo || undefined,
      subject,
      text: body
    });
    return { provider: 'smtp', providerId: info.messageId };
  } catch (err) {
    log('error', 'email.failed', { to, error: String(err.message || err) });
    return { provider: 'smtp', providerId: null, error: String(err.message || err) };
  }
}

export async function sendSms({ to, body }) {
  const sid = process.env.TWILIO_ACCOUNT_SID;
  const token = process.env.TWILIO_AUTH_TOKEN;
  const from = process.env.TWILIO_FROM_NUMBER;
  if (!sid || !token || !from || !to) {
    const id = `dry-${Date.now()}`;
    log('info', 'sms.dryrun', { to });
    return { provider: 'dry-run', providerId: id };
  }
  try {
    const params = new URLSearchParams({ To: to, From: from, Body: body });
    const res = await fetch(
      `https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`,
      {
        method: 'POST',
        headers: {
          Authorization: 'Basic ' + Buffer.from(`${sid}:${token}`).toString('base64'),
          'Content-Type': 'application/x-www-form-urlencoded'
        },
        body: params.toString()
      }
    );
    const json = await res.json();
    if (!res.ok) throw new Error(json.message || `HTTP ${res.status}`);
    return { provider: 'twilio', providerId: json.sid };
  } catch (err) {
    log('error', 'sms.failed', { to, error: String(err.message || err) });
    return { provider: 'twilio', providerId: null, error: String(err.message || err) };
  }
}

// WhatsApp has no server-side send here: we record the intended message and
// surface a wa.me deep link the owner taps to send it. Fully offline-safe.
export async function sendWhatsApp({ to, body }) {
  const link = waLink(to, body);
  log('info', 'whatsapp.dryrun', { to, link });
  return { provider: 'wa.me', providerId: `wa-${Date.now()}`, link };
}

export function providerStatus() {
  return {
    email: getMailer() ? 'smtp' : 'dry-run',
    sms:
      process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN
        ? 'twilio'
        : 'dry-run',
    whatsapp: 'wa.me'
  };
}

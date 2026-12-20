import { formatMoney } from './util.js';

// Each message is built from business data + settings so owners can preview
// exactly what their customers receive. Plain, polite, non-spammy copy.

export function buildReminder({ job, customer, settings, overdueDays }) {
  const business = settings.from_name || 'our team';
  const amount = formatMoney(job.amount_cents, settings.currency);
  const jobName = job.title || 'your recent service';
  const pay = settings.payment_link ? `\n\nPay online: ${settings.payment_link}` : '';

  const subject = `Friendly reminder: ${amount} for ${jobName}`;
  const body =
    `Hi ${customer.name},\n\n` +
    `Just a quick reminder that ${amount} for ${jobName} is still open` +
    (overdueDays > 0 ? ` (${overdueDays} day${overdueDays === 1 ? '' : 's'} past due)` : '') +
    `.\n\n` +
    `If you've already paid, thank you and please ignore this note. Otherwise, you can settle it here:` +
    pay +
    `\n\nThanks,\n${business}`;
  return { subject, body };
}

export function buildReviewRequest({ job, customer, settings }) {
  const business = settings.from_name || 'our team';
  const jobName = job.title || 'your recent service';
  const link = settings.review_link || '';
  const subject = `How did we do, ${customer.name}?`;
  const body =
    `Hi ${customer.name},\n\n` +
    `Thanks again for choosing ${business} for ${jobName}. ` +
    `Would you mind leaving a quick review? It genuinely helps a small business like ours.\n\n` +
    (link ? `Leave a review: ${link}\n\n` : '') +
    `Thank you,\n${business}`;
  return { subject, body };
}

import Stripe from 'stripe';
import { db } from './db.js';
import { log } from './util.js';

export const PLANS = {
  starter: {
    key: 'starter',
    name: 'Starter',
    priceCents: 2900,
    interval: 'month',
    blurb: 'For solo operators getting paid on time.',
    features: [
      'Automatic payment reminders (email)',
      'Automatic review requests',
      'Up to 100 emails / month',
      'Recovered-revenue dashboard'
    ]
  },
  pro: {
    key: 'pro',
    name: 'Pro',
    priceCents: 7900,
    interval: 'month',
    blurb: 'For busy crews that also want SMS.',
    features: [
      'Everything in Starter',
      'Email + SMS reminders',
      'Unlimited volume',
      'Custom reminder schedule',
      'Priority support'
    ]
  }
};

let stripe = null;
function getStripe() {
  if (!process.env.STRIPE_SECRET_KEY) return null;
  if (!stripe) stripe = new Stripe(process.env.STRIPE_SECRET_KEY);
  return stripe;
}

export function billingMode() {
  return getStripe() ? 'stripe' : 'mock';
}

export async function createCheckoutSession(user, planKey) {
  const plan = PLANS[planKey];
  if (!plan) throw new Error('Unknown plan');
  const base = process.env.BASE_URL || 'http://localhost:3000';
  const s = getStripe();

  if (!s) {
    // Mock mode: no Stripe keys configured. Activate locally so the flow works.
    return { url: `/billing/mock?plan=${planKey}` };
  }

  let customerId = user.stripe_customer_id;
  if (!customerId) {
    const customer = await s.customers.create({
      email: user.email,
      name: user.business_name || undefined,
      metadata: { userId: String(user.id) }
    });
    customerId = customer.id;
    db.prepare('UPDATE users SET stripe_customer_id = ? WHERE id = ?').run(customerId, user.id);
  }

  const priceId =
    planKey === 'pro' ? process.env.STRIPE_PRICE_PRO : process.env.STRIPE_PRICE_STARTER;

  const session = await s.checkout.sessions.create({
    mode: 'subscription',
    customer: customerId,
    line_items:
      priceId
        ? [{ price: priceId, quantity: 1 }]
        : [
            {
              quantity: 1,
              price_data: {
                currency: 'usd',
                unit_amount: plan.priceCents,
                recurring: { interval: 'month' },
                product_data: { name: `JobNudge ${plan.name}` }
              }
            }
          ],
    success_url: `${base}/billing/success?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${base}/billing`,
    metadata: { userId: String(user.id), plan: planKey }
  });
  return { url: session.url, id: session.id };
}

export function activatePlan(userId, planKey, extra = {}) {
  db.prepare(
    `UPDATE users SET plan = ?, stripe_subscription_id = COALESCE(?, stripe_subscription_id) WHERE id = ?`
  ).run(planKey, extra.subscriptionId || null, userId);
  log('info', 'billing.activated', { userId, plan: planKey });
}

export function cancelPlan(userId) {
  db.prepare(`UPDATE users SET plan = 'canceled' WHERE id = ?`).run(userId);
  log('warn', 'billing.canceled', { userId });
}

// Verify + apply a Stripe webhook event. Returns true if handled.
export async function handleWebhook(rawBody, signature) {
  const s = getStripe();
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!s || !secret) return false;

  let event;
  try {
    event = s.webhooks.constructEvent(rawBody, signature, secret);
  } catch (err) {
    log('warn', 'billing.webhook_bad_signature', { error: String(err.message || err) });
    return false;
  }

  switch (event.type) {
    case 'checkout.session.completed': {
      const session = event.data.object;
      const userId = Number(session.metadata?.userId);
      const plan = session.metadata?.plan;
      if (userId && plan) activatePlan(userId, plan, { subscriptionId: session.subscription });
      break;
    }
    case 'customer.subscription.deleted': {
      const sub = event.data.object;
      const row = db
        .prepare('SELECT id FROM users WHERE stripe_customer_id = ?')
        .get(sub.customer);
      if (row) cancelPlan(row.id);
      break;
    }
    default:
      break;
  }
  return true;
}

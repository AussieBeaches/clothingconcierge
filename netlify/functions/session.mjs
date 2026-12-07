// Lets the confirmation screen check that a Checkout Session was paid.
import { stripe } from '../lib/stripe.mjs';

export default async (req) => {
  const id = new URL(req.url).searchParams.get('id') || '';
  if (!/^cs_(test|live)_[A-Za-z0-9]+$/.test(id)) return Response.json({ error: 'Bad id' }, { status: 400 });
  try {
    const s = await stripe('GET', `checkout/sessions/${id}`);
    return Response.json({
      status: s.payment_status,
      ref: s.client_reference_id,
      amount: (s.amount_total || 0) / 100,
      email: s.customer_details?.email || s.customer_email || '',
      phone: s.metadata?.phone || '',
    });
  } catch {
    return Response.json({ error: 'Not found' }, { status: 404 });
  }
};

export const config = { path: '/api/session' };

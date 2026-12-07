// Creates a Stripe Checkout Session from the customer's order.
// Prices come from catalog.json on the server, never from the browser.
import catalog from '../../catalog.json';
import { stripe } from '../lib/stripe.mjs';

const ITEMS = {};
for (const c of catalog.categories) for (const i of c.items) ITEMS[i.id] = i;

const clean = (v, max = 200) => String(v ?? '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, max);

export default async (req) => {
  if (req.method !== 'POST') return new Response('Method not allowed', { status: 405 });
  let body;
  try { body = await req.json(); } catch { return Response.json({ error: 'Bad request.' }, { status: 400 }); }

  const cart = body?.cart || {};
  const c = body?.customer || {};
  const customer = {
    name: clean(c.name, 100), email: clean(c.email, 200), phone: clean(c.phone, 30),
    street: clean(c.street, 200), suburb: clean(c.suburb, 80), postcode: clean(c.postcode, 4),
    notes: clean(c.notes, 450),
  };

  if (!customer.name || !/^\S+@\S+\.\S+$/.test(customer.email) || customer.phone.replace(/\D/g, '').length < 9)
    return Response.json({ error: 'Please check your name, email and mobile.' }, { status: 400 });
  if (!customer.street || !customer.suburb || !catalog.postcodes[customer.postcode])
    return Response.json({ error: 'Sorry, we only collect in postcodes 3192 to 3195.' }, { status: 400 });

  const lines = [];
  for (const [id, q] of Object.entries(cart)) {
    const item = ITEMS[id];
    const qty = Math.floor(Number(q));
    if (!item || !(qty >= 1 && qty <= 50)) continue;
    lines.push({ item, qty });
  }
  if (!lines.length) return Response.json({ error: 'Your order is empty.' }, { status: 400 });

  const ref = 'CC-' + Date.now().toString(36).toUpperCase().slice(-6);
  const origin = new URL(req.url).origin;
  const summary = lines.map(l => `${l.qty}x ${l.item.name}`).join(', ').slice(0, 480);

  const line_items = {};
  lines.forEach((l, i) => {
    line_items[i] = {
      quantity: l.qty,
      price_data: { currency: catalog.currency, unit_amount: Math.round(l.item.price * 100), product_data: { name: l.item.name } },
    };
  });
  line_items[lines.length] = {
    quantity: 1,
    price_data: { currency: catalog.currency, unit_amount: Math.round(catalog.deliveryFee * 100), product_data: { name: 'Collection and delivery' } },
  };

  const meta = {
    order_ref: ref, name: customer.name, phone: customer.phone,
    address: `${customer.street}, ${customer.suburb} ${customer.postcode}`,
    collection_notes: customer.notes || '-', items: summary,
  };

  try {
    const session = await stripe('POST', 'checkout/sessions', {
      mode: 'payment',
      line_items,
      customer_email: customer.email,
      client_reference_id: ref,
      metadata: meta,
      payment_intent_data: {
        description: `${ref} – ${summary}`.slice(0, 500),
        receipt_email: customer.email,
        metadata: meta,
        shipping: {
          name: customer.name, phone: customer.phone,
          address: { line1: customer.street, city: customer.suburb, postal_code: customer.postcode, state: 'VIC', country: 'AU' },
        },
      },
      success_url: `${origin}/?paid={CHECKOUT_SESSION_ID}`,
      cancel_url: `${origin}/?cancelled=1`,
    });
    return Response.json({ url: session.url });
  } catch (e) {
    return Response.json({ error: e.message }, { status: 502 });
  }
};

export const config = { path: '/api/checkout' };

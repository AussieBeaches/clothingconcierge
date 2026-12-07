# Clothing Concierge website

The online shop for Clothing Concierge (clothingconcierge.com.au): customers choose services, build an order, enter their collection address and pay with Stripe.

- `index.html` – the site.
- `catalog.json` – services, prices, delivery fee and the postcodes we collect from. Edit prices here; the page and the payment function both read it.
- `netlify/functions/checkout.mjs` – creates the Stripe Checkout payment (prices are taken from `catalog.json`, never from the browser).
- `netlify/functions/session.mjs` – confirms a payment for the thank-you screen.
- Netlify setting needed: `STRIPE_SECRET_KEY` environment variable.

Each order appears in the Stripe dashboard with its reference (CC-…), the customer's name, mobile, collection address, notes and item list.

The page is set to `noindex` until it goes live on the main domain.

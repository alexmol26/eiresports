# Eire Sports shop

Website for eiresports.ie.

- `products.json` holds products, prices, sizes, stock (`soldOut: true`) and shipping. Edit it here on GitHub and Netlify updates the site in about a minute.
- `images/` holds product photos.
- `netlify/functions/checkout.mjs` sends the basket to Stripe. It needs `STRIPE_SECRET_KEY` set in Netlify's environment variables (never put the key in this repository).

## Stock

- Private dashboard (sales, orders to post, stock, record in-person sales): `/admin` (password = `ADMIN_PASSWORD` in Netlify).
- Counts are stored in Netlify Blobs, per product, colour and size. Blank = not counted (stays on sale). 0 = sold out on the site.
- `netlify/functions/stripe-webhook.mjs` takes sold items off after each paid order. Needs `STRIPE_WEBHOOK_SECRET` in Netlify and a Stripe webhook for `checkout.session.completed` pointing at `/.netlify/functions/stripe-webhook`.

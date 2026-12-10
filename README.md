# Eire Sports shop

Website for eiresports.ie.

- `products.json` holds products, prices, sizes, stock (`soldOut: true`) and shipping. Edit it here on GitHub and Netlify updates the site in about a minute.
- `images/` holds product photos.
- `netlify/functions/checkout.mjs` sends the basket to Stripe. It needs `STRIPE_SECRET_KEY` set in Netlify's environment variables (never put the key in this repository).

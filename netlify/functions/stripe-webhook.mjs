import { env } from "../lib/env.mjs";
// Stripe calls this after every successful payment. It takes the sold items off the stock counts.
// Needs STRIPE_WEBHOOK_SECRET (from Stripe > Developers > Webhooks) and STRIPE_SECRET_KEY in Netlify.
import { createHmac, timingSafeEqual } from "node:crypto";
import { readStock, writeStock, store, variantKey, json } from "../lib/stock.mjs";

function verify(payload, header, secret) {
  if (!header || !secret) return false;
  const parts = Object.fromEntries(header.split(",").map((p) => p.split("=")));
  const sigs = header.split(",").filter((p) => p.startsWith("v1=")).map((p) => p.slice(3));
  const t = Number(parts.t);
  if (!t || Math.abs(Date.now() / 1000 - t) > 600) return false;
  const expected = createHmac("sha256", secret).update(`${t}.${payload}`).digest("hex");
  return sigs.some((s) => s.length === expected.length && timingSafeEqual(Buffer.from(s), Buffer.from(expected)));
}

export default async (req) => {
  const payload = await req.text();
  if (!verify(payload, req.headers.get("stripe-signature"), env("STRIPE_WEBHOOK_SECRET"))) return json({ error: "Bad signature" }, 400);
  const event = JSON.parse(payload);
  if (event.type !== "checkout.session.completed") return json({ ignored: event.type });
  const session = event.data.object;
  if (session.payment_status !== "paid") return json({ ignored: "not paid" });

  const done = store();
  if (await done.get(`done/${session.id}`)) return json({ already: true });

  const r = await fetch(
    `https://api.stripe.com/v1/checkout/sessions/${session.id}/line_items?limit=100&expand[]=data.price.product`,
    { headers: { Authorization: `Bearer ${env("STRIPE_SECRET_KEY")}` } }
  );
  if (!r.ok) return json({ error: "Could not read order" }, 502);
  const items = (await r.json()).data;

  const counts = await readStock();
  for (const li of items) {
    const m = li.price?.product?.metadata || {};
    const key = variantKey(m.product, m.colour, m.size);
    if (key in counts) counts[key] = Math.max(0, Number(counts[key]) - li.quantity);
  }
  await writeStock(counts);
  await done.set(`done/${session.id}`, "1");
  return json({ updated: true });
};

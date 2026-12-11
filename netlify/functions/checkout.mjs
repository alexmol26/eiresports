import { env } from "../lib/env.mjs";
import catalogue from "../../products.json";
// Secure checkout: turns the basket into a Stripe payment page.
// Prices come from products.json (bundled into this function), never from the shopper's browser.
// Needs one setting in Netlify: STRIPE_SECRET_KEY (Project configuration > Environment variables).
import { readStock, variantKey } from "../lib/stock.mjs";


// Makes sure the promo code exists in Stripe (EIRE10 = 10% off). Codes are not case-sensitive in Stripe.
const PROMO = { code: "EIRE10", percent: 10 };
let promoReady = false;
async function ensurePromo(key) {
  if (promoReady) return;
  const h = { Authorization: `Bearer ${key}`, "Content-Type": "application/x-www-form-urlencoded", "Stripe-Version": "2024-06-20" };
  const api = async (path, body) => {
    const r = await fetch(`https://api.stripe.com/v1/${path}`, { method: body ? "POST" : "GET", headers: h, body });
    return [r.ok, await r.json()];
  };
  const [ok, found] = await api(`promotion_codes?code=${PROMO.code}&active=true&limit=1`);
  if (ok && found.data?.length) { promoReady = true; return; }
  const couponId = `eire-${PROMO.percent}-off`;
  let [cok] = await api(`coupons/${couponId}`);
  if (!cok) [cok] = await api("coupons", new URLSearchParams({ id: couponId, percent_off: PROMO.percent, duration: "once", name: `${PROMO.code} (${PROMO.percent}% off)` }));
  if (cok) {
    const [pok, made] = await api("promotion_codes", new URLSearchParams({ coupon: couponId, code: PROMO.code }));
    if (pok || /already exists/i.test(made.error?.message || "")) promoReady = true;
  }
}

export default async (req) => {
  const json = (body, status = 200) =>
    new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

  if (req.method !== "POST") return json({ error: "Use POST" }, 405);
  const key = env("STRIPE_SECRET_KEY");
  if (!key) return json({ error: "Payments are not set up yet" }, 500);
  try { await ensurePromo(key); } catch {}

  const site = env("URL") || new URL(req.url).origin;
  let items;
  try {
    ({ items } = await req.json());
  } catch {
    return json({ error: "Bad request" }, 400);
  }
  if (!Array.isArray(items) || !items.length || items.length > 30) return json({ error: "Basket is empty" }, 400);

  const { products, settings } = catalogue;
  let stock = {};
  try { stock = await readStock(); } catch {}
  const f = new URLSearchParams();
  let subtotal = 0;
  try {
  items.forEach((it, n) => {
    const p = products.find((x) => x.id === it.id);
    const o = p && p.options[it.option];
    const qty = Math.floor(Number(it.qty));
    if (!p || p.soldOut || !o || !p.sizes.includes(it.size) || !(qty >= 1 && qty <= 20)) throw new Error("bad item");
    const k = variantKey(p.id, o.name, it.size);
    if (k in stock && Number(stock[k]) < qty) throw new Error("not enough stock");
    const label = [p.options.length > 1 ? o.name : "", it.size].filter(Boolean).join(", ");
    const pre = `line_items[${n}]`;
    f.append(`${pre}[quantity]`, qty);
    f.append(`${pre}[price_data][currency]`, settings.currency);
    f.append(`${pre}[price_data][unit_amount]`, Math.round(p.price * 100));
    f.append(`${pre}[price_data][product_data][name]`, `${p.name} (${label})`);
    f.append(`${pre}[price_data][product_data][images][0]`, `${site}/images/${o.photo}`);
    f.append(`${pre}[price_data][product_data][metadata][product]`, p.id);
    f.append(`${pre}[price_data][product_data][metadata][colour]`, o.name);
    f.append(`${pre}[price_data][product_data][metadata][size]`, it.size);
    f.append(`metadata[i${n}]`, `${p.id}|${o.name}|${it.size}`.slice(0, 500));
    subtotal += p.price * qty;
  });
  } catch {
    return json({ error: "Something in the basket is no longer available" }, 400);
  }

  const s = settings.shipping;
  const ieFree = subtotal >= s.freeIrelandOver;
  const rates = [
    [ieFree ? "Ireland (free over €" + s.freeIrelandOver + ")" : "Ireland", ieFree ? 0 : s.ireland, 2, 3],
    ["UK and Europe", s.ukEurope, 5, 8],
  ];
  rates.forEach(([name, amount, min, max], n) => {
    const pre = `shipping_options[${n}][shipping_rate_data]`;
    f.append(`${pre}[type]`, "fixed_amount");
    f.append(`${pre}[display_name]`, name);
    f.append(`${pre}[fixed_amount][amount]`, Math.round(amount * 100));
    f.append(`${pre}[fixed_amount][currency]`, settings.currency);
    f.append(`${pre}[delivery_estimate][minimum][unit]`, "business_day");
    f.append(`${pre}[delivery_estimate][minimum][value]`, min);
    f.append(`${pre}[delivery_estimate][maximum][unit]`, "business_day");
    f.append(`${pre}[delivery_estimate][maximum][value]`, max);
  });
  settings.countries.forEach((c, n) => f.append(`shipping_address_collection[allowed_countries][${n}]`, c));
  f.append("mode", "payment");
  f.append("allow_promotion_codes", "true");
  f.append("phone_number_collection[enabled]", "true");
  f.append("success_url", `${site}/#thanks`);
  f.append("cancel_url", `${site}/#shop`);

  const r = await fetch("https://api.stripe.com/v1/checkout/sessions", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/x-www-form-urlencoded" },
    body: f,
  });
  const d = await r.json();
  if (!r.ok) return json({ error: "Could not start checkout" }, 502);
  return json({ url: d.url });
};

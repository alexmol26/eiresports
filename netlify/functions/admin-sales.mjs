import { env } from "../lib/env.mjs";
// Private: the /admin dashboard reads orders here.
// GET  -> paid Stripe orders (latest 100) plus sales recorded by hand.
// POST -> record a sale made in person (match day, club order): saves it and takes it off stock.
import { checkPassword } from "../lib/auth.mjs";
import { readStock, writeStock, store, variantKey, json } from "../lib/stock.mjs";

async function stripeOrders() {
  const key = env("STRIPE_SECRET_KEY");
  if (!key) return { orders: [], warning: "Stripe key not set" };
  const r = await fetch(
    "https://api.stripe.com/v1/checkout/sessions?status=complete&limit=100&expand[]=data.line_items&expand[]=data.line_items.data.price.product",
    { headers: { Authorization: `Bearer ${key}` } }
  );
  if (!r.ok) return { orders: [], warning: "Could not read Stripe" };
  const d = await r.json();
  return {
    orders: d.data.filter((s) => s.payment_status === "paid").map((s) => {
      const ship = s.collected_information?.shipping_details || s.shipping_details || {};
      return {
        source: "Online",
        id: s.id,
        at: s.created * 1000,
        name: ship.name || s.customer_details?.name || "",
        email: s.customer_details?.email || "",
        phone: s.customer_details?.phone || "",
        address: ship.address || s.customer_details?.address || null,
        total: s.amount_total / 100,
        shipping: (s.total_details?.amount_shipping || 0) / 100,
        discount: (s.total_details?.amount_discount || 0) / 100,
        items: (s.line_items?.data || []).map((li) => ({
          name: li.price?.product?.name || li.description,
          product: li.price?.product?.metadata?.product || "",
          colour: li.price?.product?.metadata?.colour || "",
          size: li.price?.product?.metadata?.size || "",
          qty: li.quantity,
          amount: li.amount_total / 100,
        })),
      };
    }),
  };
}

export default async (req) => {
  if (!env("ADMIN_PASSWORD")) return json({ error: "ADMIN_PASSWORD is not set in Netlify yet" }, 500);
  if (!checkPassword(req)) return json({ error: "Wrong password" }, 401);
  const st = store();

  if (req.method === "GET") {
    const manual = (await st.get("manual-sales", { type: "json" })) || [];
    const { orders, warning } = await stripeOrders();
    return json({ orders: [...orders, ...manual].sort((a, b) => b.at - a.at), warning });
  }

  if (req.method === "POST") {
    let b;
    try { b = await req.json(); } catch { return json({ error: "Bad request" }, 400); }
    if (b.deleteId) {
      const manual = ((await st.get("manual-sales", { type: "json" })) || []).filter((o) => o.id !== b.deleteId);
      await st.setJSON("manual-sales", manual);
      return json({ ok: true });
    }
    const items = (Array.isArray(b.items) ? b.items : []).slice(0, 50).map((i) => ({
      name: String(i.name || "").slice(0, 120), product: String(i.product || "").slice(0, 60),
      colour: String(i.colour || "").slice(0, 60), size: String(i.size || "").slice(0, 40),
      qty: Math.max(1, Math.min(500, Math.floor(Number(i.qty) || 1))),
      amount: Math.max(0, Number(i.amount) || 0),
    }));
    if (!items.length) return json({ error: "Add at least one item" }, 400);
    const sale = {
      source: "In person", id: "m_" + Date.now().toString(36), at: Date.now(),
      name: String(b.name || "").slice(0, 120), note: String(b.note || "").slice(0, 300),
      total: items.reduce((a, i) => a + i.amount, 0), shipping: 0, discount: 0, items,
    };
    const manual = (await st.get("manual-sales", { type: "json" })) || [];
    manual.push(sale);
    await st.setJSON("manual-sales", manual);
    if (b.takeFromStock !== false) {
      const counts = await readStock();
      for (const i of items) {
        const k = variantKey(i.product, i.colour, i.size);
        if (k in counts) counts[k] = Math.max(0, Number(counts[k]) - i.qty);
      }
      await writeStock(counts);
    }
    return json({ sale });
  }
  return json({ error: "Method not allowed" }, 405);
};

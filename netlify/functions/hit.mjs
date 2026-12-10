// Free page-view counter: the shop page pings this once per visit; counts are kept per day (Irish time).
import { store, json } from "../lib/stock.mjs";

export default async (req) => {
  if (req.method !== "POST") return json({ ok: false }, 405);
  const ua = req.headers.get("user-agent") || "";
  if (/bot|crawl|spider|preview|headless/i.test(ua)) return json({ ok: true });
  const day = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Dublin" }).format(new Date()); // YYYY-MM-DD
  const st = store();
  const views = (await st.get("views", { type: "json" })) || {};
  views[day] = (views[day] || 0) + 1;
  await st.setJSON("views", views);
  return json({ ok: true });
};

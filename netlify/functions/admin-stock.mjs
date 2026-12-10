// Private: the /admin page reads and saves stock counts here. Needs ADMIN_PASSWORD set in Netlify.
import { timingSafeEqual } from "node:crypto";
import { readStock, writeStock, json } from "../lib/stock.mjs";

const ok = (given) => {
  const real = process.env.ADMIN_PASSWORD || "";
  if (!real || !given) return false;
  const a = Buffer.from(String(given)), b = Buffer.from(real);
  return a.length === b.length && timingSafeEqual(a, b);
};

export default async (req) => {
  if (!process.env.ADMIN_PASSWORD) return json({ error: "ADMIN_PASSWORD is not set in Netlify yet" }, 500);
  if (!ok(req.headers.get("x-admin-password"))) return json({ error: "Wrong password" }, 401);
  if (req.method === "GET") return json({ counts: await readStock() });
  if (req.method === "POST") {
    let body;
    try { body = await req.json(); } catch { return json({ error: "Bad request" }, 400); }
    const clean = {};
    for (const [k, v] of Object.entries(body.counts || {})) {
      if (v === "" || v === null || v === undefined) continue; // blank = not counted
      const n = Math.floor(Number(v));
      if (Number.isFinite(n) && n >= 0 && k.length < 200) clean[k] = n;
    }
    await writeStock(clean);
    return json({ counts: clean });
  }
  return json({ error: "Method not allowed" }, 405);
};

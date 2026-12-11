// Private business home screen at /home. The password lives only in the
// Netlify environment variable HOME_PASSWORD (never in this public repo).
import { createHmac, timingSafeEqual } from "node:crypto";
import { env } from "../lib/env.mjs";
import { HOME_HTML } from "../lib/home-page.mjs";

export const config = { path: "/home" };

const COOKIE = "eire_home";
const DAYS = 90;
const token = (pw) => createHmac("sha256", pw).update("eire-home-v1").digest("hex");
const same = (a, b) => {
  const x = Buffer.from(a), y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
};
const headers = { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "x-robots-tag": "noindex" };

const login = (msg = "") => `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex">
<title>Eire Sports home</title><link rel="icon" href="/images/icon.png"><link rel="apple-touch-icon" href="/images/icon.png">
<style>*{box-sizing:border-box}body{margin:0;min-height:100vh;display:grid;place-items:center;background:radial-gradient(120% 70% at 50% 0%,#14301f,#0b0f0d 60%);color:#f3f6f4;font:16px/1.5 system-ui,sans-serif;padding:20px}
form{width:100%;max-width:340px;display:grid;gap:14px;text-align:center}img{height:56px;margin:0 auto 8px;border-radius:8px}
input{font:inherit;font-size:16px;padding:13px 14px;border-radius:12px;border:1px solid #2a3a31;background:#121a16;color:inherit;width:100%}
input:focus{outline:3px solid #2fbf71;outline-offset:1px}button{font:inherit;font-weight:700;padding:13px;border:0;border-radius:12px;background:#2fbf71;color:#0b0f0d;cursor:pointer;min-height:48px}
.err{color:#ff8a80;margin:0}.hint{color:#9fb0a7;font-size:14px;margin:0}</style></head><body>
<form method="post" action="/home"><img src="/images/logo.png" alt="Eire Sports"><p class="hint">Private business home screen</p>
${msg ? `<p class="err">${msg}</p>` : ""}<input type="password" name="password" placeholder="Password" autocomplete="current-password" autofocus required>
<button type="submit">Open</button></form></body></html>`;

export default async (req) => {
  const pw = env("HOME_PASSWORD");
  if (!pw) return new Response(login("This page isn't set up yet: add HOME_PASSWORD in Netlify."), { status: 503, headers });
  const url = new URL(req.url);

  if (url.searchParams.has("logout")) {
    return new Response(null, { status: 303, headers: { location: "/home", "set-cookie": `${COOKIE}=; Path=/home; Max-Age=0; HttpOnly; Secure; SameSite=Lax` } });
  }

  if (req.method === "POST") {
    const form = await req.formData().catch(() => null);
    const given = String(form?.get("password") || "");
    if (given && same(given, pw)) {
      return new Response(null, { status: 303, headers: {
        location: "/home",
        "set-cookie": `${COOKIE}=${token(pw)}; Path=/home; Max-Age=${DAYS * 86400}; HttpOnly; Secure; SameSite=Lax`,
      } });
    }
    await new Promise((r) => setTimeout(r, 800)); // slow down guessing
    return new Response(login("Wrong password, try again."), { status: 401, headers });
  }

  const cookie = (req.headers.get("cookie") || "").split(/;\s*/).find((c) => c.startsWith(COOKIE + "="));
  const val = cookie ? cookie.slice(COOKIE.length + 1) : "";
  if (val && same(val, token(pw))) return new Response(HOME_HTML, { status: 200, headers });
  return new Response(login(), { status: 200, headers });
};

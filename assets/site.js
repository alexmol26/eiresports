/* Shared parts of every Eire Sports page: header, footer, basket, stock.
   Products, prices, sizes and stock live in /products.json. Edit them there. */
(() => {
const esc = s => String(s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const money = n => "€" + Number(n).toFixed(2).replace(/\.00$/, "");
const slug = s => String(s).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const $ = id => document.getElementById(id);
const IMG = f => "/images/" + f;
const path = location.pathname.replace(/\.html$/, "").replace(/\/+$/, "") || "/";

const CATS = [
  { slug: "grip-socks", cat: "Grip socks", title: "Grip socks", blurb: "Shamrock grip pads on the sole, your club colours on top. Sizes Small, Medium and Large by shoe size." },
  { slug: "gloves", cat: "Gloves", title: "Gloves", blurb: "Camo-print Gaelic gloves with sticky palms for clean catching. Sizes XS to XL." },
  { slug: "sliotars", cat: "Sliotars", title: "Sliotars and training balls", blurb: "Bright yellow match-style sliotars, plus orange training balls for wall work and drills." }
];

/* ---------- Header, footer, basket drawer ---------- */
const NAV = [["/shop", "Shop"], ["/shop/grip-socks", "Grip socks"], ["/shop/gloves", "Gloves"], ["/shop/sliotars", "Sliotars"],
  ["/size-guide", "Size guide"], ["/club-orders", "Club orders"], ["/about", "About"], ["/contact", "Contact"]];
const navLink = ([href, label]) => `<a href="${href}"${path === href ? ' aria-current="page"' : ""}>${label}</a>`;
const main = $("main");
main.insertAdjacentHTML("beforebegin", `
<a class="skip" href="#main">Skip to main content</a>
<div class="promo">Use code <strong>EIRE10</strong> at checkout for 10% off</div>
<header><div class="wrap">
  <a class="logo" href="/"><img src="/images/logo.png" alt="Eire Sports home" width="95" height="46"></a>
  <button type="button" class="menu" id="menuBtn" aria-expanded="false" aria-controls="mainNav"><svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><path d="M2 4h14M2 9h14M2 14h14" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>Menu</button>
  <nav aria-label="Main" id="mainNav">${NAV.map(navLink).join("")}</nav>
  <button type="button" class="bag" id="bagBtn" aria-haspopup="dialog" aria-label="Basket, 0 items">Basket<b id="bagCount" aria-hidden="true">0</b></button>
</div></header>
<div class="thanks" id="thanks" role="status" hidden>Thanks for your order! A receipt is on its way to your email, and we will post your gear soon.</div>`);
main.tabIndex = -1;
main.insertAdjacentHTML("afterend", `
<div class="sr" id="live" aria-live="polite" aria-atomic="true"></div>
<div class="scrim" id="scrim" hidden></div>
<aside class="drawer" id="drawer" role="dialog" aria-modal="true" aria-labelledby="bagTitle" hidden>
  <div class="dh"><h2 id="bagTitle">Your basket</h2><button type="button" class="x" id="closeBag" aria-label="Close basket">×</button></div>
  <div class="items" id="items"></div>
  <div class="df">
    <div class="tot"><span>Subtotal</span><span id="sub">€0</span></div>
    <p class="msg">Shipping is added at checkout: €4.50 in Ireland, free over €40. Have the code EIRE10? Enter it on the payment page.</p>
    <button type="button" class="btn" id="checkout">Checkout</button>
    <p class="msg" id="coMsg" role="status"></p>
  </div>
</aside>
<footer class="band"><div class="wrap">
  <div class="fcols">
    <div><img src="/images/logo.png" alt="Eire Sports" width="83" height="40"><p>GAA grip socks, sliotars and gloves, from Ireland.</p></div>
    <nav aria-label="Shop"><h2>Shop</h2><ul><li><a href="/shop">All products</a></li><li><a href="/shop/grip-socks">Grip socks</a></li><li><a href="/shop/gloves">Gloves</a></li><li><a href="/shop/sliotars">Sliotars and balls</a></li></ul></nav>
    <nav aria-label="Help"><h2>Help</h2><ul><li><a href="/size-guide">Size guide</a></li><li><a href="/delivery-returns">Delivery and returns</a></li><li><a href="/club-orders">Club orders</a></li><li><a href="/about">About us</a></li><li><a href="/contact">Contact</a></li></ul></nav>
    <div><h2>Get in touch</h2><ul><li><a href="https://www.instagram.com/eiresports1/" target="_blank" rel="noopener">Instagram @eiresports1<span class="sr"> (opens in a new tab)</span></a></li><li><a href="mailto:eiresports2025@gmail.com">eiresports2025@gmail.com</a></li></ul></div>
  </div>
  <div class="fbase"><span>© ${new Date().getFullYear()} Eire Sports, Ireland</span><span>Card payments handled securely by Stripe</span></div>
</div></footer>`);

/* ---------- Basket ---------- */
let PRODUCTS = [], ITEMS = [], soldSet = new Set(), basket = [];
try { basket = JSON.parse(localStorage.getItem("eire-basket") || "[]"); } catch (e) {}
const save = () => { try { localStorage.setItem("eire-basket", JSON.stringify(basket)); } catch (e) {} };
const byId = id => PRODUCTS.find(p => p.id === id);
const itemById = id => ITEMS.find(p => p.id === id);
/* A shop item: either a whole product, or one colour of a product with listEach:true. */
const itemFor = (baseId, j) => ITEMS.find(x => x.baseId === baseId && j >= x.baseO && j < x.baseO + x.options.length);
const isOut = (p, o, size) => soldSet.has(`${p.baseId || p.id}|${o.name}|${size}`);
const count = () => basket.reduce((a, b) => a + b.qty, 0);
const say = t => { $("live").textContent = ""; setTimeout(() => { $("live").textContent = t; }, 50); };

function renderBag(){
  if (PRODUCTS.length) basket = basket.filter(b => { const p = byId(b.id); return p && !p.soldOut && p.options[b.o] && p.sizes.includes(b.size) && !isOut(p, p.options[b.o], b.size); });
  const n = count();
  $("bagCount").textContent = n;
  $("bagBtn").setAttribute("aria-label", `Basket, ${n} item${n === 1 ? "" : "s"}`);
  if (!PRODUCTS.length) return;
  $("sub").textContent = money(basket.reduce((a, b) => a + byId(b.id).price * b.qty, 0));
  $("checkout").disabled = !n;
  $("items").innerHTML = n ? basket.map((b, k) => { const p = byId(b.id), o = p.options[b.o], it = itemFor(b.id, b.o) || p, nm = it.name; return `
    <div class="it" data-k="${k}"><img src="${IMG(esc(o.photo))}" alt="">
      <div><a href="${productUrl(p, o)}"><strong>${esc(nm)}</strong></a><small>${esc(it.options.length > 1 ? o.name + ", " : "")}${esc(b.size)}</small>
        <div class="qty"><button type="button" data-d="-1" aria-label="One less ${esc(p.name)}">−</button><span aria-label="Quantity ${b.qty}">${b.qty}</span><button type="button" data-d="1" aria-label="One more ${esc(p.name)}">+</button></div>
        <button type="button" class="rm" aria-label="Remove ${esc(p.name)} from basket">Remove</button></div>
      <strong>${money(p.price * b.qty)}</strong></div>`; }).join("")
    : `<p class="empty">Your basket is empty. Pick a colour and size, then tap Add to basket.</p>`;
  save();
}
function addToBasket(p, o, size, qty = 1){
  const id = p.baseId || p.id, bo = (p.baseO || 0) + o;   // basket and checkout use the base product and its colour number
  const ex = basket.find(b => b.id === id && b.o === bo && b.size === size);
  if (ex) ex.qty = Math.min(ex.qty + qty, 20); else basket.push({ id, o: bo, size, qty: Math.min(qty, 20) });
  renderBag();
  const n = count();
  say(`Added ${p.name}${p.options.length > 1 ? ", " + p.options[o].name : ""}, ${size}. Your basket has ${n} item${n === 1 ? "" : "s"}.`);
}
const outside = () => [document.querySelector("header"), main, document.querySelector("footer"), document.querySelector(".promo"), document.querySelector(".skip"), $("thanks")];
function openBag(){ $("drawer").hidden = false; $("scrim").hidden = false; outside().forEach(el => el && (el.inert = true)); $("closeBag").focus(); }
function closeBag(){ $("drawer").hidden = true; $("scrim").hidden = true; outside().forEach(el => el && (el.inert = false)); $("bagBtn").focus(); }
$("menuBtn").addEventListener("click", () => { const open = $("mainNav").classList.toggle("open"); $("menuBtn").setAttribute("aria-expanded", open); });
$("bagBtn").addEventListener("click", openBag);
$("closeBag").addEventListener("click", closeBag);
$("scrim").addEventListener("click", closeBag);
document.addEventListener("keydown", e => { if (e.key === "Escape" && !$("drawer").hidden) closeBag(); });
$("items").addEventListener("click", e => {
  const it = e.target.closest(".it"); if (!it) return;
  const k = +it.dataset.k, d = e.target.closest("[data-d]");
  if (d) basket[k].qty = Math.max(0, Math.min(20, basket[k].qty + +d.dataset.d));
  if (e.target.closest(".rm")) basket[k].qty = 0;
  basket = basket.filter(b => b.qty > 0); renderBag();
});
document.addEventListener("click", e => { if (e.target.closest(".viewbag")) { e.preventDefault(); openBag(); } });
$("checkout").addEventListener("click", async () => {
  const msg = $("coMsg"), btn = $("checkout");
  btn.disabled = true; msg.textContent = "Taking you to secure payment…";
  try {
    const r = await fetch("/.netlify/functions/checkout", { method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ items: basket.map(b => ({ id: b.id, option: b.o, size: b.size, qty: b.qty })) }) });
    let d = null; try { d = await r.json(); } catch (e) {}
    if (r.ok && d && d.url) { location.href = d.url; return; }
    msg.textContent = d && d.error ? d.error + ". Please check your basket." : "Checkout isn't working right now. Please try again in a minute.";
  } catch (err) {
    msg.textContent = "Couldn't reach checkout. Please check your connection and try again.";
  }
  btn.disabled = false;
});
renderBag();

/* ---------- Product cards (shop, category and home pages) ---------- */
const productUrl = (p, o) => {
  if (!p.baseId) p = itemFor(p.id, o ? Math.max(0, p.options.indexOf(o)) : 0) || p;
  return `/products/${p.id}${o && p.options.length > 1 && p.options.includes(o) ? "?colour=" + slug(o.name) : ""}`;
};
const state = {};   // per product id: {o, s, v, added}
const st = p => state[p.id] || (state[p.id] = { o: 0, s: -1, v: 0, added: false });
function card(p, opts = {}){
  const S = st(p), o = p.options[S.o], one = p.sizes.length === 1, url = productUrl(p, o);
  const chosenSize = one ? p.sizes[0] : p.sizes[S.s];
  let action;
  if (p.soldOut || (one && isOut(p, o, p.sizes[0]))) action = `<button type="button" class="btn" disabled>Out of stock</button>`;
  else if (chosenSize && isOut(p, o, chosenSize)) action = `<button type="button" class="btn" disabled>Sold out in this size</button>`;
  else action = `<button type="button" class="btn add" aria-label="Add ${esc(p.name)} to basket">Add to basket</button>`;
  const feature = p.feature && opts.feature !== false;
  return `<article class="card${feature ? " feature" : ""}" data-id="${esc(p.id)}">
    <div class="pic"><a href="${url}" tabindex="-1" aria-hidden="true"><img src="${IMG(esc((o.photos || [])[S.v] || o.photo))}" alt="" loading="lazy"></a>
      ${o.photos && o.photos.length > 1 ? `<div class="thumbs">${o.photos.map((ph, n) => `<button type="button" class="th" data-v="${n}" aria-pressed="${n === S.v}" aria-label="Photo ${n + 1} of ${o.photos.length}"><img src="${IMG(esc(ph))}" alt=""></button>`).join("")}</div>` : ""}
      ${p.tag ? `<span class="tag">${esc(p.tag)}</span>` : ""}</div>
    <div class="body">
      <h3><a href="${url}">${esc(p.name)}</a></h3>
      ${p.listEach ? "" : `<p>${esc(p.text)}</p>`}
      ${p.options.length > 1 ? `<span class="lbl">Colour: <span class="chosen">${esc(o.name)}</span></span>
        <div class="swatches" role="group" aria-label="Colour">${p.options.map((x, j) => `<button type="button" class="sw" style="--c1:${esc(x.c1)};${x.c2 ? `--c2:${esc(x.c2)}` : ""}" aria-pressed="${j === S.o}" aria-label="${esc(x.name)}" title="${esc(x.name)}" data-j="${j}"></button>`).join("")}</div>` : ""}
      <span class="lbl">${one ? "Size" : "Choose a size"}</span>
      ${one ? `<div class="sizes"><span>${esc(p.sizes[0])}</span></div>`
            : `<div class="chips" role="group" aria-label="Size">${p.sizes.map((x, k) => `<button type="button" class="sz" data-k="${k}" aria-pressed="${k === S.s}"${isOut(p, o, x) ? ` data-out="1" aria-label="${esc(x)}, sold out"` : ""}>${esc(x)}</button>`).join("")}</div>`}
      <div class="row"><span class="price">${money(p.price)}</span>${action}</div>
      <a class="more" href="${url}">See all photos and details<span class="sr"> for ${esc(p.name)}</span></a>
      <div class="added">${S.added ? `Added to your basket. <a href="#" class="viewbag">View basket</a>` : ""}</div>
    </div>
  </article>`;
}
function cardGrid(el, list, opts = {}){
  const draw = () => { el.innerHTML = list().map(p => card(p, opts)).join("") || `<p class="empty">Nothing here right now. <a href="/shop">See all products</a>.</p>`; };
  el.addEventListener("click", e => {
    const c = e.target.closest(".card"); if (!c) return;
    const p = itemById(c.dataset.id), S = st(p);
    const refocus = sel => el.querySelector(`.card[data-id="${p.id}"] ${sel}`)?.focus();
    const th = e.target.closest(".th"), sw = e.target.closest(".sw"), sz = e.target.closest(".sz"), add = e.target.closest(".add");
    if (th) { S.v = +th.dataset.v; draw(); refocus(`.th[data-v="${th.dataset.v}"]`); }
    else if (sw) { S.o = +sw.dataset.j; S.v = 0; S.added = false; draw(); refocus(`.sw[data-j="${sw.dataset.j}"]`); }
    else if (sz) { S.s = +sz.dataset.k; S.added = false; draw(); refocus(`.sz[data-k="${sz.dataset.k}"]`); }
    else if (add) {
      const size = p.sizes.length === 1 ? p.sizes[0] : p.sizes[S.s];
      if (!size) { c.querySelector(".added").textContent = "Please choose a size first"; say("Please choose a size first"); c.querySelector(".sz")?.focus(); return; }
      addToBasket(p, S.o, size); S.added = true; draw(); refocus(".add");
    }
  });
  draw();
  return draw;
}

/* ---------- Load products and stock ---------- */
const stockReq = fetch("/.netlify/functions/stock").then(r => r.ok ? r.json() : { soldOut: [] }).catch(() => ({ soldOut: [] }));
const ready = Promise.all([fetch("/products.json").then(r => r.json()), stockReq]).then(([d, s]) => {
  PRODUCTS = d.products;
  ITEMS = PRODUCTS.flatMap(p => p.listEach
    ? p.options.map((o, j) => ({ ...p, id: p.id + "-" + slug(o.name), baseId: p.id, baseO: j, options: [o], feature: false,
        tag: j === 0 ? p.tag : "", colour: o.name, name: (p.eachName || "{colour} " + p.name).replace("{colour}", o.name) }))
    : [{ ...p, baseId: p.id, baseO: 0 }]);
  soldSet = new Set(Array.isArray(s.soldOut) ? s.soldOut : []);
  renderBag();
  return ITEMS;
});

/* ---------- Finished payment, visit counter ---------- */
if (location.hash === "#thanks") { basket = []; save(); renderBag(); $("thanks").hidden = false; }
try { if (!sessionStorage.getItem("eire-seen")) { sessionStorage.setItem("eire-seen", "1"); navigator.sendBeacon?.("/.netlify/functions/hit", ""); } } catch (e) {}

window.Eire = { esc, money, slug, IMG, CATS, path, ready, byId, itemFor, isOut, addToBasket, openBag, say, card, cardGrid, productUrl,
  get products(){ return PRODUCTS; } };
})();

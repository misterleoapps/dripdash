// Genera precios.json (lo que cuesta cada cosa en Gemas Rojas) a partir de index.html.
// El Worker de Cloudflare lo lee para cobrar en el servidor. Correr: node tools/precios.mjs
import { readFileSync, writeFileSync } from "fs";
const src = readFileSync(new URL("../index.html", import.meta.url), "utf8");
function lit(name) {
  const m = src.match(new RegExp("const " + name + "=([\\[{])"));
  if (!m) throw new Error("no encontré " + name);
  let i = m.index + m[0].length - 1, depth = 0, q = null;
  const start = i;
  for (; i < src.length; i++) {
    const c = src[i];
    if (q) { if (c === "\\") { i++; continue; } if (c === q) q = null; continue; }
    if (c === "'" || c === '"' || c === "`") { q = c; continue; }
    if (c === "[" || c === "{") depth++;
    else if (c === "]" || c === "}") { depth--; if (depth === 0) break; }
  }
  return Function('"use strict";return (' + src.slice(start, i + 1) + ")")();
}
const ITEMS = lit("ITEMS"), CONJ = lit("CONJ"), BANS = lit("BANS"), PICS = lit("PICS"), EXC = lit("EXC"), SUITS = lit("SUITS"), INV = lit("INV"), PACKS = lit("PACKS");
const all = Object.values(ITEMS).flat();
const inSet = new Set(CONJ.flatMap(c => c.items).concat(SUITS.filter(s => s.full).flatMap(s => s.items)));
const out = {
  v: Date.now(),
  items: {},      // prendas sueltas que se compran con gemas
  pieces: {},     // precio de cada pieza de conjunto (para el descuento si ya tienes alguna)
  conj: {},       // conjuntos completos
  bans: {}, pics: {}, exc: {},
  suits: {},      // trajes (para premios de eventos)
  allItems: all.map(i => i.id),
  inv: INV.map(t => ({ n: t.n, r: t.r })),
  packs: PACKS.map(p => p.c),
  protect: { items: [], bans: [], pics: [] }  // cosas que solo se consiguen por el servidor
};
for (const it of all) {
  if (it.p === -8 && it.g > 0) { if (inSet.has(it.id)) out.pieces[it.id] = it.g; else out.items[it.id] = it.g; }
}
for (const c of CONJ) out.conj[c.id] = { items: c.items, price: c.price, soon: !!c.soon };
for (const b of BANS) if (b.g > 0) out.bans[b.id] = b.g;
for (const m of src.matchAll(/BANS\.push\(\{id:'([a-z0-9_]+)'[^;]*?g:(\d+)/g)) out.bans[m[1]] = +m[2];
for (const p of PICS) if (p.g > 0) out.pics[p.id] = p.g;
for (const s of EXC) out.exc[s.id] = s.set;
for (const s of SUITS) out.suits[s.id] = s.items;
// Trajes de la tienda cuyas piezas se agregan aparte (ITEMS[k].push): precio por pieza y candado
const extra = CONJ.flatMap(c => c.items).filter(id => !(id in out.pieces));
for (const id of extra) { const m = src.match(new RegExp("\\{id:'" + id + "',n:'[^']*',g:(\\d+)")); if (!m) throw new Error("sin precio: " + id); out.pieces[id] = +m[1]; }
// Lo que se protege: todo lo que se compra con gemas, lo de invitar amigos y los trajes de eventos
const EV_LOCAL = ["h_santa", "s_sweater"];  // se ganan en el evento de Navidad del juego
for (const it of all) if (it.p === -8 || it.p === -9 || (it.p === -7 && !EV_LOCAL.includes(it.id))) out.protect.items.push(it.id);
out.protect.items.push(...extra);
for (const s of SUITS) if (s.gift) out.protect.items.push(...s.items);   // trajes de regalo: solo llegan por el buzón del servidor
const invB = INV.flatMap(t => t.r).filter(r => r.t === "ban").map(r => r.id), invP = INV.flatMap(t => t.r).filter(r => r.t === "pic").map(r => r.id);
out.protect.bans = [...new Set(Object.keys(out.bans).concat(Object.keys(out.exc), invB))];
out.protect.pics = [...new Set(Object.keys(out.pics).concat(Object.keys(out.exc), invP))];
// Exclusivos de pre-registro (pre:1): solo llegan por el buzón del servidor
for (const m of src.matchAll(/(BANS|PICS)\.push\(\{id:'([a-z0-9_]+)'[^;]*?(?:pre|ex):1/g)) (m[1] === "BANS" ? out.protect.bans : out.protect.pics).push(m[2]);
// ---------- 🪙 Monedas (también las cobra y las da el servidor) ----------
const MPOOL = lit("MPOOL"), SEASONS = lit("SEASONS"), BUNDLES = lit("BUNDLES"), EV_LOGIN = lit("EV_LOGIN"), EV_TRACK = lit("EV_TRACK");
const coinItems = {}, coinPics = {};
for (const it of all) if (it.p > 0) coinItems[it.id] = it.p; else if (it.o > 0) coinItems[it.id] = it.o;   // o = ropa premium que también se compra con monedas
for (const p of PICS) if (p.p > 0) coinPics[p.id] = p.p;
// Mismo orden que SHOP_POOL() del juego (para saber cuál es la prenda destacada del día)
const shop = ["shirt", "pants", "shoes", "hat"].flatMap(k => ITEMS[k].filter(i => i.p > 0).map(i => ["item", i.id, i.p]))
  .concat(PICS.filter(p => p.p > 0).map(p => ["pic", p.id, p.p]));
// Monedas del pase por nivel (igual que trackOf del juego)
function passCoins(si, t) {
  const o = {}, FL = [1, 3, 5, 8, 13, 15, 18, 23, 25, 28, 30], FC = [100, 100, 150, 150, 200, 200, 250, 250, 300, 300, 500];
  if (t === "f") FL.forEach((l, i) => o[l] = FC[i]); else for (let l = 1; l <= 30; l++) o[l] = 150 + l * 10;
  for (const l in SEASONS[si][t === "f" ? "free" : "elite"]) delete o[l];   // ese nivel da un objeto, no monedas
  return o;
}
out.coin = {
  items: coinItems, pics: coinPics, shop,
  bundles: BUNDLES.map(b => b.items),
  mpool: MPOOL.map(m => ({ c: m.c, n: m.x.length })),
  pass: { T1: { f: passCoins(0, "f"), e: passCoins(0, "e") }, T2: { f: passCoins(1, "f"), e: passCoins(1, "e") } },
  ev: { id: "nav26", login: EV_LOGIN.map(d => d.c || 0), track: EV_TRACK.map(([n, r]) => r.t === "coins" ? r.v : 0) }
};
if (/const CARDS=\{/.test(src)) out.cards = lit("CARDS");   // 🪪 tarjetas (cambio de nombre)
writeFileSync(new URL("../precios.json", import.meta.url), JSON.stringify(out));
console.log("precios.json:", Object.keys(out.items).length, "prendas,", Object.keys(out.conj).length, "conjuntos,", Object.keys(out.bans).length, "banners,", Object.keys(out.pics).length, "imágenes,", Object.keys(out.exc).length, "sets");

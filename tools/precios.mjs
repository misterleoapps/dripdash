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
// Lo que se protege: todo lo que se compra con gemas, lo de invitar amigos y los trajes de eventos
const EV_LOCAL = ["h_santa", "s_sweater"];  // se ganan en el evento de Navidad del juego
for (const it of all) if (it.p === -8 || it.p === -9 || (it.p === -7 && !EV_LOCAL.includes(it.id))) out.protect.items.push(it.id);
const invB = INV.flatMap(t => t.r).filter(r => r.t === "ban").map(r => r.id), invP = INV.flatMap(t => t.r).filter(r => r.t === "pic").map(r => r.id);
out.protect.bans = [...new Set(Object.keys(out.bans).concat(Object.keys(out.exc), invB))];
out.protect.pics = [...new Set(Object.keys(out.pics).concat(Object.keys(out.exc), invP))];
// Exclusivos de pre-registro (pre:1): solo llegan por el buzón del servidor
for (const m of src.matchAll(/(BANS|PICS)\.push\(\{id:'([a-z0-9_]+)'[^;]*?(?:pre|ex):1/g)) (m[1] === "BANS" ? out.protect.bans : out.protect.pics).push(m[2]);
writeFileSync(new URL("../precios.json", import.meta.url), JSON.stringify(out));
console.log("precios.json:", Object.keys(out.items).length, "prendas,", Object.keys(out.conj).length, "conjuntos,", Object.keys(out.bans).length, "banners,", Object.keys(out.pics).length, "imágenes,", Object.keys(out.exc).length, "sets");

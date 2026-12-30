// Prueba del ranking anual del Worker con un Firestore de mentira: node tests/servidor.mjs
import fs from "node:fs";
const src = fs.readFileSync(new URL("../worker/premios-ranking.js", import.meta.url), "utf8").replace("export default {", "const W = {");
const DB = new Map(), enc0 = {}; let now = Date.parse("2026-12-23T12:00:00Z");
class D2 extends Date { constructor(...a) { a.length ? super(...a) : super(now); } static now() { return now; } }
const J = (o, s = 200) => ({ ok: s < 400, status: s, json: async () => o, text: async () => JSON.stringify(o) });
const fetchM = async (u, o = {}) => {
  u = decodeURIComponent(String(u));
  if (u.includes("precios.json")) return J(JSON.parse(fs.readFileSync(new URL("../precios.json", import.meta.url), "utf8")));
  if (u.endsWith(":runQuery")) { const q = JSON.parse(o.body).structuredQuery, k = q.orderBy[0].field.fieldPath.split(".")[1];
    const v = f => Number(f.yr?.mapValue?.fields?.[k]?.integerValue ?? -1);
    return J([...DB].filter(([p, f]) => p.startsWith("wallets/") && v(f) >= 0).sort((a, b) => v(b[1]) - v(a[1])).slice(0, q.limit).map(([p, f]) => ({ document: { name: "x/documents/" + p, fields: { yr: f.yr } } }))); }
  if (u.endsWith(":batchGet")) return J(JSON.parse(o.body).documents.map(d => { const p = d.split("/documents/")[1]; return DB.has(p) ? { found: { name: d, fields: DB.get(p) } } : { missing: d }; }));
  const p = u.split("/documents/")[1].split("?")[0];
  if (o.method === "PATCH") { DB.set(p, { ...(u.includes("updateMask") ? DB.get(p) : {}), ...JSON.parse(o.body).fields }); return J({}); }
  return DB.has(p) ? J({ name: p, updateTime: "t", createTime: p.startsWith("users/") ? "2026-12-20T20:00:00Z" : "2026-12-21T20:00:00Z", fields: DB.get(p) }) : J({}, 404);
};
const X = new Function("fetch", "Date", src.replace(/async function googleToken\(env\) \{/, "async function googleToken(env) { return 't';") + "\nreturn {eco,yearTop,yearNow,enc,rankMem};")(fetchM, D2);
let bad = 0; const ok = (n, c, d) => { console.log((c ? "✅ " : "❌ ") + n + (c ? "" : " " + JSON.stringify(d))); if (!c) bad++; };
const prof = (id, n, x) => DB.set("profiles/" + id, Object.fromEntries(Object.entries({ name: n, pid: id + "1", region: "México", founder: 5, verified: false, cr: false, hide: [], ...x }).map(([k, v]) => [k, X.enc(v)])));
prof("ana", "Ana", { mod: true }); prof("beto", "Beto", { hide: ["founder"] });
DB.set("wallets/ana", { gems: X.enc(777), coins: X.enc(50), items: X.enc(["i:s_fugib"]), claims: X.enc(["m:x"]), elite: X.enc(["T1"]) });
const run = (u, d) => X.eco({}, u, { op: "run", dist: d, got: 3, prize: 0 }, {});
let r = await run("ana", 1000); ok("Suma la primera carrera y cuenta para 2027", r.yr.y === 2027 && r.yr.m === 1000, r.yr);
ok("No toca gemas, ropa ni pase", r.gems === 777 && r.items.includes("i:s_fugib") && r.elite[0] === "T1" && r.coins === 53, r);
now += 60e3; r = await run("ana", 900); ok("Las carreras se van sumando", r.yr.m === 1900, r.yr);
now += 1e3; r = await run("ana", 90000); ok("No acepta metros imposibles", r.yr.m === 1900 + 48, r.yr);
now += 3600e3; r = await X.eco({}, "ana", { op: "wallet" }, {}); ok("Al volver a entrar siguen ahí", r.yr.m === 1948, r.yr);
await run("beto", 5000); let t = await X.yearTop({}, "2027");
ok("El Top anual lleva el mazo solo del moderador", t.list[1].md === true && t.list[0].md === false, t.list);
ok("El Top anual sale en orden y con nombres", t.list.map(x => x.n + x.s).join() === "Beto5000,Ana1948" && t.list[0].f === 0 && t.list[1].f === 5, t.list);
now = Date.parse("2028-01-01T07:59:00Z"); ok("Sigue siendo 2027 hasta medianoche de California", X.yearNow() === 2027);
now = Date.parse("2028-01-01T08:01:00Z"); r = await run("ana", 100); ok("En 2028 empieza otro año y el anterior se conserva", r.yr.y === 2028 && r.yr.m === 100 && DB.get("wallets/ana").yr.mapValue.fields.m2027.integerValue === "1948", r.yr);
DB.set("users/ana", {}); DB.set("pids/123456789", { uid: X.enc("ana"), since: X.enc(1) });
r = await X.eco({}, "ana", { op: "since", pid: "123456789", since: 5 }, {});
ok("La fecha sale del servidor aunque manden otra", r.since === Date.parse("2026-12-20T20:00:00Z") && DB.get("pids/123456789").since.integerValue === String(r.since) && DB.get("pids/123456789").uid.stringValue === "ana", r);
DB.set("wallets/oro", { gems: X.enc(500), coins: X.enc(2100), items: X.enc([]) });
r = await X.eco({}, "oro", { op: "cbuy", k: "item", id: "s_rubi" }, {}); ok("Sudadera Rubí con monedas: cobra 2,000 y no toca las gemas", r.coins === 100 && r.gems === 500 && r.items.includes("i:s_rubi"), r);
{ const m = []; for (const id of ["h_rubi", "s_soln", "p_lunan", "m_comedia", "s_fugi"]) { try { await X.eco({}, "oro", { op: "cbuy", k: "item", id }, {}); m.push("vendida"); } catch (e) { m.push(/Te faltan/.test(e.message) ? "faltan" : /no se vende con monedas/.test(e.message) ? "solo gemas" : e.message); } }
  ok("Sin monedas no se compra y la ropa nueva es solo con gemas", m.join() === "faltan,solo gemas,solo gemas,solo gemas,solo gemas", m); }
r = await X.eco({}, "oro", { op: "buy", k: "item", id: "h_rubi" }, {}); ok("La ropa premium del principio también se compra con gemas", r.gems === 410 && r.coins === 100, r);
let e1 = ""; try { await X.eco({}, "beto", { op: "since", pid: "123456789" }, {}); } catch (e) { e1 = e.message; } ok("Nadie puede tocar la fecha de otro", /no es de tu cuenta/.test(e1), e1);
process.exit(bad ? 1 : 0);

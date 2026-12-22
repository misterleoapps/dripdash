// Prueba el banco de Gemas (worker/premios-ranking.js) con una base de datos inventada. node tests/servidor.mjs
import { readFileSync, writeFileSync, rmSync } from "fs"; import { tmpdir } from "os"; import { join } from "path"; import { pathToFileURL } from "url";
let src = readFileSync(new URL("../worker/premios-ranking.js", import.meta.url), "utf8").replace(/async function googleToken\(/, "async function googleTokenReal(");
src += "\nasync function googleToken() { return 'x'; }\nexport { eco, CREATOR_UID };\n";
const f = join(tmpdir(), "dd-worker-" + process.pid + ".mjs"); writeFileSync(f, src);
const DB = {}; let n = 0;
globalThis.fetch = async (u, o = {}) => {
  u = String(u); const R = (s, j) => ({ ok: s < 400, status: s, json: async () => j, text: async () => JSON.stringify(j) });
  if (u.includes("precios.json")) return R(200, JSON.parse(readFileSync(new URL("../precios.json", import.meta.url), "utf8")));
  const p = u.split("/documents/")[1].split("?")[0];
  if (o.method === "PATCH") { DB[p] = { fields: JSON.parse(o.body).fields, updateTime: "t" + ++n }; return R(200, {}); }
  return DB[p] ? R(200, DB[p]) : R(404, {});
};
let bad = 0; const ok = (t, c, x) => { console.log((c ? "✅ " : "❌ ") + "Servidor: " + t + (c ? "" : "  → " + JSON.stringify(x))); if (!c) bad++; };
const { eco, CREATOR_UID } = await import(pathToFileURL(f)); rmSync(f);
const go = (uid, b) => eco({}, uid, b, {}).catch(e => ({ error: e.message }));
DB["wallets/A"] = { fields: { gems: { integerValue: "250" }, coins: { integerValue: "700" }, items: { arrayValue: { values: [{ stringValue: "i:s_x" }] } }, elite: { arrayValue: { values: [{ stringValue: "T1" }] } } }, updateTime: "t0" };
let r = await go("A", { op: "wallet" }); ok("una cuenta vieja tiene 2 cambios gratis", r.nm.f === 2 && r.nm.c === 0, r);
r = await go("A", { op: "rename", n: "Creador1" }); ok("no deja usar nombres reservados", /reservado/.test(r.error || ""), r);
await go("A", { op: "rename", n: "Uno" }); r = await go("A", { op: "rename", n: "Dos_2" }); ok("los 2 primeros cambios son gratis", r.nm.f === 0 && r.gems === 250, r);
r = await go("A", { op: "rename", n: "Tres" }); ok("el tercero pide tarjeta", /tarjeta/.test(r.error || ""), r);
r = await go("A", { op: "buy", k: "card", id: "nombre" }); ok("la tarjeta cuesta 100 gemas", r.gems === 150 && r.nm.c === 1, r);
r = await go("A", { op: "rename", n: "Tres" }); ok("la tarjeta se gasta al cambiar el nombre", r.nm.c === 0 && r.gems === 150, r);
ok("no se pierde nada de la cuenta", r.coins === 700 && r.items.includes("i:s_x") && r.elite.includes("T1"), r);
await go("A", { op: "buy", k: "card", id: "nombre" }); r = await go("A", { op: "buy", k: "card", id: "nombre" }); ok("sin gemas suficientes no vende", /Te faltan/.test(r.error || ""), r);
r = await go(CREATOR_UID, { op: "rename", n: "DripDash" }); ok("el Creador cambia sin límite", r.ok === true, r);
process.exit(bad ? 1 : 0);

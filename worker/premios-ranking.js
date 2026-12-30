// Drip Dash · Servidor (Cloudflare Worker, gratis)
// 1) Premios semanales del ranking (cada lunes, automático)
// 3) 🏆 Ranking ya calculado (ruta /rank): arma el Top 200 de la semana como máximo cada 5 min
//    y lo guarda en rankTop/{semana}. Cada jugador lee 1 documento en vez de 200.
// 4) 📅 Ranking anual (ruta /rank con "Y2027"): suma los metros de cada carrera y arma el Top 100 del año
// 2) 💎 Banco de Gemas Rojas (ruta /eco): el saldo de gemas y todo lo que se compra con gemas
//    vive en wallets/{uid} y SOLO este servidor lo puede cambiar. Nadie puede darse gemas falsas.
//
// ---- Premios semanales del ranking ----
// Cada lunes entrega al buzón del Top 1, 2 y 3 del ranking GLOBAL de la semana que terminó:
//   🥇 #1 → Banner "Campeón" por 7 días + 20 Gemas Rojas
//   🥈 #2 → Banner "Subcampeón" por 7 días + 15 Gemas Rojas
//   🥉 #3 → Banner "Podio de Bronce" por 7 días + 10 Gemas Rojas
// La cuenta del Creador no participa en los premios.
// Nunca entrega dos veces el mismo premio: cada mensaje se llama "rank_<semana>".
//
// Variable que hay que poner en Cloudflare (Settings → Variables and Secrets):
//   FIREBASE_SA → (Secret) todo el texto del archivo .json de la cuenta de servicio de Firebase
// Disparador (Settings → Triggers → Cron Triggers):  0 10 * * MON   (lunes 10:00 UTC = 2:00 am California)

const FIREBASE_PROJECT = "drip-dash-c0d28";
const CREATOR_UID = "2lRS8iVYUUeUSFwHvZ0T4bisaYn2";
const ALLOWED_ORIGINS = ["https://misterleoapps.github.io"];
const PRIZE_DAYS = 7;
const PRIZES = [
  { ban: "campeon", gems: 20, medal: "🥇", name: "Campeón" },
  { ban: "plata", gems: 15, medal: "🥈", name: "Subcampeón" },
  { ban: "bronce", gems: 10, medal: "🥉", name: "Podio de Bronce" }
];
const FS = `https://firestore.googleapis.com/v1/projects/${FIREBASE_PROJECT}/databases/(default)/documents`;

export default {
  // Se ejecuta solo cada lunes
  async scheduled(event, env, ctx) {
    ctx.waitUntil(deliver(env, lastWeekId(), false).then(r => console.log(JSON.stringify(r))));
  },

  // Panel del Creador: ver ganadores o mandarse un premio de prueba
  async fetch(req, env) {
    const origin = req.headers.get("Origin") || "";
    const cors = {
      "Access-Control-Allow-Origin": ALLOWED_ORIGINS.includes(origin) ? origin : ALLOWED_ORIGINS[0],
      "Access-Control-Allow-Headers": "Authorization, Content-Type",
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      "Vary": "Origin"
    };
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
    const json = (obj, status = 200) => new Response(JSON.stringify(obj), { status, headers: { ...cors, "Content-Type": "application/json" } });
    try {
      const auth = req.headers.get("Authorization") || "";
      const user = await verifyFirebaseToken(auth.startsWith("Bearer ") ? auth.slice(7) : "");
      if (!user) return json({ error: "sin sesión (cierra sesión y vuelve a entrar)" }, 401);
      if (!env.FIREBASE_SA) return json({ error: "falta FIREBASE_SA" }, 500);
      if (new URL(req.url).pathname === "/rank") {
        let body = {}; try { body = await req.json(); } catch (e) {}
        const w = String(body.w || "");
        if (/^Y\d{4}$/.test(w)) { if (w !== "Y" + yearNow()) return json({ error: "año inválido" }, 400); return json(await yearTop(env, w.slice(1))); }
        if (!/^\d{4}-\d{1,2}-\d{1,2}$/.test(w)) return json({ error: "semana inválida" }, 400);
        return json(await rankTop(env, w));
      }
      if (new URL(req.url).pathname === "/eco") {
        if (req.method !== "POST") return json({ error: "usa POST" }, 405);
        let body = {}; try { body = await req.json(); } catch (e) {}
        try { return json(await eco(env, user.sub, body, user)); }
        catch (e) { return json({ error: String(e.message || e) }, e instanceof UErr ? 400 : 500); }
      }
      // Creador o admin (documento admins/{uid} en Firestore)
      if (user.sub !== CREATOR_UID && !(await isAdmin(env, user.sub)))
        return json({ error: "esta cuenta no es Creador (UID " + user.sub.slice(0, 6) + "…)" }, 403);
      const url = new URL(req.url), mode = url.searchParams.get("mode") || "ver";
      if (mode === "ver") {          // ganadores de esta semana (sin entregar nada)
        const week = url.searchParams.get("week") || thisWeekId();
        return json(await deliver(env, week, true));
      }
      if (mode === "prueba") {       // te manda a ti un premio de #1 de prueba
        const tok = await googleToken(env);
        const exp = Date.now() + PRIZE_DAYS * 864e5;
        await createDoc(tok, `mail/${user.sub}/items`, "test_" + Date.now(), prizeMail(0, "prueba", 0, exp));
        return json({ ok: true });
      }
      if (mode === "entregar") {     // entrega manual de la semana pasada (por si el lunes falló)
        return json(await deliver(env, lastWeekId(), false));
      }
      return json({ error: "modo inválido" }, 400);
    } catch (e) {
      return json({ error: String(e.message || e) }, 500);
    }
  }
};

// ---------- Semanas (igual que el juego: empieza el lunes, id "AAAA-M-D") ----------
function mondayOf(d) {
  const x = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  x.setUTCDate(x.getUTCDate() - (x.getUTCDay() + 6) % 7);
  return x;
}
const idOf = x => x.getUTCFullYear() + "-" + (x.getUTCMonth() + 1) + "-" + x.getUTCDate();
// Hora de California (para que "esta semana" coincida con la de los jugadores de allá)
const caNow = () => new Date(Date.now() - 8 * 3600e3);
function thisWeekId() { return idOf(mondayOf(caNow())); }
function lastWeekId() { const m = mondayOf(caNow()); m.setUTCDate(m.getUTCDate() - 7); return idOf(m); }

// ---------- Entregar premios ----------
async function deliver(env, week, dry) {
  const tok = await googleToken(env);
  const rows = await runQuery(tok, `leaderboard/${week}`, {
    from: [{ collectionId: "scores" }],
    orderBy: [{ field: { fieldPath: "score" }, direction: "DESCENDING" }],
    limit: 30
  });
  const list = rows.filter(r => r.document).map(r => {
    const f = r.document.fields || {}, uid = r.document.name.split("/").pop();
    return {
      uid, score: Number(val(f.score) || 0), name: String(val(f.name) || "Jugador"),
      cr: !!val(f.cr), at: Date.parse(val(f.updatedAt) || "") || 0
    };
  }).filter(p => p.uid !== CREATOR_UID && !p.cr && p.score > 0)
    // empate: gana quien llegó primero a ese puntaje
    .sort((a, b) => b.score - a.score || a.at - b.at);
  const top = list.slice(0, 3);
  const out = { week, dry, winners: top.map((p, i) => ({ pos: i + 1, name: p.name, score: p.score })), sent: 0, already: 0 };
  if (dry) return out;
  const exp = Date.now() + PRIZE_DAYS * 864e5;
  for (let i = 0; i < top.length; i++) {
    const ok = await createDoc(tok, `mail/${top[i].uid}/items`, "rank_" + week, prizeMail(i, week, top[i].score, exp));
    ok ? out.sent++ : out.already++;
  }
  // historial (solo el servidor lo puede leer)
  await createDoc(tok, "rankPrizes", week, {
    week: { stringValue: week }, createdAt: { timestampValue: new Date().toISOString() },
    winners: { arrayValue: { values: top.map((p, i) => ({ mapValue: { fields: {
      pos: { integerValue: String(i + 1) }, uid: { stringValue: p.uid }, name: { stringValue: p.name }, score: { integerValue: String(p.score) } } } })) } }
  });
  return out;
}

// ---------- 🏆 Ranking ya calculado ----------
const RANK_MAX_AGE = 5 * 60e3, RANK_SIZE = 200;
const rankMem = {};                                  // copia en memoria del Worker (gratis)
async function rankTop(env, week) {
  const m = rankMem[week];
  if (m && Date.now() - m.at < RANK_MAX_AGE) return m;
  const tok = await googleToken(env);
  const raw = await readDoc(tok, `rankTop/${week}`);
  if (raw) {
    const d = fieldsOf(raw);
    if (Date.now() - (Number(d.at) || 0) < RANK_MAX_AGE) { rankMem[week] = { at: Number(d.at), list: d.list || [] }; return rankMem[week]; }
  }
  const rows = await runQuery(tok, `leaderboard/${week}`, {
    from: [{ collectionId: "scores" }],
    orderBy: [{ field: { fieldPath: "score" }, direction: "DESCENDING" }],
    limit: RANK_SIZE
  });
  const list = rows.filter(r => r.document).map(r => {
    const f = r.document.fields || {};
    return { id: r.document.name.split("/").pop(), n: String(val(f.name) || "Jugador").slice(0, 20), s: Number(val(f.score) || 0),
      f: Number(val(f.f) || 0), reg: String(val(f.reg) || ""), u: String(val(f.pid) || ""), cr: !!val(f.cr), v: !!val(f.v), md: !!val(f.md) };
  });
  const at = Date.now();
  const r = await fetch(`${FS}/rankTop/${week}`, {
    method: "PATCH", headers: { Authorization: "Bearer " + tok, "Content-Type": "application/json" },
    body: JSON.stringify({ fields: { at: enc(at), list: enc(list) } })
  });
  if (!r.ok) console.log("rankTop guardar " + r.status);
  rankMem[week] = { at, list };
  return rankMem[week];
}

// ---------- 📅 Ranking anual: metros sumados de todas las carreras ----------
// Los metros viven en wallets/{uid}.yr = { m2027: total, t: hora de la última carrera }. Solo este servidor los suma.
// El primer año (2027) empieza a contar desde que se publicó esto, en diciembre de 2026.
const YEAR_MAX_AGE = 15 * 60e3, YEAR_SIZE = 100, MAX_MPS = 18;      // 18 m/s = velocidad máxima del juego
const yearNow = () => Math.max(2027, caNow().getUTCFullYear());
function addMeters(w, dist) {
  const now = Date.now(), k = "m" + yearNow(), y = w.yr;
  // No se pueden sumar más metros de los que caben en el tiempo que pasó desde la carrera anterior
  const top = y.t ? Math.floor((now - y.t) / 1000 * MAX_MPS) + 30 : 10000;
  const add = Math.max(0, Math.min(dist, top));
  y[k] = Math.max(0, Math.floor(Number(y[k]) || 0)) + add; y.t = now;
}
async function yearTop(env, year) {
  const id = "Y" + year, m = rankMem[id];
  if (m && Date.now() - m.at < YEAR_MAX_AGE) return m;
  const tok = await googleToken(env), raw = await readDoc(tok, `rankTop/${id}`);
  if (raw) {
    const d = fieldsOf(raw);
    if (Date.now() - (Number(d.at) || 0) < YEAR_MAX_AGE) { rankMem[id] = { at: Number(d.at), list: d.list || [] }; return rankMem[id]; }
  }
  const rows = (await runQuery(tok, "", { from: [{ collectionId: "wallets" }], select: { fields: [{ fieldPath: "yr" }] },
    orderBy: [{ field: { fieldPath: "yr.m" + year }, direction: "DESCENDING" }], limit: YEAR_SIZE })).filter(r => r.document)
    .map(r => ({ id: r.document.name.split("/").pop(), s: Math.floor(Number((fieldsOf(r.document).yr || {})["m" + year]) || 0) })).filter(r => r.s > 0);
  // nombre, país e insignias salen del perfil público (revisado por las reglas)
  const DB = FS.replace("https://firestore.googleapis.com/v1/", ""), P = {};
  if (rows.length) {
    const g = await fetch(`${FS}:batchGet`, { method: "POST", headers: { Authorization: "Bearer " + tok, "Content-Type": "application/json" },
      body: JSON.stringify({ documents: rows.map(r => `${DB}/profiles/${r.id}`), mask: { fieldPaths: ["name", "region", "pid", "founder", "verified", "mod", "cr", "hide"] } }) });
    if (!g.ok) throw new Error("perfiles " + g.status);
    for (const x of await g.json()) if (x.found) P[x.found.name.split("/").pop()] = fieldsOf(x.found);
  }
  const list = rows.filter(r => P[r.id]).map(r => { const p = P[r.id], hd = Array.isArray(p.hide) ? p.hide : [];
    return { id: r.id, n: String(p.name || "Jugador").slice(0, 20), s: r.s, f: hd.includes("founder") || (hd.includes("tester") && p.founder <= 12) ? 0 : Number(p.founder) || 0, reg: String(p.region || ""), u: String(p.pid || ""), cr: !!p.cr, v: !!p.verified, md: !!p.mod }; });
  const at = Date.now();
  const r = await fetch(`${FS}/rankTop/${id}`, { method: "PATCH", headers: { Authorization: "Bearer " + tok, "Content-Type": "application/json" }, body: JSON.stringify({ fields: { at: enc(at), list: enc(list) } }) });
  if (!r.ok) console.log("rankTop anual " + r.status);
  return rankMem[id] = { at, list };
}

function prizeMail(i, week, score, exp) {
  const P = PRIZES[i];
  const s = v => ({ stringValue: String(v) });
  const reward = fields => ({ mapValue: { fields } });
  return {
    from: s("Equipo Drip Dash"),
    title: s(`${P.medal} ¡Quedaste #${i + 1} del ranking semanal!`),
    body: s(`Terminaste la semana en el puesto #${i + 1} del ranking Global` + (score ? ` con ${score} m` : "") +
      `. Aquí tienes tu premio: el banner ${P.name} (dura ${PRIZE_DAYS} días desde hoy) y ${P.gems} Gemas Rojas. ¡Defiende tu lugar esta semana!`),
    rewards: { arrayValue: { values: [
      reward({ t: s("tban"), id: s(P.ban), k: s(exp), lbl: s(`🏆 Banner ${P.name} · ${PRIZE_DAYS} días`) }),
      reward({ t: s("gems"), v: { integerValue: String(P.gems) } })
    ] } },
    rank: s(week),
    createdAt: { timestampValue: new Date().toISOString() },
    by: s("servidor")
  };
}

// ---------- Firestore (REST) ----------
async function isAdmin(env, uid) {
  const tok = await googleToken(env);
  const r = await fetch(`${FS}/admins/${encodeURIComponent(uid)}`, { headers: { Authorization: "Bearer " + tok } });
  return r.ok;
}
function val(v) {
  if (!v) return null;
  if ("stringValue" in v) return v.stringValue;
  if ("integerValue" in v) return Number(v.integerValue);
  if ("doubleValue" in v) return v.doubleValue;
  if ("booleanValue" in v) return v.booleanValue;
  if ("timestampValue" in v) return v.timestampValue;
  return null;
}
async function runQuery(tok, parent, structuredQuery) {
  const r = await fetch(parent ? `${FS}/${parent}:runQuery` : `${FS}:runQuery`, {
    method: "POST", headers: { Authorization: "Bearer " + tok, "Content-Type": "application/json" },
    body: JSON.stringify({ structuredQuery })
  });
  if (!r.ok) throw new Error("ranking " + r.status);
  return r.json();
}
// Crea el documento solo si no existe (devuelve false si ya estaba)
async function createDoc(tok, collectionPath, id, fields) {
  const r = await fetch(`${FS}/${collectionPath}?documentId=${encodeURIComponent(id)}`, {
    method: "POST", headers: { Authorization: "Bearer " + tok, "Content-Type": "application/json" },
    body: JSON.stringify({ fields })
  });
  if (r.status === 409) return false;
  if (!r.ok) throw new Error("buzón " + r.status);
  return true;
}

// ---------- Llave de Google con la cuenta de servicio ----------
let gTok = null, gTokExp = 0;
async function googleToken(env) {
  if (gTok && Date.now() < gTokExp - 60e3) return gTok;
  const sa = JSON.parse(env.FIREBASE_SA);
  const now = Math.floor(Date.now() / 1000);
  const enc = o => b64url(new TextEncoder().encode(JSON.stringify(o)));
  const unsigned = enc({ alg: "RS256", typ: "JWT" }) + "." + enc({
    iss: sa.client_email, scope: "https://www.googleapis.com/auth/datastore",
    aud: "https://oauth2.googleapis.com/token", iat: now, exp: now + 3600
  });
  const pem = sa.private_key.replace(/-----[^-]+-----/g, "").replace(/\s+/g, "");
  const key = await crypto.subtle.importKey("pkcs8", b64ToBytes(pem), { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["sign"]);
  const sig = new Uint8Array(await crypto.subtle.sign("RSASSA-PKCS1-v1_5", key, new TextEncoder().encode(unsigned)));
  const r = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: "grant_type=" + encodeURIComponent("urn:ietf:params:oauth:grant-type:jwt-bearer") + "&assertion=" + unsigned + "." + b64url(sig)
  });
  const j = await r.json();
  if (!j.access_token) throw new Error("llave de Google: " + (j.error || r.status));
  gTok = j.access_token; gTokExp = Date.now() + (j.expires_in || 3600) * 1000;
  return gTok;
}
function b64url(bytes) { let s = ""; for (const b of bytes) s += String.fromCharCode(b); return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); }
function b64ToBytes(s) { const bin = atob(s), out = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i); return out; }

// ---------- Verificar sesión de Google (Firebase) ----------
let jwksCache = null, jwksAt = 0;
async function getJwks() {
  if (jwksCache && Date.now() - jwksAt < 3600e3) return jwksCache;
  const r = await fetch("https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com");
  jwksCache = await r.json(); jwksAt = Date.now();
  return jwksCache;
}
function b64urlToBytes(s) {
  s = s.replace(/-/g, "+").replace(/_/g, "/"); while (s.length % 4) s += "=";
  return b64ToBytes(s);
}
async function verifyFirebaseToken(tok) {
  const parts = (tok || "").split(".");
  if (parts.length !== 3) return null;
  const header = JSON.parse(new TextDecoder().decode(b64urlToBytes(parts[0])));
  const payload = JSON.parse(new TextDecoder().decode(b64urlToBytes(parts[1])));
  if (header.alg !== "RS256") return null;
  const now = Math.floor(Date.now() / 1000);
  if (payload.aud !== FIREBASE_PROJECT) return null;
  if (payload.iss !== "https://securetoken.google.com/" + FIREBASE_PROJECT) return null;
  if (!payload.sub || payload.exp < now || payload.iat > now + 300) return null;
  const jwks = await getJwks();
  const jwk = (jwks.keys || []).find(k => k.kid === header.kid);
  if (!jwk) return null;
  const key = await crypto.subtle.importKey("jwk", jwk, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]);
  const ok = await crypto.subtle.verify("RSASSA-PKCS1-v1_5", key, b64urlToBytes(parts[2]), new TextEncoder().encode(parts[0] + "." + parts[1]));
  return ok ? payload : null;
}


// =====================================================================
// 💎 BANCO DE GEMAS ROJAS
// wallets/{uid} = { gems, items: ["i:prenda","b:banner","p:imagen"], claims: ["m:id","b:id","inv:0"], wheel: {evento:[casillas]} }
// Los precios salen de precios.json (en tu GitHub). Cada compra se cobra aquí, nunca en el celular.
// =====================================================================
const CATALOG_URL = "https://misterleoapps.github.io/dripdash/precios.json";
const CREATOR_START = 20000;            // gemas con las que arranca la cuenta del Creador
const FREE_NAMES = 2;                   // 🪪 cambios de nombre gratis por cuenta
const START_COINS = 300, CREATOR_COINS = 100000;   // 🪙 monedas iniciales (cuentas nuevas / Creador)
const DAILY_RUN_COINS = 1500;           // 🪙 máximo de monedas de carreras por día (UTC)
const WHEEL = [
  { k: "grand", w: 6 },
  { k: "coins", n: 500, w: 22 }, { k: "coins", n: 1000, w: 20 }, { k: "coins", n: 2000, w: 16 }, { k: "coins", n: 3000, w: 12 },
  { k: "coins", n: 5000, w: 8 }, { k: "gems", n: 10, w: 10 }, { k: "gems", n: 25, w: 5 }
];
class UErr extends Error {}
const fail = m => { throw new UErr(m); };
let cat = null, catAt = 0;
async function catalog() {
  if (cat && Date.now() - catAt < 120e3) return cat;
  const r = await fetch(CATALOG_URL + "?t=" + Math.floor(Date.now() / 120e3));
  if (!r.ok) { if (cat) return cat; throw new Error("catálogo " + r.status); }
  cat = await r.json(); catAt = Date.now(); return cat;
}
function dec(v) {
  if (!v) return null;
  if ("arrayValue" in v) return (v.arrayValue.values || []).map(dec);
  if ("mapValue" in v) { const o = {}; for (const [k, x] of Object.entries(v.mapValue.fields || {})) o[k] = dec(x); return o; }
  if ("nullValue" in v) return null;
  return val(v);
}
function enc(x) {
  if (x === null || x === undefined) return { nullValue: null };
  if (Array.isArray(x)) return { arrayValue: { values: x.map(enc) } };
  if (typeof x === "number") return Number.isInteger(x) ? { integerValue: String(x) } : { doubleValue: x };
  if (typeof x === "boolean") return { booleanValue: x };
  if (typeof x === "object") { const f = {}; for (const [k, v] of Object.entries(x)) f[k] = enc(v); return { mapValue: { fields: f } }; }
  return { stringValue: String(x) };
}
const fieldsOf = d => { const o = {}; for (const [k, v] of Object.entries(d.fields || {})) o[k] = dec(v); return o; };
async function readDoc(tok, path) {
  const r = await fetch(`${FS}/${path}`, { headers: { Authorization: "Bearer " + tok } });
  if (r.status === 404) return null;
  if (!r.ok) throw new Error("leer " + r.status);
  return r.json();
}
// Lee la billetera, aplica el cambio y la guarda SOLO si nadie la cambió mientras tanto (si no, reintenta)
async function walletTx(env, uid, mutate) {
  const tok = await googleToken(env);
  for (let n = 0; n < 6; n++) {
    const raw = await readDoc(tok, `wallets/${uid}`);
    const w = raw ? fieldsOf(raw) : { gems: uid === CREATOR_UID ? CREATOR_START : 0 };
    w.gems = Math.max(0, Math.floor(Number(w.gems) || 0)); w.items = w.items || []; w.claims = w.claims || []; w.wheel = w.wheel || {}; w.elite = Array.isArray(w.elite) ? w.elite : [];
    w.coins = Number.isFinite(Number(w.coins)) && w.coins !== null ? Math.max(0, Math.floor(Number(w.coins))) : (uid === CREATOR_UID ? CREATOR_COINS : START_COINS);
    w.cday = w.cday || {}; w.nm = { u: Math.max(0, Math.floor(Number(w.nm && w.nm.u) || 0)), c: Math.max(0, Math.floor(Number(w.nm && w.nm.c) || 0)) };   // 🪪 u = cambios de nombre gratis usados, c = tarjetas
    w.yr = w.yr && typeof w.yr === "object" && !Array.isArray(w.yr) ? w.yr : {};   // 📅 metros por año
    w.board = Number(w.board) >= 1 ? Math.min(5, Math.floor(Number(w.board))) : null;
    const res = (await mutate(w, tok)) || {};
    if (raw && res.noWrite) return { w, res };
    const body = { fields: { gems: enc(w.gems), coins: enc(w.coins), cday: enc(w.cday), board: enc(w.board), items: enc(w.items), claims: enc(w.claims), wheel: enc(w.wheel), elite: enc(w.elite), nm: enc(w.nm), yr: enc(w.yr), updatedAt: { timestampValue: new Date().toISOString() } } };
    if (res.writes) {                              // billetera + otros documentos en UNA sola operación: o se guarda todo o nada
      const DB = FS.replace("https://firestore.googleapis.com/v1/", "");
      const wr = [{ update: { name: `${DB}/wallets/${uid}`, fields: body.fields }, currentDocument: raw ? { updateTime: raw.updateTime } : { exists: false } }]
        .concat(res.writes.map(x => ({ update: { name: `${DB}/${x.path}`, fields: x.fields }, currentDocument: x.updateTime ? { updateTime: x.updateTime } : { exists: false } })));
      const c = await fetch(`${FS}:commit`, { method: "POST", headers: { Authorization: "Bearer " + tok, "Content-Type": "application/json" }, body: JSON.stringify({ writes: wr }) });
      if (c.ok) { delete res.writes; return { w, res }; }
      const ct = await c.text();
      if (/FAILED_PRECONDITION|ALREADY_EXISTS|ABORTED/.test(ct)) { await new Promise(z => setTimeout(z, 80 + Math.random() * 300)); continue; }
      throw new Error("guardar regalo " + c.status);
    }
    const pre = raw ? "currentDocument.updateTime=" + encodeURIComponent(raw.updateTime) : "currentDocument.exists=false";
    const r = await fetch(`${FS}/wallets/${uid}?${pre}`, { method: "PATCH", headers: { Authorization: "Bearer " + tok, "Content-Type": "application/json" }, body: JSON.stringify(body) });
    if (r.ok) return { w, res };
    const t = await r.text();
    if (/FAILED_PRECONDITION|ALREADY_EXISTS/.test(t)) { await new Promise(z => setTimeout(z, 80 + Math.random() * 200)); continue; }
    throw new Error("guardar billetera " + r.status);
  }
  throw new Error("El servidor está ocupado, intenta otra vez");
}
const has = (w, k) => w.items.includes(k);
const addKeys = (w, keys) => { for (const k of keys) if (!has(w, k)) w.items.push(k); };
function pay(w, price) {
  price = Math.floor(Number(price) || 0);
  if (price <= 0) fail("Precio inválido");
  if (w.gems < price) fail(`Te faltan 💎 ${price - w.gems} Gemas Rojas`);
  w.gems -= price;
}
const rwKeys = rewards => (rewards || []).flatMap(r => r && (r.t === "item" ? ["i:" + r.id] : r.t === "ban" ? ["b:" + r.id] : r.t === "pic" ? ["p:" + r.id] : []));
const rwCoins = rewards => (rewards || []).reduce((s, r) => s + (r && r.t === "coins" ? Math.max(0, Math.min(1e6, Math.floor(Number(r.v) || 0))) : 0), 0);
const rwGems = rewards => (rewards || []).reduce((s, r) => s + (r && r.t === "gems" ? Math.max(0, Math.min(1e6, Math.floor(Number(r.v) || 0))) : 0), 0);
// 🎟️ Pase Élite de una temporada (ej. "T1")
const addElite = (w, rewards) => { for (const r of rewards || []) if (r && r.t === "elite" && /^T\d{1,2}$/.test(r.id || "") && !w.elite.includes(r.id)) w.elite.push(r.id); };
function prizeKeys(e, C) {
  if (e.kind === "suit") { const it = C.suits[e.ref]; if (!it) fail("Ese traje no existe"); return it.map(x => "i:" + x); }
  if (e.kind === "item") { if (!C.allItems.includes(e.ref)) fail("Esa prenda no existe"); return ["i:" + e.ref]; }
  if (e.kind === "ban") return ["b:" + e.ref];
  if (e.kind === "pic") return ["p:" + e.ref];
  fail("Premio inválido");
}
async function loadEvent(tok, id) {
  if (!/^[A-Za-z0-9_-]{1,60}$/.test(id || "")) fail("Evento inválido");
  const d = await readDoc(tok, `events/${id}`);
  if (!d) fail("Ese evento ya no existe");
  const e = fieldsOf(d), now = Date.now();
  if (!(Number(e.end) > now)) fail("El evento ya terminó");
  if (Number(e.start) > now + 60e3) fail("El evento todavía no empieza");
  return e;
}
const out = (w, extra) => Object.assign({ ok: true, gems: w.gems, coins: w.coins, board: w.board, items: w.items, wheel: w.wheel, elite: w.elite, nm: { f: Math.max(0, FREE_NAMES - w.nm.u), c: w.nm.c }, yr: { y: yearNow(), m: Math.floor(Number(w.yr["m" + yearNow()]) || 0) }, claims: w.claims.slice(-300) }, extra || {});

async function eco(env, uid, b, user) {
  const op = String(b.op || ""), id = String(b.id || "").slice(0, 80);
  if (op === "tester") return testerSetup(env, uid, user || {});
  if (op === "since") return accSince(env, uid, b);
  if (op === "beta") return betaGift(env, uid, user || {});
  const C = await catalog();
  if (op === "wallet") { const { w } = await walletTx(env, uid, () => ({ noWrite: true })); return out(w); }

  if (op === "buy") {
    const k = String(b.k || "");
    const { w, res } = await walletTx(env, uid, async (w, tok) => {
      if (k === "item") {
        const g = C.items[id]; if (!g) fail("Esa prenda no se vende suelta con Gemas Rojas");
        if (has(w, "i:" + id)) fail("Ya la tienes"); pay(w, g); addKeys(w, ["i:" + id]);
      } else if (k === "conj") {
        const c = C.conj[id]; if (!c || c.soon) fail("Ese conjunto todavía no está a la venta");
        const miss = c.items.filter(x => !has(w, "i:" + x)); if (!miss.length) fail("Ya tienes este conjunto");
        const price = miss.length === c.items.length ? c.price : Math.round(miss.reduce((s, x) => s + (C.pieces[x] || 0), 0) * 0.75 / 10) * 10;
        pay(w, price); addKeys(w, miss.map(x => "i:" + x));
      } else if (k === "ban") {
        const g = C.bans[id]; if (!g) fail("Ese banner no se vende"); if (has(w, "b:" + id)) fail("Ya lo tienes"); pay(w, g); addKeys(w, ["b:" + id]);
      } else if (k === "pic") {
        const g = C.pics[id]; if (!g) fail("Esa imagen no se vende"); if (has(w, "p:" + id)) fail("Ya la tienes"); pay(w, g); addKeys(w, ["p:" + id]);
      } else if (k === "exc") {
        const g = C.exc[id]; if (!g) fail("Ese set no se vende"); if (has(w, "b:" + id) && has(w, "p:" + id)) fail("Ya lo tienes"); pay(w, g); addKeys(w, ["b:" + id, "p:" + id]);
      } else if (k === "card") {                   // 🪪 tarjeta de cambio de nombre
        if (id !== "nombre") fail("Esa tarjeta no existe");
        pay(w, (C.cards && C.cards.nombre) || 100); w.nm.c += 1;
      } else if (k === "ev") {
        const e = await loadEvent(tok, id); if (e.type === "wheel") fail("Esa es una ruleta");
        const keys = prizeKeys(e, C); if (keys.every(x => has(w, x))) fail("Ya lo tienes");
        pay(w, e.price); addKeys(w, keys);
      } else fail("Compra inválida");
    });
    return out(w, res);
  }

  if (op === "rename") {                           // 🪪 cambiar nombre: 2 gratis, después gasta una tarjeta
    const n = String(b.n || "");
    if (!/^[\wÁÉÍÓÚáéíóúÑñ.-]{3,14}$/.test(n)) fail("Ese nombre no es válido");
    if (uid !== CREATOR_UID && /(mister\s*leo|misterleo|creador|drip\s*dash|admin|moderador)/i.test(n)) fail("Ese nombre está reservado. Prueba con otro.");
    const { w } = await walletTx(env, uid, w => {
      if (uid === CREATOR_UID) return { noWrite: true };
      if (w.nm.u < FREE_NAMES) w.nm.u += 1; else if (w.nm.c > 0) w.nm.c -= 1; else fail("Necesitas una tarjeta de cambio de nombre");
    });
    return out(w);
  }

  if (op === "spin") {
    const { w, res } = await walletTx(env, uid, async (w, tok) => {
      const e = await loadEvent(tok, id); if (e.type !== "wheel") fail("Ese evento no es ruleta");
      const won = (w.wheel[id] || []).map(Number);
      if (won.includes(0) || won.length >= WHEEL.length) fail("¡Ya completaste esta ruleta!");
      const keys = prizeKeys(e, C);
      if (uid !== CREATOR_UID && keys.every(x => has(w, x))) fail("Ya tienes el premio mayor");
      pay(w, e.price);
      const left = WHEEL.map((s, i) => i).filter(i => !won.includes(i));
      let r = Math.random() * left.reduce((t, i) => t + WHEEL[i].w, 0), pick = left[left.length - 1];
      for (const i of left) { r -= WHEEL[i].w; if (r < 0) { pick = i; break; } }
      won.push(pick); w.wheel[id] = won;
      const sl = WHEEL[pick]; let coins = 0;
      if (pick === 0) addKeys(w, keys); else if (sl.k === "gems") w.gems += sl.n; else { coins = sl.n; w.coins += coins; }
      return { pick, coins };
    });
    return out(w, res);
  }
  if (op === "wheelReset") {                       // solo el Creador: reiniciar su ruleta de prueba
    if (uid !== CREATOR_UID) fail("Solo el Creador");
    const { w } = await walletTx(env, uid, w => { delete w.wheel[id]; });
    return out(w);
  }

  if (op === "claim") {                            // reclamar un mensaje del buzón
    const box = b.box === "b" ? "b" : "m", key = box + ":" + id;
    if (!/^[A-Za-z0-9_-]{1,80}$/.test(id)) fail("Mensaje inválido");
    const { w, res } = await walletTx(env, uid, async (w, tok) => {
      if (w.claims.includes(key)) return { noWrite: true, already: true };
      const d = await readDoc(tok, box === "b" ? `broadcast/${id}` : `mail/${uid}/items/${id}`);
      if (!d) fail("Ese mensaje ya no existe");
      const m = fieldsOf(d), gems = rwGems(m.rewards);
      // Regalos con límite de tiempo (solo los de "Todos")
      if (box === "b" && Number(m.until) && Date.now() > Number(m.until)) fail("Este regalo ya expiró");
      if (box === "b" && Number(m.maxJoin)) {
        const u = await readDoc(tok, `users/${uid}`), at = u && u.fields && u.fields.setup && u.fields.setup.mapValue.fields.at;
        const born = at && at.timestampValue ? Date.parse(at.timestampValue) : 0;
        if (born && born > Number(m.maxJoin)) fail("Este regalo era solo para los jugadores que ya estaban");
      }
      w.gems += gems; w.coins += rwCoins(m.rewards); addKeys(w, rwKeys(m.rewards)); addElite(w, m.rewards); w.claims.push(key);
      if (w.claims.length > 2000) w.claims = w.claims.slice(-2000);
      return { got: gems };
    });
    return out(w, res);
  }

  if (op === "invite") {                           // premios por invitar amigos
    const i = Math.floor(Number(b.tier)), t = C.inv[i]; if (!t) fail("Premio inválido");
    const key = "inv:" + i;
    const { w, res } = await walletTx(env, uid, async (w, tok) => {
      if (w.claims.includes(key)) return { noWrite: true, already: true };
      const rows = await runQuery(tok, "", { from: [{ collectionId: "referrals" }], where: { compositeFilter: { op: "AND", filters: [
        { fieldFilter: { field: { fieldPath: "by" }, op: "EQUAL", value: { stringValue: uid } } },
        { fieldFilter: { field: { fieldPath: "qualified" }, op: "EQUAL", value: { booleanValue: true } } }] } }, limit: 50 });
      const n = rows.filter(r => r.document).length;
      if (n < t.n) fail(`Te faltan ${t.n - n} amigos invitados`);
      w.gems += rwGems(t.r); w.coins += rwCoins(t.r); addKeys(w, rwKeys(t.r)); w.claims.push(key);
    });
    return out(w, res);
  }

  if (op === "demo") {                             // pagos de prueba: solo el Creador mientras no hay Google Play
    if (uid !== CREATOR_UID) fail("Los pagos con dinero real llegarán con Google Play");
    const c = b.k === "starter" ? 110 : Math.floor(Number(b.c) || 0);
    if (b.k !== "starter" && !C.packs.includes(c)) fail("Paquete inválido");
    const { w } = await walletTx(env, uid, w => { w.gems += c; if (b.k === "starter") w.coins += 1000; });
    return out(w);
  }
  if (op === "giftReq" || op === "giftReqList" || op === "giftReqDo") return giftReqs(env, uid, b, op, C);
  if (/^gift(Make|Use|List|Cancel)$/.test(op)) return giftOps(env, uid, b, op, C);
  const co = await coinOps(env, uid, b, op, id, C);
  if (co) return co;
  fail("Operación inválida");
}

// =====================================================================
// 🪙 MONEDAS (las da y las cobra el servidor; el celular solo las muestra)
// =====================================================================
function seeded(str) { let h = 2166136261; for (const ch of str) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return () => { h = Math.imul(h ^ h >>> 15, 2246822507); h = Math.imul(h ^ h >>> 13, 3266489909); h ^= h >>> 16; return (h >>> 0) / 4294967296; }; }
const utcDay = () => new Date().toISOString().slice(0, 10);
// La fecha del celular (ej. "2026-12-18") solo vale si es hoy/ayer/mañana para el servidor
function okDay(d) {
  const m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(String(d || "")); if (!m) fail("Fecha inválida");
  const t = Date.UTC(+m[1], +m[2] - 1, +m[3]) + 12 * 3600e3;
  if (Math.abs(Date.now() - t) > 40 * 3600e3) fail("La fecha de tu celular no coincide. Revisa la hora y fecha.");
  return +m[1] + "-" + (+m[2]) + "-" + (+m[3]);
}
function payCoins(w, price) {
  price = Math.floor(Number(price) || 0); if (price <= 0) fail("Precio inválido");
  if (w.coins < price) fail(`Te faltan 🪙 ${price - w.coins} monedas`);
  w.coins -= price;
}
function claimOnce(w, key) { if (w.claims.includes(key)) fail("Ya reclamaste este premio"); w.claims.push(key); if (w.claims.length > 2000) w.claims = w.claims.slice(-2000); }
function featuredOf(CC, d) {
  const r = seeded(d + "shop"), cl = CC.shop.filter(x => x[0] === "item" && x[2] >= 200);
  return cl.length ? cl[Math.floor(r() * cl.length)][1] : null;
}
async function coinOps(env, uid, b, op, id, C) {
  const CC = C.coin; if (!CC) return null;
  const done = async fn => { const { w, res } = await walletTx(env, uid, fn); return out(w, res); };

  if (op === "run") {                              // monedas de una carrera
    const dist = Math.max(0, Math.min(100000, Math.floor(Number(b.dist) || 0)));
    const got = Math.max(0, Math.floor(Number(b.got) || 0));
    const prize = [0, 15, 40, 60, 100].includes(Math.floor(Number(b.prize))) ? Math.floor(Number(b.prize)) : 0;
    const want = Math.min(got, Math.floor(dist * 0.85) + 5) + prize;   // no se pueden traer más monedas de las que caben en esa distancia
    return done(w => {
      const d = utcDay(); if (w.cday.d !== d) { w.cday.d = d; w.cday.n = 0; }
      const give = Math.max(0, Math.min(want, DAILY_RUN_COINS - (w.cday.n | 0)));
      w.cday.n = (w.cday.n | 0) + give; w.coins += give; addMeters(w, dist);
      return { given: give, capped: give < want };
    });
  }
  if (op === "mission") {                          // misiones diarias (3 por día, mismo sorteo que el juego)
    const d = okDay(b.d), i = Math.floor(Number(b.i));
    if (!(i >= 0 && i < 3)) fail("Misión inválida");
    const r = seeded(d + "m"), pool = CC.mpool.slice(); let c = 0;
    for (let j = 0; j <= i; j++) { const m = pool.splice(Math.floor(r() * pool.length), 1)[0]; r(); if (j === i) c = m.c; }
    return done(w => { claimOnce(w, "ms:" + d + ":" + i); w.coins += c; return { given: c }; });
  }
  if (op === "pass") {                             // monedas del pase de temporada
    const s = String(b.s || ""), t = b.t === "e" ? "e" : "f", l = Math.floor(Number(b.l));
    const v = CC.pass[s] && CC.pass[s][t] && CC.pass[s][t][l];
    if (!v) fail("Ese nivel no da monedas");
    return done(w => {
      if (t === "e" && uid !== CREATOR_UID && !(w.elite || []).includes(s)) fail("Necesitas el Pase Élite");
      claimOnce(w, "p" + t + ":" + s + ":" + l); w.coins += v; return { given: v };
    });
  }
  if (op === "evlogin") {                          // premio diario del evento (solo los días de monedas)
    const n = Math.floor(Number(b.n)), v = CC.ev.login[n];
    if (!v) fail("Ese día no da monedas");
    return done(w => {
      if (w.cday.lg === utcDay()) fail("Ya reclamaste el premio de hoy");
      claimOnce(w, "lg:" + CC.ev.id + ":" + n); w.cday.lg = utcDay(); w.coins += v; return { given: v };
    });
  }
  if (op === "evtrack") {                          // premio de monedas del camino del evento
    const i = Math.floor(Number(b.i)), v = CC.ev.track[i];
    if (!v) fail("Ese premio no da monedas");
    return done(w => { claimOnce(w, "et:" + CC.ev.id + ":" + i); w.coins += v; return { given: v }; });
  }
  if (op === "cbuy") {                             // comprar con monedas
    const k = String(b.k || "");
    return done(w => {
      if (k === "item" || k === "pic") {
        const base = (k === "item" ? CC.items : CC.pics)[id]; if (!base) fail("Eso no se vende con monedas");
        const key = (k === "item" ? "i:" : "p:") + id; if (has(w, key)) fail("Ya lo tienes");
        let price = base;
        if (b.feat) { const d = okDay(b.d); if (featuredOf(CC, d) !== id) fail("Esa ya no es la prenda destacada"); price = Math.round(base * 0.7 / 10) * 10; }
        payCoins(w, price); addKeys(w, [key]); return { paid: price };
      }
      if (k === "bundle") {
        const set = CC.bundles[Math.floor(Number(b.b))]; if (!set) fail("Ese set no existe");
        const miss = (Array.isArray(b.miss) ? b.miss : set).map(String).filter(x => set.includes(x) && !has(w, "i:" + x));
        if (!miss.length) fail("Ya tienes este set");
        const price = Math.round(miss.reduce((s, x) => s + (CC.items[x] || 0), 0) * 0.7 / 10) * 10;
        payCoins(w, price); addKeys(w, miss.map(x => "i:" + x)); return { paid: price };
      }
      fail("Compra inválida");
    });
  }
  if (op === "board") {                            // mejorar la patineta (máximo nivel 5)
    return done(w => {
      const cur = w.board || Math.max(1, Math.min(5, Math.floor(Number(b.cur) || 1)));
      if (cur >= 5) fail("Tu patineta ya está al máximo");
      payCoins(w, 200 * cur); w.board = cur + 1; return { paid: 200 * cur };
    });
  }
  return null;
}


// =====================================================================
// 🎬 REGALOS DE INFLUENCERS: salen de SUS gemas (se cobran al crear el regalo)
// giftCodes/{CÓDIGO} = { by, name, kind, id, amount, unit, uses, left, exp, at }. Solo el servidor lee y escribe aquí.
// =====================================================================
const GIFT_DAYS = 30, GIFT_MAX_USES = 50, GIFT_PER_DAY = 10;
const cleanCode = c => String(c || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 16);
function giftInfo(b, C) {                          // qué se regala y cuánto cuesta cada uno
  const kind = String(b.kind || ""), id = String(b.id || "").slice(0, 40);
  if (kind === "gems") { const n = Math.floor(Number(b.amount) || 0); if (n < 10 || n > 2000) fail("Puedes regalar de 10 a 2,000 gemas por persona"); return { kind, id: "", amount: n, unit: n, keys: [], rewards: [{ t: "gems", v: n }] }; }
  if (kind === "conj") { const c = C.conj[id]; if (!c || c.soon) fail("Ese traje todavía no está a la venta"); return { kind, id, amount: 0, unit: c.price, keys: c.items.map(x => "i:" + x), rewards: c.items.map(x => ({ t: "item", id: x })) }; }
  if (kind === "item") { const g = C.items[id]; if (!g) fail("Esa prenda no se puede regalar"); return { kind, id, amount: 0, unit: g, keys: ["i:" + id], rewards: [{ t: "item", id }] }; }
  if (kind === "exc") { const g = C.exc[id]; if (!g) fail("Ese set no se puede regalar"); return { kind, id, amount: 0, unit: g, keys: ["b:" + id, "p:" + id], rewards: [{ t: "ban", id }, { t: "pic", id }] }; }
  fail("Regalo inválido");
}
async function giftOps(env, uid, b, op, C) {
  const tok = await googleToken(env), code = cleanCode(b.code);
  if (op === "giftUse") {                          // cualquier jugador canjea un código
    if (code.length < 4) fail("Escribe el código completo");
    const { w, res } = await walletTx(env, uid, async (w, tok) => {
      if (w.claims.includes("gc:" + code)) fail("Ya canjeaste este código");
      const d = await readDoc(tok, `giftCodes/${code}`); if (!d) fail("Ese código no existe. Revísalo bien.");
      const g = fieldsOf(d);
      if (g.by === uid) fail("Es tu propio código: es para tus seguidores");
      if (Number(g.exp) < Date.now()) fail("Este código ya venció");
      if (!(Number(g.left) > 0)) fail("Este código ya se usó todas las veces");
      const keys = (g.keys || []).map(String);
      if (keys.length && keys.every(k => has(w, k))) fail("Ya tienes este premio, así que no se gastó el código");
      if (g.kind === "gems") w.gems += Math.floor(Number(g.amount) || 0);
      addKeys(w, keys); w.claims.push("gc:" + code); g.left = Number(g.left) - 1;
      return { gift: { kind: g.kind, id: g.id, amount: g.amount, name: g.name, keys }, writes: [{ path: `giftCodes/${code}`, fields: enc(g).mapValue.fields, updateTime: d.updateTime }] };
    });
    return out(w, res);
  }
  const gr = uid === CREATOR_UID ? null : await readDoc(tok, `grants/${uid}`);
  if (uid !== CREATOR_UID && !(gr && fieldsOf(gr).influencer === true)) fail("Solo los influencers verificados pueden regalar");
  if (op === "giftList") {
    const rows = await runQuery(tok, "", { from: [{ collectionId: "giftCodes" }], where: { fieldFilter: { field: { fieldPath: "by" }, op: "EQUAL", value: { stringValue: uid } } }, limit: 100 });
    const list = rows.filter(r => r.document).map(r => { const g = fieldsOf(r.document); return { code: r.document.name.split("/").pop(), kind: g.kind, id: g.id, amount: g.amount, unit: g.unit, uses: g.uses, left: g.left, exp: g.exp, at: g.at }; });
    const rq = await runQuery(tok, "", { from: [{ collectionId: "giftReqs" }], where: { fieldFilter: { field: { fieldPath: "by" }, op: "EQUAL", value: { stringValue: uid } } }, limit: 100 });
    const reqs = rq.filter(r => r.document).map(r => { const g = fieldsOf(r.document); return { kind: g.kind, ref: g.ref, toPid: g.toPid, toName: g.toName, status: g.status, at: g.at }; });
    return { ok: true, list: list.sort((x, y) => y.at - x.at).slice(0, 20), reqs: reqs.sort((x, y) => y.at - x.at).slice(0, 10) };
  }
  if (op === "giftCancel") {                       // devuelve las gemas de lo que nadie canjeó
    const { w, res } = await walletTx(env, uid, async (w, tok) => {
      const d = await readDoc(tok, `giftCodes/${code}`); if (!d) fail("Ese código no existe");
      const g = fieldsOf(d); if (g.by !== uid) fail("Ese código no es tuyo");
      const back = Math.max(0, Number(g.left) || 0) * (Number(g.unit) || 0); if (!back) fail("Ya no queda nada por devolver");
      w.gems += back; g.left = 0;
      return { back, writes: [{ path: `giftCodes/${code}`, fields: enc(g).mapValue.fields, updateTime: d.updateTime }] };
    });
    return out(w, res);
  }
  // giftMake: por ID (llega al buzón) o con código
  // Los influencers regalan gemas; los trajes y demás ítems se piden con giftReq y los aprueba el Creador
  if (uid !== CREATOR_UID && b.kind !== "gems") fail("Los trajes y otros ítems se piden en PEDIR ÍTEM");
  const gi = giftInfo(b, C), pf = await readDoc(tok, `profiles/${uid}`), name = String((pf && fieldsOf(pf).name) || "Influencer").slice(0, 20);
  const pid = String(b.pid || "").replace(/\D/g, ""), now = Date.now();
  let to = "", toName = "";
  if (pid) {
    const pd = await readDoc(tok, `pids/${pid}`); if (!pd) fail("No existe ningún jugador con ese ID");
    to = String(fieldsOf(pd).uid || ""); if (!to || to === uid) fail("No te puedes regalar a ti mismo");
    const tp = await readDoc(tok, `profiles/${to}`); toName = String((tp && fieldsOf(tp).name) || "jugador");
    if (gi.keys.length) { const tw = await readDoc(tok, `wallets/${to}`), it = tw ? fieldsOf(tw).items || [] : []; if (gi.keys.every(k => it.includes(k))) fail(toName + " ya tiene ese premio"); }
  }
  const uses = to ? 1 : Math.floor(Number(b.uses) || 0);
  if (!to && !(uses >= 1 && uses <= GIFT_MAX_USES)) fail("El código puede ser para 1 a " + GIFT_MAX_USES + " personas");
  if (!to && b.code && code.length < 4) fail("El código debe tener de 4 a 16 letras o números");
  if (!to && uid !== CREATOR_UID && /DRIPDASH|MISTERLEO|CREADOR|ADMIN|OFICIAL/.test(code)) fail("Ese código está reservado, elige otro");
  const { w, res } = await walletTx(env, uid, async (w, tok) => {
    const d = utcDay(); if (w.cday.gd !== d) { w.cday.gd = d; w.cday.gn = 0; }
    if (uid !== CREATOR_UID && (w.cday.gn | 0) >= GIFT_PER_DAY) fail("Llegaste al límite de " + GIFT_PER_DAY + " regalos por día");
    pay(w, gi.unit * uses); w.cday.gn = (w.cday.gn | 0) + 1;
    if (to) {
      const s = v => ({ stringValue: String(v) });
      return { sent: toName, paid: gi.unit, writes: [{ path: `mail/${to}/items/gift_${now}_${uid.slice(0, 6)}`, fields: {
        from: s("🎬 " + name + " · Influencer"), title: s("🎁 ¡" + name + " te mandó un regalo!"), body: s("Un influencer verificado de Drip Dash te regaló esto de sus propias gemas. ¡Reclámalo y disfrútalo!"),
        rewards: enc(gi.rewards), createdAt: { timestampValue: new Date().toISOString() }, by: s(uid) } }] };
    }
    let c = code;
    if (c) { if (await readDoc(tok, `giftCodes/${c}`)) fail("Ese código ya existe, elige otro"); }
    else { const A = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"; for (const x of crypto.getRandomValues(new Uint8Array(8))) c += A[x % A.length]; }
    return { code: c, paid: gi.unit * uses, writes: [{ path: `giftCodes/${c}`, fields: enc({ by: uid, name, kind: gi.kind, id: gi.id, amount: gi.amount, unit: gi.unit, keys: gi.keys, uses, left: uses, exp: now + GIFT_DAYS * 864e5, at: now }).mapValue.fields }] };
  });
  return out(w, res);
}

// ---------- 👕 Solicitudes de premio: el influencer pide un ítem para un ganador y el Creador lo aprueba ----------
// giftReqs/{id} = { by, byName, to, toPid, toName, kind, ref, note, status: "pend" | "ok" | "no", at }
const REQ_PER_DAY = 20;
function reqPrize(kind, ref, C) {
  if (kind === "suit") { const it = C.suits[ref]; if (!it) fail("Ese traje no existe"); return { rewards: it.map(x => ({ t: "item", id: x })), keys: it.map(x => "i:" + x) }; }
  if (kind === "item") { if (!C.allItems.includes(ref)) fail("Esa prenda no existe"); return { rewards: [{ t: "item", id: ref }], keys: ["i:" + ref] }; }
  if (kind === "exc") { if (!C.exc[ref]) fail("Ese set no existe"); return { rewards: [{ t: "ban", id: ref }, { t: "pic", id: ref }], keys: ["b:" + ref, "p:" + ref] }; }
  fail("Ítem inválido");
}
async function commitDocs(tok, writes) {
  const DB = FS.replace("https://firestore.googleapis.com/v1/", "");
  const r = await fetch(`${FS}:commit`, { method: "POST", headers: { Authorization: "Bearer " + tok, "Content-Type": "application/json" }, body: JSON.stringify({
    writes: writes.map(x => ({ update: { name: `${DB}/${x.path}`, fields: x.fields }, currentDocument: x.updateTime ? { updateTime: x.updateTime } : { exists: false } })) }) });
  if (r.ok) return;
  if (/FAILED_PRECONDITION|ALREADY_EXISTS|ABORTED/.test(await r.text())) fail("Esa solicitud ya cambió. Vuelve a abrir el Buzón.");
  throw new Error("guardar solicitud " + r.status);
}
async function giftReqs(env, uid, b, op, C) {
  const tok = await googleToken(env), now = Date.now(), s = v => ({ stringValue: String(v) });
  if (op === "giftReq") {
    const gr = await readDoc(tok, `grants/${uid}`);
    if (uid !== CREATOR_UID && !(gr && fieldsOf(gr).influencer === true)) fail("Solo los influencers verificados pueden pedir premios");
    const kind = String(b.kind || ""), ref = String(b.ref || "").slice(0, 40), pid = String(b.pid || "").replace(/\D/g, ""), P = reqPrize(kind, ref, C);
    const pd = pid ? await readDoc(tok, `pids/${pid}`) : null; if (!pd) fail("No existe ningún jugador con ese ID");
    const to = String(fieldsOf(pd).uid || "");
    const [tp, me, tw] = await Promise.all([readDoc(tok, `profiles/${to}`), readDoc(tok, `profiles/${uid}`), readDoc(tok, `wallets/${to}`)]);
    const toName = String((tp && fieldsOf(tp).name) || "Jugador").slice(0, 20), byName = String((me && fieldsOf(me).name) || "Influencer").slice(0, 20);
    const have = tw ? fieldsOf(tw).items || [] : []; if (P.keys.every(k => have.includes(k))) fail(toName + " ya tiene ese premio");
    const { res } = await walletTx(env, uid, async w => {
      const d = utcDay(); if (w.cday.qd !== d) { w.cday.qd = d; w.cday.qn = 0; }
      if ((w.cday.qn | 0) >= REQ_PER_DAY) fail("Llegaste al límite de " + REQ_PER_DAY + " solicitudes por día");
      w.cday.qn = (w.cday.qn | 0) + 1;
      return { toName, writes: [{ path: `giftReqs/${now}_${uid.slice(0, 6)}`, fields: enc({ by: uid, byName, to, toPid: pid, toName, kind, ref, note: String(b.note || "").slice(0, 100), status: "pend", at: now }).mapValue.fields }] };
    });
    return { ok: true, toName: res.toName };
  }
  if (uid !== CREATOR_UID && !(await isAdmin(env, uid))) fail("Solo el Creador");
  if (op === "giftReqList") {
    const rows = await runQuery(tok, "", { from: [{ collectionId: "giftReqs" }], where: { fieldFilter: { field: { fieldPath: "status" }, op: "EQUAL", value: { stringValue: "pend" } } }, limit: 100 });
    return { ok: true, list: rows.filter(r => r.document).map(r => { const g = fieldsOf(r.document); return { id: r.document.name.split("/").pop(), byName: g.byName, toPid: g.toPid, toName: g.toName, kind: g.kind, ref: g.ref, note: g.note, at: g.at }; }).sort((x, y) => x.at - y.at) };
  }
  const rid = String(b.id || ""); if (!/^[A-Za-z0-9_-]{5,60}$/.test(rid)) fail("Solicitud inválida");
  const d = await readDoc(tok, `giftReqs/${rid}`); if (!d) fail("Esa solicitud ya no existe");
  const g = fieldsOf(d); if (g.status !== "pend") fail("Esa solicitud ya la resolviste");
  const yes = b.ok === true, label = String(b.label || "un premio").slice(0, 60), at = { timestampValue: new Date().toISOString() };
  g.status = yes ? "ok" : "no";
  const W = [{ path: `giftReqs/${rid}`, fields: enc(g).mapValue.fields, updateTime: d.updateTime }];
  if (yes) W.push({ path: `mail/${g.to}/items/req_${rid}`, fields: { from: s("Equipo Drip Dash"), title: s(`🎉 ¡Ganaste un premio con ${g.byName}!`),
    body: s(`Ganaste ${label} en una dinámica de ${g.byName}, influencer verificado de Drip Dash. ¡Reclámalo y lúcelo!`), rewards: enc(reqPrize(g.kind, g.ref, C).rewards), createdAt: at, by: s("servidor") } });
  W.push({ path: `mail/${g.by}/items/reqr_${rid}`, fields: { from: s("Equipo Drip Dash"), title: s(yes ? "✅ Premio enviado a tu ganador" : "🎬 Sobre tu solicitud de premio"),
    body: s(yes ? `Ya le mandamos ${label} a ${g.toName} (ID ${g.toPid}). Dile que revise su Buzón.` : `Esta vez no pudimos aprobar ${label} para ${g.toName} (ID ${g.toPid}). Escríbenos si tienes dudas.`), rewards: enc([]), createdAt: at, by: s("servidor") } });
  await commitDocs(tok, W);
  return { ok: true, toName: g.toName };
}

// =====================================================================
// 🎭 TESTER BETA (12 cuentas)
// La lista de Gmails NO está en GitHub: va en la variable secreta TESTERS de Cloudflare, así:
//   {"correo1@gmail.com":1,"correo2@gmail.com":2, ... ,"correo12@gmail.com":12}
// El número es su Fundador #001–#012. Al entrar con ese Gmail recibe (una sola vez):
// título Tester Beta, Fundador #N, Pionero mes 1 y un mensaje con la imagen Tester Beta + 💎1500.
// =====================================================================
async function patchDoc(tok, path, fields, mask) {
  const q = mask.map(m => "updateMask.fieldPaths=" + encodeURIComponent(m)).join("&");
  const r = await fetch(`${FS}/${path}?${q}`, { method: "PATCH", headers: { Authorization: "Bearer " + tok, "Content-Type": "application/json" }, body: JSON.stringify({ fields }) });
  if (!r.ok) throw new Error("guardar " + path.split("/")[0] + " " + r.status);
}
// 🎟️ REGALO DE LA BETA: Pase Élite de la Temporada 1 para los 12 testers (TESTERS) y los 5 de reserva (RESERVA)
// RESERVA es otra variable secreta: ["correo1@gmail.com","correo2@gmail.com", ...]
// Llega solo al buzón cuando entran al juego. El mensaje tiene un id fijo: nadie lo recibe dos veces.
async function betaGift(env, uid, user) {
  let t = {}, r = [];
  try { t = JSON.parse(env.TESTERS || "{}"); } catch (e) { throw new Error("TESTERS mal escrito"); }
  try { r = JSON.parse(env.RESERVA || "[]"); } catch (e) { throw new Error("RESERVA mal escrito"); }
  const em = String(user.email || "").trim().toLowerCase();
  const all = Object.keys(t).concat(Array.isArray(r) ? r : []).map(x => String(x).trim().toLowerCase());
  if (!user.email_verified || !em || !all.includes(em)) return { ok: true, beta: false };
  const tok = await googleToken(env), s = v => ({ stringValue: String(v) });
  await createDoc(tok, `mail/${uid}/items`, "beta_elite_t1", {
    from: s("Equipo Drip Dash"),
    title: s("🎟️ ¡Te regalamos el Pase Élite!"),
    body: s("Gracias por ser parte de la beta de Drip Dash. Te regalamos el Pase Élite de la Temporada 1: Ciudad de Fuego. Al reclamarlo se activa en tu Pase de Temporada y puedes reclamar los premios Élite de todos los niveles que ya pasaste. Es tuyo también en el lanzamiento. ¡Disfrútalo!"),
    rewards: { arrayValue: { values: [{ mapValue: { fields: { t: s("elite"), id: s("T1") } } }] } },
    createdAt: { timestampValue: new Date().toISOString() },
    by: s("servidor")
  });
  return { ok: true, beta: true };
}
// 🗓️ Fecha en que se creó la cuenta. Sale de la hora que Firestore puso al crear el documento del jugador: nadie la puede cambiar.
// Se guarda en pids/{ID}, que los jugadores pueden leer pero no modificar.
async function accSince(env, uid, b) {
  const pid = String(b.pid || ""); if (!/^\d{6,12}$/.test(pid)) fail("ID inválido");
  const tok = await googleToken(env), p = await readDoc(tok, `pids/${pid}`);
  if (!p || fieldsOf(p).uid !== uid) fail("Ese ID no es de tu cuenta");
  const u = await readDoc(tok, `users/${uid}`), t = [p, u].map(x => x && Date.parse(x.createTime)).filter(x => x > 0);
  if (!t.length) fail("Sin fecha");
  const since = Math.min(...t);
  if (fieldsOf(p).since !== since) await patchDoc(tok, `pids/${pid}`, { since: enc(since) }, ["since"]);
  return { ok: true, since };
}
async function testerSetup(env, uid, user) {
  let list = {}; try { list = JSON.parse(env.TESTERS || "{}"); } catch (e) { throw new Error("TESTERS mal escrito"); }
  const em = String(user.email || "").trim().toLowerCase();
  let no = 0;
  if (user.email_verified && em) for (const [k, v] of Object.entries(list)) if (k.trim().toLowerCase() === em) no = Math.floor(Number(v) || 0);
  if (!(no >= 1 && no <= 12)) return { ok: true, tester: 0 };
  const tok = await googleToken(env);
  await patchDoc(tok, `grants/${uid}`, { tester: enc(true), founder: enc(no), pioMonth: enc(1) }, ["tester", "founder", "pioMonth"]);
  const u = await readDoc(tok, `users/${uid}`);
  const st = u && u.fields && u.fields.setup ? dec(u.fields.setup) : null;
  if (!st || st.role !== "tester" || st.founderNo !== no) {
    await patchDoc(tok, `users/${uid}`, { setup: { mapValue: { fields: {
      role: enc("tester"), founderNo: enc(no), pioMonth: enc(1), at: { timestampValue: new Date().toISOString() } } } } }, ["setup"]);
  }
  const s = v => ({ stringValue: String(v) }), rw = f => ({ mapValue: { fields: f } });
  await createDoc(tok, `mail/${uid}/items`, "tester_beta", {
    from: s("Equipo Drip Dash"),
    title: s("🎭 ¡Bienvenido, Tester Beta!"),
    body: s("Eres uno de los 12 Tester Beta de Drip Dash: de los primeros en probar el juego antes del lanzamiento. Te llevas la insignia Tester Beta, la Máscara Beta, la imagen de perfil Tester Beta y 1,500 Gemas Rojas para que disfrutes la tienda. Al lanzar el juego conservas todo lo que ganes en la beta. ¡Gracias por ayudarnos!"),
    rewards: { arrayValue: { values: [
      rw({ t: s("flag"), k: s("tester"), lbl: s("🎭 Insignia Tester Beta + Máscara Beta") }),
      rw({ t: s("pic"), id: s("beta") }),
      rw({ t: s("gems"), v: { integerValue: "1500" } })
    ] } },
    createdAt: { timestampValue: new Date().toISOString() },
    by: s("servidor")
  });
  return { ok: true, tester: no };
}

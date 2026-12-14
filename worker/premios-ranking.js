// Drip Dash · Premios semanales del ranking (Cloudflare Worker, gratis)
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
const CREATOR_UID = "2lRS8iVYUUeUSFwHvZOT4bisaYn2";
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
      "Access-Control-Allow-Methods": "GET, OPTIONS",
      "Vary": "Origin"
    };
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
    const json = (obj, status = 200) => new Response(JSON.stringify(obj), { status, headers: { ...cors, "Content-Type": "application/json" } });
    try {
      const auth = req.headers.get("Authorization") || "";
      const user = await verifyFirebaseToken(auth.startsWith("Bearer ") ? auth.slice(7) : "");
      if (!user) return json({ error: "sin sesión (cierra sesión y vuelve a entrar)" }, 401);
      if (!env.FIREBASE_SA) return json({ error: "falta FIREBASE_SA" }, 500);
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
  const r = await fetch(`${FS}/${parent}:runQuery`, {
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

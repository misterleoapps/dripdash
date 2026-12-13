// Drip Dash · Servidor de llaves (tokens) para el chat de voz de Agora
// Va en Cloudflare Workers. Solo entrega llaves a jugadores que iniciaron sesión
// con Google en Drip Dash, y solo para canales de sala ("dd_" + código de 5 letras).
//
// Variables que hay que poner en Cloudflare (Settings → Variables and Secrets):
//   AGORA_APP_ID    → el App ID del proyecto de Agora
//   AGORA_CERT      → el Primary certificate (como "Secret", nunca en el código)

const FIREBASE_PROJECT = "drip-dash-c0d28";
const ALLOWED_ORIGINS = ["https://misterleoapps.github.io"];
const TOKEN_SECONDS = 2 * 60 * 60; // la llave dura 2 horas

export default {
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
      const url = new URL(req.url);
      const ch = url.searchParams.get("ch") || "";
      if (!/^dd_[A-Z0-9]{5}$/.test(ch)) return json({ error: "canal inválido" }, 400);

      const auth = req.headers.get("Authorization") || "";
      const idToken = auth.startsWith("Bearer ") ? auth.slice(7) : "";
      const user = await verifyFirebaseToken(idToken);
      if (!user) return json({ error: "sin sesión" }, 401);

      if (!env.AGORA_APP_ID || !env.AGORA_CERT) return json({ error: "faltan variables" }, 500);
      const token = await buildRtcToken(env.AGORA_APP_ID, env.AGORA_CERT, ch, TOKEN_SECONDS);
      return json({ token, appId: env.AGORA_APP_ID, expires: TOKEN_SECONDS });
    } catch (e) {
      return json({ error: "error" }, 500);
    }
  }
};

// ---------- Verificar que el jugador inició sesión con Google (Firebase) ----------
let jwksCache = null, jwksAt = 0;
async function getJwks() {
  if (jwksCache && Date.now() - jwksAt < 3600e3) return jwksCache;
  const r = await fetch("https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com");
  jwksCache = await r.json(); jwksAt = Date.now();
  return jwksCache;
}
function b64urlToBytes(s) {
  s = s.replace(/-/g, "+").replace(/_/g, "/"); while (s.length % 4) s += "=";
  const bin = atob(s), out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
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

// ---------- Llave de Agora (AccessToken2, "007") ----------
class Buf {
  constructor() { this.a = []; }
  u16(v) { this.a.push(v & 255, (v >> 8) & 255); return this; }
  u32(v) { this.a.push(v & 255, (v >>> 8) & 255, (v >>> 16) & 255, (v >>> 24) & 255); return this; }
  bytes(b) { for (const x of b) this.a.push(x); return this; }
  str(s) { const b = typeof s === "string" ? new TextEncoder().encode(s) : s; this.u16(b.length); return this.bytes(b); }
  out() { return new Uint8Array(this.a); }
}
async function hmac(key, msg) {
  const k = await crypto.subtle.importKey("raw", key, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return new Uint8Array(await crypto.subtle.sign("HMAC", k, msg));
}
async function zlib(data) {
  const cs = new CompressionStream("deflate");
  const w = cs.writable.getWriter(); w.write(data); w.close();
  return new Uint8Array(await new Response(cs.readable).arrayBuffer());
}
function b64(bytes) { let s = ""; for (const b of bytes) s += String.fromCharCode(b); return btoa(s); }

async function buildRtcToken(appId, appCert, channel, expire) {
  const issueTs = Math.floor(Date.now() / 1000);
  const salt = 1 + Math.floor(Math.random() * 99999998);
  // Servicio RTC (tipo 1): entrar al canal + publicar audio. uid "" = cualquier uid.
  const privs = [[1, expire], [2, expire], [3, expire], [4, expire]];
  const svc = new Buf().u16(1).u16(privs.length);
  for (const [k, v] of privs) svc.u16(k).u32(v);
  svc.str(channel).str("");
  const enc = new TextEncoder();
  let signing = await hmac(new Buf().u32(issueTs).out(), enc.encode(appCert));
  signing = await hmac(new Buf().u32(salt).out(), signing);
  const data = new Buf().str(appId).u32(issueTs).u32(expire).u32(salt).u16(1).bytes(svc.out()).out();
  const signature = await hmac(signing, data);
  const content = new Buf().str(signature).bytes(data).out();
  return "007" + b64(await zlib(content));
}

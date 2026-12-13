// Drip Dash · Conexión con Firebase (Paso 1: inicio de sesión con Google)
// Este archivo va en el repositorio "dripdash" junto a index.html.
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {
  getAuth, GoogleAuthProvider, onAuthStateChanged,
  signInWithPopup, signInWithRedirect, getRedirectResult, signOut
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {
  getFirestore, doc, getDoc, setDoc, addDoc, getDocs, collection,
  query, where, orderBy, limit, serverTimestamp, runTransaction, updateDoc, deleteDoc
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyCiUjM4A3Ru9UTI4fVlMbCC8cXsjBbDyOU",
  authDomain: "drip-dash-c0d28.firebaseapp.com",
  projectId: "drip-dash-c0d28",
  storageBucket: "drip-dash-c0d28.firebasestorage.app",
  messagingSenderId: "686856256236",
  appId: "1:686856256236:web:7ed64718289790921d03c9",
  measurementId: "G-B4TMEPPC44"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
auth.languageCode = "es";
const db = getFirestore(app);
const provider = new GoogleAuthProvider();
provider.setCustomParameters({ prompt: "select_account" });

// ---------- Pantalla de inicio de sesión ----------
const css = document.createElement("style");
css.textContent = `
#ddLogin{position:fixed;inset:0;z-index:99999;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:18px;padding:24px;text-align:center;
 background:radial-gradient(circle at 50% 30%,#2a1240 0%,#0d0f14 70%);font-family:Barlow,system-ui,sans-serif;color:#f4f4f2}
#ddLogin h1{margin:0;font:clamp(40px,12vw,64px)/1 Bungee,sans-serif;color:#fff;text-shadow:0 0 18px #ff2bd6,0 0 36px #ff7a1a}
#ddLogin p{margin:0;max-width:320px;font-size:16px;opacity:.85}
#ddGo{display:flex;align-items:center;gap:12px;border:0;border-radius:30px;padding:14px 26px;font:800 18px Barlow,sans-serif;background:#fff;color:#1f1f1f;box-shadow:0 0 22px rgba(255,122,26,.55)}
#ddGo svg{width:24px;height:24px}
#ddGo:disabled{opacity:.6}
#ddErr{color:#ff6b81;font-weight:700;min-height:20px;max-width:320px}
#ddLogin.hide{display:none}
#ddLogin.wait #ddGo,#ddLogin.wait p{visibility:hidden}
#ddLogin.wait h1{animation:ddp 1s ease-in-out infinite alternate}
@keyframes ddp{from{opacity:.55}to{opacity:1}}
`;
document.head.appendChild(css);

const box = document.createElement("div");
box.id = "ddLogin";
box.className = "wait";
box.innerHTML = `
  <h1>DRIP DASH</h1>
  <p>Entra con tu cuenta de Google para guardar tu progreso, tu ropa y tus premios.</p>
  <button id="ddGo">
    <svg viewBox="0 0 48 48"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>
    Entrar con Google
  </button>
  <div id="ddErr"></div>
`;
document.body.appendChild(box);

const btn = box.querySelector("#ddGo");
const err = box.querySelector("#ddErr");

const MSG = {
  "auth/popup-closed-by-user": "Cerraste la ventana de Google. Inténtalo otra vez.",
  "auth/cancelled-popup-request": "",
  "auth/network-request-failed": "Sin conexión a internet. Revisa tu señal.",
  "auth/unauthorized-domain": "Este sitio no está autorizado en Firebase.",
  "auth/too-many-requests": "Demasiados intentos. Espera un momento."
};

btn.onclick = async () => {
  err.textContent = "";
  btn.disabled = true;
  try {
    await signInWithPopup(auth, provider);
  } catch (e) {
    if (e.code === "auth/popup-blocked" || e.code === "auth/operation-not-supported-in-this-environment") {
      await signInWithRedirect(auth, provider); // plan B si el celular bloquea la ventana
      return;
    }
    err.textContent = MSG[e.code] ?? ("No se pudo entrar (" + (e.code || "error") + ")");
  }
  btn.disabled = false;
};

getRedirectResult(auth).catch(e => { err.textContent = MSG[e.code] ?? ("No se pudo entrar (" + e.code + ")"); });

// ---------- Guardado en la nube (Paso 2) ----------
// La partida del juego vive en localStorage "cu_save". Aquí la copiamos a
// Firestore en users/{uid} cada vez que el juego guarda.
const KEY = "cu_save";
const LS = window.localStorage;
const rawSet = LS.setItem.bind(LS);
let curUid = null, pushTimer = null, synced = false;

// Aviso pequeño en pantalla (para saber si guardó en la nube)
function cloudToast(txt, bad) {
  let t = document.getElementById("ddCloud");
  if (!t) {
    t = document.createElement("div"); t.id = "ddCloud";
    t.style.cssText = "position:fixed;left:50%;bottom:calc(90px + env(safe-area-inset-bottom));transform:translateX(-50%);z-index:99998;padding:8px 14px;border-radius:20px;font:800 14px Barlow,system-ui,sans-serif;color:#fff;pointer-events:none;transition:opacity .4s;white-space:nowrap";
    document.body.appendChild(t);
  }
  t.textContent = txt;
  t.style.background = bad ? "rgba(200,30,60,.92)" : "rgba(20,140,80,.92)";
  t.style.opacity = "1";
  clearTimeout(t._h); t._h = setTimeout(() => { t.style.opacity = "0"; }, bad ? 6000 : 1800);
}

function setFlag(k, v) { try { v == null ? LS.removeItem(k) : rawSet(k, v); } catch (e) {} }
function getFlag(k) { try { return LS.getItem(k); } catch (e) { return null; } }

// Cada guardado en la nube lleva un número de versión ("rev"). El celular recuerda
// cuál fue la última versión que vio. Si la nube tiene una versión distinta, es que
// otro celular/pestaña guardó después: entonces gana la nube y NUNCA se pisa.
let dirtySeq = 0, frozen = false;   // frozen: ya decidimos recargar → el juego NO puede escribir su partida vieja
const localRev = () => parseInt(getFlag("dd_rev") || "0", 10) || 0;

function safeReload(why) {
  // Evita recargas infinitas: máximo 3 recargas por minuto
  let n = 0, t0 = 0;
  try { [n, t0] = JSON.parse(sessionStorage.getItem("dd_rl") || "[0,0]"); } catch (e) {}
  const now = Date.now();
  if (now - t0 > 60000) { n = 0; t0 = now; }
  if (n >= 3) { synced = false; cloudToast("⚠️ Problema al cargar tu partida. Cierra y vuelve a abrir el juego.", true); return false; }
  try { sessionStorage.setItem("dd_rl", JSON.stringify([n + 1, t0])); } catch (e) {}
  if (why) cloudToast(why);
  location.reload();
  return true;
}
function adoptCloud(uid, cloudSave, cloudRev, why) {
  frozen = true; synced = false; clearTimeout(pushTimer);
  setFlag("dd_uid", uid);
  setFlag("dd_rev", String(cloudRev));
  setFlag("dd_dirty", null);
  if (cloudSave) rawSet(KEY, cloudSave);
  if (safeReload(why)) return true;
  return true;                                         // aunque no recargue, NO seguimos con datos mezclados
}

async function pushNow() {
  if (!curUid || !synced || frozen) return;            // nunca subir antes de leer la nube ni mientras recarga
  const data = getFlag(KEY);
  if (!data) return;
  const uid = curUid, seq = dirtySeq, mine = localRev();
  const u = auth.currentUser, ref = doc(db, "users", uid);
  let conflict = null;
  try {
    await runTransaction(db, async tx => {
      const sn = await tx.get(ref);
      const cloudRev = sn.exists() ? (sn.data().rev || 0) : 0;
      if (sn.exists() && cloudRev !== mine) { conflict = { save: sn.data().save, rev: cloudRev }; return; }
      tx.set(ref, { save: data, rev: mine + 1, email: u?.email || null, name: u?.displayName || null, updatedAt: serverTimestamp() }, { merge: true });
    });
  } catch (e) {
    console.warn("[DripDash] No se pudo guardar en la nube:", e.code || e);
    cloudToast("⚠️ Nube: " + (e.code || e.message || "error"), true);
    return;
  }
  if (uid !== curUid) return;                          // cambió la sesión mientras tanto
  if (conflict) {                                      // otro dispositivo guardó después → gana la nube
    adoptCloud(uid, conflict.save, conflict.rev, "☁️ Cargando tu partida más reciente…");
    return;
  }
  setFlag("dd_rev", String(mine + 1));
  if (dirtySeq === seq) setFlag("dd_dirty", null); else schedulePush();
  cloudToast("☁️ Guardado en la nube");
  pushProfile(data);
  pushScore();
  qualifyRef();
}
function schedulePush() { clearTimeout(pushTimer); pushTimer = setTimeout(pushNow, 1500); }

// Cada vez que el juego guarda, marcamos "pendiente" y subimos a la nube
LS.setItem = function (k, v) {
  if (k === KEY && frozen) return;                     // recargando: ignorar la partida vieja en memoria
  rawSet(k, v);
  if (k === KEY) { dirtySeq++; setFlag("dd_dirty", "1"); schedulePush(); }
};
const rawRemove = LS.removeItem.bind(LS);
document.addEventListener("visibilitychange", () => { if (document.hidden && getFlag("dd_dirty")) pushNow(); });

async function syncOnLoginInner(uid) {
  const owner = getFlag("dd_uid");                     // de quién es la partida guardada en este celular
  let snap;
  try { snap = await getDoc(doc(db, "users", uid)); }
  catch (e) {
    console.warn("[DripDash] No se pudo leer la nube:", e.code || e);
    cloudToast("⚠️ Nube: " + (e.code || e.message || "error"), true);
    return null;                                       // sin leer la nube NO se sube nada
  }

  if (snap.exists()) {
    const d = snap.data(), cloudRev = d.rev || 0;
    // Misma cuenta y misma versión que la nube → la partida del celular está al día
    if (owner === uid && localRev() === cloudRev) return false;
    // Cualquier otro caso (otro celular guardó después, otra cuenta, navegador nuevo) → gana la nube
    if (!d.save) { setFlag("dd_uid", uid); setFlag("dd_rev", String(cloudRev)); return false; }
    if (adoptCloud(uid, d.save, cloudRev)) return true;
    return false;
  }
  if (!owner || owner === uid) {
    // Cuenta nueva y la partida de este celular es suya → se sube tal cual
    setFlag("dd_uid", uid); setFlag("dd_rev", "0");
    return false;
  }
  // Cuenta nueva en un celular que tenía la partida de OTRA cuenta → empieza desde cero
  frozen = true; synced = false; clearTimeout(pushTimer);
  setFlag("dd_uid", uid); setFlag("dd_rev", "0");
  try { LS.removeItem(KEY); } catch (e) {}
  setFlag("dd_dirty", null);
  safeReload();
  return true;
}
async function syncOnLogin(uid) {
  synced = false; clearTimeout(pushTimer);
  curUid = uid;
  const r = await syncOnLoginInner(uid);
  if (r === null) return true;                         // no se pudo leer: no tocar nada
  if (!r) { synced = true; if (getFlag("dd_dirty") || !getFlag("dd_rev") || localRev() === 0) schedulePush(); }
  return r;
}

// ---------- Perfil público (para encontrar jugadores por su ID de 9 dígitos) ----------
let lastProfile = "";
async function pushProfile(raw) {
  if (!curUid) return;
  let sv; try { sv = JSON.parse(raw || getFlag(KEY) || "{}"); } catch (e) { return; }
  if (!sv.uid) return;
  const prof = {
    pid: String(sv.uid), name: sv.name || "Jugador", xp: sv.xp || 0, region: sv.region || "",
    pic: sv.pic || "char", ban: sv.banner || "neon", founder: sv.founder || 0,
    verified: !!sv.influencer, cr: !!window.DD_ADMIN, look: sv.look || null
  };
  const key = JSON.stringify(prof);
  if (key === lastProfile) return;
  if (!window.DD_ADMIN && BAD_NAME.test(prof.name)) return;
  try {
    const pref = doc(db, "pids", prof.pid), ps = await getDoc(pref);
    if (!ps.exists()) await setDoc(pref, { uid: curUid });
    else if (ps.data().uid !== curUid) { console.warn("[DripDash] ese ID ya es de otro jugador"); return; }
  } catch (e) { console.warn("[DripDash] ID:", e.code || e); return; }
  try { await setDoc(doc(db, "profiles", curUid), { ...prof, updatedAt: serverTimestamp() }, { merge: true }); lastProfile = key; }
  catch (e) { console.warn("[DripDash] perfil:", e.code || e); }
}

// ---------- Buzón real (Paso 3) ----------
// "broadcast" = mensajes para todos · "mail/{uid}/items" = mensajes para un jugador
function fmtDate(ts) {
  const d = ts && ts.toDate ? ts.toDate() : new Date();
  return d.toLocaleDateString("es", { day: "numeric", month: "short" });
}
function cleanRewards(rw) {
  if (!Array.isArray(rw)) return [];
  return rw.filter(r => r && typeof r.t === "string").map(r => {
    const o = { t: r.t };
    if (r.v != null) o.v = Math.max(0, Math.min(100000, parseInt(r.v, 10) || 0));
    if (r.id != null) o.id = String(r.id);
    if (r.k != null) o.k = String(r.k);
    if (r.lbl != null) o.lbl = String(r.lbl).slice(0, 60);
    return o;
  });
}
let mailBusy = false;
async function checkMail() {
  const G = window.DDG;
  if (!curUid || !G || mailBusy) return;
  mailBusy = true;
  try {
    const [bc, mine] = await Promise.all([
      getDocs(query(collection(db, "broadcast"), orderBy("createdAt", "desc"), limit(50))),
      getDocs(query(collection(db, "mail", curUid, "items"), orderBy("createdAt", "desc"), limit(50)))
    ]);
    const sv = G.save;
    sv.mailSeen = sv.mailSeen || [];
    sv.mail = sv.mail || [];
    let added = 0;
    const take = (prefix, d) => {
      const key = prefix + d.id;
      if (sv.mailSeen.includes(key)) return;
      const m = d.data();
      sv.mailSeen.push(key);
      sv.mail.unshift({
        id: key,
        from: String(m.from || "Equipo Drip Dash"),
        title: String(m.title || "Mensaje"),
        body: String(m.body || ""),
        rewards: cleanRewards(m.rewards),
        date: fmtDate(m.createdAt)
      });
      added++;
    };
    // del más viejo al más nuevo, para que el más nuevo quede arriba
    [...bc.docs].reverse().forEach(d => take("b:", d));
    [...mine.docs].reverse().forEach(d => take("m:", d));
    if (added) {
      G.persist();
      try { G.updDots(); } catch (e) {}
      try { if (G.mailOpen()) G.renderMail(); } catch (e) {}
      try { G.showBanner("📬 " + (added === 1 ? "1 MENSAJE NUEVO" : added + " MENSAJES NUEVOS")); G.beep(988, 0.12, "triangle"); } catch (e) {}
    }
  } catch (e) {
    console.warn("[DripDash] buzón:", e.code || e);
  } finally { mailBusy = false; }
}
setInterval(() => { checkMail(); if (window.DDFrSync) window.DDFrSync(); }, 60000);
document.addEventListener("visibilitychange", () => { if (!document.hidden) checkMail(); });
document.addEventListener("click", e => { if (e.target.closest && e.target.closest("#bMail,#bMail2")) checkMail(); }, true);

// ---------- Enviar regalos (solo el Creador / admins) ----------
window.DD_ADMIN = false;
let adminReady = Promise.resolve();
async function checkAdmin(uid) {
  try { window.DD_ADMIN = (await getDoc(doc(db, "admins", uid))).exists(); }
  catch (e) { window.DD_ADMIN = false; }
}
window.DDSend = async ({ to, pid, from, title, body, rewards }) => {
  if (!window.DD_ADMIN) throw new Error("Tu cuenta no tiene permiso de Creador en el servidor.");
  const msg = { from, title, body, rewards: cleanRewards(rewards), createdAt: serverTimestamp(), by: curUid };
  if (to === "one") {
    const q = await getDocs(query(collection(db, "profiles"), where("pid", "==", String(pid)), limit(1)));
    if (q.empty) throw new Error("No se encontró ningún jugador con ese ID. Revísalo antes de enviar.");
    const target = q.docs[0];
    await addDoc(collection(db, "mail", target.id, "items"), msg);
    if (target.id === curUid) checkMail();
    return { name: target.data().name || "jugador" };
  }
  await addDoc(collection(db, "broadcast"), msg);
  checkMail();
  return { name: "todos" };
};

// ---------- Reglas automáticas (Paso 4) ----------
// LAUNCH: fecha del lanzamiento oficial. Antes de esa fecha todos cuentan como Pionero del mes 1.
const LAUNCH = null; // ej: new Date("2027-02-01T00:00:00-08:00")
const MAX_FOUNDERS = 100, FIRST_PUBLIC_FOUNDER = 13; // #0001–#0012 reservados para los 12 Tester Beta

function pioneerMonth(now = new Date()) {
  if (!LAUNCH || now < LAUNCH) return 1;
  const m = (now.getFullYear() - LAUNCH.getFullYear()) * 12 + (now.getMonth() - LAUNCH.getMonth()) + (now.getDate() >= LAUNCH.getDate() ? 1 : 0);
  return m >= 1 && m <= 6 ? m : 0;
}
async function claimSetup(uid, pm) {
  // Reserva el número de Fundador y guarda el "setup" de la cuenta en la misma
  // operación. Las reglas solo permiten esto UNA vez por cuenta.
  const cref = doc(db, "meta", "counters"), uref = doc(db, "users", uid);
  try {
    return await runTransaction(db, async tx => {
      const snap = await tx.get(cref);
      const cur = snap.exists() ? (snap.data().founders || FIRST_PUBLIC_FOUNDER - 1) : FIRST_PUBLIC_FOUNDER - 1;
      const next = cur >= MAX_FOUNDERS ? 0 : cur + 1;   // 0 = ya se entregaron los 100
      if (next) { if (snap.exists()) tx.update(cref, { founders: next }); else tx.set(cref, { founders: next }); }
      tx.set(uref, { setup: { role: "jugador", founderNo: next, pioMonth: pm, at: serverTimestamp() } }, { merge: true });
      return next;
    });
  } catch (e) { console.warn("[DripDash] setup de la cuenta:", e.code || e); return -1; }
}
const pad3 = n => String(n).padStart(3, "0");
function teamMail(id, title, body, rewards) {
  return { id, from: "Equipo Drip Dash", title, body, rewards, date: new Date().toLocaleDateString("es", { day: "numeric", month: "short" }) };
}

function founderMail(n) {
  return teamMail("auto:founder", "¡Eres Fundador #" + pad3(n) + "! 👑",
    "Eres uno de los primeros 100 jugadores de Drip Dash. Este título nunca se volverá a dar: llévate tu insignia de Fundador con tu número, el banner Fundador, la imagen de perfil Fundador y la Sudadera Fundador. Son tuyos para siempre.",
    [{ t: "set", k: "founder", v: n, lbl: "👑 Insignia Fundador #" + pad3(n) }, { t: "ban", id: "oro" }, { t: "pic", id: "fund" }, { t: "item", id: "s_fund" }]);
}
function pioneerMail(m) {
  return teamMail("auto:pioneer", "Eres Pionero del mes " + m + " 🌸",
    "Llegaste en los primeros 6 meses de Drip Dash. Te llevas la Camisa Pionero Sakura con el número " + m + ", el banner Sakura y la imagen Pionero. Son tuyos para siempre.",
    [{ t: "set", k: "pioMonths", v: m, lbl: "🌸 Camisa Pionero Sakura #" + m }, { t: "ban", id: "sakura" }, { t: "pic", id: "sakura" }]);
}
async function ensureSetup(uid) {
  const G = window.DDG; if (!G) return;
  const ref = doc(db, "users", uid);
  let data = {};
  try { const sn = await getDoc(ref); data = sn.exists() ? sn.data() : {}; } catch (e) { return; }
  await adminReady;
  const sv = G.save;
  const gname = (auth.currentUser?.displayName || "").split(" ")[0].replace(/[^\p{L}\p{N}_]/gu, "").slice(0, 12);
  if (data.setup) {                                    // ya configurada: solo reparar si faltan premios
    if (window.DD_ADMIN) return;
    sv.mail = sv.mail || [];
    const has = id => sv.mail.some(m => m.id === id);
    const st = data.setup; let changed = false;
    if (gname && sv.name === "Jugador") { sv.name = gname; changed = true; }
    if (st.founderNo > 0 && !sv.founder && !has("auto:founder")) { sv.mail.unshift(founderMail(st.founderNo)); changed = true; }
    if (st.pioMonth > 0 && !sv.pioMonths && !has("auto:pioneer")) { sv.mail.unshift(pioneerMail(st.pioMonth)); changed = true; }
    if (changed) { G.persist(); try { G.updDots(); if (G.mailOpen()) G.renderMail(); } catch (e) {} }
    return;
  }

  if (window.DD_ADMIN) {                               // tu cuenta: Creador
    sv.creator = true;
    G.persist();
    await setDoc(ref, { setup: { role: "creador", at: serverTimestamp() } }, { merge: true });
    return;
  }

  // Jugador normal: nada de Creador
  sv.creator = false;
  if (sv.banner === "ml") sv.banner = "neon";
  if (sv.pic === "ml") sv.pic = "char";
  if (gname && (sv.name === "Jugador" || sv.name === "MisterLeo")) sv.name = gname;

  sv.mail = sv.mail || [];
  const pm = pioneerMonth();
  const fno = await claimSetup(uid, pm);
  if (fno === -1) return;                              // error de red: se intenta en la próxima entrada
  const has = id => sv.mail.some(m => m.id === id);
  if (fno > 0 && !has("auto:founder")) {
    sv.mail.unshift(founderMail(fno));
  }
  if (pm > 0 && !has("auto:pioneer")) {
    sv.mail.unshift(pioneerMail(pm));
  }
  G.persist();
  try { G.updDots(); if (G.mailOpen()) G.renderMail(); } catch (e) {}
  if (fno > 0 || pm > 0) { try { G.showBanner("📬 ¡TIENES PREMIOS EN TU BUZÓN!"); } catch (e) {} }
}

// ---------- Seguridad (Paso 6) ----------
// Cada vez que entras, el juego revisa contra el servidor qué títulos te tocan
// de verdad. Si alguien se los puso a mano en su celular, se le quitan.
const BAD_NAME = /(mister\s*leo|misterleo|creador|drip\s*dash|admin|moderador)/i;
async function enforceFlags(uid) {
  const G = window.DDG; if (!G) return;
  await adminReady;
  if (window.DD_ADMIN) return;                         // el Creador no se toca
  let setup = {}, grant = {};
  try {
    const [u, g] = await Promise.all([getDoc(doc(db, "users", uid)), getDoc(doc(db, "grants", uid))]);
    setup = (u.exists() && u.data().setup) || {};
    grant = g.exists() ? g.data() : {};
  } catch (e) { return; }
  const sv = G.save; let fixed = false;
  const fix = (k, v) => { if (sv[k] !== v) { sv[k] = v; fixed = true; } };
  if (sv.creator) fix("creator", false);
  if (sv.influencer && !grant.influencer) fix("influencer", false);
  if (sv.tester && !grant.tester) fix("tester", false);
  const okFounder = grant.founder || (setup.founderNo > 0 ? setup.founderNo : 0);
  if (sv.founder && sv.founder !== okFounder) fix("founder", okFounder);
  const okPio = grant.pioMonth || setup.pioMonth || 0;
  if (sv.pioMonths && sv.pioMonths !== okPio) fix("pioMonths", okPio);
  if (["ml", "estrella"].includes(sv.banner) && !grant.influencer) fix("banner", "neon");
  if (["ml", "estrella"].includes(sv.pic) && !grant.influencer) fix("pic", "char");
  if (BAD_NAME.test(sv.name || "")) fix("name", "Jugador" + Math.floor(100 + Math.random() * 900));
  if (fixed) { G.persist(); try { G.updDots(); } catch (e) {} }
}


// ---------- Estado de la sesión ----------
onAuthStateChanged(auth, user => {
  if (user) {
    window.DD_USER = {
      uid: user.uid,
      email: user.email,
      name: user.displayName,
      photo: user.photoURL
    };
    box.classList.remove("wait");
    box.classList.add("hide");
    adminReady = checkAdmin(user.uid);
    syncOnLogin(user.uid).then(async reloading => {
      if (reloading) return;
      await ensureSetup(user.uid);
      await enforceFlags(user.uid);
      pushProfile(); checkMail(); pushScore(); window.DDFrSync(); loadRefState();
    });
    window.dispatchEvent(new CustomEvent("dd-login", { detail: window.DD_USER }));
  } else {
    curUid = null; synced = false; clearTimeout(pushTimer);
    window.DD_USER = null;
    box.classList.remove("hide", "wait");
    btn.disabled = false;
    window.dispatchEvent(new CustomEvent("dd-logout"));
  }
});

// ---------- Ranking semanal real (Paso 7) ----------
// Cada jugador sube su MEJOR carrera de la semana. El ranking muestra los 200 mejores.
const CREATOR_UID = "2lRS8iVYUUeUSFwHvZOT4bisaYn2";
let sentWeek = "", sentBest = 0;
async function pushScore() {
  if (!curUid || !window.DDWeek) return;
  const w = window.DDWeek(), best = Math.floor(w.best || 0);
  if (!w.id || best <= 0) return;
  if (w.id === sentWeek && best <= sentBest) return;
  await adminReady;
  const sv = window.DDG ? window.DDG.save : {};
  try {
    await setDoc(doc(db, "leaderboard", w.id, "scores", curUid), {
      score: best, name: String(sv.name || "Jugador").slice(0, 20), reg: sv.region || "",
      f: sv.founder && !(sv.hideTags || []).includes("founder") ? sv.founder : 0,
      pid: String(sv.uid || ""), cr: !!window.DD_ADMIN, updatedAt: serverTimestamp()
    }, { merge: true });
    sentWeek = w.id; sentBest = best;
  } catch (e) { console.warn("[DripDash] ranking:", e.code || e); }
}
window.DDLoadRank = async () => {
  if (!curUid || !window.DDWeek) return;
  const w = window.DDWeek();
  await pushScore();
  try {
    const q = await getDocs(query(collection(db, "leaderboard", w.id, "scores"), orderBy("score", "desc"), limit(200)));
    window.DDRANK = {
      list: q.docs.filter(d => d.id !== curUid).map(d => {
        const x = d.data();
        return { n: String(x.name || "Jugador"), s: x.score | 0, f: !!x.f, reg: x.reg || "", u: x.pid || "", cr: !!x.cr || d.id === CREATOR_UID };
      })
    };
  } catch (e) { console.warn("[DripDash] leer ranking:", e.code || e); window.DDRANK = window.DDRANK || { list: [] }; }
};

// ---------- Amigos reales (máximo 100; el Creador sin límite) ----------
const MAX_FRIENDS = 100;
window.DDP = window.DDP || {};                         // jugadores reales encontrados, por ID de 9 dígitos
function toPlayer(fuid, x) {
  return { uid: String(x.pid), fuid, name: String(x.name || "Jugador"), xp: x.xp | 0, region: x.region || "",
    pic: x.pic || "char", ban: x.ban || "neon", founder: x.founder | 0, verified: !!x.verified,
    creator: !!x.cr || fuid === CREATOR_UID, look: x.look || null };
}
async function loadProfile(fuid) {
  try { const p = await getDoc(doc(db, "profiles", fuid)); if (!p.exists()) return null;
    const pl = toPlayer(fuid, p.data()); window.DDP[pl.uid] = pl; return pl; } catch (e) { return null; }
}
window.DDFindPid = async pid => {
  try {
    const r = await getDoc(doc(db, "pids", String(pid)));
    if (!r.exists()) return null;
    return await loadProfile(r.data().uid);
  } catch (e) { console.warn("[DripDash] buscar ID:", e.code || e); return null; }
};
async function tryGet(ref) { try { const d = await getDoc(ref); return d.exists() ? d : null; } catch (e) { return null; } }
async function tryDel(ref) { try { await deleteDoc(ref); } catch (e) {} }

let frBusy = false;
window.DDFrSync = async () => {
  const G = window.DDG; if (!curUid || !G || frBusy) return;
  frBusy = true;
  try {
    const R = collection(db, "friendRequests");
    const [a, b] = await Promise.all([getDocs(query(R, where("from", "==", curUid))), getDocs(query(R, where("to", "==", curUid)))]);
    const list = new Set(), out = new Set(), inc = new Set(), who = {};
    for (const d of a.docs) { const x = d.data(); who[x.toPid] = x.to; (x.status === "accepted" ? list : out).add(String(x.toPid)); }
    for (const d of b.docs) { const x = d.data(); who[x.fromPid] = x.from; (x.status === "accepted" ? list : inc).add(String(x.fromPid)); }
    for (const p of list) { out.delete(p); inc.delete(p); }
    for (const p of out) inc.delete(p);                // si los dos se mandaron, cuenta como enviada
    await Promise.all(Object.entries(who).map(([pid, fuid]) => window.DDP[pid] ? null : loadProfile(fuid)));
    const sv = G.save, before = JSON.stringify(sv.fr || {});
    sv.fr = { list: [...list], out: [...out], inc: [...inc] };
    if (JSON.stringify(sv.fr) !== before) { G.persist(); try { G.updDots(); } catch (e) {} }
  } catch (e) { console.warn("[DripDash] amigos:", e.code || e); }
  finally { frBusy = false; }
};

window.DDFr = async (action, pid) => {
  const G = window.DDG; if (!curUid || !G) return;
  const sv = G.save, me = curUid, myPid = String(sv.uid || "");
  let t = window.DDP[pid] || await window.DDFindPid(pid);
  if (!t) { G.showBanner("❌ NO SE ENCONTRÓ EL JUGADOR"); return; }
  const tu = t.fuid, R = id => doc(db, "friendRequests", id);
  const full = () => !window.DD_ADMIN && (sv.fr?.list?.length || 0) >= MAX_FRIENDS;
  try {
    if (action === "send") {
      if (full()) { G.showBanner("🚫 LÍMITE DE 100 AMIGOS"); return; }
      const theirs = await tryGet(R(tu + "_" + me));
      if (theirs && theirs.data().status === "pending") {
        await updateDoc(R(tu + "_" + me), { status: "accepted" });
        G.showBanner("🤝 ¡AHORA SON AMIGOS!"); G.beep(1318, 0.2, "triangle");
      } else {
        await setDoc(R(me + "_" + tu), { from: me, to: tu, fromPid: myPid, toPid: String(pid), fromName: sv.name || "Jugador", status: "pending", createdAt: serverTimestamp() });
        G.showBanner("📨 SOLICITUD ENVIADA");
      }
    } else if (action === "acc") {
      if (full()) { G.showBanner("🚫 LÍMITE DE 100 AMIGOS"); return; }
      await updateDoc(R(tu + "_" + me), { status: "accepted" });
      G.showBanner("🤝 ¡AHORA SON AMIGOS!"); G.beep(1318, 0.2, "triangle");
    } else if (action === "can") {
      await tryDel(R(me + "_" + tu));
    } else if (action === "rej") {
      await tryDel(R(tu + "_" + me));
    } else if (action === "del") {
      await Promise.all([tryDel(R(me + "_" + tu)), tryDel(R(tu + "_" + me))]);
      G.showBanner("AMIGO ELIMINADO");
    }
  } catch (e) {
    console.warn("[DripDash] amistad:", e.code || e);
    G.showBanner("⚠️ NO SE PUDO, INTENTA DE NUEVO");
  }
  await window.DDFrSync();
};

// ---------- Invitaciones (código = ID de 9 dígitos) ----------
// El amigo nuevo escribe tu código (o entra con tu link ?ref=ID) en sus primeros 7 días.
// Cuenta como invitado tuyo cuando corre 1,000 m en una carrera.
const REF_DAYS = 7, REF_DIST = 1000;
let myRef = null, refEligible = false, refBusy = false;
async function loadRefState() {
  if (!curUid) return;
  const r = await tryGet(doc(db, "referrals", curUid));
  myRef = r ? r.data() : null;
  refEligible = false;
  if (!myRef && !window.DD_ADMIN) {
    const u = await tryGet(doc(db, "users", curUid));
    const at = u && u.data().setup && u.data().setup.at;
    const t = at && at.toDate ? at.toDate().getTime() : 0;
    refEligible = !!t && (Date.now() - t) < REF_DAYS * 864e5;
  }
  if (myRef && myRef.byPid && !window.DDP[myRef.byPid]) await loadProfile(myRef.by);
  // ¿llegó con un link de invitación?
  const q = new URLSearchParams(location.search).get("ref");
  if (q && /^\d{6,12}$/.test(q) && refEligible) await applyRef(q, true);
  await qualifyRef();
}
async function applyRef(pid, auto) {
  const G = window.DDG; if (!G || refBusy) return;
  const sv = G.save;
  if (!refEligible || myRef) { if (!auto) G.showBanner("⚠️ YA NO PUEDES USAR UN CÓDIGO"); return; }
  if (String(pid) === String(sv.uid)) { if (!auto) G.showBanner("⚠️ ESE ES TU PROPIO CÓDIGO"); return; }
  refBusy = true;
  try {
    const t = window.DDP[pid] || await window.DDFindPid(pid);
    if (!t) { G.showBanner("❌ CÓDIGO NO ENCONTRADO"); return; }
    await setDoc(doc(db, "referrals", curUid), { by: t.fuid, byPid: String(pid), qualified: false, at: serverTimestamp() });
    myRef = { by: t.fuid, byPid: String(pid), qualified: false };
    refEligible = false;
    G.showBanner("🤝 ¡TE INVITÓ " + String(t.name).toUpperCase() + "!"); G.beep(1318, 0.2, "triangle");
    try { await window.DDFr("send", String(pid)); } catch (e) {}
    await qualifyRef();
  } catch (e) {
    console.warn("[DripDash] invitación:", e.code || e);
    G.showBanner("⚠️ NO SE PUDO USAR EL CÓDIGO");
  } finally { refBusy = false; try { G.renderInv(); } catch (e) {} }
}
async function qualifyRef() {
  const G = window.DDG;
  if (!curUid || !G || !myRef || myRef.qualified) return;
  if ((G.save.best || 0) < REF_DIST) return;
  try { await updateDoc(doc(db, "referrals", curUid), { qualified: true, qualAt: serverTimestamp() }); myRef.qualified = true; }
  catch (e) { console.warn("[DripDash] invitación (1,000 m):", e.code || e); }
}
window.DDRefCount = async () => {
  const G = window.DDG; if (!curUid || !G) return;
  try {
    const q = await getDocs(query(collection(db, "referrals"), where("by", "==", curUid), where("qualified", "==", true)));
    const n = q.size, I = G.save.inv = G.save.inv || { n: 0, cl: [] };
    if (I.n !== n) { I.n = n; G.persist(); }
  } catch (e) { console.warn("[DripDash] contar invitados:", e.code || e); }
};
window.DDInvHook = el => {
  const G = window.DDG; if (!G || !el) return;
  const box = document.createElement("div");
  box.style.cssText = "border-radius:16px;padding:12px;background:rgba(255,255,255,.05);border:1px solid rgba(0,240,255,.45);text-align:left;display:flex;flex-direction:column;gap:8px";
  if (myRef) {
    const who = (window.DDP[myRef.byPid] || {}).name || ("ID " + myRef.byPid);
    box.innerHTML = myRef.qualified
      ? `<b style="color:#39ff88">✓ Contaste como invitado de ${escH(who)}</b>`
      : `<b>🤝 Te invitó ${escH(who)}</b><small style="color:#c3c7d1;font-weight:700">Corre 1,000 m en una carrera para que cuente como su invitado.</small>`;
  } else if (refEligible) {
    box.innerHTML = `<b style="color:#00f0ff">¿Te invitó un amigo?</b><small style="color:#c3c7d1;font-weight:700">Escribe su código (su ID de 9 números). Solo se puede en tus primeros 7 días.</small>
      <div style="display:flex;gap:8px"><input id="ddRefIn" inputmode="numeric" maxlength="12" placeholder="Código" style="flex:1;font:700 16px Barlow,sans-serif;padding:10px;border-radius:12px;border:2px solid rgba(255,255,255,.2);background:#171a22;color:#fff">
      <button id="ddRefGo" class="b" style="min-width:0;width:auto;min-height:44px;padding:8px 14px;font-size:14px">USAR</button></div>`;
    setTimeout(() => {
      const b = box.querySelector("#ddRefGo"), i = box.querySelector("#ddRefIn");
      if (b) b.onclick = () => { const v = (i.value || "").replace(/\D/g, ""); if (v.length < 6) { G.showBanner("ESCRIBE EL CÓDIGO COMPLETO"); return; } applyRef(v, false); };
    }, 0);
  } else return;
  el.insertBefore(box, el.children[1] || null);
};
function escH(t) { return String(t).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])); }

// ---------- Botón "Cerrar sesión" (al final del Perfil) ----------
function addLogoutButton() {
  const prof = document.getElementById("prof");
  if (!prof || document.getElementById("ddOut")) return;
  const wrap = document.createElement("div");
  wrap.style.cssText = "width:100%;max-width:520px;margin:18px auto 30px;text-align:center";
  wrap.innerHTML = `<p id="ddWho" style="margin:0 0 8px;font:600 13px Barlow,sans-serif;color:#9aa0ad"></p>
    <button id="ddOut" style="border:2px solid rgba(255,107,129,.6);background:transparent;color:#ff6b81;border-radius:24px;padding:10px 22px;font:800 15px Barlow,sans-serif">⏻ Cerrar sesión</button>`;
  prof.appendChild(wrap);
  const b = wrap.querySelector("#ddOut");
  let armed = false, t;
  b.onclick = async () => {
    if (!armed) { armed = true; b.textContent = "Toca otra vez para confirmar"; t = setTimeout(() => { armed = false; b.textContent = "⏻ Cerrar sesión"; }, 3000); return; }
    clearTimeout(t); b.disabled = true; b.textContent = "Cerrando…";
    await window.ddLogout();
  };
}
window.addEventListener("dd-login", e => {
  addLogoutButton();
  const w = document.getElementById("ddWho");
  if (w) w.textContent = "Conectado como " + (e.detail.email || "");
});

// Para cerrar sesión desde el juego: ddLogout()
window.ddLogout = async () => {
  // Guardar lo pendiente, pero sin esperar más de 4 segundos
  if (getFlag("dd_dirty") && synced) {
    try { await Promise.race([pushNow(), new Promise(r => setTimeout(r, 4000))]); } catch (e) {}
  }
  curUid = null; synced = false; clearTimeout(pushTimer); frozen = true;
  try { await Promise.race([signOut(auth), new Promise(r => setTimeout(r, 4000))]); } catch (e) {}
  location.reload();                                   // empezar limpio en la pantalla de inicio
};
window.DD_AUTH = auth;
window.DD_APP = app;
window.DD_DB = db;

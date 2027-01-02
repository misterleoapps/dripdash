// Drip Dash · Conexión con Firebase (Paso 1: inicio de sesión con Google)
// Este archivo va en el repositorio "dripdash" junto a index.html.
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {
  getAuth, GoogleAuthProvider, onAuthStateChanged,
  signInWithPopup, signInWithRedirect, getRedirectResult, signOut, signInWithCredential
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {
  getDatabase, ref as dref, set as dset, update as dupdate, get as dget, onValue, onDisconnect, remove as dremove, off as doff, goOffline, goOnline
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";
import {
  getFirestore, doc, getDoc, setDoc, addDoc, getDocs, collection,
  query, where, orderBy, limit, serverTimestamp, runTransaction, updateDoc, deleteDoc, Timestamp
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyCiUjM4A3Ru9UTI4fVlMbCC8cXsjBbDyOU",
  authDomain: "drip-dash-c0d28.firebaseapp.com",
  projectId: "drip-dash-c0d28",
  storageBucket: "drip-dash-c0d28.firebasestorage.app",
  messagingSenderId: "686856256236",
  appId: "1:686856256236:web:7ed64718289790921d03c9",
  measurementId: "G-B4TMEPPC44",
  databaseURL: "https://drip-dash-c0d28-default-rtdb.firebaseio.com"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
auth.languageCode = "es";
const db = getFirestore(app);
const rtdb = getDatabase(app);
const provider = new GoogleAuthProvider();
provider.setCustomParameters({ prompt: "select_account" });

// ---------- Pantalla de inicio de sesión ----------
const css = document.createElement("style");
css.textContent = `
#ddLogin{position:fixed;inset:0;z-index:99999;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:18px;padding:24px;text-align:center;
 background:radial-gradient(circle at 50% 30%,#2a1240 0%,#0d0f14 70%);font-family:Barlow,system-ui,sans-serif;color:#f4f4f2}
#ddLogin h1{margin:0;font:clamp(40px,12vw,64px)/1 Bungee,sans-serif;color:#fff;text-shadow:0 0 18px #ff2bd6,0 0 36px #ff7a1a}
#ddLogin .by{display:flex;align-items:center;gap:10px;margin-top:-4px;font:800 clamp(12px,3.7vw,18px)/1 Barlow,sans-serif;letter-spacing:.24em;white-space:nowrap;color:#9ff6ff;text-shadow:0 0 12px rgba(0,240,255,.75)}#ddLogin .by span{margin-right:-.24em}#ddLogin .by:before,#ddLogin .by:after{content:"";width:clamp(18px,8vw,40px);height:2px;border-radius:2px;background:linear-gradient(90deg,rgba(255,43,214,0),#ff2bd6)}#ddLogin .by:after{transform:scaleX(-1)}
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

const box = document.getElementById("ddLogin") || document.createElement("div");   // ya viene en index.html para tapar el menú desde el inicio
box.id = "ddLogin"; delete box.dataset.carga;
box.className = "wait";
box.innerHTML = `
  <h1>DRIP DASH</h1>
  <div class="by"><span>BY NOVALINE GAMES</span></div>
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

// ---------- App de Android (window.DDNative) ----------
// Dentro de la app, Google no deja iniciar sesión en ventanas web, así que la app
// abre el selector de cuentas nativo y nos manda el token aquí.
// WEB_CLIENT_ID: Firebase > Authentication > Método de acceso > Google > "ID de cliente web".
const WEB_CLIENT_ID = "686856256236-despm84564ku00i5eogrrpk229qncqh8.apps.googleusercontent.com";
const IN_APP = !!window.DDNative;
window.ddNativeLogin = async (idToken) => {
  try { await signInWithCredential(auth, GoogleAuthProvider.credential(idToken)); }
  catch (e) { err.textContent = MSG[e.code] ?? ("No se pudo entrar (" + (e.code || "error") + ")"); }
  btn.disabled = false;
};
window.ddNativeLoginErr = (code) => {
  btn.disabled = false;
  if (code === "cancel") return;
  if (code.startsWith("cancel ")) {
    const det = code.slice(7).trim();
    err.textContent = det ? ("Google no dejó entrar (" + det + ")") : "Cancelaste el inicio de sesión.";
    return;
  }
  err.textContent = code === "nocuenta" ? "No hay una cuenta de Google en este celular." : ("No se pudo entrar (" + code + ")");
};

btn.onclick = async () => {
  err.textContent = "";
  if (IN_APP) {
    if (!WEB_CLIENT_ID) { err.textContent = "Falta configurar el inicio de sesión de la app."; return; }
    btn.disabled = true;
    try { window.DDNative.googleSignIn(WEB_CLIENT_ID); } catch (e) { btn.disabled = false; err.textContent = "No se pudo abrir Google."; }
    return;
  }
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
  // Va chiquito y pegado abajo. En plena carrera solo salen los problemas, no los avisos de que todo está bien
  if (!bad && window.DDR && ["play", "count", "spec"].includes(window.DDR.state)) return;
  let t = document.getElementById("ddCloud");
  if (!t) {
    t = document.createElement("div"); t.id = "ddCloud";
    t.style.cssText = "position:fixed;left:50%;bottom:calc(5px + env(safe-area-inset-bottom));transform:translateX(-50%);z-index:99998;padding:3px 10px;border-radius:12px;font:700 11px/1.25 Barlow,system-ui,sans-serif;color:#fff;text-align:center;pointer-events:none;transition:opacity .4s;width:max-content;max-width:56vw";
    document.body.appendChild(t);
  }
  t.textContent = txt;
  if (bad && window.DDLogErr) window.DDLogErr("Aviso: " + txt);
  t.style.background = bad ? "rgba(200,30,60,.92)" : "rgba(20,140,80,.92)";
  t.style.opacity = "1";
  clearTimeout(t._h); t._h = setTimeout(() => { t.style.opacity = "0"; }, bad ? 6000 : 1800);
}

function setFlag(k, v) { try { v == null ? LS.removeItem(k) : rawSet(k, v); } catch (e) {} }
function getFlag(k) { try { return LS.getItem(k); } catch (e) { return null; } }

// Cada guardado en la nube lleva un número de versión ("rev"). El celular recuerda
// cuál fue la última versión que vio. Si la nube tiene una versión distinta, es que
// otro celular/pestaña guardó después: entonces gana la nube y NUNCA se pisa.
let pageOwner = getFlag("dd_uid");  // de quién es la partida que ESTA pestaña cargó en memoria
let allowIdentity = false;          // solo para "Restaurar cuenta del Creador"
// Si en OTRA pestaña se cambia de cuenta, esta pestaña tiene la partida vieja en memoria:
// se congela y recarga para que nunca la guarde encima de la otra cuenta.
window.addEventListener("storage", e => {
  if (e.key === "dd_uid" && e.newValue && e.newValue !== pageOwner) {
    frozen = true; synced = false; clearTimeout(pushTimer);
    location.reload();
  }
});
const pidOf = raw => { try { return String(JSON.parse(raw).uid || ""); } catch (e) { return ""; } };
let dirtySeq = 0, frozen = false;   // frozen: ya decidimos recargar → el juego NO puede escribir su partida vieja
const localRev = () => parseInt(getFlag("dd_rev") || "0", 10) || 0;
// Huella de las últimas partidas que ESTE celular mandó a la nube. Si la nube tiene una de ellas, no es de otro celular:
// solo faltó la respuesta (se cerró el juego o se cortó el internet), así que lo de aquí es igual o más nuevo y no se tira.
const sigOf = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return s.length + "." + (h >>> 0).toString(36); };
const sentList = () => { try { const a = JSON.parse(getFlag("dd_sent") || "[]"); return Array.isArray(a) ? a : []; } catch (e) { return []; } };
const markSent = (uid, data) => { const k = uid + ":" + sigOf(data); setFlag("dd_sent", JSON.stringify([k, ...sentList().filter(x => x !== k)].slice(0, 4))); };
const isMine = (uid, save) => typeof save === "string" && sentList().includes(uid + ":" + sigOf(save));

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

// ---------- Cortes de internet ----------
// La partida siempre queda en el celular. Si la nube no responde, se reintenta solo (5 s, 10 s, 20 s… máx. 60 s)
// y se avisa hasta el segundo intento seguido, para no asustar por un corte de un segundo.
const NET_ERR = new Set(["unavailable", "deadline-exceeded", "cancelled", "aborted", "internal", "unknown", "failed-precondition", "resource-exhausted"]);
let netFails = 0, netWarned = false, loginTimer = 0;
const netWait = () => Math.min(60000, 5000 * 2 ** Math.max(0, netFails - 1));
function cloudFail(e) {
  if (document.hidden && NET_ERR.has(e.code)) return;    // con el juego minimizado Android corta el internet: no es una falla
  netFails++;
  if (/^(permission-denied|unauthenticated)$/.test(e.code) && netFails < 3) return;   // se reintenta antes de avisar
  if (!NET_ERR.has(e.code)) { cloudToast("⚠️ Nube: " + (e.code || e.message || "error"), true); return; }
  if (netFails >= 2 && !netWarned) { netWarned = true; cloudToast("📶 Conexión débil. Tu partida está guardada en tu celular; se subirá sola.", true); }
}
function cloudOk() {
  if (netWarned) cloudToast("☁️ Conexión recuperada. Partida guardada.");
  netFails = 0; netWarned = false;
}
window.addEventListener("online", () => {
  if (!curUid || frozen) return;
  if (!synced) { if (loginTimer) { clearTimeout(loginTimer); loginTimer = 0; retryLogin(curUid); } }
  else if (getFlag("dd_dirty")) { clearTimeout(pushTimer); pushNow(); }
});
// No se reintenta a media carrera: si la nube tiene una partida más nueva, el juego se recarga
function retryLogin(uid) {
  loginTimer = 0;
  if (uid !== curUid || synced || frozen) return;
  if (window.DDBusy && window.DDBusy()) { loginTimer = setTimeout(retryLogin, 5000, uid); return; }
  adminReady = checkAdmin(uid);                        // también se vuelve a preguntar si es el Creador
  loginFlow(uid);
}

// Un guardado a la vez: si dos salían juntos, el segundo creía que "otro celular" había guardado y se perdía lo último que cambiaste
let pushing = null, pushAt = 0, pushMore = false;
function pushNow() {
  if (pushing && Date.now() - pushAt < 25000) { pushMore = true; return pushing; }
  pushAt = Date.now();
  const p = (async () => {
    do { pushMore = false; pushAt = Date.now(); await pushOnce(); } while (pushMore && pushing === p && synced && !frozen);
  })().finally(() => { if (pushing === p) pushing = null; });
  return pushing = p;
}
async function pushOnce() {
  if (!curUid || !synced || frozen) return;            // nunca subir antes de leer la nube ni mientras recarga
  const data = getFlag(KEY);
  if (!data) return;
  // Ahorro: si la partida es idéntica a la última que subimos, no se gasta nada en Firebase
  if (data === lastPushed) { setFlag("dd_dirty", null); return; }
  const uid = curUid, seq = dirtySeq, mine = localRev();
  let base = mine;
  await null;                                          // para que pushNow ya tenga marcado que hay uno en camino
  const u = auth.currentUser, ref = doc(db, "users", uid);
  let conflict = null;
  try {
    await runTransaction(db, async tx => {
      conflict = null; base = mine;
      const sn = await tx.get(ref);
      const cloudRev = sn.exists() ? (sn.data().rev || 0) : 0;
      if (sn.exists() && cloudRev > mine && isMine(uid, sn.data().save)) base = cloudRev;
      else if (sn.exists() && cloudRev !== mine) { conflict = { save: sn.data().save, rev: cloudRev }; return; }
      // Nunca guardar la partida de OTRO jugador (otro ID de 9 dígitos) encima de esta cuenta
      const cp = sn.exists() ? pidOf(sn.data().save) : "", lp = pidOf(data);
      if (cp && lp && cp !== lp && !allowIdentity) { conflict = { save: sn.data().save, rev: cloudRev }; return; }
      markSent(uid, data);
      tx.set(ref, { save: data, rev: base + 1, email: u?.email || null, name: u?.displayName || null, updatedAt: serverTimestamp() }, { merge: true });
    });
  } catch (e) {
    console.warn("[DripDash] No se pudo guardar en la nube:", e.code || e);
    cloudFail(e);
    // Permiso rechazado justo al iniciar sesión: a veces la llave de Google todavía no está lista → se renueva y se reintenta
    if (uid === curUid && (e.code === "permission-denied" || e.code === "unauthenticated") && netFails <= 3) {
      try { await u.getIdToken(true); } catch (e2) {}
      if (uid === curUid) { clearTimeout(pushTimer); pushTimer = setTimeout(pushNow, netWait()); }
    } else if (uid === curUid && NET_ERR.has(e.code)) { clearTimeout(pushTimer); pushTimer = setTimeout(pushNow, netWait()); }
    return;
  }
  cloudOk();
  if (dirtySeq === seq) allowIdentity = false;
  if (uid !== curUid) return;                          // cambió la sesión mientras tanto
  if (conflict) {                                      // otro dispositivo guardó después → gana la nube
    adoptCloud(uid, conflict.save, conflict.rev, "☁️ Cargando tu partida más reciente…");
    return;
  }
  setFlag("dd_rev", String(base + 1));
  lastPushed = data; lastPushAt = Date.now();
  if (dirtySeq === seq) setFlag("dd_dirty", null); else schedulePush();
  if (!toastShown) { toastShown = true; cloudToast("☁️ Guardado en la nube"); }   // solo la primera vez por sesión
  pushProfile();
  pushScore();
  qualifyRef();
}
// Se sube como máximo una vez cada 30 s (al salir o cambiar de app se sube al instante)
let lastPushed = null, lastPushAt = 0, toastShown = false;
const PUSH_GAP = 30000;
function schedulePush() {
  clearTimeout(pushTimer);
  pushTimer = setTimeout(pushNow, Math.max(1500, PUSH_GAP - (Date.now() - lastPushAt)));
}

// Cada vez que el juego guarda, marcamos "pendiente" y subimos a la nube
// Solo guarda la última pestaña que se usó. Si otra pestaña guardó después, esta tiene la partida vieja en memoria:
// en vez de escribirla encima, se recarga con la buena.
let myRaw = getFlag(KEY), oldTab = false;
function tabIsOld() {
  oldTab = true; frozen = true; synced = false; clearTimeout(pushTimer);
  if (!document.hidden && !(window.DDBusy && window.DDBusy())) { oldTab = false; safeReload(); }
}
document.addEventListener("visibilitychange", () => { if (oldTab && !document.hidden) { oldTab = false; safeReload(); } });
LS.setItem = function (k, v) {
  if (k === KEY && oldTab) { tabIsOld(); return; }
  if (k === KEY && frozen) return;                     // recargando: ignorar la partida vieja en memoria
  if (k === KEY) { const now = getFlag(KEY); if (now !== null && now !== myRaw) { tabIsOld(); return; } }
  rawSet(k, v);
  if (k === KEY) myRaw = v;
  if (k === KEY) { dirtySeq++; setFlag("dd_dirty", "1"); schedulePush(); if (synced) profSoon(); }
};
const rawRemove = LS.removeItem.bind(LS);
document.addEventListener("visibilitychange", () => { if (document.hidden && getFlag("dd_dirty")) { clearTimeout(pushTimer); pushNow(); } });
window.addEventListener("pagehide", () => { if (getFlag("dd_dirty")) { clearTimeout(pushTimer); pushNow(); } });

// Al volver al juego después de un rato: si jugaste en otro celular, se carga lo nuevo ANTES de que cambies algo aquí
let hidAt = 0;
async function freshCheck() {
  const uid = curUid; if (!uid || !synced || frozen || pushing || getFlag("dd_dirty") || (window.DDBusy && window.DDBusy())) return;
  try {
    const sn = await getDoc(doc(db, "users", uid)); if (!sn.exists()) return;
    const d = sn.data(), rev = d.rev || 0;
    if (uid !== curUid || !synced || frozen || pushing || getFlag("dd_dirty") || (window.DDBusy && window.DDBusy())) return;
    if (rev > localRev() && d.save && !isMine(uid, d.save)) adoptCloud(uid, d.save, rev, "☁️ Cargando tu partida más reciente…");
  } catch (e) {}
}
document.addEventListener("visibilitychange", () => { if (document.hidden) hidAt = Date.now(); else if (hidAt && Date.now() - hidAt > 60000) freshCheck(); });

async function syncOnLoginInner(uid) {
  const owner = getFlag("dd_uid");                     // de quién es la partida guardada en este celular
  // Esta pestaña tiene en memoria la partida de otra cuenta (se cambió de cuenta en otra pestaña)
  if (pageOwner && pageOwner !== uid && owner === uid) { frozen = true; synced = false; clearTimeout(pushTimer); safeReload(); return true; }
  let snap;
  try { snap = await getDoc(doc(db, "users", uid)); }
  catch (e) {
    console.warn("[DripDash] No se pudo leer la nube:", e.code || e);
    cloudFail(e);
    return null;                                       // sin leer la nube NO se sube nada
  }

  if (snap.exists()) {
    const d = snap.data(), cloudRev = d.rev || 0;
    // Misma cuenta y misma versión que la nube → la partida del celular está al día
    if (owner === uid && localRev() === cloudRev) { if (d.save === getFlag(KEY)) lastPushed = d.save; return false; }
    // Cualquier otro caso (otro celular guardó después, otra cuenta, navegador nuevo) → gana la nube
    // La nube tiene algo que mandó este mismo celular (no llegó la respuesta) → se sigue con la de aquí
    if (owner === uid && cloudRev > localRev() && isMine(uid, d.save) && pidOf(d.save) === pidOf(getFlag(KEY))) { setFlag("dd_rev", String(cloudRev)); if (d.save === getFlag(KEY)) lastPushed = d.save; else setFlag("dd_dirty", "1"); return false; }
    if (!d.save) { setFlag("dd_uid", uid); pageOwner = uid; setFlag("dd_rev", String(cloudRev)); return false; }
    if (adoptCloud(uid, d.save, cloudRev)) return true;
    return false;
  }
  if (!owner || owner === uid) {
    // Cuenta nueva y la partida de este celular es suya → se sube tal cual
    setFlag("dd_uid", uid); pageOwner = uid; setFlag("dd_rev", "0");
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
  if (curUid !== uid || !lb || lb.uid !== uid) { lb = null; sentWeek = ""; sentBest = 0; clearTimeout(scoreTimer); }
  curUid = uid;
  const r = await syncOnLoginInner(uid);
  if (r === null) {                                    // no se pudo leer: no tocar nada y probar otra vez
    if (uid === curUid) { clearTimeout(loginTimer); loginTimer = setTimeout(retryLogin, netWait(), uid); }
    return true;
  }
  if (!r) cloudOk();
  if (!r) { synced = true; if (getFlag("dd_dirty") || !getFlag("dd_rev") || localRev() === 0) schedulePush(); }
  return r;
}

// ---------- Copias de seguridad (una por día, se guardan las últimas 7) ----------
// users/{uid}/backups/{AAAA-MM-DD} = partida tal como estaba al abrir el juego ese día
const dayId = (d = new Date()) => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
async function makeBackup(uid) {
  try {
    const day = dayId(), fk = "dd_bk_" + uid;
    if (getFlag(fk) === day || uid !== curUid || !synced) return;
    const data = getFlag(KEY); if (!data) return;
    try { await setDoc(doc(db, "users", uid, "backups", day), { save: data, rev: localRev(), at: serverTimestamp() }); }
    catch (e) { if (e.code !== "permission-denied") throw e; }   // ya existe la de hoy
    setFlag(fk, day);
    const all = await getDocs(collection(db, "users", uid, "backups"));
    const ids = all.docs.map(d => d.id).sort().reverse();
    for (const id of ids.slice(7)) await deleteDoc(doc(db, "users", uid, "backups", id));
  } catch (e) { console.warn("[DripDash] copia de seguridad:", e.code || e); }
}

// ---------- Perfil público (para encontrar jugadores por su ID de 9 dígitos) ----------
let lastProfile = "", lastFace = "", profBusy = null, profBusyAt = 0, profMore = false, profTimer = 0, profTries = 0, pidOk = "";
// Lo que los demás VEN de ti. Si cambia, se publica en unos segundos, sin esperar al guardado de cada 30 s
// (antes, si cambiabas banner y luego foto, la foto tardaba o no llegaba a los demás)
const faceOf = sv => JSON.stringify([sv.uid, sv.name, sv.region, sv.pic, sv.banner, sv.rkBadge, sv.look, sv.vit, sv.hideTags, !!sv.hideOn]);
function profSoon() { clearTimeout(profTimer); profTimer = setTimeout(profCheck, 2500); }
function profCheck() {
  clearTimeout(profTimer);
  if (!curUid || !synced || frozen || getFlag("dd_uid") !== curUid) return;
  let sv; try { sv = JSON.parse(getFlag(KEY) || "{}"); } catch (e) { return; }
  if (sv.uid && faceOf(sv) !== lastFace) return pushProfile();
}
document.addEventListener("visibilitychange", () => { profTries = 0; profCheck(); });   // al salir o volver: lo que falte se publica ya
// 🗓️ Día en que se creó la cuenta: lo pone el servidor en pids/{ID}. Ni el jugador ni su celular lo pueden cambiar
const SINCE = {};
window.DDSince = async pid => {
  pid = String(pid || ""); if (!pid || !curUid) return 0;
  if (SINCE[pid]) return SINCE[pid];
  try { const d = await getDoc(doc(db, "pids", pid)); return SINCE[pid] = d.exists() ? Number(d.data().since) || 0 : 0; } catch (e) { return 0; }
};
async function sinceCheck(uid) {
  const pid = String((window.DDG && window.DDG.save.uid) || ""), k = "dd_since_" + uid + "_" + pid;
  if (!pid || getFlag(k)) return;
  try {
    const tok = await auth.currentUser.getIdToken();
    const r = await fetch(ECO_URL, { method: "POST", headers: { Authorization: "Bearer " + tok, "Content-Type": "application/json" }, body: JSON.stringify({ op: "since", pid }) });
    const j = await r.json(); if (r.ok && j.since) { SINCE[pid] = j.since; setFlag(k, "1"); }
  } catch (e) {}
}
// 🎖️ Medallas de pases: pe = Pases Élite que registró el servidor, pc = los que completó. Las reglas de Firestore no aceptan un pase que no esté en la billetera
function passMedals(sv) {
  const ok = a => [...new Set((Array.isArray(a) ? a : []).map(String))].filter(x => /^T\d{1,2}$/.test(x)).slice(0, 40);
  const pe = ok(window.DD_ADMIN && sv.pass && sv.pass.elite ? [...(sv.psE || []), sv.pass.season] : sv.psE);
  return { pe, pc: ok(sv.psC).filter(x => pe.includes(x)) };
}
// Una publicación a la vez y siempre con lo más nuevo: así una vieja y lenta no pisa a la nueva. Si falla, se reintenta
function pushProfile() {
  if (profBusy && Date.now() - profBusyAt < 30000) { profMore = true; return profBusy; }
  profBusyAt = Date.now();
  const p = (async () => { do { profMore = false; await pushProfileOnce(); } while (profMore && profBusy === p); })().finally(() => { if (profBusy === p) profBusy = null; });
  return profBusy = p;
}
async function pushProfileOnce() {
  const uid = curUid; if (!uid) return;
  await null;                                          // para que pushProfile ya tenga marcado que hay una en camino
  let sv; try { sv = JSON.parse(getFlag(KEY) || "{}"); } catch (e) { return; }
  if (!sv.uid) return;
  const face = faceOf(sv);
  const again = e => {
    console.warn("[DripDash] perfil:", e.code || e.message || e);
    if (uid === curUid && profTries++ < 4) { clearTimeout(profTimer); profTimer = setTimeout(pushProfile, 4000 * profTries); }
  };
  const prof = {
    pid: String(sv.uid), name: sv.name || "Jugador", xp: sv.xp || 0, region: sv.region || "",
    pic: sv.pic || "char", ban: sv.banner || "neon", founder: sv.founder || 0,
    verified: !!sv.influencer, mod: !!sv.mod, cr: !!window.DD_ADMIN, look: sv.look || null,
    hide: (sv.hideTags || []).slice(0, 30).map(String), rkb: Number.isInteger(sv.rkBadge) ? sv.rkBadge : null,   // insignias que el jugador eligió ocultar
    vit: (Array.isArray(sv.vit) ? sv.vit : []).slice(0, 2).map(x => String(x || "").slice(0, 26)),   // vitrina: 2 cosas para presumir
    hs: !!sv.hideOn,                                   // eligió aparecer desconectado: tampoco se enseña su última vez
    ...passMedals(sv)
  };
  const key = JSON.stringify(prof);
  if (key === lastProfile) { lastFace = face; return; }
  if (!window.DD_ADMIN && BAD_NAME.test(prof.name)) return;
  if (pidOk !== uid + prof.pid) try {
    const pref = doc(db, "pids", prof.pid), ps = await getDoc(pref);
    if (!ps.exists()) await setDoc(pref, { uid: curUid });
    else if (ps.data().uid !== curUid) { console.warn("[DripDash] ese ID ya es de otro jugador"); return; }
    pidOk = uid + prof.pid;
  } catch (e) { again(e); return; }
  if (uid !== curUid) return;                          // cambió la sesión mientras tanto
  try { await waitMax(setDoc(doc(db, "profiles", uid), { ...prof, updatedAt: serverTimestamp() }, { merge: true }), 12000); lastProfile = key; lastFace = face; profTries = 0; }
  catch (e) { again(e); }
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
    // Ahorro de lecturas: guardamos la fecha del último mensaje visto y solo pedimos los más nuevos.
    // Si no hay nada nuevo, Firebase cobra 1 lectura en vez de hasta 100.
    const ck = "dd_mcur_" + curUid; let cur = {};
    try { cur = JSON.parse(localStorage.getItem(ck) || "{}"); } catch (e) {}
    const qy = (col, c) => c ? query(col, where("createdAt", ">", new Timestamp(c[0], c[1])), orderBy("createdAt", "asc"), limit(50))
                             : query(col, orderBy("createdAt", "desc"), limit(50));
    const [bc, mine] = await Promise.all([
      getDocs(qy(collection(db, "broadcast"), cur.b)),
      getDocs(qy(collection(db, "mail", curUid, "items"), cur.m))
    ]);
    const maxTs = (docs, old) => { let o = old; for (const d of docs) { const t = d.data().createdAt; if (t && t.seconds != null && (!o || t.seconds > o[0] || (t.seconds === o[0] && t.nanoseconds > o[1]))) o = [t.seconds, t.nanoseconds]; } return o; };
    const sv = G.save;
    sv.mailSeen = sv.mailSeen || [];
    sv.mail = sv.mail || [];
    let added = 0;
    const born = Date.parse(auth.currentUser?.metadata?.creationTime || "") || 0;
    const take = (prefix, d) => {
      const key = prefix + d.id;
      if (sv.mailSeen.includes(key)) return;
      const m = d.data();
      sv.mailSeen.push(key);
      // Regalos con límite: si tu cuenta se creó después, o ya venció, no te llega
      if (m.maxJoin && born && born > m.maxJoin) return;
      if (m.until && Date.now() > m.until) return;
      sv.mail.unshift({
        id: key,
        from: String(m.from || "Equipo Drip Dash"),
        title: String(m.title || "Mensaje"),
        body: String(m.body || ""),
        rewards: cleanRewards(m.rewards),
        exp: Number(m.until) || 0,
        date: fmtDate(m.createdAt)
      });
      added++;
    };
    // del más viejo al más nuevo, para que el más nuevo quede arriba
    const asc = docs => [...docs].sort((x, y) => { const a = x.data().createdAt, b = y.data().createdAt; return (a ? a.toMillis() : 0) - (b ? b.toMillis() : 0); });
    asc(bc.docs).forEach(d => take("b:", d));
    asc(mine.docs).forEach(d => take("m:", d));
    try { localStorage.setItem(ck, JSON.stringify({ b: maxTs(bc.docs, cur.b), m: maxTs(mine.docs, cur.m) })); } catch (e) {}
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
setInterval(() => { if (document.hidden || (window.DDR && ["play", "spec"].includes(window.DDR.state))) return; checkMail(); if (window.DDFrPeek) window.DDFrPeek(); }, 120000);
document.addEventListener("visibilitychange", () => { if (!document.hidden) { checkMail(); if (window.DDFrPeek) window.DDFrPeek(); } });
document.addEventListener("click", e => { if (e.target.closest && e.target.closest("#bMail,#bMail2")) checkMail(); }, true);

// ---------- Enviar regalos (solo el Creador / admins) ----------
window.DD_ADMIN = false;
let adminReady = Promise.resolve();
async function checkAdmin(uid) {
  try { window.DD_ADMIN = (await getDoc(doc(db, "admins", uid))).exists(); }
  catch (e) { window.DD_ADMIN = false; }
}
window.DDSend = async ({ to, pid, from, title, body, rewards, maxJoin, until }) => {
  if (!window.DD_ADMIN) throw new Error("Tu cuenta no tiene permiso de Creador en el servidor.");
  if ((rewards || []).some(r => r.t === "elite") && !window.DDEliteSrv) throw new Error("Primero pega el Worker nuevo en Cloudflare y vuelve a abrir el juego.");
  const msg = { from, title, body, rewards: cleanRewards(rewards), createdAt: serverTimestamp(), by: curUid };
  // Límites (solo para "Todos"): maxJoin = solo cuentas creadas hasta esa fecha; until = se puede reclamar hasta esa fecha
  if (to === "all") { if (maxJoin > 0) msg.maxJoin = maxJoin; if (until > 0) msg.until = until; }
  if (to === "one") {
    const q = await getDocs(query(collection(db, "profiles"), where("pid", "==", String(pid)), limit(1)));
    if (q.empty) throw new Error("No se encontró ningún jugador con ese ID. Revísalo antes de enviar.");
    const target = q.docs[0];
    await addDoc(collection(db, "mail", target.id, "items"), msg);
    if (target.id === curUid) checkMail();
    return { name: target.data().name || "jugador" };
  }
  if (to === "infl" || to === "mod") {   // 🎬 influencers o 🔨 moderadores: a cada uno le llega a su buzón
    const mod = to === "mod";
    const q = await getDocs(query(collection(db, "grants"), where(mod ? "mod" : "influencer", "==", true), limit(500)));
    if (q.empty) throw new Error(mod ? "Todavía no hay moderadores. Agrégalos primero en tu Panel." : "Todavía no hay influencers aprobados.");
    await Promise.all(q.docs.map(d => addDoc(collection(db, "mail", d.id, "items"), msg)));
    if (q.docs.some(d => d.id === curUid)) checkMail();
    return { name: q.size + (mod ? (q.size === 1 ? " moderador" : " moderadores") : q.size === 1 ? " influencer" : " influencers") };
  }
  await addDoc(collection(db, "broadcast"), msg);
  checkMail();
  return { name: "todos" };
};

// ---------- Reglas automáticas (Paso 4) ----------
// LAUNCH: fecha del lanzamiento oficial. Antes de esa fecha todos cuentan como Pionero del mes 1.
const LAUNCH = null; // ej: new Date("2027-02-01T00:00:00-08:00")
const isTbNo = n => n >= 1 && n <= 12;               // Fundadores #001–#012 = los 12 Tester Beta (número revisado por el servidor)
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
// 🎭 Tester Beta: el servidor revisa (una vez por cuenta en cada celular) si este Gmail está en la lista secreta
async function testerCheck(uid) {
  const k = "dd_tchk_" + uid;
  try { if (localStorage.getItem(k)) return 0; } catch (e) {}
  try {
    const tok = await auth.currentUser.getIdToken();
    const r = await fetch(ECO_URL, { method: "POST", headers: { Authorization: "Bearer " + tok, "Content-Type": "application/json" }, body: JSON.stringify({ op: "tester" }) });
    const j = await r.json();
    if (!r.ok || j.error) return 0;                    // si falla, se vuelve a intentar en la próxima entrada
    try { localStorage.setItem(k, "1"); } catch (e) {}
    return j.tester || 0;
  } catch (e) { return 0; }
}
// 🎟️ Regalo de la beta: el servidor deja el Pase Élite en el buzón de los 17 (una sola vez por cuenta)
let betaErr = "";
async function betaGift(uid) {
  const fk = "dd_beta2_" + uid;
  if (!uid || getFlag(fk) === "1") return;
  try {
    const r = await window.DDEco.call({ op: "beta" });
    if (!r || !("beta" in r)) throw new Error("el servidor no respondió");
    betaErr = "";
    if (r.beta) setFlag(fk, "1");
    if (window.DD_ADMIN && !getFlag("dd_betaok")) { setFlag("dd_betaok", "1"); cloudToast("🎟️ Servidor listo: el regalo de la beta está activo"); }
  } catch (e) {
    const m = String(e.message || e); console.warn("[DripDash] regalo beta:", m);
    if (window.DD_ADMIN) cloudToast("⚠️ Regalo de la beta: " + (m === "Operación inválida" ? "falta publicar (Deploy) el Worker nuevo" : m), true);
    else if (m !== betaErr && window.DDLogErr) window.DDLogErr("Regalo beta: " + m);
    betaErr = m;
  }
}
// Al abrir el Buzón se vuelve a buscar (máximo cada 15 s): así un corte de internet al entrar no te deja sin tu regalo
let mailAt = 0;
window.DDMail = async () => {
  if (!curUid || !synced || Date.now() - mailAt < 15000) return;
  mailAt = Date.now(); await betaGift(curUid); await checkMail();
};
async function ensureSetup(uid) {
  const G = window.DDG; if (!G) return;
  const ref = doc(db, "users", uid);
  let data = {};
  try { const sn = await getDoc(ref); data = sn.exists() ? sn.data() : {}; } catch (e) { return; }
  await adminReady;
  if (!window.DD_ADMIN && !(data.setup && data.setup.role === "tester") && await testerCheck(uid)) {
    try { const sn = await getDoc(ref); data = sn.exists() ? sn.data() : {}; } catch (e) { return; }
    if (G.save.founder && data.setup && G.save.founder !== data.setup.founderNo) G.save.founder = data.setup.founderNo;
  }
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
  if (sv.mod && !grant.mod) fix("mod", false);
  if (sv.tester && !grant.tester) fix("tester", false);
  const okFounder = grant.founder || (setup.founderNo > 0 ? setup.founderNo : 0);
  if (sv.founder && sv.founder !== okFounder) fix("founder", okFounder);
  const okPio = grant.pioMonth || setup.pioMonth || 0;
  if (sv.pioMonths && sv.pioMonths !== okPio) fix("pioMonths", okPio);
  if (["ml", "estrella", "viral"].includes(sv.banner) && !grant.influencer) fix("banner", "neon");
  if (["ml", "estrella", "viral"].includes(sv.pic) && !grant.influencer) fix("pic", "char");
  if (sv.banner === "ley" && !grant.mod) fix("banner", "neon");
  if (sv.pic === "ley" && !grant.mod) fix("pic", "char");
  if (BAD_NAME.test(sv.name || "")) fix("name", "Jugador" + Math.floor(100 + Math.random() * 900));
  if (fixed) { G.persist(); try { G.updDots(); } catch (e) {} }
}


// ---------- Estado de la sesión ----------
function loginFlow(uid) {
  syncOnLogin(uid).then(async reloading => {
    if (reloading) return;
    await ensureSetup(uid);
    await enforceFlags(uid);
    pushProfile().then(() => sinceCheck(uid)); betaGift(uid).finally(checkMail); pushScore(); window.DDFrSync(); loadRefState(); listenInvites(); adminReady.then(loadEvents);
    makeBackup(uid);
    ecoLoad();
  });
}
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
    clearTimeout(loginTimer); loginTimer = 0;
    loginFlow(user.uid);
    window.dispatchEvent(new CustomEvent("dd-login", { detail: window.DD_USER }));
  } else {
    if (curUid) prLost();
    curUid = null; synced = false; clearTimeout(pushTimer);
    window.DD_USER = null;
    box.classList.remove("hide", "wait");
    btn.disabled = false;
    window.dispatchEvent(new CustomEvent("dd-logout"));
  }
});

// ---------- Ranking semanal real (Paso 7) ----------
// Cada jugador sube su MEJOR carrera de la semana. El ranking muestra los 200 mejores.
const CREATOR_UID = "2lRS8iVYUUeUSFwHvZ0T4bisaYn2";
let sentWeek = "", sentBest = 0;
// Reglas: el documento de la semana se crea con score 0 y la hora (runAt); después solo se acepta
// un récord si ya pasó el tiempo para correrlo (40 ms por metro desde runAt).
const MS_PER_M = 40;
let lb = null;                                         // { uid, w, score, runAt } de esta semana
let scoreBusy = null, scoreTimer = 0, scoreTries = 0;
function lbFields(sv) {
  return { name: String(sv.name || "Jugador").slice(0, 20), reg: sv.region || "",
    f: sv.founder && !(sv.hideTags || []).includes("founder") && !(sv.founder <= 12 && (sv.hideTags || []).includes("tester")) ? sv.founder : 0,   // con el número sale la B de Tester Beta: si la oculta, no se manda
    pid: String(sv.uid || ""), cr: !!window.DD_ADMIN, v: !!sv.influencer, md: !!sv.mod, updatedAt: serverTimestamp() };
}
// Lo que se ve junto al puntaje (nombre, V dorada de influencer, ★ de Fundador, país)
const lbTag = x => JSON.stringify([x.name || "", !!x.v, x.f | 0, x.reg || "", ...(x.md ? [1] : [])]);
// Si eso cambió después de tu récord (p. ej. te aprobaron como influencer), se actualiza sin esperar a que lo superes
async function lbRefreshTag(uid, st) {
  if (window.DD_ADMIN || !st || st.uid !== uid || !(st.score > 0) || !st.runAt) return;
  const f = lbFields(window.DDG ? window.DDG.save : {}), tag = lbTag(f);
  if (st.tag === tag || st.tagBad === tag) return;
  const wait = st.runAt + st.score * MS_PER_M - srvNow();
  if (wait > 0) { scoreLater(wait + 2000); return; }   // las reglas piden el mismo tiempo que para un récord
  try { await setDoc(doc(db, "leaderboard", st.w, "scores", uid), { ...f, score: st.score }, { merge: true }); st.tag = tag; }
  catch (e) { st.tagBad = tag; console.warn("[DripDash] insignia del ranking:", e.code || e); }
}
// Deja listo el documento de la semana. Primero se LEE: actualizar uno que no existe da
// "permission-denied" (no "not-found") y así los jugadores nuevos nunca entraban al ranking.
async function lbEnsure(wid) {
  const uid = curUid;
  if (lb && lb.uid === uid && lb.w === wid) return lb;
  const ref = doc(db, "leaderboard", wid, "scores", uid), sn = await getDoc(ref);
  if (sn.exists()) {
    const x = sn.data();
    lb = { uid, w: wid, score: x.score | 0, runAt: x.runAt && x.runAt.toMillis ? x.runAt.toMillis() : 0, tag: lbTag(x) };
  } else {
    const f = lbFields(window.DDG ? window.DDG.save : {});
    await setDoc(ref, { ...f, score: 0, runAt: serverTimestamp() });
    lb = { uid, w: wid, score: 0, runAt: srvNow(), fresh: true, tag: lbTag(f) };
  }
  return lb;
}
const scorePending = () => { const w = window.DDWeek(), b = Math.floor(w.best || 0); return b > 0 && !(w.id === sentWeek && b <= sentBest); };
window.DDRunStart = async () => {
  if (!curUid || !window.DDWeek || window.DD_ADMIN) return;
  try {
    // Un récord sin subir va primero: si se marcara otra hora de inicio, las reglas lo rechazarían
    if (scorePending()) { await pushScore(); if (scorePending()) return; }
    const w = window.DDWeek(); if (!w.id) return;
    const st = await lbEnsure(w.id);
    if (st.fresh) { st.fresh = false; return; }
    if (!st.runAt || !scorePending()) {
      await updateDoc(doc(db, "leaderboard", w.id, "scores", curUid), { runAt: serverTimestamp() });
      st.runAt = srvNow();
    }
  } catch (e) { lb = null; console.warn("[DripDash] inicio de carrera:", e.code || e); }
};
function scoreLater(ms) { clearTimeout(scoreTimer); scoreTimer = setTimeout(pushScore, Math.max(1500, ms)); }
function pushScore() {
  if (!scoreBusy) scoreBusy = pushScoreInner().finally(() => { scoreBusy = null; });
  return scoreBusy;
}
window.DDScore = pushScore;                            // el juego lo llama al terminar cada carrera
async function pushScoreInner() {
  if (!curUid || !window.DDWeek) return;
  if (!scorePending()) { if (lb && lb.w === window.DDWeek().id) await lbRefreshTag(curUid, lb); return; }
  await adminReady;
  const uid = curUid, w = window.DDWeek(), best = Math.floor(w.best || 0);
  if (!w.id) return;
  try {
    if (!window.DD_ADMIN) {
      const st = await lbEnsure(w.id);
      if (uid !== curUid) return;
      if (st.score >= best) { sentWeek = w.id; sentBest = st.score; await lbRefreshTag(uid, st); return; }
      const wait = st.runAt + best * MS_PER_M - srvNow();
      if (st.runAt && wait > 0) { scoreLater(wait + 2000); return; }   // todavía no lo aceptan: se sube solo más tarde
      if (!st.runAt) {
        await updateDoc(doc(db, "leaderboard", w.id, "scores", uid), { runAt: serverTimestamp() });
        st.runAt = srvNow(); scoreLater(best * MS_PER_M + 2000); return;
      }
    }
    const f = lbFields(window.DDG ? window.DDG.save : {});
    await setDoc(doc(db, "leaderboard", w.id, "scores", uid), { ...f, score: best }, { merge: true });
    if (uid !== curUid) return;
    if (lb) { lb.score = best; lb.tag = lbTag(f); }
    sentWeek = w.id; sentBest = best; scoreTries = 0;
  } catch (e) {
    lb = null; console.warn("[DripDash] ranking:", e.code || e);
    if (++scoreTries <= 5) scoreLater(20000 * scoreTries);
  }
}
// 📅 Ranking anual: lo arma el servidor (ruta /rank con "Y2027") y lo guarda en rankTop/Y2027
let yearBusy = null, yearAt = 0;
window.DDLoadYear = y => { if (!yearBusy) yearBusy = loadYear(y).finally(() => { yearBusy = null; }); return yearBusy; };
async function loadYear(y) {
  if (!curUid) return;
  const O = window.DDYR;
  if (O && O.y === y && !O.err && Date.now() - yearAt < 120000) return;
  const use = list => { window.DDYR = { y, list: list.filter(x => x.id !== curUid && x.s > 0).map(x => ({ n: String(x.n || "Jugador"), s: x.s | 0, f: !!x.f, reg: x.reg || "", u: x.u || "", cr: !!x.cr || x.id === CREATOR_UID, v: !!x.v, md: !!x.md, tb: isTbNo(x.f) })) }; yearAt = Date.now(); };
  let old = null;
  try {
    const t = await waitMax(getDoc(doc(db, "rankTop", "Y" + y)), 6000);
    if (t.exists()) { old = t.data().list || []; if (Math.abs(srvNow() - (t.data().at || 0)) < 16 * 60e3) { use(old); return; } }
  } catch (e) {}
  try {
    const tok = await waitMax(auth.currentUser.getIdToken(), 6000);
    const j = await waitMax(fetch(PRIZE_URL + "/rank", { method: "POST", headers: { Authorization: "Bearer " + tok, "Content-Type": "application/json" }, body: JSON.stringify({ w: "Y" + y }) })
      .then(async r => { const j = await r.json(); if (!r.ok || !Array.isArray(j.list)) throw new Error(j.error || r.status); return j; }), 12000);
    use(j.list); return;
  } catch (e) { console.warn("[DripDash] ranking anual:", e.message || e); }
  if (old) use(old); else window.DDYR = { y, list: [], err: 1 };
}
let rankAt = { w: "", t: 0 };
const waitMax = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(Object.assign(new Error("tardó demasiado"), { code: "lento" })), ms))]);
let rankBusy = null;
// Tres caminos independientes: si uno falla, se prueba el siguiente. Si fallan todos, DDRANK.err dice por qué
// (antes se quedaba vacío y el juego decía "eres el único" aunque hubiera más jugadores).
window.DDLoadRank = () => { if (!rankBusy) rankBusy = loadRank().finally(() => { rankBusy = null; }); return rankBusy; };
async function loadRank() {
  if (!curUid || !window.DDWeek) return;
  try { await waitMax(pushScore(), 5000); } catch (e) {}   // subir tu récord nunca debe frenar la lista
  const w = window.DDWeek(), R = window.DDRANK;
  if (R && R.w === w.id && !R.err && Date.now() - rankAt.t < 120000) return;
  const useList = list => {
    window.DDRANK = { w: w.id, list: list.filter(x => x.id !== curUid && x.s > 0).map(x => ({
      n: String(x.n || "Jugador"), s: x.s | 0, f: !!x.f, reg: x.reg || "", u: x.u || "", cr: !!x.cr || x.id === CREATOR_UID, v: !!x.v, md: !!x.md, tb: isTbNo(x.f) })) };
    rankAt = { w: w.id, t: Date.now() };
  };
  const errs = []; let old = null;
  const bad = (n, e) => { errs.push(n + ":" + (e.code || e.message || e)); console.warn("[DripDash] ranking " + n + ":", e.message || e.code || e); };
  // 1) Top ya calculado por el servidor: 1 sola lectura
  try {
    const t = await waitMax(getDoc(doc(db, "rankTop", w.id)), 6000);
    if (t.exists()) { old = t.data().list || []; if (Math.abs(srvNow() - (t.data().at || 0)) < 6 * 60e3) { useList(old); return; } }
  } catch (e) { bad("A", e); }
  // 2) Viejo o no existe: el servidor lo vuelve a armar (máximo cada 5 min)
  try {
    const tok = await waitMax(auth.currentUser.getIdToken(), 6000);
    const j = await waitMax(fetch(PRIZE_URL + "/rank", { method: "POST", headers: { Authorization: "Bearer " + tok, "Content-Type": "application/json" }, body: JSON.stringify({ w: w.id }) })
      .then(async r => { const j = await r.json(); if (!r.ok || !Array.isArray(j.list)) throw new Error(j.error || r.status); return j; }), 9000);
    useList(j.list); return;
  } catch (e) { bad("B", e); }
  // 3) Plan B (si el servidor falla): leer el ranking directo como antes
  try {
    const q = await waitMax(getDocs(query(collection(db, "leaderboard", w.id, "scores"), orderBy("score", "desc"), limit(200))), 9000);
    if (q.empty && q.metadata && q.metadata.fromCache) throw new Error("sin conexión");   // sin red, Firebase devuelve una lista vacía sin avisar
    useList(q.docs.map(d => { const x = d.data(); return { id: d.id, n: x.name, s: x.score, f: x.f, reg: x.reg, u: x.pid, cr: x.cr, v: x.v, md: x.md }; })); return;
  } catch (e) { bad("C", e); }
  if (old) { useList(old); return; }                   // mejor una lista de hace rato que ninguna
  if (R && R.w === w.id && R.list.length) return;      // conserva la última lista buena
  window.DDRANK = { w: w.id, list: [], err: errs.join(" · ").slice(0, 160) };
  if (window.DDLogErr) window.DDLogErr("Ranking: " + window.DDRANK.err);
}

// ---------- Reportar jugadores ----------
// reports/{miUid}_{suUid}: un reporte por pareja; solo el Creador los lee y los resuelve
const REP_OK = ["nombre", "voz", "trampa", "spam", "otro"];
window.DDReport = async ({ pid, name, reason, note }) => {
  if (!curUid || !REP_OK.includes(reason)) throw new Error("datos");
  let fuid = window.DDP && window.DDP[pid] && window.DDP[pid].fuid;
  if (!fuid) { const r = await getDoc(doc(db, "pids", String(pid))); if (!r.exists()) throw new Error("no existe"); fuid = r.data().uid; }
  if (fuid === curUid) throw new Error("tú mismo");
  const vis = id => { const el = document.getElementById(id); return el && !el.classList.contains("hidden"); };
  const place = vis("lobby") || vis("race") ? "sala" : vis("rank") ? "ranking" : "perfil";
  const sv = window.DDG ? window.DDG.save : {};
  try {
    await setDoc(doc(db, "reports", curUid + "_" + fuid), {
      from: curUid, to: fuid, pid: String(pid), name: String(name || "Jugador").slice(0, 20),
      fromPid: String(sv.uid || ""), fromName: String(sv.name || "Jugador").slice(0, 20),
      reason, note: String(note || "").slice(0, 140), where: place, createdAt: serverTimestamp()
    });
    return "ok";
  } catch (e) { if (e.code === "permission-denied") return "dup"; throw e; }
};

// ---------- Amigos reales (máximo 100; el Creador sin límite) ----------
const MAX_FRIENDS = 100;
window.DDP = window.DDP || {};                         // jugadores reales encontrados, por ID de 9 dígitos
function toPlayer(fuid, x) {
  return { uid: String(x.pid), fuid, name: String(x.name || "Jugador"), xp: x.xp | 0, region: x.region || "",
    pic: x.pic || "char", ban: x.ban || "neon", founder: x.founder | 0, verified: !!x.verified, mod: !!x.mod,
    creator: !!x.cr || fuid === CREATOR_UID, look: x.look || null,
    hide: Array.isArray(x.hide) ? x.hide.map(String) : [], rkb: Number.isInteger(x.rkb) ? x.rkb : null,
    vit: Array.isArray(x.vit) ? x.vit.slice(0, 2).map(String) : [],
    pe: Array.isArray(x.pe) ? x.pe.slice(0, 40).map(String) : [], pc: Array.isArray(x.pc) ? x.pc.slice(0, 40).map(String) : [] };
}
async function loadProfile(fuid) {
  try { const p = await getDoc(doc(db, "profiles", fuid)); if (!p.exists()) return null;
    const pl = toPlayer(fuid, p.data()); window.DDP[pl.uid] = pl; seenOf(pl.uid, p.data()); return pl; } catch (e) { return null; }
}
// 🕒 Última vez en el juego: la hora del servidor en que se tocó su perfil. t = 0: no se sabe o la oculta
window.DDSeen = {};
function seenOf(pid, x) { window.DDSeen[pid] = { t: !x.hs && x.updatedAt && x.updatedAt.toMillis ? x.updatedAt.toMillis() : 0, at: Date.now() }; }
// Al abrir la ficha de alguien se vuelve a pedir su perfil: antes se leía una vez por sesión y se quedaban viejos la ropa, el banner y la vitrina.
// Máximo una lectura cada 5 s por jugador. Regresa true si algo cambió
const PROF_AT = {};
window.DDProfNew = async pid => {
  pid = String(pid); const old = window.DDP[pid];
  if (!curUid || !old || !old.fuid || Date.now() - (PROF_AT[pid] || 0) < 5000) return false;
  PROF_AT[pid] = Date.now(); const was = JSON.stringify(old), n = await loadProfile(old.fuid);
  return !!n && JSON.stringify(n) !== was;
};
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

// Vistazo ligero: solo solicitudes pendientes (casi siempre 0 → 1 lectura). Si algo cambió, sincroniza todo.
let frPeekBusy = false;
window.DDFrPeek = async () => {
  const G = window.DDG; if (!curUid || !G || frPeekBusy) return;
  frPeekBusy = true;
  try {
    const R = collection(db, "friendRequests");
    const [a, b] = await Promise.all([
      getDocs(query(R, where("from", "==", curUid), where("status", "==", "pending"))),
      getDocs(query(R, where("to", "==", curUid), where("status", "==", "pending")))
    ]);
    const fr = G.save.fr || {}, k = arr => [...arr].map(String).sort().join(",");
    const out = k(a.docs.map(d => d.data().toPid)), inc = k(b.docs.map(d => d.data().fromPid));
    if (out !== k(fr.out || []) || inc !== k(fr.inc || [])) await window.DDFrSync();
  } catch (e) { console.warn("[DripDash] amigos (vistazo):", e.code || e); }
  finally { frPeekBusy = false; }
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

// ---------- Salas en vivo (hasta 10 jugadores) ----------
// Realtime Database: rooms/{CODIGO} = { host, state: lobby|race, round, seed, startAt, players/{uid}, live/{uid} }
let srvOffset = 0;
onValue(dref(rtdb, ".info/serverTimeOffset"), s => { srvOffset = s.val() || 0; setFlag("dd_off", Math.abs(srvOffset) < 5000 ? null : String(Math.round(srvOffset))); });
const srvNow = () => Date.now() + srvOffset;
const R = { code: null, unsub: null, round: 0, phase: null, liveT: null, last: "", invShown: {}, fk: 0, finding: false, card: null, end: null, seen: {}, back: false, tries: 0 };
const CODE_CH = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const newCode = () => Array.from({ length: 5 }, () => CODE_CH[Math.floor(Math.random() * CODE_CH.length)]).join("");

function myCard() {
  const G = window.DDG, D = window.DDR, sv = G.save, m = D.me();
  return { pid: String(sv.uid || ""), name: String(sv.name || "Jugador").slice(0, 20), look: m.look || sv.look || null,
    founder: sv.founder || 0, tester: !!sv.tester, verified: !!sv.influencer, xp: sv.xp || 0, at: srvNow(), ver: window.DD_VER | 0, tg: sv.roomTag || null, bn: String(sv.banner || "neon").slice(0, 24) };
}
function introMs(players) {
  let t = 0;
  for (const p of players) {
    const L = p.look || {}, hasE = (L.emote && L.emote !== "e_none") || (L.trail && L.trail !== "t_none");
    t += p.creator ? 3200 : (p.founder || hasE) ? 1800 : 1100;
  }
  return t;
}
async function joinRef(code) {
  const me = curUid, base = "rooms/" + code;
  await dset(dref(rtdb, base + "/players/" + me), myCard());
  armRoom(code);
}
// El borrado automático vale para UNA conexión: en cada conexión nueva hay que pedirlo otra vez
function armRoom(code) {
  for (const k of ["players", "live"]) { try { const x = onDisconnect(dref(rtdb, "rooms/" + code + "/" + k + "/" + curUid)).remove(); if (x && x.catch) x.catch(() => {}); } catch (e) {} }
}
// ---------- 📶 Volver a la sala después de un corte de internet ----------
// Al cortarse el internet Firebase te borra de la sala. Nadie más puede sacarte, así que si no apareces es por un corte:
// vuelves con tu misma tarjeta y tu lugar. Si esa carrera ya no existe, sigues corriendo hasta terminar, sin perder nada.
function volver(data) {
  const room = window.DDR.room, race = R.phase === "race", code = R.code;
  const misma = data && (race ? data.state === "race" && (data.round | 0) === R.round && String(data.seed || "") + ":" + R.round === room.seed
    : R.phase === "lobby" && (data.state === "lobby" || (data.startAt || 0) - srvNow() > 3500) && Object.keys(data.players || {}).length < 10);
  if (!misma || !R.card || R.tries >= 8) { if (!race) return false; solo(); return true; }
  if (R.back) return true;
  R.back = true; R.tries++;
  armRoom(code); lastLive = "";
  const L = { ["players/" + curUid]: R.card }; if (race && R.end) L["live/" + curUid] = R.end;   // si ya había terminado, su resultado también regresa
  dupdate(dref(rtdb, "rooms/" + code), L).then(() => {
    if (R.code !== code) { if (window.DDR.room !== room) dremove(dref(rtdb, "rooms/" + code + "/players/" + curUid)).catch(() => {}); return; }   // se salió mientras volvía
    R.back = false; window.DDG.showBanner(race ? "📶 VOLVISTE A LA CARRERA" : "📶 VOLVISTE A LA SALA");
  }, e => {
    console.warn("[DripDash] volver a la sala:", e.code || e);
    setTimeout(async () => { if (R.code !== code) return; R.back = false; try { onRoom((await dget(dref(rtdb, "rooms/" + code))).val()); } catch (x) {} }, 1000);
  });
  return true;
}
// La sala ya no está: se suelta la conexión pero la carrera sigue en tu pantalla
function solo() {
  if (R.unsub) { R.unsub(); R.unsub = null; }
  voiceLeave(); clearInterval(R.liveT); R.liveT = null;
  R.code = null; R.phase = null; R.back = false;       // R.round se queda: si estabas en la cuenta 3, 2, 1, la carrera sí arranca
  const D = window.DDR; D.room.host = null;
  if (D.state === "rover") { try { D.roverList(); } catch (e) {} } else window.DDG.showBanner("📶 SE CORTÓ TU INTERNET · TERMINA TU CARRERA");
}
function detach() {
  if (R.unsub) { R.unsub(); R.unsub = null; }
  voiceLeave();
  clearInterval(R.liveT); R.liveT = null;
  R.code = null; R.phase = null; R.round = 0; R.last = "";
  R.card = null; R.end = null; R.seen = {}; R.back = false; R.tries = 0;
}
function attach(code) {
  R.fk++; R.finding = false;                            // entrar a una sala cancela cualquier búsqueda
  detach();
  R.code = code;
  const D = window.DDR;
  D.room = { online: true, code, host: null, myUid: curUid, seed: "", players: [], q: isQ(code), meta: isQ(code), left: -1 };
  document.getElementById("lCode").textContent = code;
  D.show("lobby"); D.renderSlots();
  R.unsub = onValue(dref(rtdb, "rooms/" + code), snap => onRoom(snap.val()));
  R.liveT = setInterval(sendLive, 200);
  if (isQ(code)) { V.err = ""; V.want = false; } else voiceJoin(code);   // en Clasificatoria la voz la decide qVoz
}
const VPROF = {}, VPRO = {};
// bn = banner que dice su tarjeta. El que se enseña sale siempre del perfil (ahí las reglas cuidan los exclusivos);
// si no coinciden es que lo acaba de cambiar: se vuelve a pedir el perfil, máximo 4 veces y cada 15 s
function verProf(fuid, bn) {
  const T = VPRO[fuid] = VPRO[fuid] || { n: 0, at: 0 }, v = VPROF[fuid];
  if (fuid in VPROF && !(v && bn && v.ban !== bn && T.n < 4 && Date.now() - T.at > 15000)) return v;
  T.n++; T.at = Date.now();
  if (!v) VPROF[fuid] = null;
  loadProfile(fuid).then(p => {
    if (!p && v) return;
    VPROF[fuid] = p ? { founder: p.founder | 0, verified: !!p.verified, mod: !!p.mod, cr: !!p.creator, ban: p.ban || "neon", hide: p.hide || [] } : { ban: "", founder: 0, verified: false, mod: false, cr: false };
    if (SQ.data && SQ.data.members && SQ.data.members[fuid]) { try { onSquad(SQ.data); } catch (e) {} }
    const D = window.DDR, rp = D && D.room && D.room.players && D.room.players.find(q => q.fuid === fuid);
    if (rp) { rp.founder = VPROF[fuid].founder; rp.verified = VPROF[fuid].verified; rp.mod = VPROF[fuid].mod; rp.hide = VPROF[fuid].hide; rp.ban = VPROF[fuid].ban; try { D.renderSlots(); } catch (e) {} }
  });
  return null;
}
function onRoom(data) {
  const D = window.DDR, room = D.room;
  if (!room || !room.online || room.code !== R.code) return;
  if (!data || !data.players || !data.players[curUid]) {           // me borró un corte de internet, o la sala se cerró
    if (volver(data)) return;
    detach(); D.toMenu(); window.DDG.showBanner("LA SALA SE CERRÓ"); return;
  }
  R.card = data.players[curUid];
  // jugadores (en orden de llegada), conservando su estado de carrera (también el de quien se cortó y vuelve)
  const old = {}; for (const p of room.players) old[p.fuid] = p;
  const list = Object.entries(data.players).sort((a, b) => (a[1].at || 0) - (b[1].at || 0));
  // Si dos entran en el mismo instante puede haber 11: el último busca otra carrera
  if (room.q && data.state === "lobby" && list.findIndex(e => e[0] === curUid) >= 10) { window.DDRoom.find(R.code); return; }
  room.players = list.slice(0, 10).map(([fuid, x]) => {
    const o = R.seen[fuid] = old[fuid] || R.seen[fuid] || { dist: 0, dead: false, lane: 0, x: 0, y: 0, vy: 0 };
    // Corona, ✔ y Fundador NO se creen de la tarjeta de la sala: se toman del perfil verificado por el servidor
    const vp = fuid === curUid ? null : verProf(fuid, String(x.bn || ""));
    const lk = JSON.stringify(x.look || {});             // misma ropa → mismo objeto: así no se vuelve a dibujar en 3D con cada dato en vivo
    Object.assign(o, { fuid, au: x.au || null, pid: String(x.pid || ""), name: String(x.name || "Jugador"), look: o.lk === lk && o.look ? o.look : x.look || {}, lk,
      founder: fuid === curUid ? x.founder | 0 : (vp ? vp.founder : 0),
      tester: vp ? vp.founder >= 1 && vp.founder <= 12 : !!x.tester, creator: fuid === CREATOR_UID || (fuid === curUid ? !!window.DD_ADMIN : !!(vp && vp.cr)), verified: fuid === curUid ? !!x.verified : !!(vp && vp.verified), mod: fuid === curUid ? !!(window.DDG && window.DDG.save.mod) : !!(vp && vp.mod),
      hide: vp && vp.hide || undefined, ban: vp ? vp.ban : "", tg: String(x.tg || "").slice(0, 24), left: false, at: x.at || 0, ver: x.ver | 0, xp: x.xp | 0, me: fuid === curUid });
    if (!o.me && o.pid && !window.DDP[o.pid]) window.DDP[o.pid] = { uid: o.pid, fuid, name: o.name, xp: o.xp, region: "", pic: "char", ban: "neon", founder: o.founder, verified: o.verified, mod: o.mod, creator: o.creator, look: o.look };
    return o;
  });
  // En la carrera con meta, el que ya terminó y se sale conserva su lugar en los resultados
  if (R.phase === "race" && (room.q || room.meta)) for (const f in old) if (!data.players[f] && old[f].dead && !old[f].me) { old[f].left = true; room.players.push(old[f]); }
  room.host = data.host;
  // La carrera con meta se marca al inicio de la semilla de la pista: así no hacen falta reglas nuevas
  room.meta = !!room.q || String(data.seed || "").startsWith("m2-");
  room.muted = data.muted || {};
  if (room.muted[curUid] && V.mic) { micSet(false); window.DDG.showBanner("🔇 EL ANFITRIÓN TE SILENCIÓ"); }
  renderVoice();
  // si el anfitrión se fue, el que llegó primero toma su lugar
  if (!data.players[data.host] && list.length && list[0][0] === curUid) dset(dref(rtdb, "rooms/" + R.code + "/host"), curUid).catch(() => {});
  const round = data.round | 0;
  // datos en vivo de la carrera
  const live = data.live || {};
  for (const p of room.players) {
    if (p.me) continue;
    const l = live[p.fuid];
    if (!l || (l.r | 0) !== round) continue;
    D.live(p, l);
  }
  // cambios de fase
  if (data.state === "race" && round > R.round && data.startAt) {
    R.round = round; R.phase = "race"; R.end = null; R.tries = 0;
    room.seed = String(data.seed || "") + ":" + round; room.round = round;
    for (const p of room.players) { p.dist = 0; p.dead = false; p.fin = 0; p.td = null; p.buf = []; }
    D.startIntro();
    const wait = data.startAt - srvNow() - 2400;
    setTimeout(() => { if (D.room && D.room.online && R.round === round) D.countdown(); }, Math.max(0, wait));
  } else if (data.state === "lobby" && R.phase !== "lobby") {
    R.phase = "lobby"; R.round = round;
    D.show("lobby");
  }
  const sig = room.players.map(p => p.fuid + (p.dead ? 1 : 0)).join(",") + "|" + room.host;
  if (R.phase === "lobby" || sig !== R.last) { R.last = sig; try { D.renderSlots(); } catch (e) {} }
  if (D.state === "rover") { try { D.roverList(); } catch (e) {} }
}
let lastLive = "";
function sendLive() {
  const D = window.DDR, room = D.room;
  if (!room || !room.online || !R.code || D.state !== "play" || !CX.on) return;   // sin internet no se amontonan datos viejos
  const r = D.run, v = { d: Math.round(r.dist * 10) / 10, l: r.lane, y: Math.round(r.y * 10) / 10, s: r.slide > 0 && r.y === 0 ? 1 : 0, b: r.board > 0 ? 1 : 0, dead: false, r: R.round };
  if (r.meta) v.m = Math.round(r.mul * 10) / 10;
  const k = JSON.stringify(v); if (k === lastLive) return; lastLive = k;
  dset(dref(rtdb, "rooms/" + R.code + "/live/" + curUid), v).catch(() => {});
}
// ---------- 🏆 Clasificatoria: salas públicas con códigos fijos ----------
// Son rooms/RK001 a RK030, así cualquiera las encuentra sin reglas nuevas. Los códigos de amigos nunca llevan 0, no se cruzan.
// Mínimo 2 para correr mientras hay pocos jugadores: subir QMIN cuando crezca.
const QN = 30, QMIN = 2, QWAIT = 30000, QLAST = 8000, QSKIP = {};
const qCode = i => "RK" + String(i).padStart(3, "0"), isQ = c => /^RK0\d\d$/.test(String(c));
// Hora de salida: 30 s desde que hay rival (8 s de margen para el último que entró) o 3 s si se llena. Todos calculan la misma
function qStartAt(ps) {
  if (ps.length < QMIN) return 0;
  const a = ps.map(p => Math.min(p.at || 0, srvNow())).sort((x, y) => x - y), last = a[a.length - 1];
  return ps.length >= 10 ? last + 3000 : Math.max(a[QMIN - 1] + QWAIT, last + QLAST);
}
// d = sala con gente esperando · viejo = quedó una sala vacía de alguien que se desconectó · si no, se crea
async function qEnter(code, d, viejo) {
  const me = curUid, base = "rooms/" + code;
  if (!d && !viejo) {
    try {
      await dset(dref(rtdb, base), { host: me, state: "lobby", round: 0, seed: "m2-", created: srvNow(), players: { [me]: myCard() } });
      onDisconnect(dref(rtdb, base + "/players/" + me)).remove(); onDisconnect(dref(rtdb, base + "/live/" + me)).remove();
      return true;
    } catch (e) {}                                     // otro la abrió en ese instante: se entra con él
  }
  const read = async () => (await dget(dref(rtdb, base))).val() || {};
  try {
    await joinRef(code);
    let x = await read();
    if (viejo) {
      let mine = x.host === me;
      if (!mine) { try { await dset(dref(rtdb, base + "/host"), me); mine = true; } catch (e) {} }
      if (mine) await dupdate(dref(rtdb, base), { state: "lobby", seed: "m2-", live: null }); else await new Promise(r => setTimeout(r, 600));
      x = await read();
    }
    const ps = Object.entries(x.players || {}).sort((a, b) => (a[1].at || 0) - (b[1].at || 0)), i = ps.findIndex(e => e[0] === me);
    if (x.host && i >= 0 && i < 10 && (x.state === "lobby" || (x.startAt || 0) - srvNow() > 3500)) return true;
  } catch (e) { console.warn("[DripDash] entrar a " + code + ":", e.code || e); }
  try { await dremove(dref(rtdb, base + "/players/" + me)); } catch (e) {}
  return false;
}
// Con internet malo Firebase espera sin fin y sin avisar: aquí todo tiene un límite
const QLIM = { con: 6000, op: 8000 }, CX = { on: false };
onValue(dref(rtdb, ".info/connected"), s => { CX.on = s.val() === true; if (CX.on) { lastLive = ""; if (R.code && curUid && R.card) armRoom(R.code); } });
const lim = (p, ms) => { let t; return Promise.race([p, new Promise((_, no) => { t = setTimeout(() => no(new Error("sin respuesta")), ms); })]).finally(() => clearTimeout(t)); };
async function conectado(live) {
  for (const t = Date.now(); !CX.on; await new Promise(z => setTimeout(z, 100))) { if (!live()) return; if (Date.now() - t > QLIM.con) throw new Error("sin conexión"); }
}
// 🎤 Voz en la Clasificatoria: hay desconocidos (y niños), así que solo oyes a tus amigos y a quien tú elijas.
// Se conecta solo si hay un amigo en la carrera o si tocas el micrófono: así no se gastan minutos de voz de más
const amigo = p => { const f = window.DDG && window.DDG.save.fr; return !!(f && f.list || []).map(String).includes(String(p.pid || "-")); };
const oye = p => !!p && !V.mutedLocal.has(String(p.au)) && (!isQ(R.code) || amigo(p) || V.heard.has(p.fuid));
async function qVoz() {
  const room = window.DDR && window.DDR.room;
  if (!room || !R.code || !isQ(R.code) || V.joining || V.err || V.chan === R.code) return;
  if (V.want || room.players.some(p => !p.me && !p.left && amigo(p))) await voiceJoin(R.code);
}
setInterval(qVoz, 1500);
let qHid = 0;
function qTick() {
  const D = window.DDR, room = D && D.room;
  if (!room || !room.q || !R.code || R.phase !== "lobby" || R.finding) { qHid = 0; return; }
  // si te sales de la app mientras esperas, dejas tu lugar para no frenar a los demás
  if (!document.hidden) qHid = 0; else if (!qHid) qHid = Date.now();
  else if (Date.now() - qHid > 20000) { qHid = 0; window.DDRoom.leave(); window.DDG.showBanner("👋 SALISTE DE LA ESPERA"); return; }
  const at = qStartAt(room.players), late = srvNow() - at;
  room.left = at ? Math.max(0, Math.ceil(-late / 1000)) : -1;
  if (D.qPaint) D.qPaint();
  if (!at || late < 0) return;
  if (room.host === curUid) { if (!R.qs) { R.qs = true; window.DDRoom.start().finally(() => setTimeout(() => { R.qs = false; }, 3000)); } }
  else if (late > 9000) window.DDRoom.find(R.code);     // el que debía dar la salida no responde: se busca otra
}
setInterval(qTick, 500);
window.DDRoom = {
  async create() {
    const G = window.DDG; if (!curUid) return;
    if (R.code) { attach(R.code); return; }
    for (let i = 0; i < 5; i++) {
      const code = newCode();
      try {
        const ex = await dget(dref(rtdb, "rooms/" + code));
        if (ex.exists()) continue;
        await dset(dref(rtdb, "rooms/" + code), { host: curUid, state: "lobby", round: 0, created: srvNow(), players: { [curUid]: myCard() } });
        onDisconnect(dref(rtdb, "rooms/" + code + "/players/" + curUid)).remove();
        onDisconnect(dref(rtdb, "rooms/" + code + "/live/" + curUid)).remove();
        attach(code); return;
      } catch (e) { console.warn("[DripDash] crear sala:", e.code || e); }
    }
    G.showBanner("⚠️ NO SE PUDO CREAR LA SALA");
  },
  async join(code) {
    const G = window.DDG; if (!curUid) return;
    try {
      const snap = await dget(dref(rtdb, "rooms/" + code)), d = snap.val();
      if (!d || !d.players) { G.showBanner("❌ SALA NO ENCONTRADA"); return; }
      if (d.players[curUid]) { if (R.code !== code) attach(code); return; }
      if (d.state !== "lobby") { G.showBanner("⏳ ESA CARRERA YA EMPEZÓ"); return; }
      if (Object.keys(d.players).length >= 10) { G.showBanner("🚫 SALA LLENA"); return; }
      if (R.code && R.code !== code) await this.leave(true);
      await joinRef(code);
      attach(code);
      G.beep(988, 0.1, "triangle");
    } catch (e) { console.warn("[DripDash] unirse:", e.code || e); G.showBanner("⚠️ NO SE PUDO ENTRAR"); }
  },
  async leave(silent) {
    const D = window.DDR, code = R.code, room = D.room;
    R.fk++; R.finding = false; detach();                // primero la pantalla: con internet malo SALIR también debe responder
    if (!silent) D.toMenu();
    if (code) {
      try {
        const others = (room && room.players || []).filter(p => !p.me && !p.left);
        if (!others.length && room.host === curUid) await dremove(dref(rtdb, "rooms/" + code));
        else {
          if (room.host === curUid) { try { await dset(dref(rtdb, "rooms/" + code + "/host"), others[0].fuid); } catch (e) {} }   // si ese también se fue, igual hay que borrarse
          await dremove(dref(rtdb, "rooms/" + code + "/live/" + curUid));
          await dremove(dref(rtdb, "rooms/" + code + "/players/" + curUid));
        }
      } catch (e) {}
    }
    setTimeout(sqVoiceSync, 900);
  },
  // 🏆 Clasificatoria: entra a la carrera que esté esperando jugadores o abre una nueva.
  // La pantalla sale de inmediato; ningún paso espera para siempre y se puede salir o reintentar con internet malo
  async find(skip) {
    const G = window.DDG, D = window.DDR;
    if (!curUid) { G.showBanner("⚠️ INICIA SESIÓN PRIMERO"); return; }
    if (R.finding) { D.show("lobby"); D.renderSlots(); return; }
    if (skip) QSKIP[skip] = Date.now() + 60000;
    const out = R.code ? this.leave(true) : null, tk = ++R.fk, live = () => R.fk === tk; R.finding = true;
    const room = D.room = { online: true, code: "", host: null, myUid: curUid, seed: "", players: [Object.assign(D.me(), { fuid: curUid, me: true })], q: true, meta: true, left: -1, find: "busca" };
    const say = t => { if (live() && D.room === room) { room.find = t; if (D.qPaint) D.qPaint(); } };
    D.show("lobby"); D.renderSlots();
    try {
      if (out) await lim(out, QLIM.op).catch(() => {});
      for (let v = 0, malo = 0; v < 4 && live(); v++) {
        try {
          if (!CX.on) { say("conecta"); await conectado(live); }
          if (!live()) return; say("busca");
          for (let i = 1; i <= QN; i += 6) {
            const cs = []; for (let k = i; k < i + 6 && k <= QN; k++) { const c = qCode(k); if (!(QSKIP[c] > Date.now())) cs.push(c); }
            const L = (await lim(Promise.all(cs.map(async c => [c, (await dget(dref(rtdb, "rooms/" + c))).val()])), QLIM.op)).map(([c, d]) => [c, d, d && d.players ? Object.keys(d.players).length : 0]);
            const wait = L.filter(([, d, n]) => n > 0 && n < 10 && d.state === "lobby").sort((a, b) => b[2] - a[2]), free = L.filter(x => !x[2]);
            for (const [c, d, n] of wait.concat(free)) {
              if (!live()) return;
              const e = qEnter(c, n ? d : null, !!d && !n), saca = () => e.then(ok => { if (ok && R.code !== c) return dremove(dref(rtdb, "rooms/" + c + "/players/" + curUid)); }).catch(() => {});
              let ok; try { ok = await lim(e, QLIM.op + 4000); } catch (x) { saca(); throw x; }   // si la entrada llega tarde, no se queda un fantasma en la sala
              if (!live()) { saca(); return; }
              if (ok) { R.finding = false; attach(c); G.beep(988, 0.1, "triangle"); return; }
            }
          }
        } catch (e) {
          if (!live()) return; malo++;
          console.warn("[DripDash] clasificatoria:", e.code || e.message || e);
          if (malo >= 2) { if (window.DDLogErr) window.DDLogErr("Clasificatoria: " + (e.code || e.message || "error")); say(/^sin/.test(e.message || "") ? "lento" : "error"); return; }
          say("conecta"); try { goOffline(rtdb); goOnline(rtdb); } catch (x) {} await new Promise(z => setTimeout(z, 300));
        }
      }
      say("lleno");
    } finally { if (live()) R.finding = false; }
  },
  // La insignia que elegiste para tu tarjeta de la sala
  setTag(k) { if (R.code && curUid) dupdate(dref(rtdb, "rooms/" + R.code + "/players/" + curUid), { tg: k || null }).catch(() => {}); },
  async setMeta(on) {
    const room = window.DDR.room;
    if (!R.code || !room || room.host !== curUid || R.phase === "race") return;
    try { await dset(dref(rtdb, "rooms/" + R.code + "/seed"), on ? "m2-" : ""); } catch (e) { window.DDG.showBanner("⚠️ NO SE PUDO CAMBIAR"); }
  },
  async start() {
    const D = window.DDR, room = D.room, G = window.DDG;
    if (!R.code || room.host !== curUid) return;
    const old = room.meta && !room.q && room.players.find(p => !p.me && p.ver < 235);
    if (old) { G.showBanner("⚠️ " + old.name + " TIENE QUE ACTUALIZAR EL JUEGO"); return; }
    if (room.players.length < 2 && !room.meta) { G.showBanner("NECESITAS AL MENOS 2 JUGADORES"); return; }
    const round = (R.round | 0) + 1;
    try {
      await dupdate(dref(rtdb, "rooms/" + R.code), { state: "race", round, seed: (room.meta ? "m2-" : "") + Math.random().toString(36).slice(2, 10), startAt: srvNow() + introMs(room.players) + 3200, live: null });
    } catch (e) { console.warn("[DripDash] iniciar:", e.code || e); G.showBanner("⚠️ NO SE PUDO INICIAR"); }
  },
  async rematch() {
    const D = window.DDR, room = D.room, G = window.DDG;
    if (!R.code || room.host !== curUid) return;
    if (room.players.some(p => !p.dead)) { G.showBanner("ESPERA A QUE TERMINEN TODOS"); return; }
    try { await dupdate(dref(rtdb, "rooms/" + R.code), { state: "lobby", live: null }); } catch (e) {}
  },
  myDeath(dist, fin) {
    if (!R.code) return;
    lastLive = "";
    R.end = { d: Math.round(dist * 10) / 10, l: 0, y: 0, dead: true, r: R.round, f: fin || 0 };
    dset(dref(rtdb, "rooms/" + R.code + "/live/" + curUid), R.end).catch(() => {});
  },
  async invite(pid) {
    const G = window.DDG;
    const t = window.DDP[pid] || await window.DDFindPid(pid);
    if (!t) { G.showBanner("❌ NO SE ENCONTRÓ"); return false; }
    if (!R.code) await this.create();
    if (!R.code) return false;
    try {
      await dset(dref(rtdb, "invites/" + t.fuid + "/" + curUid), { code: R.code, name: String(G.save.name || "Jugador"), at: srvNow() });
      G.showBanner("📨 INVITASTE A " + String(t.name).toUpperCase());
    } catch (e) { G.showBanner("⚠️ NO SE PUDO INVITAR"); return false; }
  }
};
// ---------- Chat de voz en la sala (Agora) ----------
// Micrófono APAGADO al entrar. Cada uno puede silenciar a otros; el anfitrión puede silenciar para todos.
// Servidor de llaves (Cloudflare Worker): entrega el token de Agora solo a jugadores con sesión
const AGORA_TOKEN_URL = "https://dripdash-voz.wilberclrs97.workers.dev";
async function agoraToken(code) {
  if (!AGORA_TOKEN_URL) throw new Error("sin servidor de llaves");
  const id = await auth.currentUser.getIdToken();
  const r = await fetch(AGORA_TOKEN_URL + "/?ch=dd_" + code, { headers: { Authorization: "Bearer " + id } });
  if (!r.ok) throw new Error("llave " + r.status);
  return r.json();
}
const AGORA_SDK = "https://cdn.jsdelivr.net/npm/agora-rtc-sdk-ng@4.24.10/AgoraRTC_N-production.js";
const V = { client: null, mic: null, chan: null, au: null, joining: false, mutedLocal: new Set(), heard: new Set(), want: false, speaking: new Set(), users: {}, sdk: null, err: "" };
function loadAgora() {
  if (window.AgoraRTC) return Promise.resolve(window.AgoraRTC);
  if (V.sdk) return V.sdk;
  V.sdk = new Promise((ok, bad) => {
    const sc = document.createElement("script"); sc.src = AGORA_SDK; sc.async = true;
    sc.onload = () => { try { window.AgoraRTC.setLogLevel(3); } catch (e) {} ok(window.AgoraRTC); };
    sc.onerror = () => { V.sdk = null; bad(new Error("sdk")); };
    document.head.appendChild(sc);
  });
  return V.sdk;
}
function vPlayers() {
  const r = window.DDR && window.DDR.room;
  if (r && r.online && R.code) return r.players || [];
  if (SQ.id && SQ.data && SQ.data.members) return Object.entries(SQ.data.members).map(([fuid, x]) => ({ fuid, au: x.au || null, name: String(x.name || "Jugador"), me: fuid === curUid }));
  return [];
}
function playerByAu(au) { return vPlayers().find(p => String(p.au) === String(au)) || null; }
function hostMuted(fuid) { const r = window.DDR.room; return !!(r && !r.q && r.muted && r.muted[fuid]); }
async function voiceJoin(code) {
  if (V.joining || V.chan === code) return;
  V.joining = true;
  try {
    const A = await loadAgora();
    if (V.chan) await voiceLeave();
    A.onAutoplayFailed = () => { const b = document.getElementById("ddVAuto"); if (b) b.classList.remove("hide"); };
    const c = A.createClient({ mode: "rtc", codec: "vp8" });
    V.client = c; V.users = {}; V.speaking = new Set(); V.err = "";
    c.on("user-published", async (user, type) => {
      if (type !== "audio") return;
      try { await c.subscribe(user, "audio"); } catch (e) { return; }
      V.users[user.uid] = user;
      vApply();
      renderVoice();
    });
    c.on("user-unpublished", user => { delete V.users[user.uid]; V.speaking.delete(String(user.uid)); renderVoice(); });
    c.on("user-left", user => { delete V.users[user.uid]; V.speaking.delete(String(user.uid)); renderVoice(); });
    c.enableAudioVolumeIndicator();
    c.on("volume-indicator", vols => {
      const now = new Set();
      for (const v of vols) if (v.level > 6) now.add(String(v.uid === 0 ? V.au : v.uid));
      V.speaking = now; renderVoice(true);
    });
    const tk = await agoraToken(code);
    c.on("token-privilege-will-expire", async () => { try { const n = await agoraToken(code); await c.renewToken(n.token); } catch (e) {} });
    const au = await c.join(tk.appId, "dd_" + code, tk.token, null);
    V.au = au; V.chan = code;
    if (R.code !== code && SQ.id !== code) { V.joining = false; await voiceLeave(); return; }   // se salió mientras conectaba
    if (R.code === code) dset(dref(rtdb, "rooms/" + code + "/players/" + curUid + "/au"), String(au)).catch(() => {});
    if (SQ.id === code) dset(dref(rtdb, "squads/" + code + "/members/" + curUid + "/au"), String(au)).catch(() => {});
  } catch (e) {
    console.warn("[DripDash] voz:", e && (e.code || e.message) || e);
    V.err = "La voz no está disponible ahora";
    V.client = null; V.chan = null;
  } finally { V.joining = false; renderVoice(); }
}
async function micSet(on) {
  const G = window.DDG;
  if (on) {
    if (!V.client || !V.chan) { G.showBanner("🎤 CONECTANDO LA VOZ…"); return; }
    if (hostMuted(curUid)) { G.showBanner("🔇 EL ANFITRIÓN TE SILENCIÓ"); return; }
    try {
      const A = await loadAgora();
      V.mic = await A.createMicrophoneAudioTrack({ AEC: true, ANS: true, AGC: true });
      await V.client.publish([V.mic]);
    } catch (e) {
      console.warn("[DripDash] micrófono:", e && (e.code || e.message) || e);
      if (V.mic) { try { V.mic.close(); } catch (x) {} V.mic = null; }
      G.showBanner("⚠️ NO SE PUDO USAR EL MICRÓFONO");
    }
  } else if (V.mic) {
    try { await V.client.unpublish([V.mic]); } catch (e) {}
    try { V.mic.close(); } catch (e) {}
    V.mic = null;
  }
  renderVoice();
}
async function voiceLeave() {
  if (V.mic) { try { V.mic.close(); } catch (e) {} V.mic = null; }
  if (V.client) { try { await V.client.leave(); } catch (e) {} }
  V.client = null; V.chan = null; V.au = null; V.users = {}; V.speaking = new Set();
  renderVoice();
}
// Pone a sonar solo a quien se debe oír
function vApply() {
  for (const u of Object.values(V.users)) {
    const on = isQ(R.code) ? oye(playerByAu(u.uid)) : !V.mutedLocal.has(String(u.uid));
    if (u.audioTrack && u.dd !== on) { u.dd = on; if (on) u.audioTrack.play(); else u.audioTrack.stop(); }
  }
}
function muteLocal(fuid) {
  const q = isQ(R.code), p = vPlayers().find(x => x.fuid === fuid); if (!p || (!p.au && !q)) return;
  const k = String(p.au);
  if (oye(p)) { if (p.au) V.mutedLocal.add(k); V.heard.delete(fuid); }
  else { V.mutedLocal.delete(k); if (q) { V.heard.add(fuid); V.want = true; qVoz(); } }
  vApply(); renderVoice();
}
function muteForAll(fuid) {
  const r = window.DDR.room; if (!R.code || !r || r.host !== curUid) return;
  dset(dref(rtdb, "rooms/" + R.code + "/muted/" + fuid), hostMuted(fuid) ? null : true).catch(() => window.DDG.showBanner("⚠️ NO SE PUDO"));
}
// Interfaz: botón de micrófono + panel de quién está hablando
const vcss = document.createElement("style");
vcss.textContent = `
#ddVoice{position:fixed;left:10px;bottom:calc(22px + env(safe-area-inset-bottom));z-index:9000;display:flex;flex-direction:column;align-items:flex-start;gap:6px;font-family:Barlow,system-ui,sans-serif}
#ddVoice.hide,#ddVoice .hide{display:none!important}
#ddVRow{display:flex;gap:8px}
#ddVoice .vb{position:relative;width:44px;height:44px;border:0;border-radius:50%;padding:0;font-size:20px;line-height:44px;text-align:center;color:#fff;background:rgba(20,22,30,.85);box-shadow:0 0 0 2px rgba(255,255,255,.2) inset}
#ddVMic.off{box-shadow:0 0 0 2px rgba(255,80,100,.8) inset}
#ddVMic.off::after{content:"";position:absolute;left:9px;right:9px;top:50%;height:3px;background:#ff5064;border-radius:2px;transform:rotate(-45deg)}
#ddVMic.on{background:#1fbf6a;box-shadow:0 0 12px rgba(57,255,136,.75)}
#ddVMic.err{opacity:.45}
#ddVSpk{max-width:60vw;font:800 12px Barlow,sans-serif;color:#39ff88;background:rgba(10,12,18,.75);padding:3px 8px;border-radius:10px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#ddVPanel{background:rgba(14,16,24,.96);border:1px solid rgba(255,255,255,.18);border-radius:16px;padding:10px;min-width:230px;max-width:86vw;max-height:50vh;overflow:auto;display:flex;flex-direction:column;gap:6px;color:#fff}
#ddVPanel .vx{align-self:stretch;border:0;border-radius:14px;min-height:40px;font:800 14px Barlow,sans-serif;color:#fff;background:#ff3b5c}
#ddVPanel .r{display:flex;align-items:center;gap:8px;font-weight:700}
#ddVPanel .r span{flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#ddVPanel .r.talk span{color:#39ff88}
#ddVPanel .r button{border:0;border-radius:18px;min-height:34px;padding:0 10px;font:800 12px Barlow,sans-serif;color:#fff;background:rgba(255,255,255,.1)}
#ddVAuto{background:#ff7a1a!important}
#ddVoice.menu{top:200px;bottom:auto;left:auto;right:6px;align-items:flex-end;flex-direction:column-reverse}
#ddVoice.menu #ddVRow{flex-direction:row;gap:6px}
#ddVoice.menu .vb{width:34px;height:34px;font-size:15px;line-height:34px}
#ddVoice.menu #ddVMic.off::after{left:7px;right:7px}
#ddVoice.top{top:calc(104px + env(safe-area-inset-top));bottom:auto;left:auto;right:8px;align-items:flex-end;flex-direction:column-reverse}
#ddVoice.top #ddVRow,#ddVoice.q #ddVRow{flex-direction:column;gap:8px}`;
document.head.appendChild(vcss);
const vbox = document.createElement("div");
vbox.id = "ddVoice"; vbox.className = "hide";
vbox.innerHTML = `<div id="ddVPanel" class="hide"></div><div id="ddVSpk" class="hide"></div>
  <div id="ddVRow"><button id="ddVMic" class="vb off" aria-label="Micrófono">🎤</button><button id="ddVList" class="vb" aria-label="Jugadores y voz">👥</button><button id="ddVAuto" class="vb hide" aria-label="Activar audio">🔊</button></div>`;
document.body.appendChild(vbox);
vbox.querySelector("#ddVMic").onclick = () => { if (V.err) { window.DDG.showBanner("🎤 " + V.err.toUpperCase()); return; } const con = isQ(R.code) && !V.chan; if (con) { V.want = true; window.DDG.showBanner("🎤 CONECTANDO LA VOZ…"); } (con ? qVoz() : Promise.resolve()).then(() => micSet(!V.mic)).then(() => window.DDG.showBanner(V.mic ? "🎤 MICRÓFONO ENCENDIDO" : "🎤 MICRÓFONO APAGADO")); };
vbox.querySelector("#ddVList").onclick = () => { vbox.querySelector("#ddVPanel").classList.toggle("hide"); renderVoice(); };
// El cuadro de voz se cierra con ✕ CERRAR, tocando fuera de él y solo al empezar la carrera, para que no tape la pista
const vClose = () => vbox.querySelector("#ddVPanel").classList.add("hide");
let vSt = "";
addEventListener("pointerdown", e => { if (!vbox.contains(e.target)) vClose(); }, true);
// al soltar el dedo y con una pausa corta: así el toque no le pega a lo que está debajo, y sirve aunque la lista se vuelva a dibujar porque alguien habló
vbox.addEventListener("pointerup", e => { if (e.target.closest(".vx")) setTimeout(vClose, 80); });
vbox.querySelector("#ddVAuto").onclick = () => { for (const u of Object.values(V.users)) u.dd = undefined; vApply(); vbox.querySelector("#ddVAuto").classList.add("hide"); };
let lastSpk = "";
function placeVoice() {
  // Siempre abajo a la izquierda. En la sala y resultados van en columna, para caber junto a "Iniciar carrera", "Salir" y "Revancha".
  const st = window.DDR ? window.DDR.state : "";
  if (st !== vSt) { vSt = st; if (st === "count" || st === "play") vClose(); }
  const inMenu = !R.code && !!SQ.id;
  vbox.classList.toggle("menu", inMenu);
  if (inMenu) {
    const shop = document.getElementById("bShop"), rc = shop && shop.getBoundingClientRect();
    if (rc && rc.height) { vbox.style.top = Math.max(8, rc.top - 42) + "px"; vbox.style.right = Math.max(4, innerWidth - rc.right) + "px"; }
  } else { vbox.style.top = ""; vbox.style.right = ""; }
  vbox.classList.toggle("q", !inMenu && !(st === "play" || st === "count" || st === "spec"));
}
setInterval(placeVoice, 400);
function renderVoice(onlySpk) {
  const r0 = window.DDR && window.DDR.room, inRoom = !!(r0 && r0.online && R.code);
  if (inRoom && r0.q) vApply();   // el nombre de alguien puede llegar después que su voz
  const inSq = !inRoom && !!SQ.id && V.chan === SQ.id;
  const menuOk = !inSq || (window.DDR && window.DDR.state === "menu" && !document.getElementById("menu").classList.contains("hidden"));
  vbox.classList.toggle("hide", !(inRoom || (inSq && menuOk)));
  if (!inRoom && !inSq) return;
  const r = inRoom ? r0 : { players: vPlayers(), host: null };
  placeVoice();
  const mic = vbox.querySelector("#ddVMic");
  mic.classList.toggle("on", !!V.mic);
  mic.classList.toggle("off", !V.mic);
  mic.classList.toggle("err", !!V.err);
  mic.setAttribute("aria-label", V.err ? "Sin voz" : V.mic ? "Micrófono encendido" : "Micrófono apagado");
  const talk = (r.players || []).filter(p => p.au && V.speaking.has(String(p.au)) && oye(p));
  const st = talk.map(p => p.name).join(", ");
  if (st !== lastSpk) { lastSpk = st; const sp = vbox.querySelector("#ddVSpk"); sp.textContent = "🔊 " + st; sp.classList.toggle("hide", !st); }
  const panel = vbox.querySelector("#ddVPanel");
  if (onlySpk && panel.classList.contains("hide")) return;
  const q = inRoom && !!r0.q, host = r.host === curUid && !q;
  panel.innerHTML = (V.err ? `<small style="color:#ff6b81">${V.err}</small>` : q ? `<small style="color:#9aa0ad">Oyes solo a tus amigos. Toca 🔈 Escuchar para oír a alguien más.</small>` : `<small style="color:#9aa0ad">Toca 🔇 para dejar de escuchar a alguien${host ? ". Como anfitrión puedes silenciarlo para todos." : "."}</small>`) +
    (r.players || []).map(p => {
      const k = String(p.au || ""), talking = p.au && V.speaking.has(k) && (!q || oye(p)), lm = q ? !oye(p) : V.mutedLocal.has(k), hm = hostMuted(p.fuid);
      const nm = String(p.name).replace(/[&<>"']/g, "");
      return `<div class="r${talking ? " talk" : ""}"><span>${talking ? "🔊 " : ""}${nm}${p.me ? " (tú)" : ""}${hm ? " · 🔇 silenciado" : ""}</span>` +
        (p.me ? "" : `<button data-lm="${p.fuid}">${lm ? "🔈 Escuchar" : "🔇"}</button>`) +
        (host && !p.me ? `<button data-hm="${p.fuid}">${hm ? "Permitir" : "Silenciar a todos"}</button>` : "") + `</div>`;
    }).join("");
  panel.insertAdjacentHTML("beforeend", `<button class="vx">✕ CERRAR</button>`);
  panel.querySelectorAll("[data-lm]").forEach(b => b.onclick = () => muteLocal(b.dataset.lm));
  panel.querySelectorAll("[data-hm]").forEach(b => b.onclick = () => muteForAll(b.dataset.hm));
  if (inSq) {
    panel.querySelector(".vx").insertAdjacentHTML("beforebegin", `<div class="r" style="margin-top:4px"><button id="ddVSqOpen" style="flex:1">🤝 Mi escuadra</button><button id="ddVSqLeave" style="flex:1;color:#ff6b81">🚪 Salir</button></div>`);
    panel.querySelector("#ddVSqOpen").onclick = () => { panel.classList.add("hide"); openSquadPop(); };
    panel.querySelector("#ddVSqLeave").onclick = () => { panel.classList.add("hide"); window.DDSq.leave(); };
  }
}

// Invitaciones que me llegan
let invUnsub = null;
function listenInvites() {
  if (invUnsub) invUnsub();
  const me = curUid;
  sqLog("escuchando invitaciones");
  invUnsub = onValue(dref(rtdb, "invites/" + me), snap => {
    const all = snap.val() || {};
    if (Object.keys(all).length) sqLog("llegó invitación (" + Object.keys(all).length + ")");
    for (const [from, v] of Object.entries(all)) {
      if (!v || srvNow() - (v.at || 0) > 120000) { sqLog("invitación vencida, se borró"); dremove(dref(rtdb, "invites/" + me + "/" + from)).catch(() => {}); continue; }
      const k = from + v.at; if (R.invShown[k]) continue; R.invShown[k] = 1;
      dremove(dref(rtdb, "invites/" + me + "/" + from)).catch(() => {});
      const nm = String(v.name).replace(/[&<>"']/g, "");
      if (v.sq) {
        if (SQ.id === v.sq && SQ.data && SQ.data.members && SQ.data.members[curUid]) { sqLog("ya estás en esa escuadra"); continue; }
        try { window.DDG.beep(1046, 0.15, "triangle"); } catch (e) {}
        window.DDR.ask(`<b>🤝 ${nm} te invita a su escuadra</b><p>Se ven en el lobby, hablan por micrófono y corren juntos.</p>`, "UNIRSE", () => window.DDSq.join(v.sq));
        continue;
      }
      if (R.code === v.code) continue;
      try { window.DDG.beep(1046, 0.15, "triangle"); } catch (e) {}
      window.DDR.ask(isQ(v.code) ? `<b>🏆 ${nm} te invita a su carrera clasificatoria</b><p>2,000 m · gana el que llegue primero. ¡Entra antes de que empiece!</p>` : `<b>🎮 ${nm} te invita a su sala</b><p>Código: ${String(v.code).replace(/[^A-Z0-9]/g, "")}</p>`, "UNIRSE", () => window.DDRoom.join(v.code));
    }
  }, err => { sqLog("no puedo recibir invitaciones", err); try { window.DDG.showBanner("⚠️ NO SE PUEDEN RECIBIR INVITACIONES (" + (err.code || "error") + ")"); } catch (e) {} setTimeout(listenInvites, 5000); });
}

// ---------- Escuadra: tú + 2 amigos (uno a cada lado) en el lobby ----------
// Realtime Database squads/{ID} = { leader, created, go:{room,at}, members/{uid}: tarjeta }
const SQ = { id: null, data: null, unsub: null, goAt: 0, card: "", connAt: 0, leaving: false, myAt: 0 };
// si el celular pierde la conexión un momento (pantalla apagada, cambio de app), al volver se reconecta solo a su escuadra
onValue(dref(rtdb, ".info/connected"), s => {
  if (s.val() !== true) return;
  SQ.connAt = Date.now();
  if (SQ.id && curUid) { try { onDisconnect(dref(rtdb, "squads/" + SQ.id + "/members/" + curUid)).remove(); } catch (e) {} sqRejoin(SQ.data); }
});
async function sqRejoin(d) {
  const id = SQ.id; if (!id || !curUid || SQ.leaving) return false;
  try {
    const cur = (await dget(dref(rtdb, "squads/" + id))).val();
    if (cur && cur.members && cur.members[curUid]) return true;
    const c = Object.assign(sqCard(), { at: SQ.myAt || srvNow() });
    if (!cur || !cur.members) await dset(dref(rtdb, "squads/" + id), { leader: curUid, created: srvNow(), members: { [curUid]: c } });
    else if (Object.keys(cur.members).length < SQMAX) await dset(dref(rtdb, "squads/" + id + "/members/" + curUid), c);
    else return false;
    return true;
  } catch (e) { console.warn("[DripDash] volver a la escuadra:", e.code || e); return false; }
}
const SQMAX = 3;

// ---------- 🟢 Amigos en línea ----------
// Realtime Database presence/{uid}/{sesión} = "on" | "race". Se borra solo al cerrar el juego, perder la conexión o pasar a otra app.
// Solo se escribe cuando cambia, y solo se escucha a los amigos mientras se ve la lista.
window.DDPR = {}; window.DDNow = () => srvNow();
// Cada conexión nueva (gen) vuelve a pedir el borrado automático: sin eso el jugador podía quedar "En línea" para siempre.
const PRS = { key: "s" + Math.random().toString(36).slice(2, 12), last: "", busy: false, retry: 0, armed: false, gen: 0, uid: null, unsub: null, out: false, fails: 0, logged: false, seen: 0, seenUid: null, gone: false };
function prWant() {
  const st = window.DDR ? window.DDR.state : "", sv = window.DDG ? window.DDG.save : {};
  return document.hidden || sv.hideOn ? "" : ["play", "count", "intro"].includes(st) ? "race" : "on";
}
async function prTick() {
  if (!curUid || !synced || PRS.out || PRS.busy || Date.now() < PRS.retry) return;
  const want = prWant();
  if (want === PRS.last) return;
  const uid = curUid, gen = PRS.gen, ref = dref(rtdb, "presence/" + uid + "/" + PRS.key), ok = () => gen === PRS.gen && uid === curUid && !PRS.out;
  PRS.busy = true;
  try {
    if (want && PRS.uid !== uid) {                     // al entrar: borra sesiones viejas que quedaron pegadas (otro celular abierto se vuelve a anotar solo)
      await dremove(dref(rtdb, "presence/" + uid)); if (!ok()) return;
      PRS.uid = uid; if (PRS.unsub) PRS.unsub();
      PRS.unsub = onValue(ref, s => { if (s.val() === null && PRS.last && !PRS.busy) { PRS.last = ""; setTimeout(prTick, 300); } }, () => {});
    }
    if (want && !PRS.armed) { await onDisconnect(ref).remove(); if (!ok()) return; PRS.armed = true; }
    if (want) await dset(ref, want); else await dremove(ref);
    if (ok()) PRS.last = want;
    PRS.fails = 0;
  } catch (e) {                                        // vuelve a intentar pronto (3, 6, 12… hasta 60 s): antes un solo fallo te dejaba 5 minutos "Desconectado"
    PRS.retry = Date.now() + Math.min(60000, 3000 * 2 ** PRS.fails++);
    prErr("no se pudo avisar que estás en línea", e);
  }
  finally { PRS.busy = false; if (prWant() !== PRS.last) setTimeout(prTick, 0); }   // cambió mientras se guardaba
}
// Al cerrar sesión: borra todas las sesiones de la cuenta y corta la conexión
async function prOut() {
  PRS.out = true;
  if (curUid) { try { await Promise.race([dremove(dref(rtdb, "presence/" + curUid)), new Promise(r => setTimeout(r, 1500))]); } catch (e) {} }
  try { goOffline(rtdb); } catch (e) {}
}
// La sesión se cerró desde otra pestaña: ya no hay permiso para borrar, pero al cortar la conexión el servidor lo borra
function prLost() {
  if (PRS.unsub) { PRS.unsub(); PRS.unsub = null; }
  PRS.uid = null; PRS.last = ""; PRS.armed = false; PRS.gen++;
  if (!PRS.out) { try { goOffline(rtdb); goOnline(rtdb); } catch (e) {} }
}
// Queda anotado una sola vez en los errores del juego; no molesta al jugador
function prErr(t, e) {
  console.warn("[DripDash] " + t + ":", e && e.code || e);
  if (!PRS.logged && PRS.fails !== 1 && window.DDLogErr) { PRS.logged = true; window.DDLogErr("En línea: " + t + " (" + (e && (e.code || e.message) || "error") + ")"); }
}
// 🕒 "Activo hace…": mientras juegas, tu hora se renueva cada 5 min, y también al salir. Si apareces desconectado, no
function seenTick() {
  const sv = window.DDG ? window.DDG.save : {};
  if (!curUid || !synced || !lastProfile || PRS.out || sv.hideOn) return;
  if (PRS.seenUid !== curUid) { PRS.seenUid = curUid; PRS.seen = Date.now(); return; }   // el perfil se acaba de subir con la hora
  if (Date.now() - PRS.seen < (document.hidden ? 60000 : 300000)) return;
  if (document.hidden && PRS.gone) return;             // ya se anotó la salida
  PRS.gone = document.hidden; PRS.seen = Date.now();
  setDoc(doc(db, "profiles", curUid), { updatedAt: serverTimestamp() }, { merge: true }).catch(e => console.warn("[DripDash] última vez:", e.code || e));
}
setInterval(() => { if (!document.hidden) { PRS.gone = false; seenTick(); } }, 15000);
document.addEventListener("visibilitychange", () => { if (document.hidden) seenTick(); });
window.DDPrTick = prTick;
setInterval(prTick, 2000);
document.addEventListener("visibilitychange", prTick);
onValue(dref(rtdb, ".info/connected"), s => { if (s.val() === true) { PRS.gen++; PRS.last = ""; PRS.armed = false; PRS.retry = 0; prTick(); } });
const PRW = { subs: {}, sorted: false, t: 0, bad: {}, syncs: 0, syncAt: 0, prof: {}, n: 0 };
function prWatch() {
  const vis = id => { const el = document.getElementById(id); return !!el && !el.classList.contains("hidden") && el.style.display !== "none"; };
  const sv = window.DDG ? window.DDG.save : null, open = !!curUid && !document.hidden && (vis("find") || vis("ddSqPop") || vis("lobby"));
  const want = new Set(open && sv && sv.fr ? sv.fr.list.map(String) : []);
  for (const pid of Object.keys(PRW.subs)) if (!want.has(pid)) { try { PRW.subs[pid](); } catch (e) {} delete PRW.subs[pid]; delete window.DDPR[pid]; }   // no enseñar un estado viejo al volver a abrir
  if (!open) { PRW.sorted = false; return; }
  // Si faltó cargar a algún amigo (internet débil al entrar), se vuelve a pedir la lista; máximo 3 veces por sesión
  if (window.DDFrSync && PRW.syncs < 3 && Date.now() - PRW.syncAt > 10000 && [...want].some(p => !window.DDP[p] || !window.DDP[p].fuid)) {
    PRW.syncs++; PRW.syncAt = Date.now(); PRW.sorted = false; Promise.resolve(window.DDFrSync()).then(() => { if (window.DDPrRender) window.DDPrRender(); }).catch(() => {});
  }
  if (++PRW.n % 30 === 0 && window.DDPrPaint) window.DDPrPaint();   // que avancen los minutos de "Activo hace…"
  for (const pid of want) {                            // desconectado: se pide su última vez si la que tenemos ya es vieja (máximo cada 5 min)
    const p = window.DDP[pid], S = window.DDSeen[pid], now = Date.now();
    if (window.DDPR[pid] !== "off" || !p || !p.fuid || (S && now - S.at < 300000) || now - (PRW.prof[pid] || 0) < 300000) continue;
    PRW.prof[pid] = now; loadProfile(p.fuid).then(() => { if (window.DDPrPaint) window.DDPrPaint(); });
  }
  for (const pid of want) {
    const p = window.DDP[pid]; if (PRW.subs[pid] || !p || !p.fuid || Date.now() < (PRW.bad[pid] || 0)) continue;
    PRW.subs[pid] = onValue(dref(rtdb, "presence/" + p.fuid), s => {
      const v = Object.values(s.val() || {}), was = window.DDPR[pid], S = window.DDSeen[pid];
      if (was && was !== "off" && !v.length) window.DDSeen[pid] = { t: S && !S.t ? 0 : srvNow(), at: Date.now() };   // se acaba de ir
      window.DDPR[pid] = v.includes("race") ? "race" : v.length ? "on" : "off";
      clearTimeout(PRW.t);
      PRW.t = setTimeout(() => { if (!PRW.sorted) { PRW.sorted = true; if (window.DDPrRender) window.DDPrRender(); } if (window.DDPrPaint) window.DDPrPaint(); }, 250);
    }, e => { delete PRW.subs[pid]; delete window.DDPR[pid]; PRW.bad[pid] = Date.now() + 5000; prErr("no se pudo ver el estado de un amigo", e); });   // Firebase ya cerró esa escucha: se abre otra en 5 s
  }
}
setInterval(prWatch, 1000);
const SQLOG = [];
function sqLog(msg, e) {
  const code = e ? String(e.code || e.message || e).replace(/^.*\//, "") : "";
  const t = new Date().toTimeString().slice(0, 8);
  SQLOG.unshift(t + " " + msg + (code ? " (" + code + ")" : "")); SQLOG.length = Math.min(SQLOG.length, 12);
  if (e) { console.warn("[DripDash] escuadra:", msg, e); try { window.DDLogErr && window.DDLogErr("Escuadra: " + msg + " " + code); } catch (x) {} }
}
window.DDSQV = { others: [], lead: false };
function sqCard() { const c = myCard(), sv = window.DDG.save; c.hide = (sv.hideTags || []).slice(0, 20); delete c.creator; return c; }  // el Creador se reconoce por su UID, no por la tarjeta (la regla del servidor la rechazaba)
function sqDetach() {
  if (SQ.unsub) { SQ.unsub(); SQ.unsub = null; }
  if (SQ.id) { try { onDisconnect(dref(rtdb, "squads/" + SQ.id + "/members/" + curUid)).cancel(); } catch (e) {} }
  const was = SQ.id; SQ.id = null; SQ.data = null; SQ.card = "";
  window.DDSQV = { others: [], lead: false };
  if (was && V.chan === was) voiceLeave();
}
function sqAttach(id) {
  sqDetach(); SQ.id = id; SQ.goAt = srvNow(); SQ.leaving = false; SQ.myAt = 0;
  onDisconnect(dref(rtdb, "squads/" + id + "/members/" + curUid)).remove();
  SQ.unsub = onValue(dref(rtdb, "squads/" + id), snap => { try { onSquad(snap.val()); } catch (e) { sqLog("mostrar escuadra", e); } }, err => sqLog("escuchar escuadra", err));
}
function onSquad(d) {
  const G = window.DDG;
  if (!SQ.id) return;
  if (!d || !d.members || !d.members[curUid]) {
    // me sacó la desconexión (no el líder): vuelvo a entrar solo
    if (!SQ.leaving && Date.now() - SQ.connAt < 20000) { const id = SQ.id; sqRejoin(d).then(ok => { if (!ok && SQ.id === id) { sqDetach(); G.showBanner("👋 SALISTE DE LA ESCUADRA"); } }); return; }
    sqLog(d ? "ya no estoy en la lista de la escuadra" : "la escuadra se borró"); sqDetach(); G.showBanner("👋 SALISTE DE LA ESCUADRA"); return;
  }
  SQ.data = d; if (d.members[curUid].at) SQ.myAt = d.members[curUid].at;
  const list = Object.entries(d.members).sort((a, b) => (a[1].at || 0) - (b[1].at || 0));
  if (!d.members[d.leader] && list[0][0] === curUid) dset(dref(rtdb, "squads/" + SQ.id + "/leader"), curUid).catch(() => {});
  const others = list.filter(([f]) => f !== curUid).map(([fuid, x]) => {
    const vp = verProf(fuid), pid = String(x.pid || "");
    const o = { fuid, pid, name: String(x.name || "Jugador").slice(0, 20), look: x.look || {}, xp: x.xp | 0, tester: isTbNo(vp && vp.founder),
      founder: vp ? vp.founder : 0, verified: !!(vp && vp.verified), mod: !!(vp && vp.mod), creator: fuid === CREATOR_UID || !!(vp && vp.cr), hide: Array.isArray(x.hide) ? x.hide : [],
      lead: fuid === d.leader, au: x.au || null };
    if (pid && !window.DDP[pid]) window.DDP[pid] = { uid: pid, fuid, name: o.name, xp: o.xp, region: "", pic: "char", ban: "neon", founder: o.founder, verified: o.verified, mod: o.mod, creator: o.creator, look: o.look };
    return o;
  });
  window.DDSQV = { others, lead: d.leader === curUid };
  // el líder tocó JUGAR: todos entran a su sala
  if (d.go && d.go.at > SQ.goAt && d.leader !== curUid) {
    SQ.goAt = d.go.at;
    if (srvNow() - d.go.at < 60000 && R.code !== d.go.room) { G.showBanner("🏁 ¡A CORRER CON TU ESCUADRA!"); window.DDRoom.join(d.go.room); }
  }
  sqVoiceSync();
}
function sqVoiceSync() {
  if (!SQ.id || R.code) return;
  const n = SQ.data && SQ.data.members ? Object.keys(SQ.data.members).length : 0;
  if (n > 1 && V.chan !== SQ.id && !V.joining) voiceJoin(SQ.id);
  else if (n <= 1 && V.chan === SQ.id) voiceLeave();
  renderVoice();
}
setInterval(() => {   // si cambio de ropa o de insignias, se actualiza en el lobby de mis amigos
  if (!SQ.id || !curUid) return;
  const c = sqCard(), k = JSON.stringify([c.name, c.look, c.hide, c.founder, c.verified, c.xp]);
  if (k === SQ.card) return; SQ.card = k;
  const m = SQ.data && SQ.data.members && SQ.data.members[curUid];
  dupdate(dref(rtdb, "squads/" + SQ.id + "/members/" + curUid), Object.assign(c, { at: m && m.at || c.at, au: m && m.au || null })).catch(() => {});
  sqVoiceSync();
}, 2500);
async function sqEnsure() {
  if (SQ.id) {
    try { const cur = (await dget(dref(rtdb, "squads/" + SQ.id))).val(); if (cur && cur.members && cur.members[curUid]) return SQ.id; } catch (e) { sqLog("revisar escuadra", e); }
    sqLog("mi escuadra ya no existía, creo otra"); sqDetach();
  }
  for (let i = 0; i < 5; i++) {
    const id = newCode();
    try {
      if ((await dget(dref(rtdb, "squads/" + id))).exists()) continue;
      await dset(dref(rtdb, "squads/" + id), { leader: curUid, created: srvNow(), members: { [curUid]: sqCard() } });
      sqAttach(id); sqLog("creé la escuadra " + id); return id;
    } catch (e) { sqLog("crear escuadra", e); }
  }
  return null;
}
window.DDSq = {
  inSquad: () => !!SQ.id && window.DDSQV.others.length > 0,
  async join(id) {
    const G = window.DDG; if (!curUid) { G.showBanner("⚠️ INICIA SESIÓN PRIMERO"); return; }
    sqLog("aceptaste, entrando a " + id);
    if (SQ.id === id && SQ.data && SQ.data.members && SQ.data.members[curUid]) { G.showBanner("🤝 YA ESTÁS EN ESA ESCUADRA"); return; }
    let step = "leer escuadra";
    try {
      const d = (await dget(dref(rtdb, "squads/" + id))).val();
      if (!d || !d.members) { sqLog("la escuadra " + id + " ya no existe"); G.showBanner("❌ ESA ESCUADRA YA NO EXISTE · PÍDELE QUE TE INVITE OTRA VEZ"); return; }
      if (Object.keys(d.members).length >= SQMAX) { G.showBanner("🚫 LA ESCUADRA ESTÁ LLENA (3)"); return; }
      step = "salir de mi escuadra"; if (SQ.id && SQ.id !== id) await this.leave(true); else if (SQ.id) sqDetach();
      step = "guardarme en la escuadra"; await dset(dref(rtdb, "squads/" + id + "/members/" + curUid), sqCard());
      sqAttach(id); sqLog("entré a la escuadra " + id);
      G.showBanner("🤝 TE UNISTE A LA ESCUADRA"); G.beep(988, 0.12, "triangle");
    } catch (e) { sqLog(step, e); G.showBanner("⚠️ NO SE PUDO ENTRAR (" + (e.code || e.message || "error") + ")"); }
  },
  async leave(silent) {
    const id = SQ.id, d = SQ.data; if (!id) return;
    SQ.leaving = true;
    try {
      const others = d && d.members ? Object.keys(d.members).filter(f => f !== curUid) : [];
      if (!others.length) await dremove(dref(rtdb, "squads/" + id));
      else {
        if (d.leader === curUid) await dset(dref(rtdb, "squads/" + id + "/leader"), others[0]);
        await dremove(dref(rtdb, "squads/" + id + "/members/" + curUid));
      }
    } catch (e) {}
    sqDetach();
    if (!silent) window.DDG.showBanner("👋 SALISTE DE LA ESCUADRA");
  },
  async kick(fuid) {
    if (!SQ.id || !SQ.data || SQ.data.leader !== curUid) return;
    try { await dremove(dref(rtdb, "squads/" + SQ.id + "/members/" + fuid)); } catch (e) {}
  },
  async invite(pid) {
    const G = window.DDG;
    const t = window.DDP[pid] || await window.DDFindPid(pid);
    if (!t || !t.fuid) { sqLog("no encontré al jugador " + pid); G.showBanner("❌ NO SE ENCONTRÓ"); return; }
    if (SQ.data && SQ.data.members && Object.keys(SQ.data.members).length >= SQMAX) { G.showBanner("🚫 TU ESCUADRA ESTÁ LLENA (3)"); return; }
    const id = await sqEnsure(); if (!id) { G.showBanner("⚠️ NO SE PUDO CREAR LA ESCUADRA"); return; }
    try {
      await dset(dref(rtdb, "invites/" + t.fuid + "/" + curUid), { sq: id, name: String(G.save.name || "Jugador"), at: srvNow() });
      sqLog("invité a " + String(t.name) + " (" + String(t.fuid).slice(0, 6) + "…) a " + id);
      G.showBanner("📨 INVITASTE A " + String(t.name).toUpperCase());
    } catch (e) { sqLog("mandar invitación", e); G.showBanner("⚠️ NO SE PUDO INVITAR (" + (e.code || "error") + ")"); }
  },
  async play() {
    const G = window.DDG, d = SQ.data; if (!d) return false;
    if (d.leader !== curUid) { G.showBanner("⏳ EL LÍDER INICIA LA CARRERA"); return true; }
    const n = Object.keys(d.members).length; if (n < 2) return false;
    await window.DDRoom.create(); if (!R.code) return true;
    try { await dset(dref(rtdb, "squads/" + SQ.id + "/go"), { room: R.code, at: srvNow() }); } catch (e) { G.showBanner("⚠️ NO SE PUDO AVISAR A LA ESCUADRA"); return true; }
    G.showBanner("🏁 ESPERANDO A TU ESCUADRA…");
    const t0 = Date.now(), iv = setInterval(() => {
      const r = window.DDR.room;
      if (!r || !R.code || R.phase === "race") { clearInterval(iv); return; }
      const c = (r.players || []).length;
      if (c >= n || (Date.now() - t0 > 12000 && c >= 2)) { clearInterval(iv); window.DDRoom.start(); }
      else if (Date.now() - t0 > 30000) clearInterval(iv);
    }, 700);
    return true;
  },
  openInvite() { openSquadPop(); }
};
function openSquadPop() {
  const G = window.DDG, sv = G.save;
  let pop = document.getElementById("ddSqPop");
  if (!pop) { pop = document.createElement("div"); pop.id = "ddSqPop"; pop.style.cssText = "position:fixed;inset:0;z-index:99990;background:rgba(0,0,0,.7);display:flex;align-items:center;justify-content:center;padding:16px"; document.body.appendChild(pop); }
  const d = SQ.data, mem = d && d.members ? d.members : {}, lead = !d || d.leader === curUid, n = Object.keys(mem).length || 1;
  const inSq = new Set(Object.values(mem).map(x => String(x.pid || "")));
  const fr = ((sv.fr && sv.fr.list) || []).filter(pid => !inSq.has(String(pid)))
    .sort((a, b) => ({ on: 0, race: 1 }[window.DDPR[a]] ?? 2) - ({ on: 0, race: 1 }[window.DDPR[b]] ?? 2));
  const nameOf = pid => { const p = window.DDP[pid] || (sv.frData && sv.frData[pid]); return p ? String(p.name || "Jugador") : "Jugador " + pid; };
  const bt = "border:0;border-radius:12px;padding:8px 12px;font:800 13px Barlow,sans-serif";
  pop.innerHTML = `<div style="background:#10122a;border:2px solid rgba(57,255,136,.5);border-radius:18px;padding:16px;width:100%;max-width:380px;max-height:80vh;overflow:auto;display:flex;flex-direction:column;gap:8px;font-family:Barlow,sans-serif;color:#fff">
    <b style="font-size:20px;color:#39ff88;text-align:center">🤝 MI ESCUADRA (${n}/${SQMAX})</b>
    <details style="background:rgba(255,255,255,.04);border-radius:10px;padding:6px 8px"><summary style="color:#ffd54a;font-weight:800;font-size:13px">🔧 Estado de la escuadra</summary><button id="sqCopyUid" style="${bt};background:#2a2d3a;color:#ffd54a;margin-top:4px;width:100%">📋 Copiar mi UID</button><small style="color:#c3c7d1;display:block;white-space:pre-wrap;font-family:monospace;font-size:11px;margin-top:4px">v${window.DD_VER || "?"} · Escuadra: ${SQ.id || "ninguna"} · ${n}/${SQMAX}\nYo: ${String(curUid)} ${curUid === CREATOR_UID ? "(UID de Creador ✔)" : window.DD_ADMIN ? "(admin, UID distinto ✖)" : ""}\n${Object.entries(mem).map(([f, x]) => evEsc(String(x.name || "?")) + ": " + f.slice(0, 8) + "… ocultas=" + evEsc(JSON.stringify(x.hide || []))).join("\n")}\n${SQLOG.map(evEsc).join("\n") || "sin eventos"}</small></details>
    <small style="color:#c3c7d1;text-align:center">Tus amigos aparecen a tu lado en el lobby, hablan por micrófono y, cuando el líder toca JUGAR, corren todos juntos.</small>
    ${d ? Object.entries(mem).map(([f, x]) => `<div style="display:flex;align-items:center;gap:8px;background:rgba(255,255,255,.06);border-radius:12px;padding:8px"><span style="flex:1;font-weight:800">${evEsc(x.name || "Jugador")}${f === curUid ? " (tú)" : ""}${f === d.leader ? ' <span style="color:#ffd54a">· LÍDER</span>' : ""}</span>${lead && f !== curUid ? `<button data-kick="${evEsc(f)}" style="${bt};background:#3a1f28;color:#ff6b81">Sacar</button>` : ""}</div>`).join("") : ""}
    ${n < SQMAX ? `<b style="margin-top:6px">Invitar amigos</b>` + (fr.length ? fr.map(pid => `<div style="display:flex;align-items:center;gap:8px;background:rgba(255,255,255,.04);border-radius:12px;padding:8px"><span style="flex:1;font-weight:700">${evEsc(nameOf(pid))}<br><small data-pr="${evEsc(pid)}"></small></span><button data-inv="${evEsc(pid)}" style="${bt};background:#39ff88;color:#04210f">INVITAR</button></div>`).join("") : `<small style="color:#9aa0ad">Agrega amigos con su ID en 🤝 Amigos para invitarlos.</small>`) : `<small style="color:#ffd54a">Tu escuadra está completa.</small>`}
    ${d ? `<button id="sqLeave" style="${bt};background:#2a2d3a;color:#ff6b81;margin-top:6px">Salir de la escuadra</button>` : ""}
    <button id="sqX" style="${bt};background:#2a2d3a;color:#fff">CERRAR</button></div>`;
  pop.style.display = "flex"; prWatch(); if (window.DDPrPaint) window.DDPrPaint();
  const close = () => { pop.style.display = "none"; };
  pop.onclick = e => { if (e.target === pop) close(); };
  pop.querySelector("#sqX").onclick = close;
  const cu = pop.querySelector("#sqCopyUid"); if (cu) cu.onclick = async () => { try { await navigator.clipboard.writeText(String(curUid)); cu.textContent = "✓ UID copiado"; } catch (e) { cu.textContent = String(curUid); } };
  const lv = pop.querySelector("#sqLeave"); if (lv) lv.onclick = async () => { await window.DDSq.leave(); close(); };
  pop.querySelectorAll("[data-inv]").forEach(b => b.onclick = async () => { b.disabled = true; b.textContent = "⏳"; await window.DDSq.invite(b.dataset.inv); b.textContent = "✓ ENVIADA"; });
  pop.querySelectorAll("[data-kick]").forEach(b => b.onclick = async () => { await window.DDSq.kick(b.dataset.kick); setTimeout(openSquadPop, 400); });
}

// ---------- Eventos (los crea el Creador desde su panel, sin tocar el código) ----------
// Firestore events/{id} = { title, type:"shop", kind: suit|item|ban|pic, ref, price, desc, start, end, color }
window.DDEV = [];
const EV_COLORS = ["#ff2bd6", "#00c2ff", "#ff7a1a", "#39ff88", "#ffd54a", "#9b5cff", "#ff3b5c"];
async function loadEvents() {
  try {
    const q = await getDocs(query(collection(db, "events"), where("end", ">", Date.now())));
    const now = Date.now();
    window.DDEV = q.docs.map(d => ({ id: d.id, ...d.data() })).filter(e => (e.start || 0) <= now).sort((a, b) => a.end - b.end);
  } catch (e) { console.warn("[DripDash] eventos:", e.code || e); }
  renderEventBar();
}
setInterval(() => { if (curUid && !document.hidden) loadEvents(); }, 300000);
setInterval(() => renderEventBar(true), 30000);
const evEsc = t => String(t).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
function leftTxt(ms) { ms = Math.max(0, ms); const d = Math.floor(ms / 864e5), h = Math.floor(ms % 864e5 / 36e5), m = Math.floor(ms % 36e5 / 6e4); return d ? d + " d " + h + " h" : h ? h + " h " + m + " min" : m + " min"; }
function evPrize(e) {
  const X = window.DDX; if (!X) return null;
  if (e.kind === "suit") { const su = X.SUITS.find(x => x.id === e.ref); return su ? { name: "Traje " + su.n, look: Object.assign(X.myLook(), { chain: "c_none" }, X.suitLook(su)), ids: su.items, desc: X.IDESC[su.items[0]] || "" } : null; }
  if (e.kind === "item") { const it = X.byId(e.ref); return it ? { name: it.n, look: Object.assign(X.myLook(), { [X.catOf(it.id)]: it.id }), ids: [it.id], desc: X.IDESC[it.id] || "" } : null; }
  if (e.kind === "ban") { const b = X.BANS.find(x => x.id === e.ref); return b ? { name: "Banner " + b.n, ban: b } : null; }
  if (e.kind === "pic") { const pc = X.PICS.find(x => x.id === e.ref); return pc ? { name: "Imagen " + pc.n, pic: pc } : null; }
  return null;
}
function evOwned(e) {
  const sv = window.DDX.save;
  if (e.kind === "suit" || e.kind === "item") { const pz = evPrize(e); return !!pz && pz.ids.every(id => (sv.owned || []).includes(id)); }
  if (e.kind === "ban") return (sv.ownedBans || []).includes(e.ref);
  if (e.kind === "pic") return (sv.ownedPics || []).includes(e.ref);
  return false;
}
function evGrant(e) {
  const X = window.DDX, sv = X.save;
  if (e.kind === "suit" || e.kind === "item") { for (const id of evPrize(e).ids) X.grantThing({ k: "item", id }); }
  else if (e.kind === "ban") { sv.ownedBans = sv.ownedBans || []; if (!sv.ownedBans.includes(e.ref)) sv.ownedBans.push(e.ref); }
  else if (e.kind === "pic") X.grantThing({ k: "pic", id: e.ref });
}
const ecss = document.createElement("style");
ecss.textContent = `
.ddEvBar{display:flex;align-items:center;justify-content:space-between;gap:8px;width:calc(100% - 24px);max-width:520px;margin:6px auto 0;border:0;border-radius:16px;padding:12px 16px;color:#fff;font:900 15px Bungee,Barlow,sans-serif;text-align:left;box-shadow:0 0 16px rgba(0,0,0,.35)}
.ddEvBar small{font:800 12px Barlow,sans-serif;opacity:.95;white-space:nowrap}
#ddEvPop{position:fixed;inset:0;z-index:40;background:rgba(0,0,0,.72);display:flex;align-items:center;justify-content:center;padding:14px;font-family:Barlow,system-ui,sans-serif;color:#fff}
#ddEvPop.hide{display:none}
#ddEvPop .card{width:100%;max-width:440px;max-height:92vh;overflow:auto;background:#10121c;border-radius:20px;padding:16px;display:flex;flex-direction:column;gap:10px;align-items:center;text-align:center}
#ddEvPop h2{margin:0;font:22px Bungee,sans-serif}
#ddEvPop canvas{width:220px;height:280px}
#ddEvPop .pr{font:900 22px Barlow,sans-serif}
#ddEvPop .row{display:flex;gap:8px;width:100%}
#ddEvPop .btn{flex:1;border:0;border-radius:14px;min-height:48px;font:900 16px Barlow,sans-serif;color:#fff;background:rgba(255,255,255,.12)}
#ddEvPop .btn.main{background:linear-gradient(90deg,#9b0f2a,#ff3b5c)}
#ddEvPop label{width:100%;text-align:left;font:800 13px Barlow,sans-serif;color:#c3c7d1;margin-top:4px}
#ddEvPop input,#ddEvPop select,#ddEvPop textarea{width:100%;font:700 16px Barlow,sans-serif;padding:10px;border-radius:12px;border:2px solid rgba(255,255,255,.2);background:#171a22;color:#fff}
#ddEvPop .ev{width:100%;display:flex;align-items:center;gap:8px;background:rgba(255,255,255,.06);border-radius:12px;padding:8px 10px;text-align:left}
#ddEvPop .ev span{flex:1}
#ddEvPop .ddX{position:absolute;top:10px;right:10px;width:38px;height:38px;border-radius:50%;border:0;background:rgba(255,255,255,.14);color:#fff;font:900 20px Barlow,sans-serif;line-height:38px;padding:0;z-index:5}
#ddEvPop .nwImg{width:100%;max-height:260px;object-fit:cover;border-radius:12px;display:block}
#ddEvPop .nwGoB,#ddEvPop .ev .nwGoB{width:100%;border:0;border-radius:14px;min-height:46px;padding:8px 12px;font:900 16px Barlow,sans-serif;color:#fff;background:linear-gradient(90deg,#ff2bd6,#ff7a1a)}
#ddEvPop .ev button{border:0;border-radius:10px;padding:8px 10px;font:800 12px Barlow,sans-serif;color:#fff;background:rgba(255,80,100,.6)}`.replace(".ev button{", ".ev button:not(.nwGoB){");
document.head.appendChild(ecss);
const evPop = document.createElement("div"); evPop.id = "ddEvPop"; evPop.className = "hide"; evPop.innerHTML = `<div class="card"></div>`;
document.body.appendChild(evPop);
evPop.addEventListener("click", e => { if (e.target === evPop) closeEv(); });
let evRaf = 0;
function closeEv() { evPop.classList.add("hide"); cancelAnimationFrame(evRaf); evRaf = 0; if (typeof closeBig === "function") closeBig(); }
function renderEventBar(onlyTime) {
  const menu = document.getElementById("menu"), anchor = document.getElementById("mEvent");
  if (!menu || !anchor) return;
  const list = (window.DDEV || []).filter(e => e.end > Date.now());
  let box = document.getElementById("ddEvBars");
  if (!box) { box = document.createElement("div"); box.id = "ddEvBars"; anchor.insertAdjacentElement("afterend", box); }
  if (onlyTime) { box.querySelectorAll("[data-end]").forEach(el => el.textContent = "Termina en " + leftTxt(+el.dataset.end - Date.now())); return; }
  let h = list.map(e => `<button class="ddEvBar" data-ev="${evEsc(e.id)}" style="background:linear-gradient(90deg,${evEsc(e.color || "#ff2bd6")},rgba(20,22,34,.9))"><span>${e.type === "wheel" ? "🎰" : "🎟️"} ${evEsc(e.title || "EVENTO")}</span><small data-end="${e.end}">Termina en ${leftTxt(e.end - Date.now())}</small></button>`).join("");
  if (window.DD_ADMIN) h += `<button class="ddEvBar" id="ddEvAdm" style="background:rgba(255,213,74,.15);box-shadow:0 0 0 2px rgba(255,213,74,.5) inset;font-size:13px"><span>⚙️ PANEL DE EVENTOS</span><small>Solo el Creador</small></button>`;
  box.innerHTML = h;
  box.querySelectorAll("[data-ev]").forEach(b => b.onclick = () => openEvent(b.dataset.ev));
  const adm = box.querySelector("#ddEvAdm"); if (adm) adm.onclick = openEvAdmin;
}
function openEvent(id) {
  const X = window.DDX, e = (window.DDEV || []).find(x => x.id === id); if (!X || !e) return;
  const pz = evPrize(e), card = evPop.querySelector(".card"), owned = evOwned(e);
  if (!pz) { X.showBanner("EVENTO NO DISPONIBLE"); return; }
  if (e.type === "wheel") return openWheel(e, pz, card);
  card.style.boxShadow = `0 0 0 2px ${e.color || "#ff2bd6"} inset, 0 0 24px ${e.color || "#ff2bd6"}55`;
  card.innerHTML = `<h2 style="color:${evEsc(e.color || "#ff2bd6")}">🎟️ ${evEsc(e.title || "EVENTO")}</h2>
    <small style="font-weight:800;color:#ffd54a">⏳ Termina en ${leftTxt(e.end - Date.now())}</small>
    ${pz.ban ? `<div style="width:100%;height:110px;border-radius:14px;background:${pz.ban.bn}"></div>` : pz.pic ? `<canvas id="ddEvCv" width="200" height="200" style="width:140px;height:140px;border-radius:50%"></canvas>` : `<canvas id="ddEvCv" width="440" height="560"></canvas>`}
    <b style="font-size:18px">${evEsc(pz.name)}</b>
    <p style="margin:0;color:#c3c7d1;font-weight:600">${evEsc(e.desc || pz.desc || "")}</p>
    <p style="margin:0;font-size:12px;color:#9aa0ad">Exclusivo de este evento. Cuando termine, ya no se podrá conseguir.</p>
    <div class="pr">${owned ? "✓ YA LO TIENES" : `<i class="rg">💎</i> ${e.price | 0} Gemas Rojas`}</div>
    <div class="row">${owned ? "" : `<button class="btn main" id="ddEvBuy">COMPRAR</button>`}<button class="btn" id="ddEvClose">CERRAR</button></div>
    ${window.DD_ADMIN ? `<button class="btn" id="ddEvAdm2" style="width:100%;flex:none">⚙️ Panel de eventos</button>` : ""}`;
  evPop.classList.remove("hide");
  const cv = card.querySelector("#ddEvCv");
  if (cv && pz.pic) X.drawIcon(cv.getContext("2d"), cv.width, cv.height, pz.pic);
  else if (cv && pz.look) {
    const g = cv.getContext("2d"), t0 = performance.now();
    const fr = now => { evRaf = requestAnimationFrame(fr); const t = (now - t0) / 1000, u = cv.height / 2.3; g.clearRect(0, 0, cv.width, cv.height);
      try { if (X.init3D()) X.drawFront(g, cv.width / 2, cv.height - u * 0.12, u, pz.look, t * 0.8, { idle: t }); else { cancelAnimationFrame(evRaf); X.avatar(cv, pz.look); } } catch (err) { cancelAnimationFrame(evRaf); } };
    evRaf = requestAnimationFrame(fr);
  }
  makeTappable(cv, pz);
  card.querySelector("#ddEvClose").onclick = closeEv;
  const a2 = card.querySelector("#ddEvAdm2"); if (a2) a2.onclick = openEvAdmin;
  const buy = card.querySelector("#ddEvBuy");
  if (buy) buy.onclick = () => {
    if (e.end <= Date.now()) { X.showBanner("EL EVENTO YA TERMINÓ"); closeEv(); return; }
    closeEv();
    X.payGems(e.price | 0, pz.name, () => { evGrant(e); setTimeout(() => celebrate(e, pz), 300); }, { k: "ev", id: e.id });
  };
}
// ---------- Ver el traje en grande (tocar la vista previa) ----------
const big = document.createElement("div");
big.id = "ddEvBig";
big.style.cssText = "position:fixed;inset:0;z-index:45;background:rgba(5,6,12,.94);display:none;flex-direction:column;align-items:center;justify-content:center;gap:10px;font-family:Barlow,system-ui,sans-serif;color:#fff;touch-action:none";
big.innerHTML = `<b id="ddBigN" style="font:20px Bungee,sans-serif;text-align:center;padding:0 12px"></b>
  <canvas id="ddBigCv" width="640" height="860" style="width:min(92vw,400px);height:min(124vw,538px)"></canvas>
  <small style="color:#c3c7d1;font-weight:700">👆 Desliza para girarlo</small>
  <button id="ddBigX" style="border:0;border-radius:14px;min-height:48px;padding:0 40px;font:900 16px Barlow,sans-serif;color:#fff;background:rgba(255,255,255,.14)">CERRAR</button>`;
document.body.appendChild(big);
let bigRaf = 0;
function openBig(pz) {
  const X = window.DDX, cv = big.querySelector("#ddBigCv"), g = cv.getContext("2d");
  big.querySelector("#ddBigN").textContent = pz.name;
  big.style.display = "flex";
  let ang = 0, drag = null, last = performance.now();
  cv.onpointerdown = ev => { drag = ev.clientX; cv.setPointerCapture(ev.pointerId); };
  cv.onpointermove = ev => { if (drag == null) return; ang += (ev.clientX - drag) * 0.012; drag = ev.clientX; };
  cv.onpointerup = cv.onpointercancel = () => { drag = null; };
  const fr = now => {
    bigRaf = requestAnimationFrame(fr);
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (drag == null) ang += dt * 0.55;
    const u = cv.height / 2.3; g.clearRect(0, 0, cv.width, cv.height);
    try { if (X.init3D()) X.drawFront(g, cv.width / 2, cv.height - u * 0.1, u, pz.look, ang, { idle: now / 1000 }); else { cancelAnimationFrame(bigRaf); X.avatar(cv, pz.look); } } catch (err) { cancelAnimationFrame(bigRaf); }
  };
  cancelAnimationFrame(bigRaf); bigRaf = requestAnimationFrame(fr);
}
function closeBig() { big.style.display = "none"; cancelAnimationFrame(bigRaf); bigRaf = 0; }
big.querySelector("#ddBigX").onclick = closeBig;
function makeTappable(cv, pz) {
  if (!cv || !pz.look) return;
  cv.style.cursor = "pointer";
  cv.onclick = () => openBig(pz);
  const tip = document.createElement("small");
  tip.textContent = "👆 Toca para verlo en grande";
  tip.style.cssText = "display:block;color:#ffd54a;font-weight:800;font-size:11px";
  cv.insertAdjacentElement("afterend", tip);
}

// ---------- Festejo al ganar un premio ----------
const win = document.createElement("div");
win.id = "ddWin";
win.style.cssText = "position:fixed;inset:0;z-index:46;background:radial-gradient(circle at 50% 40%,rgba(255,213,74,.35),rgba(5,6,12,.96) 65%);display:none;flex-direction:column;align-items:center;justify-content:center;gap:8px;font-family:Barlow,system-ui,sans-serif;color:#fff;text-align:center;overflow:hidden";
win.innerHTML = `<canvas id="ddWinFx" style="position:absolute;inset:0;width:100%;height:100%;pointer-events:none"></canvas>
  <div id="ddWinRays" style="position:absolute;left:50%;top:40%;width:900px;height:900px;margin:-450px 0 0 -450px;background:repeating-conic-gradient(rgba(255,213,74,.16) 0 10deg,transparent 10deg 20deg);border-radius:50%;pointer-events:none"></div>
  <b style="position:relative;font:900 15px Barlow,sans-serif;letter-spacing:3px;color:#ffd54a">★ ★ ★ PREMIO MAYOR ★ ★ ★</b>
  <b id="ddWinT" style="position:relative;font:28px Bungee,sans-serif;line-height:1.05;padding:0 14px;text-shadow:0 0 18px #ffd54a"></b>
  <canvas id="ddWinCv" width="560" height="740" style="position:relative;width:min(70vw,300px);height:min(92vw,396px)"></canvas>
  <small id="ddWinS" style="position:relative;color:#c3c7d1;font-weight:700;padding:0 20px"></small>
  <div style="position:relative;display:flex;gap:8px;width:min(92vw,400px)">
    <button id="ddWinWear" style="flex:1;border:0;border-radius:14px;min-height:52px;font:900 17px Barlow,sans-serif;color:#1d1400;background:linear-gradient(90deg,#b8860b,#ffd54a)">PONÉRMELO</button>
    <button id="ddWinOk" style="flex:.7;border:0;border-radius:14px;min-height:52px;font:900 16px Barlow,sans-serif;color:#fff;background:rgba(255,255,255,.14)">CONTINUAR</button></div>`;
document.body.appendChild(win);
let winRaf = 0;
function celebrate(e, pz) {
  const X = window.DDX, cv = win.querySelector("#ddWinCv"), g = cv.getContext("2d"), fx = win.querySelector("#ddWinFx"), f = fx.getContext("2d"), rays = win.querySelector("#ddWinRays");
  win.querySelector("#ddWinT").textContent = "¡" + pz.name.toUpperCase() + "!";
  win.querySelector("#ddWinS").textContent = pz.look ? "Ya es tuyo. Lo encuentras en el Vestidor." : "Ya es tuyo. Lo encuentras en tu Perfil.";
  const wear = win.querySelector("#ddWinWear");
  wear.style.display = pz.look ? "" : "none";
  wear.textContent = "PONÉRMELO";
  wear.onclick = () => {
    const sv = X.save;
    if (e.kind === "suit") { const su = X.SUITS.find(x => x.id === e.ref); if (su && !(su.fem && sv.look.g !== "f") && !(su.mas && sv.look.g !== "m")) Object.assign(sv.look, X.suitLook(su)); }
    else if (e.kind === "item") sv.look[X.catOf(e.ref)] = e.ref;
    X.persist(); X.beep(1300, 0.12, "triangle"); wear.textContent = "✓ PUESTO";
    try { X.avatar(document.getElementById("mAv"), X.myLook()); } catch (err) {}
  };
  win.querySelector("#ddWinOk").onclick = () => { win.style.display = "none"; cancelAnimationFrame(winRaf); };
  win.style.display = "flex";
  fx.width = innerWidth; fx.height = innerHeight;
  const C = ["#ffd54a", "#ff2bd6", "#00f0ff", "#39ff88", "#ffffff", "#ff3b5c"], parts = [];
  const burst = n => { for (let i = 0; i < n; i++) parts.push({ x: fx.width / 2, y: fx.height * 0.42, vx: (Math.random() - 0.5) * 16, vy: -Math.random() * 15 - 4, r: Math.random() * 6.28, vr: (Math.random() - 0.5) * 0.4, s: 6 + Math.random() * 8, c: C[i % C.length] }); };
  burst(140); setTimeout(() => burst(90), 600); setTimeout(() => burst(70), 1300);
  [880, 1100, 1320, 1760].forEach((fq, i) => setTimeout(() => X.beep(fq, 0.18, "triangle"), i * 130));
  const t0 = performance.now();
  const fr = now => {
    winRaf = requestAnimationFrame(fr);
    const t = (now - t0) / 1000;
    rays.style.transform = "rotate(" + (t * 20) + "deg)";
    f.clearRect(0, 0, fx.width, fx.height);
    for (const p of parts) { p.vy += 0.35; p.vx *= 0.99; p.x += p.vx; p.y += p.vy; p.r += p.vr; if (p.y > fx.height + 20) continue; f.save(); f.translate(p.x, p.y); f.rotate(p.r); f.fillStyle = p.c; f.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2); f.restore(); }
    const sc = Math.min(1, t * 2.5), u = cv.height / 2.3 * (0.6 + 0.4 * (1 - Math.pow(1 - sc, 3)));
    g.clearRect(0, 0, cv.width, cv.height);
    if (pz.look) { try { if (X.init3D()) X.drawFront(g, cv.width / 2, cv.height - cv.height / 2.3 * 0.1, u, pz.look, t * 0.9, { idle: t }); else X.avatar(cv, pz.look); } catch (err) {} }
    else if (pz.ban) { g.fillStyle = "#000"; }
    else if (pz.pic) { try { X.drawIcon(g, cv.width, cv.width, pz.pic); } catch (err) {} }
  };
  cancelAnimationFrame(winRaf); winRaf = requestAnimationFrame(fr);
}

// ---------- Ruleta mágica ----------
// 8 casillas. Cada premio que sale se quita de la ruleta, así el premio mayor sale como máximo en el tiro 8.
const WHEEL = [
  { k: "grand" },
  { k: "coins", n: 500, w: 22 }, { k: "coins", n: 1000, w: 20 }, { k: "coins", n: 2000, w: 16 }, { k: "coins", n: 3000, w: 12 },
  { k: "coins", n: 5000, w: 8 }, { k: "gems", n: 10, w: 10 }, { k: "gems", n: 25, w: 5 }
];
const GRAND_W = 6;
const SEG_COL = ["#ffd54a", "#2a2f45", "#353b57", "#2a2f45", "#353b57", "#2a2f45", "#353b57", "#2a2f45"];
function wheelState(e) { const sv = window.DDX.save; sv.wheel = sv.wheel || {}; return sv.wheel[e.id] = sv.wheel[e.id] || []; }
function wheelLabel(sl) { return sl.k === "grand" ? "★" : sl.k === "coins" ? "🪙 " + sl.n : "💎 " + sl.n; }
function drawWheel(cv, won, rot, accent) {
  const g = cv.getContext("2d"), W = cv.width, R = W / 2 - 10, c = W / 2, n = WHEEL.length, a = Math.PI * 2 / n;
  g.clearRect(0, 0, W, W);
  g.save(); g.translate(c, c);
  g.beginPath(); g.arc(0, 0, R + 8, 0, 7); g.fillStyle = accent; g.shadowColor = accent; g.shadowBlur = 22; g.fill(); g.shadowBlur = 0;
  g.rotate(rot);
  for (let i = 0; i < n; i++) {
    const done = won.includes(i);
    g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, R, i * a - a / 2 - Math.PI / 2, i * a + a / 2 - Math.PI / 2); g.closePath();
    g.fillStyle = done ? "#14161f" : SEG_COL[i]; g.fill(); g.strokeStyle = "#0b0c12"; g.lineWidth = 3; g.stroke();
    g.save(); g.rotate(i * a); g.textAlign = "center"; g.textBaseline = "middle";
    if (done) { g.translate(0, -R * 0.64); g.rotate(-(i * a + rot)); g.fillStyle = "#39ff88"; g.font = "900 " + (W * 0.09 | 0) + "px Barlow,sans-serif"; g.fillText("✓", 0, 0); }
    else if (WHEEL[i].k === "grand") { g.fillStyle = "#1d1400"; g.font = "900 " + (W * 0.1 | 0) + "px Barlow,sans-serif"; g.fillText("★", 0, -R * 0.7); g.font = "900 " + (W * 0.04 | 0) + "px Barlow,sans-serif"; g.fillText("PREMIO", 0, -R * 0.48); }
    else { const sl = WHEEL[i]; g.fillStyle = sl.k === "gems" ? "#ff4d6d" : "#ffd54a"; g.font = "900 " + (W * 0.055 | 0) + "px Barlow,sans-serif"; if (sl.k === "gems") g.filter = "hue-rotate(150deg) saturate(2.4) brightness(1.05)"; g.fillText(sl.k === "gems" ? "💎" : "🪙", 0, -R * 0.74); g.filter = "none"; g.fillStyle = "#fff"; g.font = "900 " + (W * 0.05 | 0) + "px Barlow,sans-serif"; g.fillText(sl.n, 0, -R * 0.52); }
    g.restore();
  }
  g.restore();
  g.beginPath(); g.arc(c, c, R * 0.2, 0, 7); g.fillStyle = "#0b0c12"; g.fill(); g.lineWidth = 4; g.strokeStyle = accent; g.stroke();
  g.fillStyle = "#fff"; g.font = "900 " + (W * 0.06 | 0) + "px Barlow,sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("🎰", c, c + 2);
  g.beginPath(); g.moveTo(c - 16, 2); g.lineTo(c + 16, 2); g.lineTo(c, 34); g.closePath(); g.fillStyle = "#fff"; g.shadowColor = "#000"; g.shadowBlur = 8; g.fill(); g.shadowBlur = 0;
}
function openWheel(e, pz, card) {
  const X = window.DDX, col = e.color || "#ff2bd6";
  let won = wheelState(e), rot = 0, spinning = false;
  const done = () => won.includes(0) || (!window.DD_ADMIN && evOwned(e));
  card.style.boxShadow = `0 0 0 2px ${col} inset, 0 0 24px ${col}55`;
  card.innerHTML = `<h2 style="color:${evEsc(col)}">🎰 ${evEsc(e.title || "RULETA MÁGICA")}</h2>
    <small style="font-weight:800;color:#ffd54a">⏳ Termina en ${leftTxt(e.end - Date.now())}</small>
    <div style="display:flex;align-items:center;gap:10px;width:100%;background:rgba(255,213,74,.08);border-radius:14px;padding:6px 10px">
      ${pz.ban ? `<div style="width:90px;height:60px;border-radius:10px;background:${pz.ban.bn}"></div>` : `<canvas id="ddEvCv" width="180" height="230" style="width:90px;height:115px"></canvas>`}
      <div style="text-align:left;flex:1"><small style="color:#ffd54a;font-weight:900">★ PREMIO MAYOR</small><br><b style="font-size:16px">${evEsc(pz.name)}</b><br><small style="color:#9aa0ad">Garantizado en máximo 8 tiros</small></div></div>
    <canvas id="ddWh" width="600" height="600" style="width:min(78vw,300px);height:min(78vw,300px)"></canvas>
    <b id="ddWhRes" style="min-height:22px;font-size:17px"></b>
    <small id="ddWhInfo" style="color:#c3c7d1;font-weight:700"></small>
    <div class="row"><button class="btn main" id="ddWhGo"></button><button class="btn" id="ddEvClose" style="flex:.6">CERRAR</button></div>
    <p style="margin:0;font-size:12px;color:#9aa0ad">Cada premio que ganas sale de la ruleta. Exclusivo de este evento.</p>
    ${window.DD_ADMIN ? `<button class="btn" id="ddEvAdm2" style="width:100%;flex:none">⚙️ Panel de eventos</button><button class="btn" id="ddWhReset" style="width:100%;flex:none;font-size:13px">🔄 Reiniciar mi ruleta (prueba del Creador)</button>` : ""}`;
  evPop.classList.remove("hide");
  const cv = card.querySelector("#ddEvCv");
  if (cv && pz.pic) X.drawIcon(cv.getContext("2d"), cv.width, cv.height, pz.pic);
  else if (cv && pz.look) {
    const g = cv.getContext("2d"), t0 = performance.now();
    const fr = now => { evRaf = requestAnimationFrame(fr); const t = (now - t0) / 1000, u = cv.height / 2.3; g.clearRect(0, 0, cv.width, cv.height);
      try { if (X.init3D()) X.drawFront(g, cv.width / 2, cv.height - u * 0.12, u, pz.look, t * 0.8, { idle: t }); else { cancelAnimationFrame(evRaf); X.avatar(cv, pz.look); } } catch (err) { cancelAnimationFrame(evRaf); } };
    evRaf = requestAnimationFrame(fr);
  }
  if (cv) { const wrap = document.createElement("div"); cv.replaceWith(wrap); wrap.appendChild(cv); makeTappable(cv, pz); }
  const wc = card.querySelector("#ddWh"), go = card.querySelector("#ddWhGo"), res = card.querySelector("#ddWhRes"), info = card.querySelector("#ddWhInfo");
  const upd = () => {
    drawWheel(wc, won, rot, col);
    const left = 8 - won.length;
    if (done()) { go.textContent = "✓ YA LO TIENES"; go.disabled = true; go.style.opacity = .6; info.textContent = "¡Completaste esta ruleta!"; }
    else { go.innerHTML = `GIRAR · <i class="rg">💎</i> ${e.price | 0}`; go.disabled = false; go.style.opacity = 1; info.innerHTML = `Tiros: ${won.length}/8 · Tienes <i class="rg">💎</i> ${X.save.gems || 0}`; }
  };
  upd();
  card.querySelector("#ddEvClose").onclick = () => { if (!spinning) closeEv(); };
  const a2 = card.querySelector("#ddEvAdm2"); if (a2) a2.onclick = () => { if (!spinning) openEvAdmin(); };
  const rs = card.querySelector("#ddWhReset"); if (rs) rs.onclick = async () => { if (spinning) return; try { await window.DDEco.call({ op: "wheelReset", id: e.id }); } catch (er) {} won = []; X.save.wheel[e.id] = won; X.persist(); res.textContent = ""; upd(); };
  go.onclick = async () => {
    if (spinning || done()) return;
    if (e.end <= Date.now()) { X.showBanner("EL EVENTO YA TERMINÓ"); closeEv(); return; }
    const sv = X.save, price = e.price | 0;
    if ((sv.gems || 0) < price) { X.beep(150, 0.12); res.style.color = "#ff6b81"; res.innerHTML = `Te faltan <i class="rg">💎</i> ${price - (sv.gems || 0)} Gemas Rojas`; return; }
    // el servidor cobra y elige el premio (nadie puede escoger su premio ni girar gratis)
    spinning = true; go.disabled = true; res.style.color = "#c3c7d1"; res.textContent = "⏳ Girando…";
    let rr;
    try { rr = await window.DDEco.call({ op: "spin", id: e.id }); }
    catch (er) { spinning = false; go.disabled = false; X.beep(150, 0.12); res.style.color = "#ff6b81"; res.textContent = er.message || "Error"; return; }
    const pick = rr.pick, sl = WHEEL[pick];
    won = (sv.wheel && sv.wheel[e.id]) || won.concat(pick);
    if (pick === 0) evGrant(e);
    else if (sl.k === "coins" && !sv.coinSrv) sv.coins = (sv.coins || 0) + (rr.coins | 0);
    X.persist();
    const mc = document.getElementById("mCoins"), mg = document.getElementById("mGems");
    if (mc) mc.textContent = sv.coins || 0; if (mg) mg.textContent = sv.gems || 0;
    // animación
    spinning = true; res.textContent = ""; go.disabled = true;
    const a = Math.PI * 2 / 8, from = rot, base = from - (from % (Math.PI * 2));
    const target = base + Math.PI * 2 * 5 + (Math.PI * 2 - pick * a) + (Math.random() - 0.5) * a * 0.6;
    const t0 = performance.now(), dur = 3600; let lastSeg = -1;
    const shown = won.filter(i => i !== pick);
    const step = now => {
      const k = Math.min(1, (now - t0) / dur), ease = 1 - Math.pow(1 - k, 4);
      rot = from + (target - from) * ease;
      drawWheel(wc, shown, rot, col);
      const seg = Math.floor(rot / a); if (seg !== lastSeg) { lastSeg = seg; X.beep(900, 0.02, "square"); }
      if (k < 1) return requestAnimationFrame(step);
      spinning = false;
      if (pick === 0) { X.beep(1400, 0.3, "triangle"); res.style.color = "#ffd54a"; res.textContent = "★ ¡GANASTE " + pz.name.toUpperCase() + "! ★"; setTimeout(() => celebrate(e, pz), 500); }
      else { X.beep(1100, 0.12, "triangle"); res.style.color = "#fff"; res.textContent = "Ganaste " + wheelLabel(sl); }
      upd();
    };
    requestAnimationFrame(step);
  };
}

// Panel del Creador
async function openEvAdmin() {
  const X = window.DDX; if (!window.DD_ADMIN || !X) return;
  cancelAnimationFrame(evRaf);
  const card = evPop.querySelector(".card");
  card.style.boxShadow = "0 0 0 2px rgba(255,213,74,.6) inset";
  const opt = (v, t) => `<option value="${evEsc(v)}">${evEsc(t)}</option>`;
  const suits = X.SUITS.map(su => opt("suit:" + su.id, (su.e || "") + " Traje " + su.n)).join("");
  const items = ["shirt", "pants", "shoes", "hat", "chain", "mask"].flatMap(k => X.ITEMS[k]).filter(it => it.p < 0 && it.p !== -6).map(it => opt("item:" + it.id, it.n)).join("");
  const bans = X.BANS.filter(b => b.id !== "custom").map(b => opt("ban:" + b.id, "Banner " + b.n)).join("");
  const pics = X.PICS.map(pc => opt("pic:" + pc.id, "Imagen " + pc.n)).join("");
  card.innerHTML = `<button id="evXTop" aria-label="Salir del panel" style="position:sticky;top:0;align-self:flex-end;z-index:5;margin-bottom:-38px;background:rgba(0,0,0,.75);color:#fff;border:1px solid rgba(255,255,255,.45);border-radius:18px;padding:7px 14px;font:800 13px Barlow,sans-serif">✕ SALIR</button><h2 style="color:#ffd54a">⚙️ PANEL DE EVENTOS</h2>
    <p style="margin:0;color:#9aa0ad;font-size:13px">Crea un evento y aparece al instante en el menú de todos los jugadores.</p>
    <label>Nombre del evento</label><input id="evT" maxlength="28" placeholder="Ej: EVENTO FUGITIVO">
    <label>Tipo</label><select id="evK">${opt("shop", "🛒 Tienda: compra directa con Gemas Rojas")}${opt("wheel", "🎰 Ruleta mágica: tiros con Gemas Rojas")}<option disabled>🎟️ Fichas (próximamente)</option></select>
    <label>Premio</label><select id="evP"><optgroup label="Trajes completos">${suits}</optgroup><optgroup label="Prendas especiales">${items}</optgroup><optgroup label="Banners">${bans}</optgroup><optgroup label="Imágenes de perfil">${pics}</optgroup></select>
    <label id="evGL">Precio (Gemas Rojas)</label><input id="evG" type="number" inputmode="numeric" min="1" max="100000" value="500">
    <label>Duración</label><select id="evD">${[1, 3, 5, 7, 10, 14, 21, 30].map(d => `<option value="${d}"${d === 7 ? " selected" : ""}>${d} ${d === 1 ? "día" : "días"}</option>`).join("")}</select>
    <label>Color del evento</label><select id="evC">${EV_COLORS.map((c, i) => `<option value="${c}">${["Rosa neón", "Azul", "Naranja", "Verde", "Dorado", "Morado", "Rojo"][i]}</option>`).join("")}</select>
    <label>Descripción (opcional)</label><textarea id="evS" rows="2" maxlength="160" placeholder="Si lo dejas vacío, se usa la descripción del premio"></textarea>
    <div class="row"><button class="btn main" id="evNew" style="background:linear-gradient(90deg,#b8860b,#ffd54a);color:#1d1400">CREAR EVENTO</button><button class="btn" id="evX">CERRAR</button></div>
    <p id="evMsg" style="margin:0;font-weight:800"></p>
    <b style="width:100%;text-align:left;margin-top:6px">Eventos activos y programados</b><div id="evList" style="width:100%;display:flex;flex-direction:column;gap:6px"><small style="color:#9aa0ad">Cargando…</small></div>
    <b style="width:100%;text-align:left;margin-top:10px;color:#ffd54a">🏆 Premios del ranking (automático cada lunes)</b>
    <small style="color:#9aa0ad;text-align:left;width:100%">Top 1, 2 y 3 del ranking Global reciben su banner por 7 días + Gemas Rojas en el buzón. Tu cuenta no participa.</small>
    <div class="row"><button class="btn" id="rkVer">VER GANADORES HOY</button><button class="btn" id="rkTest">MANDARME PRUEBA</button></div>
    <p id="rkMsg" style="margin:0;font-weight:800;white-space:pre-line;text-align:left;width:100%"></p>
    <b style="width:100%;text-align:left;margin-top:10px;color:#39ff88">💾 Restaurar jugador</b>
    <small style="color:#9aa0ad;text-align:left;width:100%">Cada jugador guarda una copia de su partida por día (las últimas 7). Si alguien pierde gemas, monedas o ropa, búscalo por su ID y regrésale su partida de ese día.</small>
    <div class="row"><input id="bkId" inputmode="numeric" maxlength="9" placeholder="ID de 9 dígitos" style="flex:1"><button class="btn" id="bkGo" style="background:#39ff88;color:#04210f;flex:none;width:auto;padding:0 16px">BUSCAR</button></div>
    <div id="bkList" style="width:100%;display:flex;flex-direction:column;gap:6px"></div>
    <b style="width:100%;text-align:left;margin-top:10px;color:#00f0ff">🛠️ Restaurar mi cuenta de Creador</b>
    <small style="color:#9aa0ad;text-align:left;width:100%">Si tu cuenta muestra la partida de otro jugador: vuelve a poner tu nombre, tu ID, tu título de Creador y TODOS los objetos del juego.</small>
    <label style="width:100%;text-align:left">Monedas</label><input id="rsC" type="number" inputmode="numeric" value="16941">
    <label style="width:100%;text-align:left">Gemas Rojas</label><input id="rsG" type="number" inputmode="numeric" value="0">
    <div class="row"><button class="btn" id="rsGo" style="background:#00a8b8;color:#001a1d">RESTAURAR</button></div>
    <p id="rsMsg" style="margin:0;font-weight:800;text-align:left;width:100%"></p>
    <b style="width:100%;text-align:left;margin-top:10px;color:#ffd54a">🐞 Errores y fallos del juego</b><div id="bugList" style="width:100%;display:flex;flex-direction:column;gap:6px"><small style="color:#9aa0ad">Cargando…</small></div>
    <b style="width:100%;text-align:left;margin-top:10px;color:#b99bff">📢 Anuncios para todos</b><small style="color:#9aa0ad;text-align:left;width:100%">Salen en la sección 📢 Anuncios del menú y, si quieres, en grande al entrar al juego.</small><div id="nwAdm" style="width:100%;display:flex;flex-direction:column;gap:6px;align-items:stretch"></div>
    <b style="width:100%;text-align:left;margin-top:10px;color:#ffd54a">🎬 Solicitudes de influencer</b><small style="color:#9aa0ad;text-align:left;width:100%">Al aprobar, le llega su V dorada y estas Gemas Rojas de bienvenida. Para darles los trajes nuevos antes que nadie, usa tu 📬 Buzón → "🎬 Todos los influencers".</small>
    <label style="width:100%;text-align:left">Gemas Rojas de bienvenida</label><input id="inflGems" type="number" inputmode="numeric" min="0" max="100000" value="300">
    <div id="inflList" style="width:100%;display:flex;flex-direction:column;gap:6px"><small style="color:#9aa0ad">Cargando…</small></div>
    <b style="width:100%;text-align:left;margin-top:10px;color:#ffd54a">✔ Influencers verificados</b><small style="color:#9aa0ad;text-align:left;width:100%">Al quitar la verificación se le borra la V dorada, la insignia de Creador de Contenido y los banners e imágenes Estrella y Viral la próxima vez que abra el juego. Después puede volver a solicitarla.</small>
    <div id="inflOk" style="width:100%;display:flex;flex-direction:column;gap:6px"><small style="color:#9aa0ad">Cargando…</small></div>
    <b style="width:100%;text-align:left;margin-top:10px;color:#8b97ff">🔨 Moderadores</b><small style="color:#9aa0ad;text-align:left;width:100%">Le da la insignia del mazo después de su nombre, el banner y la imagen La Ley. Solo es la insignia: no le da ningún permiso ni panel.</small>
    <label style="width:100%;text-align:left">ID del jugador (9 dígitos)</label><input id="mdId" type="text" inputmode="numeric" maxlength="9" placeholder="123456789">
    <div class="row"><button class="btn" id="mdGo" style="background:#4b5cff;color:#fff">🔨 HACER MODERADOR</button></div>
    <p id="mdMsg" style="margin:0;font-weight:800;text-align:left;width:100%"></p>
    <div id="mdList" style="width:100%;display:flex;flex-direction:column;gap:6px"><small style="color:#9aa0ad">Cargando…</small></div>
    <b style="width:100%;text-align:left;margin-top:10px;color:#ff6b81">🚩 Reportes de jugadores</b><div id="repList" style="width:100%;display:flex;flex-direction:column;gap:6px"><small style="color:#9aa0ad">Cargando…</small></div>
    <button class="btn" id="evXBot" style="width:100%;flex:none;margin-top:12px;background:#2a2d3a;color:#fff">✕ SALIR DEL PANEL</button>`;
  evPop.classList.remove("hide");
  const kSel = card.querySelector("#evK"), gIn = card.querySelector("#evG"), gL = card.querySelector("#evGL");
  kSel.onchange = () => { const w = kSel.value === "wheel"; gL.textContent = w ? "Precio por tiro (Gemas Rojas) · máximo 8 tiros" : "Precio (Gemas Rojas)"; gIn.value = w ? 60 : 500; };
  card.querySelector("#evX").onclick = closeEv; card.querySelector("#evXTop").onclick = closeEv; card.querySelector("#evXBot").onclick = closeEv;
  card.querySelector("#rkVer").onclick = () => rankPrizeCall("ver", card);
  card.querySelector("#rkTest").onclick = () => rankPrizeCall("prueba", card);
  listReports(card); listBugs(card); listInflApps(card); listInfluencers(card); setupMods(card); setupNewsAdmin(card);
  card.querySelector("#bkGo").onclick = () => listBackups(card);
  card.querySelector("#rsGo").onclick = async () => {
    const b = card.querySelector("#rsGo"), m = card.querySelector("#rsMsg");
    if (b.dataset.sure !== "1") { b.dataset.sure = "1"; b.textContent = "¿SEGURO? TOCA OTRA VEZ"; return; }
    b.disabled = true; m.style.color = "#c3c7d1"; m.textContent = "⏳ Restaurando…";
    try {
      const pr = await getDoc(doc(db, "profiles", curUid)); const P = pr.exists() ? pr.data() : {};
      if (!P.pid) throw new Error("no encontré tu ID");
      allowIdentity = true;
      window.DDRestoreCreator({ pid: P.pid, region: P.region, look: P.look, xp: P.xp | 0,
        coins: parseInt(card.querySelector("#rsC").value, 10) || 0, gems: parseInt(card.querySelector("#rsG").value, 10) || 0 });
      clearTimeout(pushTimer); await pushNow();
      if (getFlag("dd_dirty")) { allowIdentity = false; throw new Error("no se pudo guardar en la nube, intenta otra vez"); }
      m.style.color = "#39ff88"; m.textContent = "✓ ¡Cuenta restaurada! Recargando…";
      setTimeout(() => location.reload(), 1500);
    } catch (e) { allowIdentity = false; b.disabled = false; m.style.color = "#ff6b81"; m.textContent = "❌ " + (e.message || e); }
  };
  card.querySelector("#evNew").onclick = async () => {
    const msg = card.querySelector("#evMsg"), t = card.querySelector("#evT").value.trim().toUpperCase(),
      [kind, ref] = card.querySelector("#evP").value.split(":"), price = Math.max(1, Math.min(100000, parseInt(card.querySelector("#evG").value, 10) || 0)),
      type = card.querySelector("#evK").value === "wheel" ? "wheel" : "shop",
      days = parseInt(card.querySelector("#evD").value, 10) || 7, color = card.querySelector("#evC").value, desc = card.querySelector("#evS").value.trim();
    if (!t) { msg.style.color = "#ff6b81"; msg.textContent = "Ponle un nombre al evento."; return; }
    msg.style.color = "#c3c7d1"; msg.textContent = "⏳ Creando…";
    try {
      const now = Date.now();
      await addDoc(collection(db, "events"), { title: t, type, kind, ref, price, desc, color, start: now, end: now + days * 864e5, by: curUid, createdAt: serverTimestamp() });
      msg.style.color = "#39ff88"; msg.textContent = "✓ ¡Evento creado! Ya aparece en el menú.";
      await loadEvents(); listAdminEvents(card);
    } catch (e) { msg.style.color = "#ff6b81"; msg.textContent = "❌ No se pudo crear (" + (e.code || "error") + ")"; }
  };
  listAdminEvents(card);
}
const REP_TXT = { nombre: "🤬 Nombre ofensivo", voz: "🎤 Acoso en el micrófono", trampa: "🎮 Trampas", spam: "📢 Spam o estafa", otro: "❓ Otro" };
const WHERE_TXT = { sala: "en sala", ranking: "en ranking", perfil: "en perfil" };
async function listReports(card) {
  const box = card.querySelector("#repList"); if (!box) return;
  try {
    const q = await getDocs(query(collection(db, "reports"), orderBy("createdAt", "desc"), limit(100)));
    const G = {};
    q.docs.forEach(d => { const x = d.data(); const g = G[x.to] = G[x.to] || { to: x.to, pid: x.pid, name: x.name, ids: [], why: {}, notes: [] };
      g.ids.push(d.id); g.why[x.reason] = (g.why[x.reason] || 0) + 1;
      if (x.note) g.notes.push("“" + x.note + "” — " + (x.fromName || "?") + " " + (WHERE_TXT[x.where] || "")); });
    const L = Object.values(G).sort((a, b) => b.ids.length - a.ids.length);
    box.innerHTML = L.length ? L.map((g, i) => `<div class="ev" style="align-items:flex-start"><span style="text-align:left"><b>${evEsc(g.name)}</b> <small>· ID ${evEsc(g.pid)}</small><br><small style="color:#ff6b81;font-weight:800">${g.ids.length} ${g.ids.length === 1 ? "reporte" : "reportes"}</small><br><small>${Object.entries(g.why).map(([k, n]) => evEsc(REP_TXT[k] || k) + (n > 1 ? " ×" + n : "")).join(" · ")}</small>${g.notes.length ? "<br><small style='color:#c3c7d1'>" + g.notes.slice(0, 4).map(evEsc).join("<br>") + "</small>" : ""}</span><span style="display:flex;flex-direction:column;gap:4px"><button data-cp="${evEsc(g.pid)}">Copiar ID</button><button data-ok="${i}">Resuelto</button></span></div>`).join("")
      : `<small style="color:#9aa0ad">✓ No hay reportes pendientes.</small>`;
    box.querySelectorAll("[data-cp]").forEach(b => b.onclick = () => { try { navigator.clipboard.writeText(b.dataset.cp); b.textContent = "✓ Copiado"; } catch (e) {} });
    box.querySelectorAll("[data-ok]").forEach(b => b.onclick = async () => {
      if (b.dataset.sure !== "1") { b.dataset.sure = "1"; b.textContent = "¿Seguro?"; return; }
      b.disabled = true;
      try { await Promise.all(L[+b.dataset.ok].ids.map(id => deleteDoc(doc(db, "reports", id)))); } catch (e) {}
      listReports(card);
    });
  } catch (e) { box.innerHTML = `<small style="color:#ff6b81">No se pudieron cargar (${evEsc(e.code || "error")}). ¿Publicaste las reglas nuevas?</small>`; }
}
// ---------- Premios semanales del ranking (Cloudflare Worker "dripdash-premios") ----------
const PRIZE_URL = "https://dripdash-premios.wilberclrs97.workers.dev";
async function rankPrizeCall(mode, card) {
  const msg = card.querySelector("#rkMsg");
  msg.style.color = "#c3c7d1"; msg.textContent = "⏳ Consultando al servidor…";
  try {
    const id = await auth.currentUser.getIdToken();
    const r = await fetch(PRIZE_URL + "/?mode=" + mode, { headers: { Authorization: "Bearer " + id } });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error || ("error " + r.status));
    msg.style.color = "#39ff88";
    if (mode === "prueba") { msg.textContent = "✓ Te llegó un premio de prueba (#1) al buzón."; checkMail(); return; }
    const md = ["🥇", "🥈", "🥉"];
    msg.textContent = "Semana " + j.week + (j.winners.length ? "\n" + j.winners.map((w, i) => md[i] + " " + w.name + " · " + w.score + " m").join("\n") : "\nTodavía no hay jugadores en el ranking.") + "\n(Se entregan solos el lunes)";
  } catch (e) { msg.style.color = "#ff6b81"; msg.textContent = "❌ " + (e.message || e); }
}
async function listAdminEvents(card) {
  const box = card.querySelector("#evList"); if (!box) return;
  try {
    const q = await getDocs(query(collection(db, "events"), where("end", ">", Date.now() - 7 * 864e5)));
    const L = q.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => b.end - a.end);
    box.innerHTML = L.length ? L.map(e => { const on = e.end > Date.now(), pz = evPrize(e);
      return `<div class="ev"><span><b>${evEsc(e.title)}</b><br><small>${e.type === "wheel" ? "🎰 Ruleta" : "🛒 Tienda"} · ${evEsc(pz ? pz.name : e.ref)} · 💎 ${e.price | 0}${e.type === "wheel" ? "/tiro" : ""} · ${on ? "termina en " + leftTxt(e.end - Date.now()) : "terminado"}</small></span>${on ? `<button data-end="${evEsc(e.id)}">Terminar</button>` : `<button data-del="${evEsc(e.id)}">Borrar</button>`}</div>`; }).join("")
      : `<small style="color:#9aa0ad">No hay eventos todavía.</small>`;
    box.querySelectorAll("[data-end]").forEach(b => b.onclick = async () => { if (b.dataset.sure !== "1") { b.dataset.sure = "1"; b.textContent = "¿Seguro?"; return; } try { await updateDoc(doc(db, "events", b.dataset.end), { end: Date.now() }); } catch (e) {} await loadEvents(); listAdminEvents(card); });
    box.querySelectorAll("[data-del]").forEach(b => b.onclick = async () => { try { await deleteDoc(doc(db, "events", b.dataset.del)); } catch (e) {} listAdminEvents(card); });
  } catch (e) { box.innerHTML = `<small style="color:#ff6b81">No se pudieron cargar (${evEsc(e.code || "error")}). ¿Publicaste las reglas de eventos?</small>`; }
}

// ---------- Botón "Cerrar sesión" (al final del Perfil) ----------
// ---------- Registro automático de errores + "Reportar un error" ----------
const DD_VERSION = String(window.DD_VER || "");
const errSeen = new Set(); let errSent = 0; const recentErr = [];
function deviceTxt() {
  const ua = navigator.userAgent || "";
  const m = ua.match(/Android [\d.]+;[^)]*|iPhone OS [\d_]+|iPad[^;]*;/);
  return ((m ? m[0] : ua.slice(0, 80)) + " · " + (ua.match(/(Chrome|CriOS|Firefox|Safari)\/[\d.]+/) || [""])[0]).slice(0, 140);
}
async function logErr(msg, src, line, stack) {
  msg = String(msg || "error").slice(0, 300);
  const key = msg + "|" + (line || "");
  recentErr.unshift(msg); recentErr.length = Math.min(recentErr.length, 5);
  if (!curUid || errSeen.has(key) || errSent >= 8) return;
  errSeen.add(key); errSent++;
  const sv = window.DDG ? window.DDG.save : {};
  try {
    await addDoc(collection(db, "errors"), {
      from: curUid, pid: String(sv.uid || ""), name: String(sv.name || "Jugador").slice(0, 20),
      msg, src: String(src || "").split("/").pop().slice(0, 60), line: Number(line) || 0,
      stack: String(stack || "").slice(0, 800), ver: DD_VERSION, dev: deviceTxt(), at: serverTimestamp()
    });
  } catch (e) {}
}
window.addEventListener("error", e => { if (e && e.message) logErr(e.message, e.filename, e.lineno, e.error && e.error.stack); });
window.addEventListener("unhandledrejection", e => { const r = e && e.reason; logErr("Promesa: " + (r && (r.code || r.message) || r), "", 0, r && r.stack); });
window.DDLogErr = logErr;

const BUG_WHERE = [["carrera", "🏃 Carrera"], ["sala", "👥 Sala"], ["tienda", "🛒 Tienda"], ["vestidor", "👕 Vestidor"], ["perfil", "👤 Perfil"], ["buzon", "📬 Buzón"], ["otro", "❓ Otro"]];
function openBugReport() {
  let pop = document.getElementById("ddBugPop");
  if (!pop) {
    pop = document.createElement("div"); pop.id = "ddBugPop";
    pop.style.cssText = "position:fixed;inset:0;z-index:99990;background:rgba(0,0,0,.7);display:flex;align-items:center;justify-content:center;padding:16px";
    document.body.appendChild(pop);
  }
  const btn = "border:0;border-radius:14px;padding:12px;font:800 15px Barlow,sans-serif;width:100%";
  pop.innerHTML = `<div style="background:#10122a;border:2px solid rgba(255,213,74,.5);border-radius:18px;padding:16px;width:100%;max-width:380px;display:flex;flex-direction:column;gap:8px;font-family:Barlow,sans-serif;color:#fff">
    <b style="font-size:20px;color:#ffd54a;text-align:center">🐞 REPORTAR UN ERROR</b>
    <small style="color:#c3c7d1;text-align:center">Cuéntanos qué falló. Le llega directo al Creador con tu versión del juego (v${evEsc(DD_VERSION)}) y tu celular.</small>
    <label style="font-weight:800;font-size:14px">¿Dónde pasó?</label>
    <select id="bgW" style="padding:10px;border-radius:12px;background:#171a22;color:#fff;border:2px solid rgba(255,255,255,.2);font:700 15px Barlow,sans-serif">${BUG_WHERE.map(([k, t]) => `<option value="${k}">${t}</option>`).join("")}</select>
    <label style="font-weight:800;font-size:14px">¿Qué pasó?</label>
    <textarea id="bgT" rows="4" maxlength="500" placeholder="Ej: al tocar Comprar en la tienda se queda cargando y no me da la camisa" style="padding:10px;border-radius:12px;background:#171a22;color:#fff;border:2px solid rgba(255,255,255,.2);font:600 15px Barlow,sans-serif;resize:none"></textarea>
    <button id="bgGo" style="${btn};background:#ffd54a;color:#1d1400">ENVIAR</button>
    <button id="bgX" style="${btn};background:#2a2d3a;color:#fff">CERRAR</button>
    <p id="bgM" style="margin:0;font-weight:800;text-align:center"></p></div>`;
  pop.style.display = "flex";
  pop.querySelector("#bgX").onclick = () => { pop.style.display = "none"; };
  pop.onclick = e => { if (e.target === pop) pop.style.display = "none"; };
  pop.querySelector("#bgGo").onclick = async () => {
    const t = pop.querySelector("#bgT").value.trim(), m = pop.querySelector("#bgM"), go = pop.querySelector("#bgGo");
    if (t.length < 5) { m.style.color = "#ff6b81"; m.textContent = "Escribe un poco más de lo que pasó."; return; }
    go.disabled = true; m.style.color = "#c3c7d1"; m.textContent = "⏳ Enviando…";
    const sv = window.DDG ? window.DDG.save : {};
    try {
      await addDoc(collection(db, "bugs"), {
        from: curUid, pid: String(sv.uid || ""), name: String(sv.name || "Jugador").slice(0, 20),
        where: pop.querySelector("#bgW").value, text: t.slice(0, 500), errs: recentErr.slice(0, 5).map(x => String(x).slice(0, 200)),
        ver: DD_VERSION, dev: deviceTxt(), at: serverTimestamp()
      });
      m.style.color = "#39ff88"; m.textContent = "✓ ¡Gracias! El Creador ya lo recibió.";
      pop.querySelector("#bgT").value = ""; setTimeout(() => { pop.style.display = "none"; }, 1800);
    } catch (e) { go.disabled = false; m.style.color = "#ff6b81"; m.textContent = "❌ No se pudo enviar (" + (e.code || "error") + ")"; }
  };
}

// Panel del Creador: buscar las copias de un jugador y restaurar una
async function listBackups(card) {
  const box = card.querySelector("#bkList"), pid = (card.querySelector("#bkId").value || "").replace(/\D/g, "");
  if (pid.length !== 9) { box.innerHTML = `<small style="color:#ff6b81">Escribe el ID completo (9 dígitos).</small>`; return; }
  box.innerHTML = `<small style="color:#9aa0ad">⏳ Buscando…</small>`;
  try {
    const pr = await getDoc(doc(db, "pids", pid));
    if (!pr.exists()) { box.innerHTML = `<small style="color:#ff6b81">No existe ningún jugador con ese ID.</small>`; return; }
    const uid = pr.data().uid;
    const q = await getDocs(collection(db, "users", uid, "backups"));
    const L = q.docs.map(d => { let sv = {}; try { sv = JSON.parse(d.data().save); } catch (e) {}
      return { id: d.id, raw: d.data().save, name: sv.name || "Jugador", coins: sv.coins | 0, gems: sv.gems | 0, xp: sv.xp | 0, items: (sv.owned || []).length, best: sv.best | 0 }; })
      .sort((a, b) => a.id < b.id ? 1 : -1);
    if (!L.length) { box.innerHTML = `<small style="color:#9aa0ad">Este jugador todavía no tiene copias. Se crea una cada día que abre el juego.</small>`; return; }
    const fmt = n => Number(n).toLocaleString("es");
    box.innerHTML = L.map((b, i) => `<div class="ev" style="align-items:flex-start"><span style="text-align:left"><b>📅 ${evEsc(b.id)}</b> <small>· ${evEsc(b.name)}</small><br><small>🪙 ${fmt(b.coins)} · 💎 ${fmt(b.gems)} · ⭐ ${fmt(b.xp)} XP · 👕 ${b.items} prendas · 🏆 ${fmt(b.best)} m</small></span><button data-bk="${i}">Restaurar</button></div>`).join("");
    box.querySelectorAll("[data-bk]").forEach(btn => btn.onclick = async () => {
      if (btn.dataset.sure !== "1") { btn.dataset.sure = "1"; btn.textContent = "¿Seguro?"; return; }
      btn.disabled = true; btn.textContent = "⏳";
      const b = L[+btn.dataset.bk];
      try {
        const ref = doc(db, "users", uid);
        await runTransaction(db, async tx => {
          const sn = await tx.get(ref); const rev = sn.exists() ? (sn.data().rev || 0) : 0;
          tx.set(ref, { save: b.raw, rev: rev + 1, restoredAt: serverTimestamp(), restoredFrom: b.id }, { merge: true });
        });
        await addDoc(collection(db, "mail", uid, "items"), { from: "Equipo Drip Dash", title: "💾 Recuperamos tu partida",
          body: "Tu partida fue restaurada a como estaba el " + b.id + ". Si algo no se ve bien, usa el botón 🐞 Reportar un error en tu Perfil.",
          rewards: [], createdAt: serverTimestamp(), by: curUid });
        btn.textContent = "✓ Listo";
        if (uid === curUid) { cloudToast("💾 Partida restaurada. Recargando…"); setTimeout(() => location.reload(), 1500); }
      } catch (e) { btn.disabled = false; btn.textContent = "❌ " + (e.code || "error"); }
    });
  } catch (e) { box.innerHTML = `<small style="color:#ff6b81">No se pudo buscar (${evEsc(e.code || "error")}). ¿Publicaste las reglas nuevas?</small>`; }
}

// Panel del Creador: errores automáticos y reportes de fallos
async function listBugs(card) {
  const box = card.querySelector("#bugList"); if (!box) return;
  const del = async (col, ids) => { try { await Promise.all(ids.map(id => deleteDoc(doc(db, col, id)))); } catch (e) {} };
  try {
    const [bq, eq] = await Promise.all([
      getDocs(query(collection(db, "bugs"), orderBy("at", "desc"), limit(50))),
      getDocs(query(collection(db, "errors"), orderBy("at", "desc"), limit(200)))
    ]);
    const WT = Object.fromEntries(BUG_WHERE);
    const fd = ts => ts && ts.toDate ? ts.toDate().toLocaleString("es", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }) : "";
    const bugs = bq.docs.map(d => ({ id: d.id, ...d.data() }));
    const G = {}; eq.docs.forEach(d => { const x = d.data(), k = x.msg + "|" + x.line;
      const g = G[k] = G[k] || { msg: x.msg, src: x.src, line: x.line, ids: [], who: new Set(), vers: new Set(), dev: x.dev, last: x.at };
      g.ids.push(d.id); g.who.add(x.name || "?"); g.vers.add("v" + x.ver); });
    const errs = Object.values(G).sort((a, b) => b.ids.length - a.ids.length);
    let h = `<small style="color:#ffd54a;font-weight:800;text-align:left">📝 Reportes de los jugadores (${bugs.length})</small>`;
    h += bugs.length ? bugs.map((b, i) => `<div class="ev" style="align-items:flex-start"><span style="text-align:left"><b>${evEsc(b.name)}</b> <small>· ID ${evEsc(b.pid)} · ${evEsc(WT[b.where] || b.where)} · v${evEsc(b.ver)} · ${evEsc(fd(b.at))}</small><br><small style="color:#fff">${evEsc(b.text)}</small><br><small style="color:#9aa0ad">📱 ${evEsc(b.dev)}</small>${b.errs && b.errs.length ? `<br><small style="color:#ff6b81">⚠️ ${b.errs.map(evEsc).join("<br>⚠️ ")}</small>` : ""}</span><button data-bg="${i}">Resuelto</button></div>`).join("")
      : `<small style="color:#9aa0ad;text-align:left">✓ No hay reportes.</small>`;
    h += `<small style="color:#ff6b81;font-weight:800;text-align:left;margin-top:6px">⚠️ Errores automáticos (${errs.length})</small>`;
    h += errs.length ? errs.map((g, i) => `<div class="ev" style="align-items:flex-start"><span style="text-align:left"><b style="color:#ff6b81">${g.ids.length}×</b> <small style="color:#fff">${evEsc(g.msg)}</small><br><small style="color:#9aa0ad">${evEsc(g.src || "")}${g.line ? ":" + g.line : ""} · ${evEsc([...g.vers].join(", "))} · ${evEsc([...g.who].slice(0, 4).join(", "))}</small><br><small style="color:#9aa0ad">📱 ${evEsc(g.dev || "")}</small></span><button data-er="${i}">Resuelto</button></div>`).join("")
      : `<small style="color:#9aa0ad;text-align:left">✓ Sin errores.</small>`;
    box.innerHTML = h;
    const arm = (b, fn) => b.onclick = async () => { if (b.dataset.sure !== "1") { b.dataset.sure = "1"; b.textContent = "¿Seguro?"; return; } b.disabled = true; await fn(); listBugs(card); };
    box.querySelectorAll("[data-bg]").forEach(b => arm(b, () => del("bugs", [bugs[+b.dataset.bg].id])));
    box.querySelectorAll("[data-er]").forEach(b => arm(b, () => del("errors", errs[+b.dataset.er].ids)));
  } catch (e) { box.innerHTML = `<small style="color:#ff6b81">No se pudieron cargar (${evEsc(e.code || "error")}). ¿Publicaste las reglas nuevas?</small>`; }
}

function addLogoutButton() {
  const prof = document.getElementById("prof");
  if (!prof || document.getElementById("ddOut")) return;
  const wrap = document.createElement("div");
  wrap.style.cssText = "width:100%;max-width:520px;margin:18px auto 30px;text-align:center";
  wrap.innerHTML = `<p id="ddWho" style="margin:0 0 8px;font:600 13px Barlow,sans-serif;color:#9aa0ad"></p>
    <button id="ddBug" style="display:block;margin:0 auto 12px;border:2px solid rgba(255,213,74,.6);background:transparent;color:#ffd54a;border-radius:24px;padding:10px 22px;font:800 15px Barlow,sans-serif">🐞 Reportar un error</button>
    <button id="ddOut" style="border:2px solid rgba(255,107,129,.6);background:transparent;color:#ff6b81;border-radius:24px;padding:10px 22px;font:800 15px Barlow,sans-serif">🚪 Cerrar sesión</button>`;
  prof.appendChild(wrap);
  wrap.querySelector("#ddBug").onclick = openBugReport;
  const b = wrap.querySelector("#ddOut");
  let armed = false, t;
  b.onclick = async () => {
    if (!armed) { armed = true; b.textContent = "Toca otra vez para confirmar"; t = setTimeout(() => { armed = false; b.textContent = "🚪 Cerrar sesión"; }, 3000); return; }
    clearTimeout(t); b.disabled = true; b.textContent = "Cerrando…";
    await window.ddLogout();
  };
}
window.addEventListener("dd-login", e => {
  addLogoutButton();
  const w = document.getElementById("ddWho");
  if (w) w.textContent = "Conectado como " + (e.detail.email || "") + " · versión " + (window.DD_VER || "");
});

// Para cerrar sesión desde el juego: ddLogout()
window.ddLogout = async () => {
  // Guardar lo pendiente, pero sin esperar más de 4 segundos
  if (getFlag("dd_dirty") && synced) {
    try { await Promise.race([pushNow(), new Promise(r => setTimeout(r, 4000))]); } catch (e) {}
  }
  await prOut();
  curUid = null; synced = false; clearTimeout(pushTimer); frozen = true;
  try { await Promise.race([signOut(auth), new Promise(r => setTimeout(r, 4000))]); } catch (e) {}
  try { if (window.DDNative) window.DDNative.signOut(); } catch (e) {}
  location.reload();                                   // empezar limpio en la pantalla de inicio
};
window.DD_AUTH = auth;
window.DD_APP = app;
window.DD_DB = db;


// ---------- 📢 Anuncios + 🎬 Solicitudes de influencer ----------
// news/{id}: anuncios del Creador (todos los leen) · inflApps/{uid}: una solicitud por cuenta
const INFL_PLAT = { tiktok: "🎵 TikTok", youtube: "▶️ YouTube", instagram: "📸 Instagram" };
const NEWS_EMO = ["📢", "🔥", "🎁", "🎭", "🦹", "💎", "🏆", "🎄", "⚠️", "🛠️"];
window.DDNEWS = [];
const seenNews = () => { try { return JSON.parse(localStorage.getItem("dd_news_seen") || "[]"); } catch (e) { return []; } };
const markSeen = ids => { try { const s = new Set(seenNews()); ids.forEach(i => s.add(i)); localStorage.setItem("dd_news_seen", JSON.stringify([...s].slice(-200))); } catch (e) {} };
async function loadNews() {
  let ok = false;
  try {
    const q = await getDocs(query(collection(db, "news"), where("end", ">", Date.now())));
    window.DDNEWS = q.docs.map(d => Object.assign({ id: d.id }, d.data())).sort((x, y) => (y.start || 0) - (x.start || 0));
    ok = true;
  } catch (e) { console.warn("[DripDash] anuncios:", e.code || e); }
  const sn = seenNews(), dot = document.getElementById("dNews");
  if (dot) dot.classList.toggle("hidden", !window.DDNEWS.some(n => !sn.includes(n.id)));
  return ok;
}
// 🔗 Destino del anuncio (campo "go"): un evento del panel ("ev:id"), la solicitud de influencer o un lugar del juego (window.DDGO, en index.html)
function newsGo(n) {
  const k = typeof n.go === "string" ? n.go : "";
  if (!k) return null;
  if (k === "infl") return { b: "VER REQUISITOS", go: openInflForm };
  if (k.startsWith("ev:")) { const e = (window.DDEV || []).find(x => x.id === k.slice(3) && x.end > Date.now()); return e ? { b: "IR AL EVENTO", go: () => openEvent(e.id) } : null; }
  const d = window.DDGO && window.DDGO().find(x => x.k === k);
  return d && d.ok ? d : null; // si el evento ya terminó, el anuncio se queda sin botón
}
function followNews(n) { const d = newsGo(n); if (!d) return; nwQ = []; closeEv(); d.go(); }
const goBtn = n => { const d = newsGo(n); return d ? `<button class="nwGoB">${evEsc(d.b)} ➜</button>` : ""; };
const nwImgOk = u => typeof u === "string" && /^data:image\/(jpeg|png|webp);base64,/.test(u);
const newsCard = n => `<div class="ev" data-nw="${evEsc(n.id)}" style="${newsGo(n) ? "cursor:pointer;" : ""}flex-direction:column;align-items:stretch;border-left:4px solid ${evEsc(n.color || "#7b2ff7")}">${nwImgOk(n.img) ? `<img class="nwImg" src="${n.img}" alt="">` : ""}<div style="display:flex;gap:8px;align-items:flex-start"><span style="font-size:28px;flex:none">${evEsc(n.emoji || "📢")}</span><span><b>${evEsc(n.title)}</b><br><small style="color:#c3c7d1;white-space:pre-line">${evEsc(n.body)}</small></span></div>${goBtn(n)}</div>`;
const xBtn = `<button class="ddX" aria-label="Cerrar">✕</button>`;
async function openNews() {
  const card = evPop.querySelector(".card");
  card.style.boxShadow = "0 0 0 2px rgba(123,47,247,.7) inset, 0 0 24px rgba(123,47,247,.35)";
  card.style.position = "relative";
  card.innerHTML = `${xBtn}<h2 style="color:#b99bff">📢 ANUNCIOS</h2>
    <button class="ev" id="nwInfl" style="border:2px solid #ffd54a;background:linear-gradient(135deg,rgba(255,213,74,.18),rgba(255,43,214,.14));color:#fff;cursor:pointer">
      <span style="font-size:34px;flex:none">🎬</span><span><b style="font-size:16px;color:#ffd54a">¿Quieres ser influencer de Drip Dash?</b><br><small style="color:#e6e8ee">Si haces videos en TikTok, YouTube o Instagram, aplica aquí. Los influencers oficiales llevan la V dorada, reciben Gemas Rojas y tienen los trajes nuevos antes que nadie.</small><br><small id="nwSt" style="font-weight:800;color:#39ff88"></small></span></button>
    <div id="nwList" style="width:100%;display:flex;flex-direction:column;gap:8px"><small style="color:#9aa0ad">Cargando…</small></div>`;
  evPop.classList.remove("hide");
  card.querySelector(".ddX").onclick = closeEv;
  card.querySelector("#nwInfl").onclick = openInflForm;
  await loadNews();
  const box = card.querySelector("#nwList");
  if (box) box.innerHTML = window.DDNEWS.length ? window.DDNEWS.map(newsCard).join("") : `<small style="color:#9aa0ad">No hay anuncios nuevos por ahora.</small>`;
  if (box) box.querySelectorAll("[data-nw]").forEach(el => el.onclick = () => { const n = window.DDNEWS.find(x => x.id === el.dataset.nw); if (n) followNews(n); });
  markSeen(window.DDNEWS.map(n => n.id)); const dot = document.getElementById("dNews"); if (dot) dot.classList.add("hidden");
  if (curUid) try { const a = await getDoc(doc(db, "inflApps", curUid)); const st = card.querySelector("#nwSt"); if (a.exists() && st) { const v = a.data().status;
    st.textContent = v === "aprobado" ? "✔ Ya eres influencer oficial" : v === "rechazado" ? "Tu solicitud no fue aprobada esta vez" : "⏳ Tu solicitud está en revisión"; } } catch (e) {}
}
// Al entrar al juego: los anuncios con "popup" salen en grande. freq: "dia" (una vez al día, también los anuncios viejos), "siempre" o "una".
// Esperan en una fila hasta que el jugador esté en el menú y sin otra ventana abierta.
let nwQ = [], nwTry = 0, nwAway = 0;
const nwDay = () => new Date().toDateString();
const nwPops = () => { try { return JSON.parse(localStorage.getItem("dd_news_pop") || "{}") || {}; } catch (e) { return {}; } };
async function newsOnEntry() {
  if (!await loadNews()) { if (nwTry++ < 5) setTimeout(newsOnEntry, 8000); return; }
  nwTry = 0;
  if (!(window.DDEV || []).length && window.DDNEWS.some(n => String(n.go || "").startsWith("ev:"))) await loadEvents(); // para que el botón sepa si el evento sigue activo
  const p = nwPops(), hoy = nwDay();
  nwQ = window.DDNEWS.filter(n => n.popup && (n.freq === "siempre" || (n.freq === "una" ? !p[n.id] : p[n.id] !== hoy))).slice(0, 3);
  nwTick();
}
function nwTick() {
  const menu = document.getElementById("menu");
  if (!nwQ.length || document.hidden || !evPop.classList.contains("hide") || !menu || menu.classList.contains("hidden") || document.querySelector(".modal:not(.hidden)")) return;
  const n = nwQ.shift(); if (n.end > Date.now()) popNews(n);
}
setInterval(nwTick, 700);
function popNews(n) {
  const card = evPop.querySelector(".card"), d = newsGo(n);
  card.style.boxShadow = `0 0 0 2px ${n.color || "#7b2ff7"} inset, 0 0 28px ${n.color || "#7b2ff7"}66`;
  card.style.position = "relative";
  card.innerHTML = `${xBtn}<small style="font-weight:900;letter-spacing:2px;color:#b99bff">📢 ANUNCIO</small>${nwImgOk(n.img) ? `<img class="nwImg" src="${n.img}" alt=""${d ? ' style="cursor:pointer"' : ""}>` : `<div style="font-size:54px;line-height:1">${evEsc(n.emoji || "📢")}</div>`}
    <h2 style="color:#fff;font-size:20px">${nwImgOk(n.img) ? evEsc(n.emoji || "📢") + " " : ""}${evEsc(n.title)}</h2><p style="margin:0;color:#e6e8ee;font-weight:600;white-space:pre-line">${evEsc(n.body)}</p>
    ${goBtn(n)}${nwQ.length ? `<div class="row"><button class="btn" id="nwAll">VER TODOS (${nwQ.length + 1})</button></div>` : ""}`;
  evPop.classList.remove("hide"); card.scrollTop = 0;
  markSeen([n.id]);
  try { const p = nwPops(), q = {}; for (const x of window.DDNEWS) if (p[x.id]) q[x.id] = p[x.id]; q[n.id] = nwDay(); localStorage.setItem("dd_news_pop", JSON.stringify(q)); } catch (e) {}
  card.querySelector(".ddX").onclick = closeEv; // si hay otro en la fila, sale solo
  card.querySelectorAll(".nwGoB,.nwImg").forEach(b => b.onclick = () => followNews(n));
  const all = card.querySelector("#nwAll"); if (all) all.onclick = () => { nwQ = []; openNews(); };
}
// En la app el juego se queda abierto: volver después de 30 minutos también cuenta como entrar
document.addEventListener("visibilitychange", () => { if (document.hidden) { nwAway = Date.now(); return; } if (newsStarted2 && nwAway && Date.now() - nwAway > 18e5) newsOnEntry().catch(() => {}); });
// 📍 Pregunta el país una vez, cuando la partida ya cargó y no hay otro aviso abierto
const regIv = setInterval(() => { if (!curUid || !synced || document.hidden || !newsStarted2 || !evPop.classList.contains("hide")) return; try { if (window.DDAskReg && window.DDAskReg()) clearInterval(regIv); } catch (e) { clearInterval(regIv); } }, 1500);
let newsStarted = false, newsStarted2 = false;
onAuthStateChanged(auth, u => { if (u && !newsStarted) { newsStarted = true; setTimeout(() => newsOnEntry().catch(() => {}).finally(() => { newsStarted2 = true; }), 3500); } });
setInterval(() => { if (!document.hidden) loadNews(); }, 300000);
const INFL_MIN = 2000; // seguidores mínimos para aplicar, en la red con la que aplica
async function openInflForm() {
  const card = evPop.querySelector(".card");
  if (!curUid) { card.innerHTML = `<h2 style="color:#ffd54a">🎬 INFLUENCER</h2><p style="margin:0">Inicia sesión con Google para enviar tu solicitud.</p><div class="row"><button class="btn" id="ifB">VOLVER</button></div>`; card.querySelector("#ifB").onclick = openNews; return; }
  let prev = null; try { const a = await getDoc(doc(db, "inflApps", curUid)); if (a.exists()) prev = a.data(); } catch (e) {}
  if (prev && prev.status !== "rechazado") {
    card.innerHTML = `<h2 style="color:#ffd54a">🎬 INFLUENCER</h2>
      <p style="margin:0;font-weight:800;color:${prev.status === "aprobado" ? "#39ff88" : "#ffd54a"}">${prev.status === "aprobado" ? "✔ ¡Ya eres influencer oficial de Drip Dash!" : "⏳ Tu solicitud ya fue enviada y está en revisión."}</p>
      <div class="ev"><span><small>${evEsc(INFL_PLAT[prev.plat] || prev.plat)} · @${evEsc(prev.user)}<br>${(prev.fol | 0).toLocaleString("es")} seguidores</small></span></div>
      ${prev.status === "aprobado" ? "" : `<small style="color:#9aa0ad">Te avisaremos por el 📬 Buzón cuando el equipo la revise.</small>`}
      <div class="row"><button class="btn" id="ifB">VOLVER</button></div>`;
    card.querySelector("#ifB").onclick = openNews; return;
  }
  const sv = window.DDG ? window.DDG.save : {};
  card.innerHTML = `<h2 style="color:#ffd54a">🎬 SER INFLUENCER</h2>
    <p style="margin:0;color:#c3c7d1;font-size:13px">El equipo de Drip Dash revisa cada solicitud. Tu cuenta debe ser pública y tener videos de juegos. Solo se acepta una solicitud por jugador.</p>
    <div class="ev" id="ifReq" style="flex-direction:column;align-items:flex-start;gap:2px;border:1px solid rgba(255,214,74,.55)"><b style="color:#ffd54a">📋 Requisitos para aplicar</b><small>👥 Tener ${INFL_MIN.toLocaleString("en-US")} seguidores o más en la red social con la que aplicas.</small><small>📅 Haber subido contenido de Drip Dash durante los últimos 2 meses, hasta la fecha de tu solicitud, en la misma red social con la que aplicas.</small></div>
    <div class="ev" style="flex-direction:column;align-items:flex-start;gap:2px"><b style="color:#ffd54a">Lo que reciben los influencers oficiales</b><small>V dorada de verificado · <i class="rg">💎</i> Gemas Rojas · 🦹 Los trajes nuevos antes que todos · 🌟 Banners e imágenes Estrella y Viral</small></div>
    <label>¿En qué red publicas?</label>
    <div class="row" id="ifP">${Object.entries(INFL_PLAT).map(([k, t]) => `<button class="btn" data-p="${k}" style="font-size:13px;min-height:44px">${t}</button>`).join("")}</div>
    <label>Tu usuario</label><input id="ifU" maxlength="30" placeholder="@tuusuario" autocapitalize="off">
    <label>Link de tu perfil</label><input id="ifL" maxlength="150" placeholder="https://www.tiktok.com/@tuusuario" autocapitalize="off" inputmode="url">
    <label>¿Cuántos seguidores tienes?</label><input id="ifF" type="number" inputmode="numeric" min="${INFL_MIN}" max="100000000" placeholder="Mínimo ${INFL_MIN}">
    <label>Link de un video tuyo jugando Drip Dash (opcional)</label><input id="ifV" maxlength="150" placeholder="https://…" autocapitalize="off" inputmode="url">
    <label>Correo para contactarte</label><input id="ifE" maxlength="80" type="email" value="${evEsc((window.DD_USER && window.DD_USER.email) || "")}">
    <label style="display:flex;gap:8px;align-items:flex-start;color:#e6e8ee"><input id="ifOk" type="checkbox" style="width:22px;height:22px;flex:none;margin:0"><span>Confirmo que la cuenta es mía y que los datos son reales.</span></label>
    <p id="ifMsg" style="margin:0;font-weight:800"></p>
    <div class="row"><button class="btn main" id="ifGo" style="background:linear-gradient(90deg,#b8860b,#ffd54a);color:#1d1400">ENVIAR SOLICITUD</button><button class="btn" id="ifB">VOLVER</button></div>`;
  let plat = "";
  card.querySelectorAll("#ifP [data-p]").forEach(b => b.onclick = () => { plat = b.dataset.p; card.querySelectorAll("#ifP [data-p]").forEach(x => { x.style.background = x === b ? "linear-gradient(90deg,#7b2ff7,#ff2bd6)" : ""; }); });
  card.querySelector("#ifB").onclick = openNews;
  card.querySelector("#ifGo").onclick = async () => {
    const m = card.querySelector("#ifMsg"), bad = t => { m.style.color = "#ff6b81"; m.textContent = t; };
    const user = card.querySelector("#ifU").value.trim().replace(/^@+/, ""), link = card.querySelector("#ifL").value.trim(),
      fol = parseInt(card.querySelector("#ifF").value, 10), vid = card.querySelector("#ifV").value.trim(), mail = card.querySelector("#ifE").value.trim();
    if (!plat) return bad("Elige TikTok, YouTube o Instagram.");
    if (user.length < 2) return bad("Escribe tu usuario.");
    if (!/^https?:\/\/\S+\.\S+/.test(link)) return bad("Pon el link completo de tu perfil (empieza con https://).");
    if (!(fol >= 0)) return bad("Escribe cuántos seguidores tienes.");
    if (fol < INFL_MIN) return bad("Necesitas " + INFL_MIN.toLocaleString("en-US") + " seguidores o más en esa red social para aplicar.");
    if (vid && !/^https?:\/\/\S+\.\S+/.test(vid)) return bad("El link del video no es válido.");
    if (!/^\S+@\S+\.\S+$/.test(mail)) return bad("Escribe un correo válido.");
    if (!card.querySelector("#ifOk").checked) return bad("Confirma que la cuenta es tuya.");
    m.style.color = "#c3c7d1"; m.textContent = "⏳ Enviando…";
    try {
      await setDoc(doc(db, "inflApps", curUid), { uid: curUid, pid: String(sv.uid || ""), name: String(sv.name || "Jugador").slice(0, 20),
        plat, user: user.slice(0, 30), link: link.slice(0, 150), fol: Math.min(fol, 100000000), vid: vid.slice(0, 150), mail: mail.slice(0, 80),
        status: "pendiente", createdAt: serverTimestamp() });
      card.innerHTML = `<h2 style="color:#ffd54a">🎬 ¡SOLICITUD ENVIADA!</h2><p style="margin:0">El equipo de Drip Dash revisará tu cuenta. Te avisaremos por el 📬 Buzón.</p><div class="row"><button class="btn" id="ifB">LISTO</button></div>`;
      card.querySelector("#ifB").onclick = openNews;
      try { window.DDX.beep(1200, 0.15, "triangle"); } catch (e) {}
    } catch (e) { bad("❌ No se pudo enviar (" + (e.code || "error") + "). Intenta otra vez."); }
  };
}
async function listInflApps(card) {
  const box = card.querySelector("#inflList"); if (!box) return;
  try {
    const q = await getDocs(query(collection(db, "inflApps"), where("status", "==", "pendiente"), limit(50)));
    const L = q.docs.map(d => d.data());
    const lk = u => u ? `<a href="${evEsc(u)}" target="_blank" rel="noopener" style="color:#00f0ff;word-break:break-all">${evEsc(u)}</a>` : "";
    box.innerHTML = L.length ? L.map((a, i) => `<div class="ev" style="align-items:flex-start;flex-direction:column"><span style="width:100%"><b>${evEsc(a.name)}</b> <small>· ID ${evEsc(a.pid)}</small><br>
      <small>${evEsc(INFL_PLAT[a.plat] || a.plat)} · @${evEsc(a.user)} · <b style="color:#ffd54a">${(a.fol | 0).toLocaleString("es")} seguidores</b></small><br>
      <small>Perfil: ${lk(a.link)}</small>${a.vid ? `<br><small>Video: ${lk(a.vid)}</small>` : ""}<br><small>✉️ ${evEsc(a.mail)}</small></span>
      <span class="row" style="flex:none;width:100%"><button data-ok="${i}" style="flex:1;background:#1f9e4a">✅ Aprobar</button><button data-no="${i}" style="flex:1">❌ Rechazar</button></span></div>`).join("")
      : `<small style="color:#9aa0ad">✓ No hay solicitudes pendientes.</small>`;
    const act = async (b, a, ok) => {
      if (b.dataset.sure !== "1") { b.dataset.sure = "1"; b.textContent = "¿Seguro?"; return; }
      b.disabled = true;
      try {
        if (ok) {
          const gm = Math.max(0, Math.min(100000, parseInt(card.querySelector("#inflGems").value, 10) || 0));
          await setDoc(doc(db, "grants", a.uid), { influencer: true }, { merge: true });
          const rw = [{ t: "flag", k: "influencer" }]; if (gm > 0) rw.push({ t: "gems", v: gm });
          await addDoc(collection(db, "mail", a.uid, "items"), { from: "Equipo Drip Dash", title: "🎬 ¡Eres influencer oficial de Drip Dash!",
            body: "Revisamos tu cuenta y fuiste aprobado. Reclama aquí tu V dorada de influencer verificado" + (gm > 0 ? " y tus Gemas Rojas de bienvenida" : "") + ". Con la V se desbloquean los banners y las imágenes de perfil Estrella y Viral, y desde ahora recibirás los trajes nuevos antes que todos.",
            rewards: rw, createdAt: serverTimestamp(), by: curUid });
        } else {
          await addDoc(collection(db, "mail", a.uid, "items"), { from: "Equipo Drip Dash", title: "🎬 Sobre tu solicitud de influencer",
            body: "Gracias por querer representar a Drip Dash. Por ahora tu solicitud no fue aprobada. Sigue creando contenido del juego y vuelve a intentarlo más adelante desde 📢 Anuncios.",
            rewards: [], createdAt: serverTimestamp(), by: curUid });
        }
        await updateDoc(doc(db, "inflApps", a.uid), { status: ok ? "aprobado" : "rechazado" });
      } catch (e) { b.textContent = "❌ " + (e.message || e.code || "error"); return; }
      listInflApps(card);
    };
    box.querySelectorAll("[data-ok]").forEach(b => b.onclick = () => act(b, L[+b.dataset.ok], true));
    box.querySelectorAll("[data-no]").forEach(b => b.onclick = () => act(b, L[+b.dataset.no], false));
  } catch (e) { box.innerHTML = `<small style="color:#ff6b81">No se pudieron cargar (${evEsc(e.code || "error")}). ¿Publicaste las reglas nuevas?</small>`; }
}
// Panel del Creador: lista de influencers verificados y quitar la verificación
async function listInfluencers(card) {
  const box = card.querySelector("#inflOk"); if (!box) return;
  try {
    const q = await getDocs(query(collection(db, "grants"), where("influencer", "==", true), limit(200)));
    const L = await Promise.all(q.docs.map(async d => { let p = {}; try { const pr = await getDoc(doc(db, "profiles", d.id)); if (pr.exists()) p = pr.data(); } catch (e) {} return { uid: d.id, name: p.name || "Jugador", pid: p.pid || "" }; }));
    box.innerHTML = L.length ? L.map((a, i) => `<div class="ev"><span style="flex:1;text-align:left"><b>${evEsc(a.name)}</b> <span class="vchk"></span><br><small>ID ${evEsc(a.pid || "—")}</small></span><button data-rm="${i}" style="flex:none;background:#7a1020;color:#fff">Quitar ✔</button></div>`).join("")
      : `<small style="color:#9aa0ad">Todavía no hay influencers verificados.</small>`;
    box.querySelectorAll("[data-rm]").forEach(b => b.onclick = async () => {
      const a = L[+b.dataset.rm];
      if (b.dataset.sure !== "1") { b.dataset.sure = "1"; b.textContent = "¿Seguro?"; return; }
      b.disabled = true; b.textContent = "⏳";
      try {
        await setDoc(doc(db, "grants", a.uid), { influencer: false }, { merge: true });
        try { await updateDoc(doc(db, "inflApps", a.uid), { status: "rechazado" }); } catch (e) {}
      } catch (e) { b.disabled = false; b.textContent = "❌ " + (e.code || "error"); return; }
      listInfluencers(card);
    });
  } catch (e) { box.innerHTML = `<small style="color:#ff6b81">No se pudieron cargar (${evEsc(e.code || "error")}).</small>`; }
}
// Panel del Creador: dar y quitar la insignia de moderador (solo la insignia y el set La Ley; no da permisos)
function setupMods(card) {
  const box = card.querySelector("#mdList"), inp = card.querySelector("#mdId"), go = card.querySelector("#mdGo"), msg = card.querySelector("#mdMsg"); if (!box) return;
  const say = (t, c) => { msg.style.color = c; msg.textContent = t; };
  let found = null, seq = 0; const reset = () => { found = null; go.textContent = "🔨 HACER MODERADOR"; };
  // Busca de quién es el ID; no da nada todavía
  const look = async pid => {
    const p = await getDoc(doc(db, "pids", pid)); if (!p.exists()) throw new Error("Ningún jugador tiene ese ID.");
    const f = await loadProfile(p.data().uid); if (!f) throw new Error("No se encontró el perfil de ese ID.");
    return { uid: p.data().uid, name: f.name };
  };
  const show = f => { found = f; go.textContent = "✅ HACER MODERADOR A " + f.name.toUpperCase(); say("👤 Jugador: " + f.name + ". Si es, toca el botón.", "#ffd54a"); };
  // Al completar los 9 números el jugador sale solo, igual que en los regalos
  inp.oninput = async () => {
    const n = ++seq, pid = inp.value.replace(/\D/g, ""); reset(); say("", "#fff"); if (pid.length !== 9) return;
    say("🔎 Buscando…", "#c3c7d1");
    try { const f = await look(pid); if (n === seq) show(f); } catch (e) { if (n === seq) say("❌ " + (e.message || e.code || "error"), "#ff6b81"); }
  };
  const list = async () => {
    try {
      const q = await getDocs(query(collection(db, "grants"), where("mod", "==", true), limit(50)));
      const L = await Promise.all(q.docs.map(async d => { let p = {}; try { const pr = await getDoc(doc(db, "profiles", d.id)); if (pr.exists()) p = pr.data(); } catch (e) {} return { uid: d.id, name: p.name || "Jugador", pid: p.pid || "" }; }));
      box.innerHTML = L.length ? L.map((a, i) => `<div class="ev"><span style="flex:1;text-align:left"><b>${evEsc(a.name)}</b> <span class="vchk mod"></span><br><small>ID ${evEsc(a.pid || "—")}</small></span><button data-md="${i}" style="flex:none;background:#7a1020;color:#fff">Quitar</button></div>`).join("")
        : `<small style="color:#9aa0ad">Todavía no hay moderadores.</small>`;
      box.querySelectorAll("[data-md]").forEach(b => b.onclick = async () => {
        if (b.dataset.sure !== "1") { b.dataset.sure = "1"; b.textContent = "¿Seguro?"; return; }
        b.disabled = true; b.textContent = "⏳";
        try { await setDoc(doc(db, "grants", L[+b.dataset.md].uid), { mod: false }, { merge: true }); } catch (e) { b.disabled = false; b.textContent = "❌ " + (e.code || "error"); return; }
        list();
      });
    } catch (e) { box.innerHTML = `<small style="color:#ff6b81">No se pudieron cargar (${evEsc(e.code || "error")}).</small>`; }
  };
  go.onclick = async () => {
    const pid = inp.value.replace(/\D/g, ""); if (pid.length !== 9) return say("Escribe los 9 dígitos del ID.", "#ff6b81");
    go.disabled = true;
    try {
      if (!found) {   // si todavía no salió el nombre, lo busca; se confirma con otro toque
        const n = seq, f = await look(pid); if (n === seq) show(f);
      } else {
        const was = await getDoc(doc(db, "grants", found.uid));
        if (was.exists() && was.data().mod) throw new Error(found.name + " ya es moderador.");
        await setDoc(doc(db, "grants", found.uid), { mod: true }, { merge: true });
        await addDoc(collection(db, "mail", found.uid, "items"), { from: "Equipo Drip Dash", title: "🔨 ¡Eres moderador de Drip Dash!",
          body: "Gracias por ayudar a que Drip Dash crezca. Reclama aquí tu insignia de moderador: aparece después de tu nombre y desbloquea el banner y la imagen de perfil La Ley, exclusivos de los moderadores.",
          rewards: [{ t: "flag", k: "mod" }], createdAt: serverTimestamp(), by: curUid });
        say("✓ " + found.name + " ya es moderador. Le llegó su insignia al buzón.", "#39ff88"); reset(); seq++; inp.value = ""; list();
      }
    } catch (e) { say("❌ " + (e.message || e.code || "error"), "#ff6b81"); reset(); }
    go.disabled = false;
  };
  list();
}
// Panel del Creador: publicar y quitar anuncios
function setupNewsAdmin(card) {
  const box = card.querySelector("#nwAdm"); if (!box) return;
  box.innerHTML = `<label>Ícono</label><select id="nwE">${NEWS_EMO.map(e => `<option>${e}</option>`).join("")}</select>
    <label>Título</label><input id="nwT" maxlength="40" placeholder="Ej: ¡Nuevo traje Fugitivo Rojo!">
    <label>Mensaje</label><textarea id="nwB" rows="3" maxlength="300" placeholder="Lo que quieres que lean todos los jugadores"></textarea>
    <label>Imagen (opcional)</label>
    <input id="nwI" type="file" accept="image/*" style="font-size:13px">
    <div id="nwIP" style="display:none;width:100%;position:relative"><img id="nwIPi" class="nwImg" alt=""><button id="nwIX" style="position:absolute;top:6px;right:6px;border-radius:50%;width:32px;height:32px;padding:0">✕</button></div>
    <label>Color</label><select id="nwC">${EV_COLORS.map((c, i) => `<option value="${c}">${["Rosa neón", "Azul", "Naranja", "Verde", "Dorado", "Morado", "Rojo"][i]}</option>`).join("")}</select>
    <label>Cuánto tiempo se ve</label><select id="nwD">${[1, 3, 7, 14, 30].map(d => `<option value="${d}"${d === 7 ? " selected" : ""}>${d} ${d === 1 ? "día" : "días"}</option>`).join("")}</select>
    <label>Al tocarlo, llevar a… (enlace)</label><select id="nwL"></select>
    <label>Mostrarlo en grande al entrar al juego</label><select id="nwP"><option value="dia" selected>Una vez al día</option><option value="siempre">Cada vez que entren</option><option value="una">Solo una vez</option><option value="">No, solo en la sección Anuncios</option></select>
    <div class="row"><button class="btn" id="nwGo" style="background:linear-gradient(90deg,#7b2ff7,#00a8ff)">📢 PUBLICAR ANUNCIO</button></div>
    <p id="nwMsg" style="margin:0;font-weight:800"></p>
    <div id="nwAct" style="width:100%;display:flex;flex-direction:column;gap:6px"></div>`;
  const places = () => [{ k: "", n: "Ningún lado (solo el mensaje)" }, ...(window.DDEV || []).filter(e => e.end > Date.now()).map(e => ({ k: "ev:" + e.id, n: (e.type === "wheel" ? "🎰 " : "🎟️ ") + (e.title || "Evento") })), ...(window.DDGO ? window.DDGO().filter(x => x.ok) : []), { k: "infl", n: "🎬 Solicitud de influencer" }];
  box.querySelector("#nwL").innerHTML = places().map(x => `<option value="${evEsc(x.k)}">${evEsc(x.n)}</option>`).join("");
  const goTxt = n => { if (!n.go) return ""; const d = places().find(x => x.k === n.go); return "🔗 " + (d ? d.n : "Enlace terminado") + " · "; };
  const popTxt = n => !n.popup ? "" : n.freq === "siempre" ? "Sale cada vez que entran · " : n.freq === "una" ? "Sale una vez al entrar · " : "Sale al entrar, una vez al día · ";
  const list = async () => {
    await loadNews(); const el = box.querySelector("#nwAct");
    el.innerHTML = window.DDNEWS.length ? window.DDNEWS.map(n => `<div class="ev"><span>${evEsc(n.emoji || "📢")} <b>${evEsc(n.title)}</b><br><small>${evEsc(goTxt(n))}${popTxt(n)}Termina en ${leftTxt(n.end - Date.now())}</small></span><button data-del="${evEsc(n.id)}">Quitar</button></div>`).join("") : `<small style="color:#9aa0ad">No hay anuncios activos.</small>`;
    el.querySelectorAll("[data-del]").forEach(b => b.onclick = async () => {
      if (b.dataset.sure !== "1") { b.dataset.sure = "1"; b.textContent = "¿Seguro?"; return; }
      b.disabled = true; try { await deleteDoc(doc(db, "news", b.dataset.del)); } catch (e) {} list();
    });
  };
  let img = "";
  const prev = box.querySelector("#nwIP"), prevI = box.querySelector("#nwIPi"), fin = box.querySelector("#nwI");
  box.querySelector("#nwIX").onclick = () => { img = ""; fin.value = ""; prev.style.display = "none"; };
  fin.onchange = () => {
    const f = fin.files && fin.files[0]; if (!f) return;
    const m = box.querySelector("#nwMsg"); m.style.color = "#c3c7d1"; m.textContent = "⏳ Preparando imagen…";
    const url = URL.createObjectURL(f), im = new Image();
    im.onload = () => {
      let w = im.naturalWidth, h = im.naturalHeight; const k = Math.min(1, 900 / w, 1100 / h); w = Math.round(w * k); h = Math.round(h * k);
      const c = document.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d"); g.fillStyle = "#10121c"; g.fillRect(0, 0, w, h); g.drawImage(im, 0, 0, w, h);
      let q = 0.8, d = c.toDataURL("image/jpeg", q); while (d.length > 650000 && q > 0.35) { q -= 0.1; d = c.toDataURL("image/jpeg", q); }
      URL.revokeObjectURL(url);
      if (d.length > 700000) { m.style.color = "#ff6b81"; m.textContent = "La imagen es muy pesada, prueba con otra."; return; }
      img = d; prevI.src = d; prev.style.display = "block"; m.textContent = "";
    };
    im.onerror = () => { m.style.color = "#ff6b81"; m.textContent = "No se pudo leer esa imagen."; };
    im.src = url;
  };
  box.querySelector("#nwGo").onclick = async () => {
    const m = box.querySelector("#nwMsg"), t = box.querySelector("#nwT").value.trim(), body = box.querySelector("#nwB").value.trim();
    if (!t || !body) { m.style.color = "#ff6b81"; m.textContent = "Escribe el título y el mensaje."; return; }
    m.style.color = "#c3c7d1"; m.textContent = "⏳ Publicando…";
    try {
      const now = Date.now();
      await addDoc(collection(db, "news"), { title: t, body, emoji: box.querySelector("#nwE").value, color: box.querySelector("#nwC").value,
        popup: !!box.querySelector("#nwP").value, freq: box.querySelector("#nwP").value || "una", go: box.querySelector("#nwL").value, img, start: now, end: now + (parseInt(box.querySelector("#nwD").value, 10) || 7) * 864e5, by: curUid, createdAt: serverTimestamp() });
      m.style.color = "#39ff88"; m.textContent = "✓ ¡Publicado! Ya lo ven todos en 📢 Anuncios.";
      box.querySelector("#nwT").value = ""; box.querySelector("#nwB").value = ""; box.querySelector("#nwL").value = ""; img = ""; fin.value = ""; prev.style.display = "none"; list();
    } catch (e) { m.style.color = "#ff6b81"; m.textContent = "❌ No se pudo publicar (" + (e.code || "error") + "). ¿Publicaste las reglas nuevas?"; }
  };
  list();
}
{ const nb = document.getElementById("mNews"); if (nb) nb.onclick = openNews; }


// ---------- 💎 Banco de Gemas Rojas (lo controla el servidor) ----------
// El saldo de gemas y lo que se compra con gemas vive en wallets/{uid}. Solo el Worker lo cambia.
const ECO_URL = PRIZE_URL + "/eco";
let ecoCat = null, ecoBusy = null;
async function ecoCatalog() {
  if (ecoCat) return ecoCat;
  try { const r = await fetch("precios.json?t=" + Math.floor(Date.now() / 60000)); if (r.ok) ecoCat = await r.json(); } catch (e) {}
  return ecoCat;
}
async function applyWallet(w) {
  const X = window.DDX; if (!X || !w || typeof w.gems !== "number") return;
  const sv = X.save, K = { i: "owned", b: "ownedBans", p: "ownedPics" }, mine = { i: new Set(), b: new Set(), p: new Set() };
  sv.gems = Math.max(0, w.gems | 0);
  // 🪙 monedas: si el servidor ya las maneja, su saldo es el único que vale
  if (typeof w.coins === "number") { sv.coins = Math.max(0, w.coins | 0); sv.coinSrv = true; if (typeof w.board === "number") sv.board = w.board; }
  for (const k of w.items || []) {
    const t = k[0], id = k.slice(2); if (!K[t] || !id) continue;
    mine[t].add(id); const a = sv[K[t]] = sv[K[t]] || []; if (!a.includes(id)) a.push(id);
  }
  // Lo que solo se consigue con gemas (o por el servidor) y no está registrado → se quita (trampas)
  const C = await ecoCatalog();
  if (C && C.protect && !window.DD_ADMIN && !sv.creator) {
    const P = { i: C.protect.items, b: C.protect.bans, p: C.protect.pics };
    for (const t of ["i", "b", "p"]) {
      const bad = new Set(P[t] || []), a = sv[K[t]] || [], keep = a.filter(id => !bad.has(id) || mine[t].has(id));
      if (keep.length !== a.length) sv[K[t]] = keep;
    }
    if (sv.banner && P.b.includes(sv.banner) && !mine.b.has(sv.banner)) sv.banner = "neon";
    if (sv.pic && P.p.includes(sv.pic) && !mine.p.has(sv.pic)) sv.pic = "char";
    const DEF = { shirt: "s_blanca", pants: "p_jeans", shoes: "z_blancos", hat: "h_none", mask: "m_none", chain: "c_none" };
    if (sv.look) for (const [cat, id] of Object.entries(sv.look)) if (P.i.includes(id) && !mine.i.has(id)) { if (DEF[cat]) sv.look[cat] = DEF[cat]; else delete sv.look[cat]; }
  }
  if (w.yr && w.yr.y) sv.yr = { y: w.yr.y | 0, m: Math.max(0, Math.floor(Number(w.yr.m) || 0)) };   // 📅 metros del año
  if (w.wheel) sv.wheel = Object.assign({}, w.wheel);
  if (w.nm) { sv.nmFree = Math.max(0, w.nm.f | 0); sv.nmCards = Math.max(0, w.nm.c | 0); }   // 🪪 cambios de nombre gratis y tarjetas
  // 🎟️ Pase Élite: solo vale el que está registrado en el servidor
  if (Array.isArray(w.elite)) { window.DDEliteSrv = true; sv.psE = w.elite.map(String); if (sv.pass && !window.DD_ADMIN && !sv.creator) sv.pass.elite = w.elite.includes(sv.pass.season || "T1"); }
  X.persist();
  try { X.ecoRefresh(); } catch (e) {}
}
async function ecoCall(body) {
  if (!auth.currentUser) throw new Error("Inicia sesión con Google para usar Gemas Rojas");
  if (!synced) throw new Error("Tu partida todavía se está cargando, espera un momento");
  const tok = await auth.currentUser.getIdToken();
  let r, j = {};
  try { r = await fetch(ECO_URL, { method: "POST", headers: { Authorization: "Bearer " + tok, "Content-Type": "application/json" }, body: JSON.stringify(body) }); }
  catch (e) { throw new Error("Sin conexión con el servidor. Revisa tu internet."); }
  try { j = await r.json(); } catch (e) {}
  if (!r.ok || j.error) throw new Error(j.error || ("Error del servidor " + r.status));
  await applyWallet(j);
  return j;
}
// Una operación a la vez (evita doble toque)
window.DDEco = {
  call: body => { const p = (ecoBusy || Promise.resolve()).catch(() => {}).then(() => ecoCall(body)); ecoBusy = p; return p; },
  load: () => ecoLoad(),
  catalog: () => ecoCatalog()
};
async function ecoLoad() { try { await window.DDEco.call({ op: "wallet" }); } catch (e) { console.warn("[DripDash] gemas:", e.message || e); } }
document.addEventListener("visibilitychange", () => { if (!document.hidden && curUid && synced) ecoLoad(); });

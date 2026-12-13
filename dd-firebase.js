// Drip Dash · Conexión con Firebase (Paso 1: inicio de sesión con Google)
// Este archivo va en el repositorio "dripdash" junto a index.html.
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {
  getAuth, GoogleAuthProvider, onAuthStateChanged,
  signInWithPopup, signInWithRedirect, getRedirectResult, signOut
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {
  getFirestore, doc, getDoc, setDoc, addDoc, getDocs, collection,
  query, where, orderBy, limit, serverTimestamp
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
`;
document.head.appendChild(css);

const box = document.createElement("div");
box.id = "ddLogin";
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
let curUid = null, pushTimer = null;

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

async function pushNow() {
  if (!curUid) return;
  const data = getFlag(KEY);
  if (!data) return;
  const u = auth.currentUser;
  try {
    await setDoc(doc(db, "users", curUid), {
      save: data,
      email: u?.email || null,
      name: u?.displayName || null,
      updatedAt: serverTimestamp()
    }, { merge: true });
    setFlag("dd_dirty", null);
    cloudToast("☁️ Guardado en la nube");
    pushProfile(data);
  } catch (e) {
    console.warn("[DripDash] No se pudo guardar en la nube:", e.code || e);
    cloudToast("⚠️ Nube: " + (e.code || e.message || "error"), true);
  }
}
function schedulePush() { clearTimeout(pushTimer); pushTimer = setTimeout(pushNow, 1500); }

// Cada vez que el juego guarda, marcamos "pendiente" y subimos a la nube
LS.setItem = function (k, v) {
  rawSet(k, v);
  if (k === KEY) { setFlag("dd_dirty", "1"); schedulePush(); }
};
document.addEventListener("visibilitychange", () => { if (document.hidden && getFlag("dd_dirty")) pushNow(); });

async function syncOnLogin(uid) {
  curUid = uid;
  const owner = getFlag("dd_uid");       // de quién es la partida guardada en este celular
  let snap;
  try { snap = await getDoc(doc(db, "users", uid)); }
  catch (e) {
    console.warn("[DripDash] No se pudo leer la nube:", e.code || e);
    cloudToast("⚠️ Nube: " + (e.code || e.message || "error"), true);
    return;
  }

  if (snap.exists()) {
    const cloud = snap.data().save;
    if (owner === uid && getFlag("dd_dirty")) { await pushNow(); return; } // cambios sin subir → gana el celular
    setFlag("dd_uid", uid);
    if (cloud && cloud !== getFlag(KEY)) { rawSet(KEY, cloud); location.reload(); } // gana la nube
  } else if (!owner || owner === uid) {
    // Cuenta nueva y la partida de este celular es suya → se sube tal cual
    setFlag("dd_uid", uid);
    await pushNow();
  } else {
    // Cuenta nueva en un celular que tenía la partida de OTRA cuenta → empieza desde cero
    setFlag("dd_uid", uid);
    try { LS.removeItem(KEY); } catch (e) {}
    setFlag("dd_dirty", null);
    location.reload();
  }
}

// ---------- Perfil público (para encontrar jugadores por su ID de 9 dígitos) ----------
let lastProfile = "";
async function pushProfile(raw) {
  if (!curUid) return;
  let sv; try { sv = JSON.parse(raw || getFlag(KEY) || "{}"); } catch (e) { return; }
  if (!sv.uid) return;
  const prof = { pid: String(sv.uid), name: sv.name || "Jugador", xp: sv.xp || 0, region: sv.region || "" };
  const key = JSON.stringify(prof);
  if (key === lastProfile) return;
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
setInterval(checkMail, 60000);
document.addEventListener("visibilitychange", () => { if (!document.hidden) checkMail(); });
document.addEventListener("click", e => { if (e.target.closest && e.target.closest("#bMail,#bMail2")) checkMail(); }, true);

// ---------- Enviar regalos (solo el Creador / admins) ----------
window.DD_ADMIN = false;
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

// ---------- Estado de la sesión ----------
onAuthStateChanged(auth, user => {
  if (user) {
    window.DD_USER = {
      uid: user.uid,
      email: user.email,
      name: user.displayName,
      photo: user.photoURL
    };
    box.classList.add("hide");
    syncOnLogin(user.uid).then(() => { pushProfile(); checkMail(); });
    checkAdmin(user.uid);
    window.dispatchEvent(new CustomEvent("dd-login", { detail: window.DD_USER }));
  } else {
    curUid = null;
    window.DD_USER = null;
    box.classList.remove("hide");
    btn.disabled = false;
    window.dispatchEvent(new CustomEvent("dd-logout"));
  }
});

// Para cerrar sesión desde el juego: ddLogout()
window.ddLogout = async () => { if (getFlag("dd_dirty")) await pushNow(); return signOut(auth); };
window.DD_AUTH = auth;
window.DD_APP = app;
window.DD_DB = db;

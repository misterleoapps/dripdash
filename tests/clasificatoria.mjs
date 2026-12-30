// Clasificatoria: varios jugadores buscan carrera a la vez contra una base de mentira que respeta las reglas de "rooms".
// Usa el código real de dd-firebase.js (o prueba/dd-firebase.js). Lo llama tests/probar.py
import fs from "node:fs";
const f = fs.readFileSync(process.argv[2] || new URL("../dd-firebase.js", import.meta.url), "utf8");
let src = f.slice(f.indexOf('const R = { code: null'), f.indexOf("// ---------- Chat de voz en la sala"));
src = src.replace(/QLIM = \{[^}]*\}/, "QLIM = { con: 500, op: 500 }").replace("QLIM.op + 4000", "QLIM.op + 300");   // esperas cortas para probar
const zz = ms => new Promise(r => setTimeout(r, ms));
let bad = 0; const ok = (n, c, d) => { console.log((c ? "✅ " : "❌ ") + n + (c ? "" : "  → " + JSON.stringify(d))); if (!c) bad++; };

function base() {
  let T = {}; const W = [], cl = x => x === undefined ? null : JSON.parse(JSON.stringify(x));
  const get = (t, p) => p.split("/").reduce((o, k) => o == null ? undefined : o[k], t);
  const poda = o => { if (o && typeof o === "object") { for (const k in o) { o[k] = poda(o[k]); if (o[k] == null) delete o[k]; } if (!Object.keys(o).length) return undefined; } return o; };
  const put = (t, p, v) => { const n = cl(t) || {}, ks = p.split("/"); let o = n; for (const k of ks.slice(0, -1)) o = o[k] = o[k] && typeof o[k] === "object" ? o[k] : {}; o[ks.at(-1)] = cl(v); return poda(n) || {}; };
  // mismas condiciones que database.rules.json
  const puede = (u, p, a, b) => { const [r, c, k, q] = p.split("/"); if (r !== "rooms") return true; const A = get(a, "rooms/" + c), B = get(b, "rooms/" + c);
    if ((!A && B?.host === u) || (!B && A?.host === u)) return true;
    if (k === "players" || k === "live") { if (q === u) return true; if (k === "live" && !q) return A?.host === u; return false; }
    if (k === "host") return !!A?.players?.[u] && !!B?.players?.[B.host] && (A.host === u || (!!A.host && !A.players[A.host]));
    if (["state", "round", "seed", "startAt"].includes(k)) return A?.host === u;
    return false; };
  const avisa = () => W.forEach(w => { const v = get(T, w.p), j = JSON.stringify(v); if (j !== w.j) { w.j = j; setTimeout(() => w.f({ val: () => cl(v) }), 1); } });
  const sube = (u, L) => zz(2 + Math.random() * 25).then(() => { let n = T; for (const [p, v] of L) n = put(n, p, v); for (const [p] of L) if (!puede(u, p, T, n)) throw { code: "PERMISSION_DENIED" }; T = n; avisa(); });
  return { ver: () => cl(T), pon: t => { T = t; avisa(); }, get, W, sube, cl, T: () => T };
}
function jugador(B, uid) {
  const out = [], win = { DDP: {}, DD_VER: 999, DDG: { save: { uid, name: uid }, showBanner: t => { win.aviso = t; }, beep() {} } }, dc = [];
  const D = win.DDR = { room: null, state: "menu", run: {}, me: () => ({ look: {} }), show: x => { D.pant = x; }, renderSlots() {}, live(p, l) { if (l.dead) { p.dead = true; p.fin = l.f; p.dist = l.d; } }, startIntro() { D.intro = (D.intro || 0) + 1; }, countdown() {}, roverList() {}, toMenu() { D.room = null; D.pant = "menu"; } };
  const red = async () => { while (win.sinRed || win.muda) await zz(5); };   // sinRed: desconectado · muda: conectado pero no contesta
  const env = { window: win, document: win.doc = { hidden: false, getElementById: () => ({ textContent: "" }) }, curUid: uid, rtdb: 0, dref: (_, p) => p, goOffline() { win.reconecta = (win.reconecta || 0) + 1; }, goOnline() {}, dget: async p => { await red(); await zz(2 + Math.random() * 25); const v = B.cl(B.get(B.T(), p)); return { val: () => v, exists: () => v != null }; },
    dset: (p, v) => red().then(() => B.sube(uid, [[p, v]])), dremove: p => red().then(() => B.sube(uid, [[p, null]])), dupdate: (p, o) => red().then(() => B.sube(uid, Object.entries(o).map(([k, v]) => [p + "/" + k, v]))),
    onValue: (p, f) => { if (p === ".info/connected") { win.con = v => f({ val: () => v }); setTimeout(() => f({ val: () => !win.sinRed }), 0); return () => {}; } const w = { p, f }; B.W.push(w); setTimeout(() => { w.j = JSON.stringify(B.get(B.T(), p)); f({ val: () => B.cl(B.get(B.T(), p)) }); }, 1); return () => { const i = B.W.indexOf(w); if (i >= 0) B.W.splice(i, 1); }; },
    onDisconnect: p => ({ remove() { dc.push(p); } }), srvNow: () => Date.now() + win.salto, CREATOR_UID: "x", loadProfile: async f => win.perfiles ? win.perfiles[f] || null : null, voiceLeave() {}, voiceJoin(c) { win.voz = c; }, renderVoice() {}, micSet() {}, V: { heard: new Set(), mutedLocal: new Set() }, SQ: {}, sqVoiceSync() {}, setInterval: (f, t) => { const i = setInterval(f, t); out.push(i); return i; } };
  win.salto = 0;
  const X = new Function(...Object.keys(env), src + "\nreturn {R,qStartAt,qTick};")(...Object.values(env));
  return { uid, win, D, X, get sala() { return X.R.code; }, busca: () => win.DDRoom.find(), corta() { X.R.unsub && X.R.unsub(); out.forEach(clearInterval); for (const p of dc) { let t = B.ver(); const ks = p.split("/"); const o = B.get(t, ks.slice(0, -1).join("/")); if (o) delete o[ks.at(-1)]; B.pon(t); } }, fin() { out.forEach(clearInterval); } };
}
const cuenta = L => L.reduce((o, j) => (o[j.sala] = (o[j.sala] || 0) + 1, o), {});

{ let mal = [];
  for (let v = 0; v < 12; v++) { const B = base(), L = Array.from({ length: 2 + v % 9 }, (_, i) => jugador(B, "u" + i)); await Promise.all(L.map(j => j.busca())); await zz(40); const c = cuenta(L); if (Object.keys(c).length !== 1 || c.null) mal.push([L.length, c]); L.forEach(j => j.fin()); }
  ok("Clasificatoria: los que buscan al mismo tiempo caen en la misma carrera", !mal.length, mal); }
{ const B = base(), L = Array.from({ length: 13 }, (_, i) => jugador(B, "u" + i)); await Promise.all(L.map(j => j.busca())); await zz(500); const c = cuenta(L), n = Object.values(c).sort((a, b) => b - a);
  ok("Clasificatoria: nunca hay más de 10 en una carrera", !c.null && n.every(x => x <= 10) && n.reduce((a, b) => a + b) === 13, c);
  ok("Clasificatoria: no se conecta el micrófono con desconocidos", L.every(j => !j.win.voz)); L.forEach(j => j.fin()); }
{ const B = base(), [a, b, c] = ["a", "b", "c"].map(x => jugador(B, x)); await a.busca(); await zz(700);
  ok("Clasificatoria: uno solo espera, no arranca", a.D.room.left === -1 && B.ver().rooms.RK001.state === "lobby", a.D.room.left);
  await b.busca(); await zz(700); ok("Clasificatoria: con rival empieza la cuenta de 30 s, igual para todos", a.sala === b.sala && a.D.room.left >= 28 && a.D.room.left <= 30 && Math.abs(a.D.room.left - b.D.room.left) <= 1, [a.D.room.left, b.D.room.left]);
  a.win.salto = b.win.salto = 31000; await zz(1200); const r = B.ver().rooms.RK001;
  ok("Clasificatoria: la carrera sale sola y es de 2,000 m", r.state === "race" && r.round === 1 && r.seed.startsWith("m2-") && a.D.room.meta && b.D.intro === 1 && a.D.intro === 1, r);
  c.win.salto = 60000; await c.busca(); await zz(50); ok("Clasificatoria: el que llega tarde abre otra", c.sala === "RK002", c.sala);
  await a.win.DDRoom.myDeath(2000, 90000); await zz(60); await a.win.DDRoom.leave(true); await zz(80);
  ok("Clasificatoria: si el ganador se sale, su lugar no se pierde", b.D.room.players.length === 2 && b.D.room.players.find(p => p.fuid === "a")?.fin === 90000 && b.D.room.host === "b", b.D.room.players.map(p => [p.fuid, p.fin]));
  await b.win.DDRoom.leave(true); await zz(60); ok("Clasificatoria: al salir el último, la sala queda libre", !B.ver().rooms.RK001, B.ver().rooms.RK001);
  await a.busca(); await zz(60); ok("Clasificatoria: buscar otra te lleva con el que espera", a.sala === "RK002", a.sala);
  [a, b, c].forEach(j => j.fin()); }
{ const B = base(), a = jugador(B, "a"); B.pon({ rooms: { RK001: { host: "z", state: "race", round: 4, seed: "m2-x:4", startAt: 5 } } }); await a.busca(); await zz(60); const r = B.ver().rooms.RK001;
  ok("Clasificatoria: una sala abandonada se vuelve a usar", a.sala === "RK001" && r.host === "a" && r.state === "lobby" && a.D.pant === "lobby" && a.X.R.round === 4, r); a.fin();
  const B2 = base(), L = ["a", "b", "c", "d"].map(x => jugador(B2, x)); B2.pon({ rooms: { RK001: { host: "z", state: "race", round: 4, startAt: 5 } } }); await Promise.all(L.map(j => j.busca())); await zz(60);
  ok("Clasificatoria: varios a la vez en una sala abandonada no se pierden", L.every(j => j.sala && B2.ver().rooms[j.sala].state === "lobby" && B2.ver().rooms[j.sala].players[j.uid]), cuenta(L)); L.forEach(j => j.fin()); }
{ const B = base(), a = jugador(B, "a"), b = jugador(B, "b");  a.win.DDG.save.fr = { list: ["b"] }; await a.busca(); await b.busca(); await zz(1700);
  ok("Clasificatoria: la voz se conecta sola solo si hay un amigo", a.win.voz === "RK001" && !b.win.voz, [a.win.voz, b.win.voz]); a.corta(); await zz(100);
  ok("Clasificatoria: si se desconecta el primero, el otro toma su lugar", B.ver().rooms.RK001.host === "b" && b.sala === "RK001", B.ver()); b.fin(); }
{ const B = base(), a = jugador(B, "a"), b = jugador(B, "b"); await a.busca(); await b.busca(); await zz(50); a.fin(); b.win.salto = 45000; await zz(1500);
  ok("Clasificatoria: si el que da la salida no responde, buscas otra", b.sala === "RK002", b.sala); b.fin(); }
{ const B = base(), a = jugador(B, "a"), b = jugador(B, "b"); await zz(5); b.win.muda = true; b.busca();
  ok("Clasificatoria: al tocar el botón la pantalla sale de inmediato", b.D.pant === "lobby" && b.D.room.find === "busca", b.D.room);
  await zz(2400); ok("Clasificatoria: sin respuesta avisa y deja reintentar, no se queda muda", b.D.room.find === "lento" && b.win.reconecta >= 1 && !b.X.R.finding, [b.D.room.find, b.X.R.finding]);
  b.win.muda = false; await zz(120); ok("Clasificatoria: la búsqueda fallida no deja fantasmas", !(B.ver().rooms || {}).RK001?.players?.b, B.ver());
  await a.busca(); await b.busca(); await zz(60); ok("Clasificatoria: al volver la señal, reintentar sí entra", a.sala && a.sala === b.sala, [a.sala, b.sala]); [a, b].forEach(j => j.fin()); }
{ const B = base(), b = jugador(B, "b"); b.win.sinRed = true; await zz(5); b.busca(); await zz(100); const c = b.D.room.find;
  b.win.sinRed = false; b.win.con(true); await zz(500); ok("Clasificatoria: si la señal vuelve pronto, entra solo", c === "conecta" && b.sala === "RK001", [c, b.sala]);
  b.win.muda = true; b.win.DDRoom.leave(); ok("Clasificatoria: SALIR responde aunque no haya internet", b.D.pant === "menu" && !b.sala, b.D.pant); b.fin(); }
{ const B = base(), b = jugador(B, "b"); await zz(5); b.win.muda = true; b.busca(); await zz(50); b.win.DDRoom.leave(); b.win.muda = false; await zz(300);
  ok("Clasificatoria: si cancelas mientras busca, no entras después", !b.sala && b.D.pant === "menu" && !(B.ver().rooms || {}).RK001?.players, B.ver()); b.fin(); }
{ const B = base(), a = jugador(B, "a"), b = jugador(B, "b"); a.win.perfiles = { b: { ban: "aguila", founder: 13 } }; b.win.DDG.save.banner = "ml"; await a.busca(); await b.busca(); await zz(100); const p = a.D.room.players.find(x => x.fuid === "b");
  ok("Sala: el banner de otro sale de su perfil, no de lo que diga su tarjeta", p.ban === "aguila" && p.founder === 13, p); [a, b].forEach(j => j.fin()); }
{ let mal = 0; for (let v = 0; v < 8; v++) { const B = base(), L = Array.from({ length: 6 }, (_, i) => jugador(B, "u" + i)); for (const j of L) await j.busca(); await zz(40); await Promise.all(L.map(j => j.win.DDRoom.leave())); await zz(60); for (const r of Object.values(B.ver().rooms || {})) mal += Object.keys(r.players || {}).length; L.forEach(j => j.fin()); }
  ok("Sala: si todos salen a la vez, nadie se queda anotado", !mal, mal); }
{ const B = base(), L = ["a", "b", "c"].map(x => jugador(B, x)), [a, b, c] = L; for (const j of L) await j.busca(); await zz(60);
  const corte = u => { const t = B.ver(), s = t.rooms.RK001; delete s.players[u]; if (s.live) delete s.live[u]; B.pon(t); };   // lo que hace Firebase al perder la conexión
  const at = B.ver().rooms.RK001.players.b.at; corte("b"); await zz(120);
  ok("Corte: en la sala de espera vuelves solo y a tu mismo lugar", b.sala === "RK001" && b.D.pant === "lobby" && B.ver().rooms.RK001.players.b?.at === at, B.ver().rooms.RK001);
  await a.win.DDRoom.start(); await zz(80); for (const j of L) { j.D.state = "play"; j.D.run = { dist: 700, lane: 1, y: 0, slide: 0, board: 0 }; }
  await zz(300); corte("b"); await zz(500);
  ok("Corte: a media carrera no te saca y vuelves", b.sala === "RK001" && b.D.pant !== "menu" && !!B.ver().rooms.RK001.players.b && B.ver().rooms.RK001.live.b.d === 700 && b.D.state === "play", [b.sala, b.D.pant]);
  ok("Corte: los demás te vuelven a ver", a.D.room.players.some(p => p.fuid === "b") && c.D.room.players.length === 3, a.D.room.players.map(p => p.fuid));
  corte("a"); await zz(500); ok("Corte: si se corta el anfitrión, él vuelve y la sala nunca se queda sin anfitrión", !!B.ver().rooms.RK001.players[B.ver().rooms.RK001.host] && a.sala === "RK001" && a.D.room.players.length === 3, B.ver().rooms.RK001.host);
  b.D.state = "rover"; b.win.DDRoom.myDeath(2000, 91000); await zz(60); corte("b"); await zz(150);
  ok("Corte: si ya habías llegado a la meta, tu tiempo no se pierde", B.ver().rooms.RK001.live.b?.f === 91000 && a.D.room.players.find(p => p.fuid === "b")?.fin === 91000, B.ver().rooms.RK001.live);
  { const t = B.ver(); t.rooms.RK001 = { host: "z", state: "lobby", round: 0, seed: "m2-", players: { z: { at: 1 } } }; B.pon(t); } await zz(200);
  ok("Corte: si la sala ya es de otros, terminas tu carrera sin meterte", !c.sala && c.D.pant !== "menu" && c.D.room && Object.keys(B.ver().rooms.RK001.players).join() === "z", [c.sala, c.D.pant]);
  await c.win.DDRoom.leave(); ok("Corte: después SALIR funciona", c.D.pant === "menu", c.D.pant); L.forEach(j => j.fin()); }
process.exit(bad ? 1 : 0);

"""Prueba del guardado en la nube con una nube de mentira: varias pestañas, dos celulares, cortes de internet.
Usa el código real de dd-firebase.js (de "const KEY" hasta "Copias de seguridad"). Lo llama tests/probar.py."""
import json, sys

PAG = """<!doctype html><script>
let mem=JSON.parse(localStorage.getItem('cu_save'));
window.DDG={get save(){return mem},persist(){localStorage.setItem('cu_save',JSON.stringify(mem))}};window.busy=false;window.DDBusy=()=>busy;
let oculto=false;Object.defineProperty(document,'hidden',{get:()=>oculto});window.ver=v=>{oculto=!v;document.dispatchEvent(new Event('visibilitychange'))};
</script><script type="module">
const auth={currentUser:{email:'x',displayName:'x',getIdToken:async()=>'t'}},db={},serverTimestamp=()=>0,doc=(...a)=>a.slice(1).join('/');
const snap=o=>({exists:()=>!!o,data:()=>o}),getDoc=async()=>snap(await nubeLee()),setDoc=async()=>{};window.lento=0;window.sinResp=false;
const runTransaction=async(d,fn)=>{for(let i=0;i<5;i++){const v=await nubeLee();let w=null;await fn({get:async()=>snap(v),set:(r,o)=>{w=o}});if(window.lento)await new Promise(r=>setTimeout(r,window.lento));if(!w)return;
  if(await nubeEscribe(v?v.rev:0,w)){if(window.sinResp)await new Promise(()=>{});return}}throw{code:'aborted'}};
let adminReady=Promise.resolve(),lb=null,sentWeek='',sentBest=0,scoreTimer=0;const checkAdmin=async()=>{},pushProfile=()=>{},profSoon=()=>{},pushScore=()=>{},qualifyRef=()=>{},loginFlow=()=>{};
__CODIGO__
await syncOnLogin('u1');window.T={pushNow,get frozen(){return frozen},get synced(){return synced}};window.listo=1;
</script>"""


def probar_guardado(b, fuente, ok):
    codigo = fuente[fuente.index('const KEY = "cu_save"'):fuente.index("// ---------- Copias de seguridad")]
    html = PAG.replace("__CODIGO__", codigo)
    INI = {"uid": "111111111", "banner": "ml", "pic": "ml", "coins": 0}

    def mundo():
        nube = {"v": {"save": json.dumps(INI, separators=(",", ":")), "rev": 5}}
        ctxs = []

        def escribe(rev, w):
            if (nube["v"] or {}).get("rev", 0) != rev: return False
            nube["v"] = {"save": w["save"], "rev": w["rev"]}; return True

        def celular():
            c = b.new_context(); ctxs.append(c)
            c.expose_function("nubeLee", lambda: nube["v"]); c.expose_function("nubeEscribe", escribe)
            c.route("**/*", lambda r: r.fulfill(body=html, content_type="text/html"))
            c.add_init_script("if(!localStorage.cu_save){localStorage.setItem('cu_save',%s);localStorage.setItem('dd_uid','u1');localStorage.setItem('dd_rev','5')}" % json.dumps(nube["v"]["save"]))
            return c

        def pestana(c):
            g = c.new_page(); g.goto("http://guardado.prueba/"); listo(g); return g
        return nube, celular, pestana, lambda: [c.close() for c in ctxs]

    zz = b.new_page(); espera = lambda s: zz.wait_for_timeout(s * 1000)   # time.sleep detendría también la nube de mentira
    listo = lambda g: g.wait_for_function("window.listo===1", timeout=8000) if g.evaluate("window.listo!==1") else None
    pon = lambda g, k: g.evaluate("k=>{DDG.save.banner=k;DDG.save.pic=k;DDG.persist()}", k)
    ban = lambda nube: json.loads(nube["v"]["save"])["banner"]

    # 1) Dos guardados casi juntos: cambias el banner mientras otro guardado va en camino y sales del juego
    nube, celular, pestana, fin = mundo(); g = pestana(celular())
    g.evaluate("()=>{lento=400;DDG.save.coins=5;DDG.persist();T.pushNow()}"); espera(.1); pon(g, "viral"); g.evaluate("ver(false)"); espera(1.6); g.reload(); listo(g)
    ok("Guardado: cambiar el banner mientras se guarda no lo regresa al anterior", ban(nube) == "viral" == g.evaluate("DDG.save.banner"), [ban(nube), g.evaluate("DDG.save.banner")]); fin()

    # 2) Dos pestañas: la vieja no puede escribir su partida encima de la nueva
    nube, celular, pestana, fin = mundo(); c = celular(); a = pestana(c); a.evaluate("ver(false)"); n = pestana(c)
    pon(n, "viral"); n.evaluate("T.pushNow()"); espera(.3); n.evaluate("ver(false)")
    a.evaluate("()=>{window.listo=0;DDG.save.coins=9;DDG.persist();T.pushNow()}"); espera(.3)
    a.evaluate("ver(true)"); espera(.6); listo(a)
    ok("Guardado: una pestaña vieja no borra lo que cambiaste en otra", ban(nube) == "viral" == a.evaluate("DDG.save.banner"), [ban(nube), a.evaluate("DDG.save.banner")])
    a.evaluate("()=>{DDG.save.coins=20;DDG.persist();return T.pushNow()}"); espera(.2)
    ok("Guardado: esa pestaña vuelve a guardar normal", json.loads(nube["v"]["save"])["coins"] == 20 and ban(nube) == "viral", nube["v"]); fin()

    # 3) La nube guardó pero la respuesta no llegó, y luego cambiaste algo más
    nube, celular, pestana, fin = mundo(); g = pestana(celular())
    g.evaluate("()=>{sinResp=true;DDG.save.coins=5;DDG.persist();T.pushNow()}"); espera(.3); pon(g, "viral"); g.reload(); listo(g)
    v = g.evaluate("DDG.save.banner"); g.evaluate("T.pushNow()"); espera(.3)
    ok("Guardado: si se corta el internet al guardar no se pierde lo último", v == "viral" == ban(nube), [v, ban(nube)]); fin()

    # 4) Dos celulares: gana el que guardó después y el otro se pone al día al volver
    nube, celular, pestana, fin = mundo(); a = pestana(celular()); z = pestana(celular())
    pon(z, "viral"); z.evaluate("T.pushNow()"); espera(.3)
    a.evaluate("()=>{const d=Date.now;ver(false);Date.now=()=>d()+61000;window.listo=0;ver(true)}"); espera(.6); listo(a)
    ok("Guardado: al volver, el otro celular carga lo más nuevo", a.evaluate("DDG.save.banner") == "viral", a.evaluate("DDG.save.banner"))
    pon(a, "estrella"); a.evaluate("T.pushNow()"); espera(.3); pon(z, "neon"); z.evaluate("()=>{window.listo=0;T.pushNow()}"); espera(.6); listo(z)
    ok("Guardado: un celular atrasado no pisa la partida más nueva", ban(nube) == "estrella" == z.evaluate("DDG.save.banner"), [ban(nube), z.evaluate("DDG.save.banner")]); fin()

    # 5) Nunca encima de la cuenta de otro jugador
    nube, celular, pestana, fin = mundo(); g = pestana(celular())
    g.evaluate("()=>{window.listo=0;DDG.save.uid='222222222';DDG.persist();T.pushNow()}"); espera(.6); listo(g)
    ok("Guardado: nunca se escribe encima de otro jugador", json.loads(nube["v"]["save"])["uid"] == "111111111" == g.evaluate("DDG.save.uid"), nube["v"]); fin(); zz.close()


if __name__ == "__main__":
    from playwright.sync_api import sync_playwright
    with sync_playwright() as p:
        b = p.chromium.launch(); probar_guardado(b, open(sys.argv[1], encoding="utf-8").read(), lambda n, c, x="": print(("✅ " if c else "❌ ") + n + ("" if c else f"  → {x}")))

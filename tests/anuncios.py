"""Prueba de los anuncios (dd-firebase.js) dentro del juego, con anuncios de mentira: salen al entrar y llevan a su evento.
Usa el código real, sin tocar Firebase. Lo llama tests/probar.py."""

import os

PRE = """const evEsc=t=>String(t).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';'),leftTxt=()=>'1 d',EV_COLORS=['#ff2bd6'];
window.NUBE=window.NUBE||[];window.FALLA=0;window.DDEV=[{id:'e1',title:'Ruleta',type:'wheel',end:Date.now()+9e6}];window.ABIERTO='';
const db={},auth={},collection=(d,n)=>n,query=c=>c,where=()=>0,doc=(...a)=>a.slice(1).join('/'),serverTimestamp=()=>0,getDoc=async()=>({exists:()=>false}),deleteDoc=async()=>{};
const getDocs=async()=>{if(window.FALLA-->0)throw{code:'unavailable'};return{docs:window.NUBE.map(n=>({id:n.id,data:()=>n}))}},addDoc=async(c,o)=>{window.PUB=o};
let curUid='u1',synced=true;const onAuthStateChanged=(a,f)=>setTimeout(()=>f({}),0),loadEvents=async()=>{},openEvent=id=>{window.ABIERTO='ev:'+id},openInflForm=()=>{window.ABIERTO='infl'};
"""


def codigo(f):
    corta = lambda a, b: f[f.index(a):f.index(b, f.index(a))]
    return (PRE + corta("const ecss = document.createElement", "function renderEventBar")
            + corta("// ---------- 📢 Anuncios + 🎬", "async function openInflForm")
            + corta("// Panel del Creador: publicar y quitar anuncios", '{ const nb = document.getElementById("mNews")')
            + '\ndocument.getElementById("mNews").onclick=openNews;window.PANEL=()=>{const c=evPop.querySelector(".card");c.innerHTML=\'<div id="nwAdm"></div>\';evPop.classList.remove("hide");setupNewsAdmin(c)};')


def probar_anuncios(abrir, partida, fuente, ok):
    src = codigo(fuente)
    N = lambda i, **k: dict({"id": i, "title": "T" + i, "body": "Hola", "popup": True, "start": 1, "end": 4e12, "img": "", "emoji": "🎁"}, **k)
    c, g = abrir(partida(regOk=1))
    vis = lambda: g.evaluate("!document.getElementById('ddEvPop').classList.contains('hide')")
    tit = lambda: g.evaluate("document.querySelector('#ddEvPop h2').textContent") if vis() else ""

    def entra(nube, falla=0, antes=""):
        g.reload(wait_until="load"); g.wait_for_function("window.DDR&&window.DDG")
        g.evaluate("([n,f])=>{window.NUBE=n}", [nube, falla])
        if antes: g.evaluate(antes)
        g.add_script_tag(content=src.replace("window.FALLA=0", f"window.FALLA={falla}"), type="module")
        g.wait_for_timeout(5000)

    viejo = N("a")  # anuncio publicado antes de la v200 (sin freq ni go)
    entra([viejo]); ok("Anuncios: sale en grande al entrar", "Ta" in tit(), tit())
    ok("Anuncios: un anuncio viejo sin enlace no enseña botón", not g.evaluate("!!document.querySelector('.nwGoB')"))
    entra([viejo]); ok("Anuncios: una vez al día no se repite el mismo día", not vis(), tit())
    entra([viejo], antes="localStorage.setItem('dd_news_pop',JSON.stringify({a:'ayer'}));localStorage.setItem('dd_news_seen','[\"a\"]')")
    ok("Anuncios: al día siguiente vuelve a salir aunque ya se abrió la sección", "Ta" in tit(), tit())
    entra([N("u", freq="una")], antes="localStorage.setItem('dd_news_pop',JSON.stringify({u:'ayer'}))"); ok("Anuncios: 'solo una vez' no vuelve a salir", not vis())
    for i in range(2): entra([N("s", freq="siempre")])
    ok("Anuncios: 'cada vez que entren' sale siempre", "Ts" in tit(), tit())
    entra([N("x", popup=False)]); ok("Anuncios: si no es para la entrada, no sale", not vis())

    entra([N("m", freq="siempre")], antes="DDR.show('rank')"); fuera = vis()
    g.evaluate("DDR.show('menu')"); g.wait_for_timeout(1000)
    ok("Anuncios: si no estás en el menú, espera a que vuelvas", not fuera and "Tm" in tit(), [fuera, tit()])
    entra([N("f", freq="siempre")], falla=1); g.wait_for_timeout(8000); ok("Anuncios: si falla el internet, lo vuelve a intentar", "Tf" in tit(), tit())

    entra([N("1", freq="siempre", start=2, go="mev:carm"), N("2", freq="siempre")]); g.click("#ddEvPop .ddX"); g.wait_for_timeout(900)
    ok("Anuncios: al cerrar uno sale el siguiente", "T2" in tit(), tit())
    en = lambda s: not vis() and g.is_visible(s)
    fecha = "const D=Date;window.Date=class extends D{constructor(...a){a.length?super(...a):super(2026,11,29,12)}static now(){return new D(2026,11,29,12).getTime()}};0"
    entra([N("1", freq="siempre", go="mev:carm"), N("2", freq="siempre")], antes=fecha); g.click(".nwGoB"); g.wait_for_timeout(1500)
    ok("Anuncios: el botón lleva al evento y no salen más encima", en("#mev") and "CARMES" in g.inner_text("#mevH"), g.inner_text("#mevH"))
    for go, s in [("shop:traje", "#shop"), ("pass", "#pass"), ("rank", "#rank"), ("ward", "#ward"), ("mail", "#mail"), ("nav", "#event")]:
        entra([N("d", popup=False, go=go)]); g.click("#mNews"); g.wait_for_timeout(300); g.click("#nwList .ev b"); g.wait_for_timeout(400)
        ok(f"Anuncios: tocar el anuncio lleva a {go}", en(s))
    entra([N("e", freq="siempre", go="ev:e1")]); g.click(".nwGoB"); ok("Anuncios: el botón abre un evento del panel", g.evaluate("ABIERTO") == "ev:e1")
    for go in ["ev:borrado", "mev:artico", "otra<cosa>"]:
        entra([N("z", freq="siempre", go=go)], antes=fecha); ok(f"Anuncios: enlace terminado o raro no enseña botón ({go})", vis() and not g.evaluate("!!document.querySelector('.nwGoB')"))

    entra([]); g.evaluate("PANEL()"); g.wait_for_timeout(300)
    ops = g.evaluate("[...document.querySelectorAll('#nwL option')].map(o=>o.value)")
    g.fill("#nwT", "Prueba"); g.fill("#nwB", "Texto"); g.select_option("#nwL", "ev:e1"); g.select_option("#nwP", "siempre"); g.click("#nwGo"); g.wait_for_timeout(300)
    p = g.evaluate("window.PUB")
    ok("Anuncios: el panel publica el enlace y cada cuánto sale", p and p["go"] == "ev:e1" and p["freq"] == "siempre" and p["popup"] is True and "shop:gem" in ops, [p, ops])
    ok("Anuncios: sin errores", not g.errs, g.errs); c.close()

    # --- solicitud de influencer: mínimo de seguidores y gema roja (desde la v208)
    if "const INFL_MIN" not in fuente: return  # versión anterior a la v208
    a = fuente.index("async function openInflForm"); form = fuente[a:fuente.index("async function listInflApps", a)]
    pre = src.replace(",openInflForm=()=>{window.ABIERTO='infl'}", "")
    c, g = abrir(partida(regOk=1))
    g.add_script_tag(content=pre + "\nconst setDoc=async(d,o)=>{window.SOL=o};\n" + form + "\nevPop.classList.remove('hide');openInflForm();", type="module")
    g.wait_for_selector("#ifGo")
    ok("Influencer: el requisito de 2,000 seguidores se ve", "2,000 seguidores" in g.inner_text("#ifReq"), g.inner_text("#ifReq"))
    ok("Influencer: la gema del formulario es roja", g.evaluate("(()=>{const c=document.querySelector('#ddEvPop .card'),r=c.querySelector('i.rg');return !!r&&getComputedStyle(r).filter.includes('hue-rotate')&&c.textContent.split('💎').length-1===c.querySelectorAll('i.rg').length})()"))
    if os.environ.get("DD_FOTO"): g.screenshot(path=os.environ["DD_FOTO"])
    g.click("#ifP [data-p=tiktok]"); g.fill("#ifU", "@prueba"); g.fill("#ifL", "https://www.tiktok.com/@prueba"); g.fill("#ifE", "a@b.co"); g.check("#ifOk")
    g.fill("#ifF", "1999"); g.click("#ifGo"); g.wait_for_timeout(300)
    ok("Influencer: con 1,999 seguidores no se envía", not g.evaluate("!!window.SOL") and "2,000" in g.inner_text("#ifMsg"), g.inner_text("#ifMsg"))
    g.fill("#ifF", "2000"); g.click("#ifGo"); g.wait_for_timeout(300)
    ok("Influencer: con 2,000 seguidores sí se envía", g.evaluate("window.SOL&&window.SOL.fol") == 2000)
    ok("Influencer: sin errores", not g.errs, g.errs); c.close()

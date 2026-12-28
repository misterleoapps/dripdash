"""Prueba del estado "En línea" con un servidor de mentira que borra lo pendiente al cortarse la conexión.
Usa el código real de dd-firebase.js. Lo llama tests/probar.py."""
import sys

PAG = """<!doctype html><script type="module">
let oculto=false;Object.defineProperty(document,'hidden',{get:()=>oculto});
const D={},W=[];let con=true,cola=[],alCortar=[];const rtdb={};let curUid='u1',synced=true;
D['presence/u1/vieja']='on';                                       // sesión pegada de antes
const hijos=p=>{if(p==='.info/connected')return con;if(p in D)return D[p];const o={};for(const k in D)if(k.startsWith(p+'/'))o[k.slice(p.length+1)]=D[k];return Object.keys(o).length?o:null};
const avisa=()=>W.forEach(w=>{const v=hijos(w.p),j=JSON.stringify(v);if(j!==w.j){w.j=j;w.f({val:()=>v})}});
const borra=p=>{for(const k in D)if(k===p||k.startsWith(p+'/'))delete D[k]};
const manda=f=>new Promise(r=>{const g=()=>setTimeout(()=>{f();avisa();r()},20);con?g():cola.push(g)});
const dref=(d,p)=>p,dset=(p,v)=>window.fallo?(window.fallo--,Promise.reject({code:'PERMISSION_DENIED'})):manda(()=>{D[p]=v}),dremove=p=>manda(()=>borra(p));
const onDisconnect=p=>({remove:()=>manda(()=>alCortar.push(p))}),onValue=(p,f,mal)=>{if(mal&&window.falloVer){window.falloVer--;setTimeout(()=>mal({code:'permission_denied'}),5);return()=>{}}const w={p,f};W.push(w);setTimeout(avisa,0);return()=>W.splice(W.indexOf(w),1)};
const corta=()=>{con=false;alCortar.forEach(borra);alCortar=[];avisa()},vuelve=()=>{con=true;avisa();cola.splice(0).forEach(g=>g())};
const goOffline=corta,goOnline=vuelve;window.DDR={state:'menu'};window.DDG={save:{}};window.DDP={};window.DDSeen={};window.esc=[];const srvNow=()=>Date.now(),lastProfile='x',db={},doc=(d,c,i)=>c+'/'+i,serverTimestamp=()=>'ya',setDoc=async(p,v)=>{esc.push(p+JSON.stringify(v))},loadProfile=async f=>{DDSeen[f.slice(1)]={t:Date.now()-7.2e6,at:Date.now()}};
__CODIGO__
window.T={pon:(p,v)=>{D[p]=v;avisa()},corta,vuelve,borra:p=>{borra(p);avisa()},ver:v=>{oculto=!v;document.dispatchEvent(new Event('visibilitychange'))},estado:()=>Object.values(hijos('presence/u1')||{}).join(),
 salir:()=>typeof prOut==='function'?prOut():0,perdida:()=>{prLost();curUid=null}};
</script>"""


def probar_presencia(b, fuente, ok):
    codigo = fuente[fuente.index("window.DDPR = {};"):fuente.index("const SQLOG = []")]

    def nueva():
        g = b.new_page(); g.route("**/*", lambda r: r.fulfill(body=PAG.replace("__CODIGO__", codigo), content_type="text/html"))
        g.goto("http://presencia.prueba/"); g.wait_for_timeout(500); return g
    est = lambda g: g.evaluate("T.estado()")

    g = nueva(); ok("En línea: al entrar se borran las sesiones viejas pegadas", est(g) == "on", est(g))
    g.evaluate("()=>{T.corta();DDR.state='play';DDPrTick()}"); g.wait_for_timeout(100); g.evaluate("T.vuelve()"); g.wait_for_timeout(500)
    a = est(g); g.evaluate("T.corta()")
    ok("En línea: tras un corte de internet, cerrar el juego sí te desconecta", a == "race" and est(g) == "", [a, est(g)]); g.close()

    g = nueva(); g.evaluate("T.borra('presence/u1')"); g.wait_for_timeout(700)
    ok("En línea: si otro celular borra tu estado, se vuelve a anotar", est(g) == "on", est(g))
    g.evaluate("()=>{DDR.state='play';DDPrTick();T.ver(false)}"); g.wait_for_timeout(300)
    ok("En línea: salir a otra app te desconecta aunque se estuviera guardando", est(g) == "", est(g))
    g.evaluate("T.ver(true)"); g.wait_for_timeout(200); g.evaluate("()=>{DDR.state='menu';DDPrTick();return T.salir()}"); g.wait_for_timeout(2300)
    ok("En línea: al cerrar sesión no queda nada", est(g) == "", est(g)); g.close()

    g = nueva(); g.evaluate("T.perdida()"); g.wait_for_timeout(2300)
    ok("En línea: cerrar sesión desde otra pestaña también te desconecta", est(g) == "", est(g)); g.close()


    # El que mira: ve a sus amigos aunque algo falle una vez
    g = nueva(); g.evaluate("()=>{window.fallo=1;DDR.state='play';DDPrTick()}"); g.wait_for_timeout(6000)
    ok("En línea: tras un fallo se vuelve a anotar en segundos", est(g) == "race", est(g)); g.close()

    g = nueva()
    g.evaluate("""()=>{const d=document.createElement('div');d.id='find';document.body.appendChild(d);DDG.save.fr={list:['1','2','3']};
      DDP['1']={fuid:'a1'};DDP['2']={fuid:'a2'};window.DDFrSync=async()=>{DDP['3']={fuid:'a3'}};T.pon('presence/a1/s','on');T.pon('presence/a3/s','race')}""")
    g.wait_for_timeout(2600); v = g.evaluate("DDPR")
    ok("En línea: se ve a cada amigo, también al que faltó cargar", v == {"1": "on", "2": "off", "3": "race"}, v)
    g.evaluate("T.pon('presence/a2/s','on')"); g.wait_for_timeout(200)
    ok("En línea: si un amigo entra con la lista abierta, se ve", g.evaluate("DDPR['2']") == "on", g.evaluate("DDPR"))
    s = g.evaluate("()=>{const a=(Date.now()-DDSeen['2'].t)/6e4;T.borra('presence/a2');return a}"); g.wait_for_timeout(200)
    a = g.evaluate("(Date.now()-DDSeen['2'].t)/6e4")
    ok("Última vez: se pide la del desconectado, y al irse uno empieza de cero", 119 < s < 121 and a < 1, [s, a]); g.close()

    # Al salir del juego queda anotada la hora, una sola vez; si apareces desconectado, no se anota
    g = b.new_page(); g.clock.install(); g.route("**/*", lambda r: r.fulfill(body=PAG.replace("__CODIGO__", codigo), content_type="text/html")); g.goto("http://presencia.prueba/")
    g.clock.run_for(100000); a = g.evaluate("esc.length"); g.evaluate("T.ver(false)"); g.clock.run_for(900000); s = g.evaluate("esc.length")
    g.evaluate("T.ver(true)"); g.clock.run_for(320000); m = g.evaluate("esc.length"); g.evaluate("DDG.save.hideOn=true"); g.clock.run_for(900000); h = g.evaluate("esc.length")
    ok("Última vez: se anota al salir y cada 5 min jugando, y no si te ocultas", [a, s, m - s, h - m] == [0, 1, 2, 0], [a, s, m, h]); g.close()

    g = nueva()
    g.evaluate("""()=>{window.falloVer=1;const d=document.createElement('div');d.id='find';document.body.appendChild(d);DDG.save.fr={list:['1']};DDP['1']={fuid:'a1'};T.pon('presence/a1/s','on')}""")
    g.wait_for_timeout(8000)
    ok("En línea: si falla al mirar a un amigo, se reintenta solo", g.evaluate("DDPR['1']") == "on", g.evaluate("DDPR")); g.close()


if __name__ == "__main__":
    from playwright.sync_api import sync_playwright
    with sync_playwright() as p:
        b = p.chromium.launch(); probar_presencia(b, open(sys.argv[1], encoding="utf-8").read(), lambda n, c, x="": print(("✅ " if c else "❌ ") + n + ("" if c else f"  → {x}")))

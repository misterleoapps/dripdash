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
const dref=(d,p)=>p,dset=(p,v)=>manda(()=>{D[p]=v}),dremove=p=>manda(()=>borra(p));
const onDisconnect=p=>({remove:()=>manda(()=>alCortar.push(p))}),onValue=(p,f)=>{const w={p,f};W.push(w);setTimeout(avisa,0);return()=>W.splice(W.indexOf(w),1)};
const corta=()=>{con=false;alCortar.forEach(borra);alCortar=[];avisa()},vuelve=()=>{con=true;avisa();cola.splice(0).forEach(g=>g())};
const goOffline=corta,goOnline=vuelve;window.DDR={state:'menu'};window.DDG={save:{}};
__CODIGO__
window.T={corta,vuelve,borra:p=>{borra(p);avisa()},ver:v=>{oculto=!v;document.dispatchEvent(new Event('visibilitychange'))},estado:()=>Object.values(hijos('presence/u1')||{}).join(),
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


if __name__ == "__main__":
    from playwright.sync_api import sync_playwright
    with sync_playwright() as p:
        b = p.chromium.launch(); probar_presencia(b, open(sys.argv[1], encoding="utf-8").read(), lambda n, c, x="": print(("✅ " if c else "❌ ") + n + ("" if c else f"  → {x}")))

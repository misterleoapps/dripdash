"""Prueba de lo que los demás ven de ti (foto, banner, vitrina…) con una nube de mentira.
Usa el código real de dd-firebase.js (la parte de "Perfil público"). Lo llama tests/probar.py."""
PAG = """<!doctype html><script type="module">
const KEY='cu_save',db={},serverTimestamp=()=>0,doc=(...a)=>a.slice(1).join('/'),BAD_NAME=/creador/i,ECO_URL='';
const getFlag=k=>localStorage.getItem(k),setFlag=(k,v)=>localStorage.setItem(k,v);let curUid='u1',synced=true,frozen=false;
const waitMax=(p,ms)=>Promise.race([p,new Promise((_,no)=>setTimeout(()=>no(new Error('lento')),ms))]);
window.N={perfil:null,n:0,lecturas:0,falla:0,tarda:0};
const getDoc=async()=>{N.lecturas++;return{exists:()=>true,data:()=>({uid:'u1'})}};
const setDoc=async(r,o)=>{const t=N.tarda;N.tarda=0;if(t)await new Promise(q=>setTimeout(q,t));if(N.falla>0){N.falla--;throw{code:'unavailable'}}N.perfil=o;N.n++};
__CODIGO__
window.pon=o=>{const s=Object.assign(JSON.parse(getFlag(KEY)||'{"uid":"111111111","name":"Wilber","banner":"neon","pic":"char"}'),o);localStorage.setItem(KEY,JSON.stringify(s));profSoon()};
localStorage.setItem('dd_uid','u1');window.sube=pushProfile;window.listo=1;
</script>"""


def probar_perfil(b, fuente, ok):
    codigo = fuente[fuente.index('let lastProfile = ""'):fuente.index("// ---------- Buzón real")]
    c = b.new_context(); g = c.new_page()
    g.route("**/*", lambda r: r.fulfill(body=PAG.replace("__CODIGO__", codigo), content_type="text/html"))
    g.goto("http://perfil.prueba/"); g.wait_for_function("window.listo===1")
    ve = lambda: g.evaluate("[N.perfil&&N.perfil.ban,N.perfil&&N.perfil.pic]"); espera = lambda s: g.wait_for_timeout(s * 1000)
    g.evaluate("pon({banner:'sakura'})"); espera(3); g.evaluate("pon({pic:'pion'})"); espera(3)
    ok("Perfil: banner y foto cambiados por separado les llegan a los demás en segundos", ve() == ["sakura", "pion"], ve())
    n = g.evaluate("N.n"); g.evaluate("pon({coins:9})"); espera(3)
    ok("Perfil: ganar monedas no gasta escrituras del perfil", g.evaluate("N.n") == n, g.evaluate("N.n"))
    g.evaluate("()=>{N.falla=1;pon({pic:'llama'})}"); espera(8)
    ok("Perfil: si falla la conexión se vuelve a intentar solo", ve() == ["sakura", "llama"], ve())
    g.evaluate("()=>{N.tarda=1500;pon({pic:'rayo'});sube();setTimeout(()=>{pon({pic:'corona'});sube()},300)}"); espera(4)
    ok("Perfil: una publicación lenta no pisa a la más nueva", ve() == ["sakura", "corona"], ve())
    ok("Perfil: el ID solo se revisa una vez", g.evaluate("N.lecturas") == 1, g.evaluate("N.lecturas")); c.close()

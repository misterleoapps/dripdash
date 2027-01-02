#!/usr/bin/env python3
"""Pruebas automáticas de Drip Dash. Abren el juego en un navegador y lo usan como un jugador.

  python3 tests/probar.py            → prueba el juego publicado (la raíz del repo)
  python3 tests/probar.py prueba     → prueba la versión de prueba (carpeta prueba/)

Si algo falla, termina con error y NO se debe publicar.
No tocan Firebase ni Cloudflare: usan una partida inventada dentro del navegador de la prueba.
DD_THREE=/ruta/three.min.js usa una copia local de la librería 3D (si no hay internet).
"""
import functools, http.server, json, os, pathlib, re, subprocess, sys, threading, time

REPO = pathlib.Path(__file__).resolve().parent.parent
ROOT = REPO / (sys.argv[1] if len(sys.argv) > 1 else "")
fails, total = [], 0


def ok(name, cond, extra=""):
    global total
    total += 1
    print(("✅ " if cond else "❌ ") + name + (f"  → {extra}" if extra != "" and not cond else ""), flush=True)
    if not cond:
        fails.append(name)


# ---------- 1) Archivos ----------
def archivos():
    html = (ROOT / "index.html").read_text(encoding="utf-8")
    ver = (ROOT / "version.txt").read_text().strip()
    dd = re.search(r"window\.DD_VER=(\d+)", html)
    src = re.search(r"dd-firebase\.js\?v=(\d+)", html)
    ok("version.txt, DD_VER y dd-firebase.js?v= son el mismo número",
       bool(dd and src and ver == dd[1] == src[1]), f"{ver} / {dd and dd[1]} / {src and src[1]}")

    mods = [ROOT / "dd-firebase.js"] + (sorted((REPO / "worker").glob("*.js")) if ROOT == REPO else [])
    for f in mods:
        r = subprocess.run(["node", "--check", "--input-type=module"], input=f.read_text(encoding="utf-8"), text=True, capture_output=True)
        ok(f"{f.name} no tiene errores de escritura", r.returncode == 0, r.stderr[-300:])

    if "async function qEnter" in (ROOT / "dd-firebase.js").read_text(encoding="utf-8"):  # buscar carrera (desde la v237)
        q = subprocess.run(["node", "tests/clasificatoria.mjs", str(ROOT / "dd-firebase.js")], cwd=REPO, text=True, capture_output=True)
        for l in q.stdout.splitlines():
            if l[:1] in "✅❌": ok(l[2:], l[0] == "✅")
        ok("Clasificatoria: las pruebas terminaron", q.returncode == 0, q.stderr[-300:])

    if ROOT != REPO:
        return
    copia = REPO / "android/app/src/main/assets/sin-conexion.html"
    if (ROOT / "sin-conexion.html").exists():
        ok("La app de Android lleva la misma pantalla sin conexión", copia.exists() and copia.read_bytes() == (ROOT / "sin-conexion.html").read_bytes())
    try:
        rules = json.loads((REPO / "database.rules.json").read_text(encoding="utf-8"))["rules"]
        ok("Reglas de Realtime Database completas", {"presence", "rooms", "invites", "squads"} <= set(rules), list(rules))
    except Exception as e:
        ok("Reglas de Realtime Database completas", False, e)

    sv = subprocess.run(["node", "tests/servidor.mjs"], cwd=REPO, text=True, capture_output=True)
    print(sv.stdout, end="")
    ok("El banco de Gemas del servidor funciona", sv.returncode == 0, sv.stderr[-300:])

    # Los precios que cobra el servidor deben ser los mismos que enseña el juego
    pj = REPO / "precios.json"
    old = pj.read_text(encoding="utf-8")
    try:
        subprocess.run(["node", "tools/precios.mjs"], cwd=REPO, check=True, capture_output=True)
        a, b = json.loads(old), json.loads(pj.read_text(encoding="utf-8"))
    finally:
        pj.write_text(old, encoding="utf-8")
    dif = [k for k in b if k not in ("v", "suits") and a.get(k) != b[k]]
    ok("precios.json coincide con el juego", not dif, f"cambió {dif}: correr node tools/precios.mjs")
    falta = [k for k in b["suits"] if a["suits"].get(k) != b["suits"][k]]
    if falta:
        print(f"⚠️  Aviso: precios.json no conoce estos trajes: {falta} (correr node tools/precios.mjs)")

    sin = [i for c in b["conj"].values() for i in c["items"] if i not in b["protect"]["items"] or not b["pieces"].get(i)]
    ok("Las piezas de los trajes de la tienda tienen precio y candado", not sin, sin)

    tracked = subprocess.run(["git", "ls-files"], cwd=REPO, text=True, capture_output=True).stdout.split("\n")
    malos = [f for f in tracked if re.search(r"\.(jks|keystore|pem|p12)$|(^|/)\.env", f)]
    clave = "-----BEGIN " + "PRIVATE KEY-----"
    for f in tracked:
        if f.endswith((".js", ".mjs", ".json", ".html", ".md", ".py", ".yml", ".kt", ".kts")) and (REPO / f).exists():
            if clave in (REPO / f).read_text(encoding="utf-8", errors="ignore"):
                malos.append(f)
    ok("No hay llaves secretas en el proyecto", not malos, malos)


# ---------- 2) El juego ----------
PREMIO = [{"t": "coins", "v": 100}]


def mail(i, title, rewards, **k):
    return dict({"id": i, "from": "Equipo Drip Dash", "title": title, "body": "x", "date": "1 ene", "rewards": rewards, "read": True}, **k)


def partida(**k):
    s = {"coins": 5000, "gems": 0, "best": 900, "xp": 0, "games": 0, "wins": 0, "name": "Prueba", "founder": 0, "tester": False, "creator": False,
         "board": 1, "v2": 1, "v3": 1, "v4": 1, "v6": 1, "evMail": 1, "mail": [], "banner": "neon", "music": False,
         "owned": ["s_blanca", "p_jeans", "z_blancos"],
         "look": {"g": "m", "skin": 1, "hair": "corto", "hc": 0, "shirt": "s_blanca", "pants": "p_jeans", "shoes": "z_blancos", "hat": "h_none", "chain": "c_none", "mask": "m_none"}}
    s.update(k)
    return s


LIMPIA = "()=>{const r=DDR.run;r.spawn=1e9;r.objs=[];r.board=0;r.charge=1;r.safe=0;r.lane=0;r.slide=0;}"


def juego():
    from playwright.sync_api import sync_playwright

    class H(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a): pass
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(H, directory=str(ROOT)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    url = f"http://127.0.0.1:{srv.server_port}/index.html"
    three = os.environ.get("DD_THREE")
    propia = 'src="lib/three.min.js"' in (ROOT / "index.html").read_text(encoding="utf-8")  # la librería 3D ya está en el proyecto

    with sync_playwright() as p:
        b = p.chromium.launch(args=["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--host-resolver-rules=MAP prueba.github.io 127.0.0.1"])

        def abrir(sv, gfx="low", sin_lib=False, servidor=False):  # servidor=True: el juego cree que está en github.io
            c = b.new_context(viewport={"width": 405, "height": 877}, is_mobile=True, has_touch=True, locale="es-419")
            c.add_init_script("if(!localStorage.cu_save){localStorage.setItem('cu_save',%s);localStorage.setItem('dd_gfx','%s')}" % (json.dumps(json.dumps(sv)), gfx))
            c.route("**/dd-firebase.js*", lambda r: r.abort())
            c.route("**/fonts.g*/**", lambda r: r.abort())
            if propia and not sin_lib:
                c.route("**/cdn.jsdelivr.net/**", lambda r: r.abort())  # debe funcionar sin la página de afuera
            elif sin_lib:
                c.route("**/lib/three.min.js", lambda r: r.abort())
                c.route("**/cdn.jsdelivr.net/**", lambda r: r.fulfill(path=str(ROOT / "lib/three.min.js"), content_type="text/javascript"))
            elif three:
                c.route("**/three.min.js", lambda r: r.fulfill(path=three, content_type="text/javascript"))
            g = c.new_page()
            g.set_default_timeout(15000)
            g.errs = []
            g.on("pageerror", lambda e: g.errs.append(str(e)[:200]))
            g.on("console", lambda m: g.errs.append(m.text[:200]) if m.type == "warning" and m.text.startswith("3D") else None)
            g.goto(url.replace("127.0.0.1", "prueba.github.io") if servidor else url, wait_until="load")
            g.wait_for_function("window.DDR&&window.DDG")
            time.sleep(1)
            return c, g

        def tap(d, x, y, dx=0, dy=0, dur=.08):
            ev = lambda t, pts: d.send("Input.dispatchTouchEvent", {"type": t, "touchPoints": pts})
            ev("touchStart", [{"x": x, "y": y}]); time.sleep(dur / 2)
            if dx or dy: ev("touchMove", [{"x": x + dx, "y": y + dy}])
            time.sleep(dur / 2); ev("touchEnd", [])

        # --- menú y pantallas
        c, g = abrir(partida())
        ok("El juego abre y muestra el menú", g.is_visible("#menu") and g.evaluate("DDR.state") == "menu")
        ok("Los personajes 3D cargan", g.evaluate("!!DDX.init3D()"))
        for n, bt, sc in [("Tienda", "bShop", "shop"), ("Pase", "bPass", "pass"), ("Ranking", "bRank", "rank"),
                          ("Buzón", "bMail2", "mail"), ("Amigos", "bFind", "find"), ("Perfil", "mChip", "prof")]:
            g.evaluate("i=>{DDR.show('menu');document.getElementById(i).click()}", bt)
            time.sleep(.25)
            ok(f"Abre la pantalla {n}", g.evaluate("s=>!document.getElementById(s).classList.contains('hidden')&&document.getElementById(s).innerText.length>20", sc))
        g.evaluate("()=>{DDR.show('menu');openWard()}"); time.sleep(.4)
        ok("Abre la pantalla Vestidor", g.is_visible("#ward"))
        # Menú limpio (v191): sin barra de temporada, Misiones dentro del Pase y el próximo pase en secreto
        if 'id="psSoon"' in (ROOT / "index.html").read_text(encoding="utf-8"):
            g.evaluate("()=>{DDR.show('menu');DDG.save.daily.m[0].p=DDG.save.daily.m[0].x;DDR.show('menu')}")
            ok("El menú no repite botones y conserva Anuncios", g.evaluate("!['mSeason','bMiss','bProf'].some(i=>document.getElementById(i))") and g.is_visible("#mNews"))
            ok("El Pase avisa con el puntito si hay una misión lista", g.is_visible("#dPass"))
            if os.environ.get("DD_FOTOM"): time.sleep(1); g.screenshot(path=os.environ["DD_FOTOM"] + "menu.png")
            g.click("#bPass"); g.click("#psTabs [data-s='2']"); m = g.evaluate("DDG.save.coins")
            if os.environ.get("DD_FOTOM"): g.screenshot(path=os.environ["DD_FOTOM"] + "mis.png")
            ok("Las Misiones están dentro del Pase", g.locator("#mList .mis").count() == 3 and g.is_visible("#dMiss") and not g.is_visible("#psMain"))
            g.click("#mList button:not([disabled])")
            ok("Reclamar una misión da monedas y quita el puntito", g.evaluate("DDG.save.coins") > m and not g.is_visible("#dMiss"))
            g.click("#psTabs [data-s='1']")
            if os.environ.get("DD_FOTOM"): g.screenshot(path=os.environ["DD_FOTOM"] + "t2.png")
            ok("El próximo pase es secreto", g.is_visible("#psSoon") and not g.is_visible("#psMain") and "Legendaria" not in g.inner_text("#pass"))
            g.click("#psTabs [data-s='0']"); ok("El Pase vuelve a mostrar sus niveles", g.is_visible("#psMain") and g.locator("#psList .prow").count() == 30)
            if os.environ.get("DD_FOTOM"): g.screenshot(path=os.environ["DD_FOTOM"] + "pase.png")
            g.evaluate("()=>{DDR.show('menu');openWard()}"); tx = ""
            for tb in ("suit", "shirt", "pants", "shoes", "hat", "chain", "emote", "trail"):
                g.evaluate("t=>document.querySelector(`#tabs [data-t=${t}]`).click()", tb); g.evaluate("document.querySelector('#wBody [data-vw=get]').click()"); tx += g.inner_text("#wBody")
            g.evaluate("()=>{DDR.show('menu');document.getElementById('mChip').click();document.getElementById('pEditBig').click()}"); tx += g.inner_text("#prof")
            ok("Lo del próximo pase no se ve en el Vestidor ni en el Perfil", not [x for x in ("OG 23", "Bomber", "Baggy", "Retro", "Snapback Leyenda", "Hip Hop", "Spray", "Grafiti", "Boombox", "Micrófono de Oro", "Escenario Legendario") if x.lower() in tx.lower()])
        g.evaluate("()=>{DDR.show('menu');document.getElementById('bMusic').click()}"); time.sleep(.2)
        ok("Abre Ajustes con gráficos y patineta", g.is_visible("#gfxB") and g.is_visible("#abB"))
        for q in ("high", "low", "auto"):
            g.evaluate("q=>document.querySelector(`#gfxB [data-g=${q}]`).click()", q)
        ok("Se puede cambiar la calidad de gráficos", g.evaluate("localStorage.getItem('dd_gfx')") == "auto")
        g.evaluate("document.querySelector('#gfxB [data-g=low]').click()")
        g.click("#muClose")
        ok("Menús sin errores", not g.errs, g.errs); g.errs.clear()

        # --- carrera
        d = c.new_cdp_session(g)
        g.evaluate("()=>startSolo()"); g.evaluate(LIMPIA); time.sleep(.6)
        a = g.evaluate("DDR.run.dist"); time.sleep(.6)
        ok("La carrera avanza", g.evaluate("DDR.run.dist") > a > 0)
        tap(d, 200, 400, dx=70); time.sleep(.15)
        ok("Deslizar cambia de carril", g.evaluate("DDR.run.lane") == 1)
        g.evaluate(LIMPIA); tap(d, 200, 400, dy=-70); time.sleep(.2)
        ok("Deslizar arriba salta", g.evaluate("DDR.run.y") > 0)
        g.wait_for_function("DDR.run.y===0")
        ok("Después del salto cae al piso", g.evaluate("DDR.run.y") == 0)
        g.evaluate(LIMPIA); tap(d, 200, 400, dy=70); time.sleep(.05)
        ok("Deslizar abajo se agacha", g.evaluate("DDR.run.slide") > 0)
        g.evaluate(LIMPIA); time.sleep(.6)
        tap(d, 200, 400); time.sleep(.2); tap(d, 205, 402); time.sleep(.15)
        ok("Doble toque activa la patineta", g.evaluate("DDR.run.board") > 0)
        g.evaluate(LIMPIA); time.sleep(.6); tap(d, 200, 400, dx=-60); tap(d, 200, 400, dx=60); time.sleep(.1)
        ok("Deslizar rápido NO activa la patineta", g.evaluate("DDR.run.board") <= 0)
        g.evaluate(LIMPIA); g.evaluate("()=>{DDR.run.slide=2;DDR.run.objs=[{type:'beam',lane:0,z:3,col:'#f00'}]}"); time.sleep(.6)
        ok("Agachado pasa bajo el andamio", g.evaluate("DDR.state") == "play")
        g.evaluate(LIMPIA); n = g.evaluate("DDR.run.coins"); g.evaluate("()=>{DDR.run.objs=[{type:'coin',lane:0,z:3}]}"); time.sleep(.5)
        ok("Recoge monedas", g.evaluate("DDR.run.coins") == n + 1)
        g.evaluate(LIMPIA); g.evaluate("()=>{DDR.run.board=5;DDR.run.boardMax=5;DDR.run.b2=true;DDR.run.objs=[{type:'car',lane:0,z:3,col:'#ff0000'}]}"); time.sleep(.5)
        ok("La patineta aguanta un choque", g.evaluate("DDR.state") == "play" and g.evaluate("DDR.run.board") <= 0)
        g.evaluate(LIMPIA); g.evaluate("()=>{DDR.run.dist=1234;DDR.run.objs=[{type:'car',lane:0,z:3,col:'#ff0000'}]}"); time.sleep(.6)
        ok("Chocar con un carro termina la carrera", g.evaluate("DDR.state") == "over")
        if 'id="bPause"' in (ROOT / "index.html").read_text(encoding="utf-8"):  # pausa (v193)
            g.evaluate("()=>{DDR.toMenu();startSolo()}"); g.evaluate(LIMPIA); time.sleep(.5); g.evaluate("()=>{DDR.run.dist=1500}"); time.sleep(.1)
            if os.environ.get("DD_FOTOP"): g.screenshot(path=os.environ["DD_FOTOP"] + "a.png")
            if "#hGifts{margin-left:auto}" in (ROOT / "index.html").read_text(encoding="utf-8"):  # v195
                libre = []
                for w in (360, 384, 405, 412):
                    g.set_viewport_size({"width": w, "height": 800}); g.evaluate("()=>{DDR.run.coins=188;DDR.run.gifts=28;DDG.save.best=12000}"); time.sleep(.25)
                    libre.append(g.evaluate("()=>{const q=i=>document.getElementById(i).getBoundingClientRect(),m=innerWidth/2;return [Math.round(m-q('hDist').right),Math.round(q('hGifts').left-m),Math.round(innerWidth-q('hCoins').right)]}"))
                    if os.environ.get("DD_FOTOH"): g.screenshot(path=os.environ["DD_FOTOH"] + f"{w}.png", clip={"x": 0, "y": 0, "width": w, "height": 120})
                ok("En la carrera nada queda debajo de la cámara del centro", all(a >= 12 and b >= 12 and c >= 0 for a, b, c in libre), libre)
                g.evaluate("()=>{DDR.run.coins=0;DDR.run.gifts=0;DDG.save.best=900}"); g.set_viewport_size({"width": 405, "height": 877}); g.evaluate("document.getElementById('recFx').classList.remove('on')"); time.sleep(.2)
            g.click("#bPause"); a = g.evaluate("DDR.run.dist"); g.keyboard.press("ArrowLeft"); time.sleep(.6)
            ok("La pausa detiene la carrera", g.is_visible("#pausa") and a == g.evaluate("DDR.run.dist") and g.evaluate("DDR.run.lane") == 0 and not g.is_visible("#bPause"))
            if os.environ.get("DD_FOTOP"): g.screenshot(path=os.environ["DD_FOTOP"] + "b.png")
            g.click("#paGo"); time.sleep(.5)
            ok("Al continuar espera la cuenta 3, 2, 1", g.is_visible("#count") and a == g.evaluate("DDR.run.dist"))
            time.sleep(2.4); b2 = g.evaluate("DDR.run.dist")
            ok("Después de la cuenta sigue desde donde iba", a < b2 < a + 80 and g.is_visible("#bPause") and g.is_visible("#ability"), (a, b2))
            g.evaluate("()=>{Object.defineProperty(document,'hidden',{value:true,configurable:true});document.dispatchEvent(new Event('visibilitychange'));delete document.hidden}")
            ok("Salir de la app pausa la carrera sola", g.is_visible("#pausa"))
            if "function pauseBack" in (ROOT / "index.html").read_text(encoding="utf-8"):  # v194: el celular cierra el juego en pausa
                g.evaluate("document.getElementById('paGo').click()"); time.sleep(2.6)
                g.evaluate("()=>{const r=DDR.run;r.coins=5;r.objs=[{type:'car',lane:1,z:40,col:'#ff0000'}]}"); g.click("#bPause")
                a = g.evaluate("[DDR.run.dist,DDR.run.coins,DDR.run.objs.length]"); g.reload(); g.wait_for_function("window.DDR&&window.DDG")
                g.evaluate("document.getElementById('ddLogin').classList.add('hide')"); g.wait_for_selector("#pausa", state="visible")
                ok("Si se cierra el juego en pausa, al volver sigue la misma carrera", a == g.evaluate("[DDR.run.dist,DDR.run.coins,DDR.run.objs.length]"), a)
                g.click("#paGo"); time.sleep(2.8); g.evaluate(LIMPIA)
                ok("La carrera recuperada continúa y no se puede repetir", g.evaluate("DDR.run.dist") > a[0] and g.evaluate("DDR.state") == "play" and g.evaluate("localStorage.getItem('dd_run')") is None and g.inner_text("#hDv").replace(",", "").replace(".", "").split()[0] != "0", g.inner_text("#hDv"))
                d = c.new_cdp_session(g); g.click("#bPause")
            m = g.evaluate("DDG.save.coins"); g.evaluate("()=>{DDR.run.coins=7}"); g.click("#paEnd"); time.sleep(.2)
            ok("Terminar desde la pausa lleva al resultado y sin revivir", g.evaluate("DDR.state") == "over" and g.is_visible("#over") and not g.is_visible("#bRevive") and "TERMINADA" in g.inner_text("#oTit"))
            g.evaluate("document.getElementById('recFx').classList.remove('on')"); g.click("#bMenu1")
            ok("Terminar desde la pausa guarda monedas y récord", g.evaluate("DDG.save.coins") >= m + 7 and g.evaluate("DDG.save.best") >= 1500 and not g.is_visible("#bPause"))
        ok("Guarda el récord", g.evaluate("DDG.save.best") >= 1234 and g.evaluate("JSON.parse(localStorage.cu_save).best") >= 1234)
        ok("Carrera sin errores", not g.errs, g.errs); g.errs.clear()

        # --- sala
        g.evaluate("""()=>{DDR.toMenu();const lk=DDX.myLook();DDR.room={online:false,players:[Object.assign(DDR.me(),{me:true})].concat(['A','B','C','D','E'].map(x=>({name:x,look:Object.assign({},lk),xp:0})))};DDR.countdown()}""")
        g.wait_for_function("DDR.state==='play'")
        g.evaluate("()=>{for(const p of DDR.room.players)p.death=1e9}"); g.evaluate(LIMPIA); time.sleep(1)
        ok("En sala no hay pausa", not g.is_visible("#bPause"))
        ok("La sala corre con varios jugadores", g.evaluate("DDR.state") == "play" and g.evaluate("DDR.room.players.length") == 6 and not g.errs, g.errs)
        c.close()

        if propia:
            c, g = abrir(partida(), sin_lib=True)
            ok("Si falla la librería 3D propia, usa la de respaldo", g.evaluate("!!DDX.init3D()"), g.errs)
            c.close()

        # --- pase: nadie pierde su nivel
        for xp, lv in [(0, 1), (4350, 15), (9500, 30)]:
            c, g = abrir(partida(**{"pass": {"season": "T1", "xp": xp, "elite": True, "cf": [], "ce": []}}))
            g.evaluate("document.getElementById('bPass').click()")
            t1 = g.inner_text("#psLv"); g.reload(); g.wait_for_function("window.DDR&&window.DDG"); time.sleep(.5)
            g.evaluate("document.getElementById('bPass').click()")
            ok(f"Pase: una partida vieja de nivel {lv} sigue en nivel {lv}", t1 == g.inner_text("#psLv") == f"Nivel {lv} de 30", t1)
            if lv == 15:
                m = g.evaluate("DDG.save.coins"); g.click("#bPassAll"); time.sleep(.5)
                ok("Pase: Reclamar todo entrega ropa y monedas", g.evaluate("DDG.save.coins") > m and "s_fuego" in g.evaluate("DDG.save.owned") and "s_alma" not in g.evaluate("DDG.save.owned"))
            c.close()

        # --- puesto semanal en el Perfil (con el ranking del servidor)
        if "function pPosPaint" in (ROOT / "index.html").read_text(encoding="utf-8"):  # desde la v149
            c, g = abrir(partida(region="México"), servidor=True)
            g.evaluate("""()=>{const l=[900,800,700].map((s,i)=>({n:'J'+i,s,reg:'México'})).concat([{n:'X',s:5000,reg:'Honduras'}]);
                window.DDLoadRank=()=>new Promise(r=>setTimeout(()=>{window.DDRANK={list:l};r()},800));document.getElementById('bRank').click();DDG.save.week.best=100;DDR.show('menu');document.getElementById('mChip').click()}""")
            a = g.inner_text("#pPos"); time.sleep(1.2)
            ok("Perfil: el puesto espera al ranking y sale bien", (a, g.inner_text("#pPos")) == ("…", "#4"), (a, g.inner_text("#pPos")))
            c.close()

        # --- el botón VOLVER no tapa las pestañas del ranking al bajar (desde la v198)
        c, g = abrir(partida())
        g.evaluate("DDR.show('rank')")
        g.evaluate("document.getElementById('rkList').style.minHeight='1600px'")
        malo = g.evaluate("""()=>{const s=document.getElementById('rank'),v=s.querySelector('.topback'),bar=v.parentElement;
          for(let y=0;y<=260;y+=10){s.scrollTop=y;const b=v.getBoundingClientRect(),f=bar.getBoundingClientRect();
            if(b.top<0||b.bottom>f.bottom||f.left>0||f.right<innerWidth)return y;
            for(const t of document.querySelectorAll('#rkTabs button')){const r=t.getBoundingClientRect();
              if(r.top>=f.bottom){const e=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);if(!t.contains(e))return y;}}}
          return -1}""")
        alto = g.evaluate("(()=>{document.getElementById('rank').scrollTop=0;return document.querySelector('#rank .topback').getBoundingClientRect().top})()")
        ok("Ranking: no queda un hueco de más arriba de VOLVER", alto <= 26, alto)
        ok("Ranking: VOLVER va en su propia barra y no tapa las pestañas", malo == -1, malo)
        c.close()

        # --- podio del ranking (desde la v151)
        if "function podMedal" in (ROOT / "index.html").read_text(encoding="utf-8"):
            c, g = abrir(partida(region="México"), servidor=True)
            g.evaluate("""()=>{const l=[['EzzMxchel',9966,1],['NombreLarguisimo1234567',9024,1],['Youtube',8174],['Alain',4603,1],['Alejandro',4516,1],['Mahoraga',4029,1],['Freddy',3884,1]].map(([n,s,f],i)=>({n,s,f:!!f,v:i===2,u:'10000000'+i,reg:'México'}));
                window.DDLoadRank=()=>{window.DDRANK={w:DDG.save.week.id,list:l};return Promise.resolve()};document.getElementById('bRank').click();document.querySelector('#rkTabs [data-r=glo]').click()}"""); time.sleep(.4)
            n = g.evaluate("[...document.querySelectorAll('#rkList .rkr')].map(e=>[e.classList.contains('top'),!!e.querySelector('.med'),e.scrollWidth<=e.clientWidth+1||e.classList.contains('top1')])")
            ok("Ranking: solo los 3 primeros llevan insignia y nombre de podio", [x[:2] for x in n] == [[True, True]] * 3 + [[False, False]] * 4 and all(x[2] for x in n), n)
            if os.environ.get("DD_FOTO"):
                g.screenshot(path=os.environ["DD_FOTO"])
            g.evaluate("()=>{window.DDRANK.list=[];window.DDLoadRank=()=>Promise.resolve();document.querySelector('#rkTabs [data-r=fri]').click()}")
            ok("Ranking: sin carreras no hay podio", not g.query_selector("#rkList .top"))
            ok("Podio sin errores", not g.errs, g.errs)
            c.close()

        # --- nombre y país (desde la v149)
        if "function askName" in (ROOT / "index.html").read_text(encoding="utf-8"):
            c, g = abrir(partida(gems=150, region="Estados Unidos"))
            def nombre(n):
                g.evaluate("()=>{DDR.show('menu');document.getElementById('mChip').click();document.getElementById('pName').click()}")
                if not g.query_selector("#nmIn"):
                    return False
                g.fill("#nmIn", n); g.click("#shPopOk"); time.sleep(.1); g.click("#shPopOk"); time.sleep(.2)
                return g.evaluate("DDG.save.name")
            ok("Los 2 primeros cambios de nombre son gratis", nombre("Rayo_1") == "Rayo_1" and nombre("Rayo_2") == "Rayo_2" and g.evaluate("DDG.save.gems") == 150)
            ok("El tercer cambio pide comprar la tarjeta", nombre("Rayo_3") is False and "TARJETA" in g.inner_text("#shPopOk"))
            g.click("#shPopOk"); time.sleep(.1); g.click("#shPopOk"); time.sleep(.2)
            ok("La tarjeta cuesta 100 gemas y sirve para cambiar el nombre", g.evaluate("DDG.save.gems") == 50 and nombre("Rayo_3") == "Rayo_3")
            g.evaluate("()=>{DDR.show('menu');document.getElementById('bShop').click()}"); time.sleep(.2)
            ok("La tienda vende la tarjeta de cambio de nombre", "100" in g.inner_text("#shCardB"))
            g.evaluate("()=>{DDR.show('menu');DDAskReg()}"); g.select_option("#rgIn", "Honduras"); g.click("#shPopOk"); time.sleep(.1)
            ok("Pregunta el país una sola vez", g.evaluate("DDG.save.region") == "Honduras" and g.evaluate("DDAskReg()") and not g.is_visible("#shPop"))
            g.evaluate("()=>document.getElementById('bRank').click()"); g.evaluate("()=>{const b=document.querySelector('#rkTabs [data-r=reg]');b.click()}")
            g.select_option("#rkReg", "Chile"); time.sleep(.1)
            ok("Mirar otro país en el ranking no cambia el tuyo", g.evaluate("DDG.save.region") == "Honduras" and "mirando Chile" in g.inner_text("#rkList"))
            g.evaluate("()=>{DDR.show('menu');document.getElementById('mChip').click();document.getElementById('pRgB').click()}")
            g.select_option("#rgIn", "México"); g.click("#shPopOk"); time.sleep(.1); g.evaluate("document.getElementById('pRgB').click()"); time.sleep(.1)
            ok("Después de cambiar de país hay que esperar 30 días", g.evaluate("DDG.save.region") == "México" and "30 días" in g.inner_text("#shPopB"), g.inner_text("#shPopB"))
            g.evaluate("()=>{DDG.save.regAt-=31*864e5}"); g.click("#shPopOk"); g.evaluate("document.getElementById('pRgB').click()"); time.sleep(.1)
            ok("Pasados los 30 días se puede cambiar otra vez", bool(g.query_selector("#rgIn")))
            ok("Nombre y país sin errores", not g.errs, g.errs)
            c.close()

        # --- banner exclusivo de los 12 Tester Beta (desde la v150)
        if "id:'beta12'" in (ROOT / "index.html").read_text(encoding="utf-8"):
            usa = []
            for t in (True, False):
                c, g = abrir(partida(tester=t, banner="beta12"))
                g.evaluate("document.getElementById('mChip').click()"); time.sleep(.2)
                usa.append(g.evaluate("document.getElementById('pBan').style.getPropertyValue('--bn')===DDX.BANS.find(b=>b.id==='beta12').bn"))
                c.close()
            ok("El banner Tester Beta solo lo pueden usar los testers", usa == [True, False], usa)

        # --- trajes de placas (desde la v153)
        if "function epicSuit" in (ROOT / "index.html").read_text(encoding="utf-8"):
            c, g = abrir(partida(creator=True))
            for su in ("artico", "carm") + (("festivo",) if "id:'festivo'" in (ROOT / "index.html").read_text(encoding="utf-8") else ()):
                for sexo in ("m", "f"):
                    r = g.evaluate("""([su,sx])=>{const L=Object.assign(DDX.myLook(),DDX.suitLook(DDX.SUITS.find(s=>s.id===su)),{g:sx});const c=document.createElement('canvas');c.width=160;c.height=220;const x=c.getContext('2d');
                        const R=DDX.init3D();DDX.drawFront(x,80,210,100,L,0,{idle:1});const d=x.getImageData(0,0,160,220).data;let n=0;for(let i=3;i<d.length;i+=4)if(d[i]>200)n++;return [!!DDX.init3D(),n,R&&R.r.info.render.triangles]}""", [su, sexo])
                    ok(f"Traje {su} ({sexo}) se dibuja en 3D", r[0] and r[1] > 2500 and r[2] < 80000, r)
            # --- Beta Tester 09, pantalones lunares y sin nieve en la carrera (desde la v231)
            if "function lunaKit" in (ROOT / "index.html").read_text(encoding="utf-8"):
                POSES = "[{idle:1},{sw:.9},{air:true,fall:.6},{slide:1,sw:0},{board:1,sw:0},{emote:'e_hiphop',t:.3}]"
                DIB = "const c=document.createElement('canvas');c.width=160;c.height=220;const x=c.getContext('2d'),R=DDX.init3D(),o=[];for(const p of " + POSES + "){x.clearRect(0,0,160,220);DDX.drawFront(x,80,210,100,L,0,p);const d=x.getImageData(0,0,160,220).data;let n=0;for(let i=3;i<d.length;i+=4)if(d[i]>200)n++;o.push(n)}return [!!R,Math.min(...o),R&&R.r.info.render.triangles]"
                for sexo in ("m", "f"):
                    r = g.evaluate("sx=>{const S=DDX.SUITS.find(s=>s.id==='tester'),L=Object.assign(DDX.myLook(),DDX.suitLook(S),{g:sx});" + DIB + "}", sexo)
                    ok(f"Traje Beta Tester ({sexo}) se dibuja en todas las poses", r[0] and r[1] > 1300 and r[2] < 80000, r)
                    for col in "nrby":
                        r = g.evaluate("([sx,p])=>{const L=Object.assign(DDX.myLook(),{shirt:'s_blanca',shoes:'z_blancos',hat:'h_none',mask:'m_none',g:sx,pants:p});" + DIB + "}", [sexo, "p_luna" + col])
                        ok(f"Pantalón lunar {col} ({sexo}) se dibuja en todas las poses", r[0] and r[1] > 1000 and r[2] < 80000, r)
                g.evaluate("document.getElementById('bShop').click()"); time.sleep(.5)
                r = g.evaluate("()=>[...document.querySelectorAll('#shPrem .sitem')].slice(0,4).map(d=>[d.querySelector('canvas').dataset.th,d.querySelector('button').textContent.trim()])")
                ok("Los 4 pantalones lunares salen primero en la tienda a 600 gemas", [x[0] for x in r] == ["p_lunan", "p_lunar", "p_lunab", "p_lunay"] and all("600" in x[1] or "TIENES" in x[1] for x in r), r)
                ok("El traje Beta Tester es de evento: no se vende en la tienda", "Beta Tester" not in g.evaluate("document.getElementById('shConj').textContent"))
                if "const LUNSU" in (ROOT / "index.html").read_text(encoding="utf-8"):  # se ponen sobre el Shadow Wrap (desde la v232)
                    for su, sexo in (("mwrap", "m"), ("fwrap", "f")):
                        r = g.evaluate("([su,sx])=>{const L=Object.assign(DDX.myLook(),DDX.suitLook(DDX.SUITS.find(s=>s.id===su)),{g:sx,pants:'p_lunar'});" + DIB + "}", [su, sexo])
                        ok(f"Shadow Wrap ({sexo}) con pantalón lunar se dibuja en todas las poses", r[0] and r[1] > 1300 and r[2] < 80000, r)
                    r = g.evaluate("""()=>{const s=DDG.save,a=JSON.stringify(s.look),ow=s.owned.slice(),o=[],q=x=>document.querySelector(x),S=DDX.SUITS.find(x=>x.id==='mwrap'),pon=id=>{q('#tabs [data-t=pants]').click();q('#wBody button[data-id='+id+']').click()},v=()=>['shirt','pants','shoes','mask'].map(k=>s.look[k]).join();
                        s.owned.push('p_lunar',...S.items);Object.assign(s.look,DDX.suitLook(S),{g:'m'});openWard();pon('p_lunar');o.push(v());openWard();o.push(v());pon('p_jeans');o.push(s.look.shirt+','+s.look.pants);
                        s.look=JSON.parse(a);s.owned=ow;return o}""")
                    ok("El pantalón lunar se combina con el Shadow Wrap y los demás pantalones no", r == ["s_mwrap,p_lunar,z_mwrap,m_mwrap"] * 2 + ["s_blanca,p_jeans"], r)
                if "function solKit" in (ROOT / "index.html").read_text(encoding="utf-8"):  # Chamarras Sol (desde la v242)
                    for sexo, su in (("m", "mwrap"), ("f", "fwrap")):
                        for col in "nbyr":
                            r = g.evaluate("([sx,p])=>{const L=Object.assign(DDX.myLook(),{shirt:p,pants:'p_jeans',shoes:'z_blancos',hat:'h_none',mask:'m_none',g:sx});" + DIB + "}", [sexo, "s_sol" + col])
                            ok(f"Chamarra Sol {col} ({sexo}) se dibuja en todas las poses", r[0] and r[1] > 1000 and r[2] < 80000, r)
                        r = g.evaluate("([su,sx])=>{const L=Object.assign(DDX.myLook(),DDX.suitLook(DDX.SUITS.find(s=>s.id===su)),{g:sx,shirt:'s_solr',pants:'p_lunan'});" + DIB + "}", [su, sexo])
                        ok(f"Shadow Wrap ({sexo}) con Chamarra Sol y pantalón lunar se dibuja en todas las poses", r[0] and r[1] > 1300 and r[2] < 80000, r)
                    r = g.evaluate("""()=>{const s=DDG.save,a=JSON.stringify(s.look),ow=s.owned.slice(),o=[],q=x=>document.querySelector(x),S=DDX.SUITS.find(x=>x.id==='mwrap'),T2=DDX.SUITS.find(x=>x.id==='tester'),pon=(t,id)=>{q('#tabs [data-t='+t+']').click();q('#wBody button[data-id='+id+']').click()},v=()=>['shirt','pants','shoes','mask'].map(k=>s.look[k]).join();
                        s.owned.push('s_solb','p_lunar',...S.items,...T2.items);Object.assign(s.look,DDX.suitLook(S),{g:'m'});openWard();pon('shirt','s_solb');o.push(v());openWard();o.push(v());pon('pants','p_lunar');o.push(v());pon('pants','p_jeans');o.push(v());
                        Object.assign(s.look,DDX.suitLook(T2));openWard();pon('shirt','s_solb');o.push(v());
                        s.look=JSON.parse(a);s.owned=ow;return o}""")
                    ok("La Chamarra Sol se combina con el Shadow Wrap, con los lunares y con ropa normal, pero no con otros trajes", r == ["s_solb,p_mwrap,z_mwrap,m_mwrap"] * 2 + ["s_solb,p_lunar,z_mwrap,m_mwrap", "s_solb,p_jeans,z_blancos,m_none", "s_solb,p_jeans,z_blancos,m_none"], r)
                    g.evaluate("document.getElementById('bShop').click()"); time.sleep(.5)
                    r = g.evaluate("()=>[...document.querySelectorAll('#shPrem .sitem')].slice(4,8).map(d=>d.querySelector('canvas').dataset.th)")
                    ok("Las 4 Chamarras Sol salen en la tienda", sorted(r) == ["s_solb", "s_soln", "s_solr", "s_soly"], r)
                if "const isTb=" in (ROOT / "index.html").read_text(encoding="utf-8"):  # insignia Tester Beta (desde la v242)
                    r = g.evaluate("()=>[DDX.vb({founder:1}),DDX.vb({founder:12}),DDX.vb({founder:13}),DDX.vb({founder:0,tester:true}),DDX.vb({me:1,tester:true})].map(x=>x.includes('vchk tb'))")
                    ok("La insignia Tester Beta sale solo a los Fundadores #001–#012 y no se puede fingir", r == [True, True, False, False, True], r)
                if "&&own?'':it.p===-8" in (ROOT / "index.html").read_text(encoding="utf-8"):  # lo ya comprado no enseña precio (desde la v244)
                    r = g.evaluate("""()=>{const s=DDG.save,ow=s.owned.slice(),t=id=>{openWard();document.querySelector('#tabs [data-t=shirt]').click();for(const b of [...document.querySelectorAll('#wBody [data-vw]')].map(x=>x.dataset.vw)){document.querySelector('#wBody [data-vw='+b+']').click();const c=document.querySelector('#wBody button[data-id='+id+']');if(c)return c.closest('.card').textContent.includes('PREMIUM')}return null};
                        s.owned=ow.filter(x=>x!=='s_solr');const a=t('s_solr');s.owned.push('s_solr');const b=t('s_solr');s.owned=ow;return[a,b]}""")
                    ok("La ropa premium que ya compraste no enseña el precio en el Vestidor", r == [True, False], r)
                if "const soyTb=" in (ROOT / "index.html").read_text(encoding="utf-8"):  # al ocultarla se va también la B del nombre (desde la v243)
                    r = g.evaluate("""()=>{const s=DDG.save,h=s.hideTags,f=s.founder,o=[],b=()=>DDX.vb({me:1,founder:3}).includes('vchk tb'),bot=()=>!!document.querySelector('#pTgl button[data-k=tester]');s.founder=3;s.hideTags=[];o.push(b());openProf();const ed=document.getElementById('pEditB');ed.click();document.querySelector('#pTgl button[data-k=tester]').click();
                        o.push(b(),bot());document.querySelector('#pTgl button[data-k=tester]').click();o.push(b(),DDX.vb({founder:3,hide:['tester']}).includes('vchk tb'),DDX.vb({founder:3,hide:['rank']}).includes('vchk tb'));ed.click();s.hideTags=h;s.founder=f;return o}""")
                    ok("Al ocultar la insignia Tester Beta se quita la B del nombre, y se puede volver a mostrar", r == [True, False, True, True, False, True], r)
                ok("Ya no cae nieve en la carrera", "drawSnow" not in (ROOT / "index.html").read_text(encoding="utf-8"))
            # --- Colección Hip Hop (desde la v182)
            if "function hipSuit" in (ROOT / "index.html").read_text(encoding="utf-8"):
                for su in ("og23", "bboy", "camo", "sdrip"):
                    for sexo in ("m", "f"):
                        r = g.evaluate("""([su,sx])=>{const S=DDX.SUITS.find(s=>s.id===su),L=Object.assign(DDX.myLook(),DDX.suitLook(S),{g:sx}),c=document.createElement('canvas');c.width=160;c.height=220;const x=c.getContext('2d'),R=DDX.init3D(),o=[];
                            for(const p of [{idle:1},{sw:.9},{air:true,fall:.6},{slide:1,sw:0},{board:1,sw:0},{emote:'e_hiphop',t:.3}]){x.clearRect(0,0,160,220);DDX.drawFront(x,80,210,100,L,0,p);const d=x.getImageData(0,0,160,220).data;let n=0;for(let i=3;i<d.length;i+=4)if(d[i]>200)n++;o.push(n)}
                            return [!!DDX.init3D(),Math.min(...o),R&&R.r.info.render.triangles,S.items.every(i=>DDX.byId(i)&&DDX.IDESC[i])]}""", [su, sexo])
                        ok(f"Traje {su} ({sexo}) se dibuja quieto, corriendo, saltando, en barrida, patineta y emote", r[0] and r[1] > 1500 and r[2] < 80000 and r[3], r)
                if "function girlSuit" in (ROOT / "index.html").read_text(encoding="utf-8"):  # --- trajes solo para mujer (desde la v216)
                    for su in ("fog23", "fbgirl", "fcamo", "fsdrip", "fneon", "fdrag", "fray", "funi") + (("muni", "mray", "mstreet", "mwrap", "fwrap") if "id:'mwrap'" in (ROOT / "index.html").read_text(encoding="utf-8") else ()):
                        r = g.evaluate("""su=>{const S=DDX.SUITS.find(s=>s.id===su),L=Object.assign(DDX.myLook(),DDX.suitLook(S)),c=document.createElement('canvas');c.width=160;c.height=220;const x=c.getContext('2d'),R=DDX.init3D(),o=[];
                            for(const p of [{idle:1},{sw:.9},{air:true,fall:.6},{slide:1,sw:0},{board:1,sw:0},{emote:'e_hiphop',t:.3}]){x.clearRect(0,0,160,220);DDX.drawFront(x,80,210,100,L,0,p);const d=x.getImageData(0,0,160,220).data;let n=0;for(let i=3;i<d.length;i+=4)if(d[i]>200)n++;o.push(n)}
                            return [!!DDX.init3D(),Math.min(...o),R&&R.r.info.render.triangles,L.g===(S.mas?'m':'f')&&(S.fem||S.mas)===1&&S.items.every(i=>DDX.byId(i)&&DDX.IDESC[i])]}""", su)
                        ok(f"Traje de un solo género {su} se dibuja en todas las poses", r[0] and r[1] > 1300 and r[2] < 80000 and r[3], r)
                    r = g.evaluate("""()=>{const s=DDG.save,a=JSON.stringify(s.look),S=DDX.SUITS.find(x=>x.id==='fdrag'),o=[],q=x=>document.querySelector(x),b=()=>q('#wBody [data-su="'+DDX.SUITS.indexOf(S)+'"]');s.owned.push(...S.items);
                        const sexo=x=>{q('#tabs [data-t=body]').click();q('#wBody [data-g='+x+']').click();q('#tabs [data-t=suit]').click();};openWard();sexo('m');o.push(b().disabled&&/SOLO PARA MUJER/.test(b().textContent));
                        sexo('f');o.push(!b().disabled);b().click();o.push(s.look.shirt==='s_fdrag');
                        sexo('m');o.push(s.look.g==='m'&&!S.items.some(i=>Object.values(s.look).includes(i))&&S.items.every(i=>s.owned.includes(i)));
                        s.look=JSON.parse(a);s.owned=s.owned.filter(i=>!S.items.includes(i));return o}""")
                    ok("Los trajes de mujer solo se los pone el personaje de mujer y nadie los pierde al cambiar", r == [True] * 4, r)
                    if "id:'mwrap'" in (ROOT / "index.html").read_text(encoding="utf-8"):  # trajes solo para hombre (desde la v218)
                        r = g.evaluate("""()=>{const s=DDG.save,a=JSON.stringify(s.look),S=DDX.SUITS.find(x=>x.id==='mwrap'),o=[],q=x=>document.querySelector(x),b=()=>q('#wBody [data-su="'+DDX.SUITS.indexOf(S)+'"]');s.owned.push(...S.items);
                            const sexo=x=>{q('#tabs [data-t=body]').click();q('#wBody [data-g='+x+']').click();q('#tabs [data-t=suit]').click();};openWard();sexo('f');o.push(b().disabled&&/SOLO PARA HOMBRE/.test(b().textContent));
                            sexo('m');o.push(!b().disabled);b().click();o.push(s.look.shirt==='s_mwrap');sexo('f');o.push(!S.items.some(i=>Object.values(s.look).includes(i))&&S.items.every(i=>s.owned.includes(i)));
                            s.look=JSON.parse(a);s.owned=s.owned.filter(i=>!S.items.includes(i));return o}""")
                        ok("Los trajes de hombre solo se los pone el personaje de hombre y nadie los pierde al cambiar", r == [True] * 4, r)
                ok("El traje del pase entrega todas sus piezas (hombre y mujer)", g.evaluate("()=>{const a=DDG.save.owned.slice();DDX.rwGive(['s','og23']);const r=['s','p','z','m'].every(k=>DDG.save.owned.includes(k+'_og23'))&&DDG.save.owned.length===a.length+(DDX.SUITS.find(s=>s.id==='og23').par?8:4)&&(!DDX.SUITS.find(s=>s.id==='og23').par||DDG.save.owned.includes('s_fog23'));DDG.save.owned=a;return r}"))
                g.evaluate("document.getElementById('bShop').click()"); time.sleep(.5)
                ok("La Colección Hip Hop sale como PRÓXIMAMENTE en la tienda", g.evaluate("(a=>a.length===3&&a.every(d=>/PRÓXIMAMENTE/.test(d.textContent)&&!d.querySelector('[data-cb]')))([...document.querySelectorAll('#shConj>div')].filter(d=>/B-Boy Rojo|Camo Beats|Street Drip/.test(d.textContent)&&!/SOLO MUJER/.test(d.textContent)))"))
                if "fem:1,d:" in (ROOT / "index.html").read_text(encoding="utf-8") and int((ROOT / "version.txt").read_text()) >= 226:
                    v = g.evaluate("""()=>{const c=[...document.querySelectorAll('#shConj>div')],f=c.filter(d=>/SOLO MUJER/.test(d.textContent)),m=c.filter(d=>/SOLO HOMBRE/.test(d.textContent));return [f.length,f.every(d=>d.querySelector('[data-cb]')&&/💎 500/.test(d.textContent)),m.length,m.every(d=>/PRÓXIMAMENTE/.test(d.textContent)&&!d.querySelector('[data-cb]')),/OG 23/.test(document.getElementById('shConj').textContent)]}""")
                    ok("Trajes de mujer a 💎 500 y los de hombre como PRÓXIMAMENTE", v == [7, True, 3, True, False], v)
            g.evaluate("()=>{openWard();document.getElementById('bLab').click();document.querySelector('#labTabs [data-t=suit]').click();document.querySelector('#labItems [data-u=\"1\"]').click()}")
            g.evaluate("document.getElementById('bLabRun').click()"); g.evaluate(LIMPIA); time.sleep(.8)
            ok("El Creador corre con el traje sin que cambie su ropa", g.evaluate("DDR.state==='play'&&DDR.run.look.shirt==='s_carm'&&DDG.save.look.shirt==='s_blanca'&&!DDG.save.owned.includes('s_carm')"))
            if os.environ.get("DD_FOTO2"):
                g.screenshot(path=os.environ["DD_FOTO2"])
            ok("Trajes de placas sin errores", not g.errs, g.errs)
            c.close()

        # --- carrera con meta de 2,000 m en sala (desde la v235)
        if "function metaStep" in (ROOT / "index.html").read_text(encoding="utf-8"):
            c, g = abrir(partida())
            META = """sd=>{window.env=[];window.DDRoom={myDeath:(d,f)=>env.push([d,f])};const lk=DDX.myLook();DDR.room={online:true,meta:true,seed:sd,host:'x',myUid:'y',players:['Yo','Ana','Beto'].map((n,i)=>Object.assign({name:n,xp:0,fuid:'f'+i,pid:'',look:Object.assign({},lk),dist:0},i?{}:{me:true}))};DDR.countdown()}"""
            g.evaluate(META, "m2-a:1"); g.wait_for_function("DDR.state==='play'")
            ok("Meta: sale el puesto y la barra de avance", g.is_visible("#mBox") and g.evaluate("DDR.run.meta") == 2000)
            g.evaluate("()=>{DDR.run.safe=0;DDR.run.y=0;DDR.run.objs.push({type:'car',lane:DDR.run.lane,z:.3,col:'#f00'})}"); time.sleep(.4)
            v = g.evaluate("[DDR.state,DDR.run.stun>0,DDR.run.mul]")
            ok("Meta: chocar frena pero no saca de la carrera", v[0] == "play" and v[1] and v[2] < .8, v)
            pad = "t=>{const r=DDR.run;r.objs=[];r.stun=0;r.safe=0;r.y=0;r.board=0;r.objs.push({type:t,lane:r.lane,z:.3})}"
            g.evaluate(pad, "boost"); time.sleep(.8); v = g.evaluate("[DDR.run.mul,DDR.run.boost]")
            ok("Meta: las flechas aceleran", v[0] > 1.05 and v[1] > 0, v)
            g.evaluate(pad, "slow"); time.sleep(.8); v = g.evaluate("[DDR.run.mul,DDR.run.slow]")
            ok("Meta: los charcos frenan", v[0] < .9 and v[1] > 0, v)
            n = g.evaluate("[DDG.save.best,DDG.save.week&&DDG.save.week.best,DDG.save.xp,DDG.save.wins]")
            g.evaluate("()=>{const p=DDR.room.players;DDR.live(p[1],{d:2000,dead:true,f:1000});DDR.live(p[2],{d:900,l:.5,y:0});DDR.run.dist=1999.5;DDR.run.stun=0}")
            g.wait_for_function("DDR.state==='rover'")
            v = g.evaluate("[document.getElementById('rTitle').textContent,env,[...document.querySelectorAll('#rList .n')].map(e=>e.textContent.trim())]")
            ok("Meta: el orden es por llegada", "2.º" in v[0] and v[2][:3] == ["Ana", "Yo", "Beto"] and v[1][0][0] == 2000 and v[1][0][1] > 1000, v)
            ok("Meta: no cambia récord, ranking ni nivel", g.evaluate("[DDG.save.best,DDG.save.week&&DDG.save.week.best,DDG.save.xp,DDG.save.wins]") == n)
            g.evaluate(META, "m2-b:2"); g.wait_for_function("DDR.state==='play'")
            g.evaluate("()=>{DDR.live(DDR.room.players[1],{d:2000,dead:true,f:1});DDR.run.t0-=61000}"); g.wait_for_function("DDR.state==='rover'")
            ok("Meta: a los 60 s del primero termina la carrera", g.evaluate("env[0][1]") == 0)
            if "function renderLFr" in (ROOT / "index.html").read_text(encoding="utf-8"):  # desde la v236
                g.evaluate("""()=>{window.inv=[];DDRoom.invite=async u=>{inv.push(u);return true};DDRoom.leave=()=>{};DDG.save.fr={list:['1','2','3','4']};window.DDP=Object.assign(window.DDP||{},{'1':{name:'Lia'},'2':{name:'Max'},'3':{name:'Off'},'4':{name:'Dentro'}});window.DDPR={'1':'on','2':'race','3':'off','4':'on'};DDR.room.players[1].pid='4';DDR.show('lobby');DDR.renderSlots()}""")
                v = g.evaluate("[...document.querySelectorAll('#lFrL div')].map(e=>[e.querySelector('span').firstChild.textContent,e.querySelector('button').disabled])")
                ok("Sala: salen solo los amigos activos que no están dentro", v == [["Lia", False], ["Max", True]], v)
                g.click("#lFrL button:not([disabled])"); time.sleep(.3)
                ok("Sala: se invita al amigo sin salir", g.evaluate("inv") == ["1"] and "ENVIADA" in g.inner_text("#lFrL"), g.inner_text("#lFrL"))
            if "function qPaint" in (ROOT / "index.html").read_text(encoding="utf-8"):
                g.evaluate("()=>{const r=DDR.room;r.q=true;r.left=23;DDR.show('lobby');DDR.renderSlots()}")
                ok("Clasificatoria: la sala de espera no pide código y muestra la cuenta", "23 s" in g.inner_text("#lQT") and not any(g.is_visible(x) for x in ("#lCode", "#lMode", "#lJoin", "#bStartRoom")), g.inner_text("#lQT"))
                g.evaluate("()=>{window.tg=[];DDRoom.setTag=k=>tg.push(k);DDG.save.founder=9;DDG.save.tester=true;DDR.renderSlots()}")
                a = g.inner_text("#slots .slot.me"); g.click("#slots .slot.me"); g.click("#rtL button[data-k=tester]"); time.sleep(.2)
                ok("Sala: cada quien elige su insignia (Tester Beta)", "TESTER" not in a and "TESTER BETA" in g.inner_text("#slots .slot.me") and g.evaluate("tg") == ["tester"] and g.evaluate("DDG.save.roomTag") == "tester", [a, g.inner_text("#slots .slot.me")])
                g.evaluate("()=>{const L=DDR.room.players.filter(p=>!p.me);L[0].ban='sakura';L[1].ban='noexiste';DDR.renderSlots()}")
                v = g.evaluate("[...document.querySelectorAll('#slots .slot:not(.me):not(.empty)')].slice(0,2).map(e=>e.style.background.length>60)")
                ok("Sala: se ve el banner de los demás", v == [True, False], v)
                g.evaluate("()=>{const p=DDR.room.players.find(p=>!p.me);p.tester=false;p.founder=0;p.tg='tester';DDR.renderSlots()}")
                ok("Sala: nadie muestra una insignia que no tiene", "TESTER" not in g.inner_text("#slots .slot:not(.me):not(.empty)"))
                g.evaluate("()=>{DDR.room.find='lento';DDR.renderSlots()}")
                ok("Clasificatoria: con internet malo lo dice y sale REINTENTAR", "SIN RESPUESTA" in g.inner_text("#lQT") and "REINTENTAR" in g.inner_text("#bStartRoom") and g.is_visible("#bLeave"))
                g.evaluate("()=>{DDR.room.find='';DDR.room.q=false;DDR.renderSlots()}")
                ok("La sala con amigos conserva su código", g.is_visible("#lCode") and g.is_visible("#bStartRoom") and not g.is_visible("#lQ"))
            ok("Meta sin errores", not g.errs, g.errs)
            g.evaluate("()=>{DDR.room.meta=false;DDR.room.seed='x:3';DDR.countdown()}"); g.wait_for_function("DDR.state==='play'")
            ok("La sala normal sigue sin meta", not g.is_visible("#mBox") and g.evaluate("DDR.run.meta") == 0)
            c.close()

        # --- ver a los demás después de perder (desde la v154)
        if "function specUpd" in (ROOT / "index.html").read_text(encoding="utf-8"):
            c, g = abrir(partida())
            g.evaluate("""()=>{const lk=DDX.myLook();DDR.room={online:true,seed:'abc:1',host:'x',myUid:'y',players:['Yo','Ana','Beto'].map((n,i)=>Object.assign({name:n,xp:0,fuid:'f'+i,pid:'',look:Object.assign({},lk),dist:0},i?{}:{me:true}))};DDR.countdown();
                window.T0=0;window.fin={};setInterval(()=>{if(DDR.state==='count')return;T0=T0||performance.now();const t=(performance.now()-T0)/1000,d=(15*t+.16*t*t)*.5;[1,2].forEach(i=>{if(!fin[i])DDR.live(DDR.room.players[i],{d:d+i,l:i===1?-1.5:1.5,y:0})})},200)}""")
            g.wait_for_function("DDR.state==='play'"); g.evaluate("DDR.run.safe=2"); time.sleep(1.5)
            g.evaluate("()=>{DDR.run.safe=0;DDR.run.y=0;DDR.run.objs.push({type:'car',lane:DDR.run.lane,z:.3,col:'#f00'})}"); g.wait_for_function("DDR.state==='rover'")
            n = g.evaluate("[DDG.save.games,DDG.save.coins,DDG.save.best]")
            ok("Sala: al perder sale el botón para ver a los demás", g.is_visible("#bSpec"))
            g.evaluate("document.getElementById('recFx').classList.remove('on')"); g.click("#bSpec"); time.sleep(2.5)
            v = g.evaluate("[DDR.state,DDR.spec.name,DDR.run.lane,Math.abs(DDR.run.dist-DDR.spec.td)]")
            ok("Sala: sigue al rival en su carril y a su paso", v[0] == "spec" and abs(v[2]) == 1.5 and v[3] < 15, v)
            g.click("#spB"); time.sleep(.2)
            ok("Sala: se puede cambiar de jugador", g.evaluate("DDR.spec.name") != v[1])
            i = g.evaluate("DDR.room.players.indexOf(DDR.spec)")
            g.evaluate("i=>{fin[i]=1;const p=DDR.room.players[i];DDR.live(p,{d:p.td,dead:true})}", i); g.wait_for_function("DDR.spec&&DDR.spec.name===%s" % json.dumps(v[1]), timeout=9000)
            g.evaluate("i=>{fin[i]=1;const p=DDR.room.players[i];DDR.live(p,{d:p.td,dead:true})}", 3 - i); g.wait_for_function("DDR.state==='rover'", timeout=9000)
            ok("Sala: cuando caen todos vuelve a los resultados", g.is_visible("#rover") and not g.is_visible("#bSpec") and not g.is_visible("#specBar"))
            ok("Sala: mirar no da monedas ni cambia el récord", g.evaluate("[DDG.save.games,DDG.save.coins,DDG.save.best]") == n)
            ok("Ver a los demás sin errores", not g.errs, g.errs)
            c.close()

        # La fecha de la cuenta nunca va en el perfil público, que el jugador sí puede escribir
        ok("La fecha de la cuenta sale solo del servidor", "since: accSince" not in (ROOT / "dd-firebase.js").read_text(encoding="utf-8"))
        # --- carros en 3D, ranking anual y fecha de la cuenta (desde la v155)
        if "function car3" in (ROOT / "index.html").read_text(encoding="utf-8"):
            c, g = abrir(partida(yr={"y": 2027, "m": 12345}), servidor=True)
            g.evaluate("()=>{startSolo();const r=DDR.run;r.spawn=1e9;r.safe=99;r.objs=[-1,0,1].flatMap(l=>[4,12,25].map((z,i)=>({type:'car',lane:l,z:z+l,col:['#c0392b','#2e86de','#f5f6fa'][i]})))}"); time.sleep(2.5)
            ok("Los carros en 3D se dibujan y se quitan al pasar", not g.errs and g.evaluate("DDR.run.objs.length") < 9, g.errs)
            g.evaluate("""()=>{DDR.toMenu();window.DDLoadYear=y=>{window.DDYR={y,list:[['EzzMxchel',98210],['Alain',45030],['NombreLargo123',3200]].map(([n,s],i)=>({n,s,u:'1'+i}))};return Promise.resolve()};
                window.DDSince=()=>Date.UTC(2026,11,20,20);document.getElementById('bRank').click();document.querySelector('#rkTabs [data-r=yr]').click()}"""); time.sleep(.3)
            v = g.inner_text("#rkList")
            ok("Ranking anual: muestra el total y el puesto", "12" in v and "#3" in v and g.evaluate("document.querySelectorAll('#rkList .rkr').length") == 4 and "ANUAL" in g.inner_text("#rkTit"), v)
            if os.environ.get("DD_FOTO3"): g.screenshot(path=os.environ["DD_FOTO3"])
            g.evaluate("document.querySelector('#rkTabs [data-r=glo]').click()")
            ok("Al volver a Global sale el ranking semanal", "SEMANAL" in g.inner_text("#rkTit") and g.is_visible("#rank .prize"))
            g.evaluate("()=>{DDR.show('menu');document.getElementById('mChip').click()}"); time.sleep(.2)
            ok("El Perfil muestra desde cuándo juega", "Cuenta creada el 20 de diciembre de 2026" in g.inner_text("#pSince"), g.inner_text("#pSince"))
            if os.environ.get("DD_FOTO3"): g.screenshot(path=os.environ["DD_FOTO3"].replace(".png", "b.png"))
            ok("Ranking anual y fecha sin errores", not g.errs, g.errs)
            c.close()

        # --- ropa premium del principio con monedas, sin destacado ni caja (desde la v246)
        if "const oroT=" in (ROOT / "index.html").read_text(encoding="utf-8"):
            c, g = abrir(partida(coins=2500, gems=1000))
            g.evaluate("document.getElementById('bShop').click()"); time.sleep(.6)
            t = g.inner_text("#shop").upper()
            ok("La Tienda ya no tiene destacado del día ni caja de estilo", "DESTACADO" not in t and "CAJA" not in t and g.locator("#shDaily .sitem").count() == 6, t[:200])
            if os.environ.get("DD_FOTOO"): g.screenshot(path=os.environ["DD_FOTOO"] + "hoy.png")
            g.click("#shNav [data-sc=prem]"); time.sleep(.5)
            r = g.evaluate("()=>[...document.querySelectorAll('#shPrem .sitem')].filter(d=>d.querySelector('[data-o]')).map(d=>[d.querySelector('canvas').dataset.th,+d.querySelector('[data-o]').textContent.replace(/\\D/g,'')])")
            ok("Solo la ropa premium del principio se vende con monedas, de 1,000 en adelante", sorted(x[0] for x in r) == sorted("s_rubi s_zafiro s_noche p_rubi p_zafiro z_rubi z_zafiro h_rubi h_zafiro".split()) and min(x[1] for x in r) == 1000, r)
            B = "()=>document.querySelector('#shPrem canvas[data-th=s_rubi]').parentNode"
            g.evaluate("(" + B + ")().scrollIntoView({block:'center'})"); time.sleep(1.5)
            if os.environ.get("DD_FOTOO"): g.screenshot(path=os.environ["DD_FOTOO"] + "prem.png")
            g.evaluate("(" + B + ")().querySelector('[data-o]').click()"); g.click("#shPopOk"); time.sleep(.3)
            ok("Comprar con monedas cobra monedas y no gemas", g.evaluate("[DDG.save.coins,DDG.save.gems,DDG.save.owned.includes('s_rubi')]") == [500, 1000, True] and not g.evaluate("(" + B + ")().querySelector('[data-o]')"))
            g.evaluate("document.querySelector('#shPrem canvas[data-th=s_noche]').click()"); time.sleep(.4)
            if os.environ.get("DD_FOTOO"): g.screenshot(path=os.environ["DD_FOTOO"] + "ficha.png")
            g.click("#rPopOro"); g.click("#shPopOk"); time.sleep(.2)
            ok("Sin monedas suficientes no se compra", "2500" in g.inner_text("#shPopB") and g.evaluate("[DDG.save.coins,DDG.save.owned.includes('s_noche')]") == [500, False], g.inner_text("#shPopB")); g.click("#shPopOk")
            g.evaluate("document.querySelector('#shPrem canvas[data-th=s_noche]').click()"); g.click("#rPopBuy"); g.click("#shPopOk"); time.sleep(.3)
            ok("La misma ropa se sigue comprando con gemas", g.evaluate("[DDG.save.coins,DDG.save.gems,DDG.save.owned.includes('s_noche')]") == [500, 740, True])
            g.evaluate("DDG.save.coins=1300"); g.evaluate("openWard()"); g.click("#tabs [data-t=pants]"); g.click("#wBody [data-vw=get]")
            g.evaluate("document.querySelector('#wBody [data-id=p_rubi]').closest('.card').querySelector('canvas').click()"); time.sleep(.3)
            if os.environ.get("DD_FOTOO"): g.screenshot(path=os.environ["DD_FOTOO"] + "ward.png")
            g.click("#wPopAct"); g.click("#rPopOro"); g.click("#shPopOk"); time.sleep(.4)
            ok("Desde el Vestidor también se compra con monedas", g.evaluate("[DDG.save.coins,DDG.save.owned.includes('p_rubi')]") == [0, True] and not g.errs, g.errs)
            c.close()
        # --- la Tienda no se congela: miniaturas de una en una (desde la v159)
        if "function thumbTick" in (ROOT / "index.html").read_text(encoding="utf-8"):
            c, g = abrir(partida())
            ms = g.evaluate("()=>{const t=performance.now();document.getElementById('bShop').click();return performance.now()-t}")
            ok("La Tienda abre sin congelarse", ms < 900, ms)
            VACIAS = """s=>[...document.querySelectorAll(s+' canvas[data-th]')].filter(c=>c.offsetParent&&c.getBoundingClientRect().top<innerHeight).filter(c=>{const d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;for(let i=3;i<d.length;i+=4)if(d[i]>99)return false;return true}).length"""
            def vacias(donde):  # espera a que terminen: cuánto tardan depende de la computadora de la prueba
                t = time.time(); time.sleep(.5)
                while (n := g.evaluate(VACIAS, donde)) and time.time() - t < 15: time.sleep(.2)
                return n
            r = []
            for sc in ("hoy", "prem", "paq", "traje"):
                g.evaluate("k=>document.querySelector(`#shNav [data-sc=${k}]`).click()", sc); r.append(vacias("#shop"))
                if os.environ.get("DD_FOTO4"): g.screenshot(path=os.environ["DD_FOTO4"] + sc + ".png")
            g.evaluate("()=>{DDR.show('menu');document.getElementById('bPass').click()}"); r.append(vacias("#pass"))
            g.evaluate("()=>{DDR.show('menu');openWard()}"); time.sleep(3); g.evaluate("document.getElementById('ward').scrollTop=600"); r.append(vacias("#ward"))
            if os.environ.get("DD_FOTO4"): g.screenshot(path=os.environ["DD_FOTO4"] + "ward.png")
            ok("Todas las prendas a la vista se dibujan", r == [0] * 6, r)
            ok("Tienda rápida sin errores", not g.errs, g.errs)
            c.close()

        # --- en celulares lentos también se choca (desde la v160)
        if "function updateSteps" in (ROOT / "index.html").read_text(encoding="utf-8"):
            c, g = abrir(partida())
            g.evaluate("()=>{window.requestAnimationFrame=f=>setTimeout(()=>f(performance.now()),55)}"); time.sleep(.3)
            n = 0
            for i in range(15):
                g.evaluate("i=>{startSolo();const r=DDR.run;r.t=70;r.spawn=1e9;r.objs=[{type:['beam','barrier','car'][i%3],lane:0,z:9+i*.13,col:'#c0392b'}]}", i); time.sleep(.75)
                n += g.evaluate("DDR.state") == "over"; g.evaluate("DDR.toMenu()")
            ok("A 18 cuadros por segundo no se atraviesan los obstáculos", n == 15, n)
            g.evaluate("()=>{startSolo();const r=DDR.run;r.t=70;r.spawn=1e9;r.objs=[...Array(10)].map((_,i)=>({type:'coin',lane:0,z:8+i*2.2}))}"); time.sleep(1.6)
            ok("A 18 cuadros por segundo recoge todas las monedas", g.evaluate("DDR.run.coins") == 10, g.evaluate("DDR.run.coins"))
            ok("Celular lento sin errores", not g.errs, g.errs)
            c.close()

        # --- no se atraviesan los carros por el costado (desde la v161)
        if "const sideCar" in (ROOT / "index.html").read_text(encoding="utf-8"):
            c, g = abrir(partida())
            r = []
            for vel in (1, 70):
                for ini, veces in ((0, 1), (1, 2)):            # desde el centro, y dos deslizadas seguidas desde el otro carril
                    r += g.evaluate("""async([t,ini,n])=>{const out=[];for(let z=5.4;z>-2.4;z-=.35){const x=await new Promise(ok=>{startSolo();const r=DDR.run;r.t=t;r.spawn=1e9;r.objs=[];r.lane=ini;r.x=ini*1.6;requestAnimationFrame(()=>{const o={type:'car',lane:-1,z,col:'#8e44ad'};r.objs=[o];
                        for(let i=0;i<n;i++)dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowLeft'}));let mal=0;const f=()=>{if(DDR.state==='play'&&o.z<-.3&&o.z>-2.2&&r.x<-.6)mal=1;performance.now()-t0<600?requestAnimationFrame(f):ok([+z.toFixed(2),mal,DDR.state==='over'||r.lane===-1])},t0=performance.now();f()})});out.push(x);DDR.toMenu()}return out}""", [vel, ini, veces])
            ok("Al cambiar de carril nunca se atraviesa un carro", not any(x[1] for x in r), [x for x in r if x[1]])
            ok("El cambio de carril siempre termina (o choca)", all(x[2] for x in r), [x for x in r if not x[2]])
            lado = lambda t, z, pat=0: g.evaluate("""([t,z,pat])=>new Promise(ok=>{DDR.toMenu();startSolo();const r=DDR.run;r.t=t;r.spawn=1e9;r.b2=true;r.board=pat;r.boardMax=5;r.objs=[];requestAnimationFrame(()=>{r.objs=[{type:'car',lane:-1,z,col:'#8e44ad'}];
                dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowLeft'}));setTimeout(()=>ok([DDR.state,r.lane,r.board>0]),500)})})""", [t, z, pat])
            if "function crash(" in (ROOT / "index.html").read_text(encoding="utf-8"):  # desde la v163
                r = [lado(1, 0)[0], lado(1, -.6)[0], lado(70, .4)[0], lado(1, -1.8)[:2], lado(70, -1.6)[:2], lado(1, -.4, 5)]
                ok("A la par de un carro se pierde; por la trompa no", r[:5] == ["over"] * 3 + [["play", -1]] * 2, r)
                ok("Golpe de lado con patineta: solo se rompe la patineta", r[5][0] == "play" and not r[5][2], r[5])
            ok("Carros de costado sin errores", not g.errs, g.errs)
            c.close()

        # --- eventos de misiones: Guardia Ártico y Dragón Carmesí (desde la v164)
        if "const MEV=" in (ROOT / "index.html").read_text(encoding="utf-8"):
            FECHA = "(()=>{const D=Date,T0=D.now(),F=new D(%s).getTime();window.Date=class extends D{constructor(...a){a.length?super(...a):super(F+D.now()-T0)}static now(){return F+D.now()-T0}}})()"
            corre = """n=>{for(let i=0;i<n;i++){startSolo();DDR.run.dist=2600;DDR.run.coins=90;bank();DDR.toMenu()}}"""
            vis = []
            for f in ("2026,11,22,12", "2026,11,23,1", "2026,11,27,23", "2026,11,28,1", "2027,0,2,23", "2027,0,3,1"):
                c, g = abrir(partida()); g.evaluate(FECHA % f); g.evaluate("DDR.show('menu')")
                vis.append(g.inner_text("#mMEVn") if g.is_visible("#mMEV") else ""); c.close()
            ok("Los eventos salen solo en sus fechas", ["ÁRTICO" in x for x in vis] == [False, True, True, False, False, False] and ["CARMESÍ" in x for x in vis] == [False, False, False, True, True, False], vis)
            c, g = abrir(partida())
            g.evaluate("window.D0=Date"); g.evaluate(FECHA % "2026,11,20,12"); g.evaluate(corre, 1); g.evaluate("window.Date=D0")  # antes del evento, con fecha fija: con la real fallaba al empezar el evento
            g.evaluate(FECHA % "2026,11,24,12"); g.evaluate(corre, 4); g.evaluate("window.Date=D0"); g.evaluate(FECHA % "2026,11,25,12"); g.evaluate(corre, 2)
            g.evaluate("()=>{DDR.show('menu');document.getElementById('mMEV').click()}")
            r = [g.evaluate("DDG.save.mev.artico.runs"), g.evaluate("DDG.save.mev.artico.days.length"), g.evaluate("[...document.querySelectorAll('#mevMis button[data-mv]')].filter(b=>!b.disabled).length"), g.is_enabled("#mevGo"), "s_artico" in g.evaluate("DDG.save.owned")]
            ok("Las misiones cuentan solo durante el evento y el traje sigue cerrado", r == [6, 2, 3, False, False], r)
            g.evaluate("window.Date=D0"); g.evaluate(FECHA % "2026,11,27,12"); g.evaluate(corre, 1); g.evaluate("()=>{DDR.show('menu');document.getElementById('mMEV').click()}")
            time.sleep(.8); g.evaluate("for(const m of document.querySelectorAll('.modal'))m.classList.add('hidden')")
            for _ in range(4): g.click("#mevMis button[data-mv]:not([disabled])")
            if os.environ.get("DD_FOTO5"): g.screenshot(path=os.environ["DD_FOTO5"])
            g.click("#mevGo"); n = g.evaluate("DDG.save.owned.filter(i=>/_artico$/.test(i)).length"); g.click("#mevGo")
            ok("Con los 4 fragmentos se gana y se pone el traje completo", n == 4 and g.evaluate("DDG.save.look.shirt+DDG.save.look.mask") == "s_articom_artico", n)
            g.evaluate("()=>{DDR.show('menu');openWard();document.querySelector('[data-t=suit],[data-k=suit]')?.click()}")
            a = g.evaluate("[DDG.save.mev.artico.ok,DDG.save.mev.artico.cl.length,DDG.save.owned.filter(i=>/_artico$/.test(i)).length]"); g.reload(); g.wait_for_function("window.DDR&&window.DDG"); time.sleep(.5)
            ok("El traje ganado se conserva al cerrar el juego", a == [1, 4, 4] == g.evaluate("[DDG.save.mev.artico.ok,DDG.save.mev.artico.cl.length,DDG.save.owned.filter(i=>/_artico$/.test(i)).length]"), a)
            ok("Evento de misiones sin errores", not g.errs, g.errs)
            c.close()

            if "k:'dia'" in (ROOT / "index.html").read_text(encoding="utf-8"):  # evento Beta Tester: 8,000 m al día por 5 días (desde la v233)
                c, g = abrir(partida()); g.evaluate("window.D0=Date"); est = []
                V = "[1,2,3,4,5].map((n,i)=>{const b=document.querySelectorAll('#mevMis .mis')[i];return b.querySelector('small').textContent.split('/')[0].replace(/\\D/g,'')|0})"
                for dia, n in (("2026,11,28,12", 4), ("2026,11,30,12", 3), ("2026,11,31,12", 4), ("2027,0,1,12", 4), ("2027,0,2,12", 5), ("2027,0,3,12", 4)):
                    g.evaluate("window.Date=D0"); g.evaluate(FECHA % dia); g.evaluate(corre, n)
                    if dia > "2026,11,28,12":
                        g.evaluate("()=>{DDR.show('menu');[...document.querySelectorAll('#mevRow button')].find(b=>/BETA TESTER/.test(b.textContent)).click()}"); est.append(g.evaluate(V))
                    if dia == "2026,11,31,12":
                        vis3 = g.evaluate("()=>{DDR.show('menu');return [...document.querySelectorAll('#mevRow button:not(.hidden)')].length}")
                ok("Evento Beta Tester: los metros se cuentan por día y lo de antes no vale", est == [[7800, 0, 0, 0, 0], [8000, 0, 0, 0, 0], [8000, 8000, 0, 0, 0], [8000, 8000, 8000, 0, 0], [8000, 8000, 8000, 8000, 0]], est)
                ok("Los 3 eventos a la vez salen en el menú", vis3 == 3, vis3)
                ok("Con 4 días no se gana el traje Beta Tester", not g.is_enabled("#mevGo") and "s_tester" not in g.evaluate("DDG.save.owned"))
                g.evaluate("()=>{const d=DDG.save.mev.tester.dd;d['2026-12-30']=8100;DDR.show('menu');[...document.querySelectorAll('#mevRow button')].find(b=>/BETA TESTER/.test(b.textContent)).click();for(let i=0;i<5;i++)document.querySelector('#mevMis button[data-mv]:not([disabled])').click();document.getElementById('mevGo').click();document.getElementById('mevGo').click()}")
                r = g.evaluate("[DDG.save.owned.filter(i=>/^[spzm]_tester$/.test(i)).length,DDG.save.look.shirt+DDG.save.look.mask,DDG.save.mev.tester.ok]")
                ok("Con 5 días de 8,000 m se gana y se pone el traje Beta Tester", r == [4, "s_testerm_tester", 1] and not g.errs, [r, g.errs])
                c.close()

            if "id:'sombra'" in (ROOT / "index.html").read_text(encoding="utf-8"):  # evento Shadow Wrap: solo cuentan las carreras con amigos (desde la v224)
                c, g = abrir(partida()); g.evaluate("window.D0=Date"); g.evaluate(FECHA % "2027,0,3,12"); g.evaluate(corre, 2)
                solo = g.evaluate("[DDG.save.mev.sombra.runs,DDG.save.mev.sombra.arun,DDG.save.mev.sombra.adist]")
                g.evaluate("""()=>{for(let i=0;i<5;i++){const lk=DDX.myLook();DDR.room={online:true,seed:'abc:'+i,host:'x',myUid:'y',players:['Yo','Ana'].map((n,j)=>Object.assign({name:n,xp:0,fuid:'f'+j,pid:'',look:Object.assign({},lk),dist:0},j?{}:{me:true}))};DDR.countdown();DDR.run.dist=2100;DDR.run.coins=70;bank();DDR.toMenu()}DDR.show('menu')}"""); time.sleep(.3)
                con = g.evaluate("[DDG.save.mev.sombra.arun,DDG.save.mev.sombra.adist,DDG.save.mev.sombra.acoin,DDG.save.mev.sombra.abest]")
                ok("Evento Shadow Wrap: correr solo no cuenta y con amigos sí", solo == [2, 0, 0] and con == [5, 10500, 350, 2100], [solo, con])
                g.evaluate("()=>{for(const m of document.querySelectorAll('.modal'))m.classList.add('hidden');document.getElementById('mMEV').click();for(let i=0;i<4;i++)document.querySelector('#mevMis button[data-mv]:not([disabled])').click();document.getElementById('mevGo').click()}")
                r = g.evaluate("[['mwrap','fwrap'].every(k=>['s','p','z','m'].every(a=>DDG.save.owned.includes(a+'_'+k))),(document.getElementById('mevGo').click(),DDG.save.look.shirt),DDG.save.look.g]")
                ok("Evento Shadow Wrap: en un solo día se gana la versión de hombre y la de mujer", r[0] and r[1] == {"m": "s_mwrap", "f": "s_fwrap"}[r[2]], r)
                g.evaluate("document.getElementById('bShop').click()"); time.sleep(.4)
                ok("Shadow Wrap no se vende en la tienda", "Shadow Wrap" not in g.evaluate("document.getElementById('shConj').textContent") and not g.errs, g.errs)
                c.close()

        # --- regalos del Creador a los moderadores (desde la v227)
        if 'value="mod">' in (ROOT / "index.html").read_text(encoding="utf-8"):
            c, g = abrir(partida(creator=True))
            r = g.evaluate("""async()=>{const q=x=>document.querySelector(x);let S=null;window.DD_ADMIN=true;window.DDSend=async o=>{S=o;return{name:'1 moderador'}};q('#bMail').click();
                q('#maTo').value='mod';q('#maTo').onchange();const b=q('#maSend').textContent;q('#maI').value='allsuit:1';q('#maI').dispatchEvent(new Event('change'));q('#maSend').click();await new Promise(r=>setTimeout(r,200));
                const ids=S.rewards.map(x=>x.id),su=DDX.SUITS.filter(s=>s.items.every(i=>ids.includes(i))).map(s=>s.id);
                DDG.save.mail.unshift({id:'x',from:'a',title:'t',body:'b',rewards:S.rewards,date:''});DDG.renderMail();const card=q('#mailList .mailc'),ch=card.querySelectorAll('.rwc').length;card.querySelector('button[data-i]').click();await new Promise(r=>setTimeout(r,200));
                return [S.to,b,su.length,su.includes('mwrap')&&su.includes('fneon'),su.includes('og23')||su.includes('fog23'),ch,ids.every(i=>DDG.save.owned.includes(i)),q('#maMsg').textContent]}""")
            ok("El Creador manda todos los trajes a los moderadores y se reclaman", r[0] == "mod" and "MODERADORES" in r[1] and r[2] > 20 and r[3] and not r[4] and r[5] == r[2] and r[6] and "1 moderador" in r[7], r)
            ok("Regalos a moderadores sin errores", not g.errs, g.errs)
            c.close()

        # --- pantalla de carga: el menú no se ve antes de saber si hay sesión (desde la v173)
        if "function ddSinNube" in (ROOT / "index.html").read_text(encoding="utf-8"):
            real = re.search(r'const css = document\.createElement\("style"\);.*?document\.body\.appendChild\(box\);', (ROOT / "dd-firebase.js").read_text(encoding="utf-8"), re.S)[0]
            c = b.new_context(viewport={"width": 405, "height": 877}, is_mobile=True, has_touch=True)
            c.route("**/fonts.g*/**", lambda r: r.abort())
            espera = []
            c.route("**/dd-firebase.js*", lambda r: espera.append(r))
            g = c.new_page(); g.goto(url, wait_until="commit"); g.wait_for_selector("#menu", state="attached"); time.sleep(1.5)
            arriba = "document.elementFromPoint(200,700).closest('#ddLogin')!==null"
            y = "document.querySelector('#ddLogin h1').getBoundingClientRect().top"
            r1, y1 = g.evaluate(arriba), g.evaluate(y)
            espera[0].fulfill(body=real + ";window.__box=box", content_type="text/javascript"); g.wait_for_function("window.__box")
            r2, y2, n = g.evaluate(arriba), g.evaluate(y), g.evaluate("document.querySelectorAll('#ddLogin').length")
            ok("Al abrir, el menú queda tapado hasta saber si hay sesión", r1 and r2 and n == 1, [r1, r2, n])
            ok("El título de la pantalla de carga no brinca", abs(y1 - y2) <= 6, [y1, y2])
            g.evaluate("()=>{ddSinNube();window.__a=__box.classList.contains('hide');__box.classList.remove('wait')}")
            ok("La entrada dice BY NOVALINE GAMES", g.is_visible("#ddLogin .by") and "NOVALINE GAMES" in g.inner_text("#ddLogin .by"))
            ok("Sin sesión sale el botón de Google y no se quita solo", not g.evaluate("window.__a") and g.is_visible("#ddGo") and g.evaluate("getComputedStyle(document.querySelector('#ddLogin h1')).opacity") == "1")
            if os.environ.get("DD_FOTO6"): g.screenshot(path=os.environ["DD_FOTO6"])
            c.close()
            c, g = abrir(partida()); ok("Si la nube no carga, el menú aparece y se puede jugar", not g.is_visible("#ddLogin") and g.is_visible("#menu")); c.close()

        # --- inclinación al cambiar de carril (desde la v179)
        if "function turnUpd" in (ROOT / "index.html").read_text(encoding="utf-8"):
            c, g = abrir(partida()); g.evaluate("startSolo()"); g.wait_for_function("DDR.state==='play'")
            v = g.evaluate("""()=>{const r=DDR.run,o=[];requestAnimationFrame=()=>0;const paso=n=>{let m=0;for(let i=0;i<n;i++){r.spawn=1e9;r.objs=[];update(1/60);draw();if(Math.abs(r.tl||0)>Math.abs(m))m=r.tl}return m};
                paso(5);const a=r.tl||0;goLane(1);const d=paso(12);paso(90);const f=[r.tl,(x=>{paso(1);return Math.abs(r.x-x)<.001&&r.x>.5})(r.x)];goLane(-1);const i=paso(12);paso(90);r.vy=11;goLane(-1);const s=paso(12);paso(90);return [a,d,...f,i,s,r.tl]}""")
            ok("Al cambiar de carril se inclina hacia ese lado y se endereza", v[0] == 0 and v[1] > .5 and v[2] == 0 and v[3] and v[4] < -.5 and v[5] < -.5 and v[6] == 0, v)
            ok("Cambio de carril sin errores", not g.errs, g.errs); c.close()

        # --- postura de patinador (desde la v181)
        if "function skatePose" in (ROOT / "index.html").read_text(encoding="utf-8"):
            c, g = abrir(partida())
            v = g.evaluate("""()=>{const x=document.createElement('canvas').getContext('2d'),o=[];for(const sx of ['m','f'])for(const id of ['','carm','festivo','fugi'])for(const [air,sl,l] of [[0,0,0],[0,0,1],[0,0,-1],[1,0,0],[0,1,0]]){
                const su=DDX.SUITS.find(s=>s.id===id),L=Object.assign(DDX.myLook(),su?DDX.suitLook(su):{},{g:sx});drawPerson(x,80,210,100,0,!!air,sl,L,true,0,0,l&&{l,f:l,a:l,h:l});
                const U=model3D(L).userData,[a,b]=U.feet.map(f=>f.getWorldPosition(new THREE.Vector3())),y=U.knees[1].getWorldPosition(new THREE.Vector3()).y;
                if(!(a.z-b.z>.3&&Math.abs(a.x)<.16&&Math.abs(b.x)<.16&&Math.abs(a.y)<.08&&y>.15&&y<.75))o.push([sx,id,air,sl,l,a.toArray(),b.toArray(),y])}return o}""")
            ok("En la patineta: un pie adelante y otro atrás, los dos sobre la tabla", v == [], v)
            # --- el faldón de los abrigos no se levanta por atrás (desde la v207)
            if int((ROOT / "version.txt").read_text()) >= 207:
                v = g.evaluate("""()=>{const x=document.createElement('canvas').getContext('2d'),o=[];for(const sx of ['m','f'])for(const id of ['s_lobo','s_dragon','s_artico','s_carm'])for(const [air,sl,l] of [[0,0,0],[0,0,1],[0,0,-1],[1,0,0],[0,1,0]]){
                    const L=Object.assign(DDX.myLook(),{g:sx,shirt:id});drawPerson(x,80,210,100,0,!!air,sl,L,true,0,0,l&&{l,f:l,a:l,h:l});const K=model3D(L).userData.skirt||[];
                    if(!K.length||K.some(k=>k.f<0&&Math.abs(k.g.rotation.x)>.6))o.push([sx,id,air,sl,l,K.map(k=>k.g.rotation.x)])}return o}""")
                ok("En la patineta la parte de atrás de los abrigos no se levanta", v == [], v)
            ok("Postura de patinador sin errores", not g.errs, g.errs); c.close()

        # --- guardado en la nube: pestañas, dos celulares y cortes de internet (desde la v178)
        fb = (ROOT / "dd-firebase.js").read_text(encoding="utf-8")
        if "function pushOnce" in fb:
            sys.path.insert(0, str(REPO / "tests"))
            from guardado import probar_guardado
            probar_guardado(b, fb, ok)
            if "profSoon" in fb:
                from perfil import probar_perfil
                probar_perfil(b, fb, ok)
            from presencia import probar_presencia
            probar_presencia(b, fb, ok)
            from anuncios import probar_anuncios
            probar_anuncios(abrir, partida, fb, ok)

        # --- lista de amigos: el botón INVITAR cambia de color cuando cambia el estado (desde la v190)
        c, g = abrir(partida())
        v = g.evaluate("""()=>{const l=document.getElementById('frLists'),F=e=>{window.DDPR={'111222333':e};DDPrPaint();const b=l.querySelector('button');return b.classList.contains('alt')+l.querySelector('small').textContent+!!b.style.background};
            l.innerHTML='<small data-pr="111222333"></small><button class="b" data-a="inv" data-u="111222333"></button>';return [F('on'),F('off'),F('race')]}""")
        ok("El botón INVITAR se apaga al desconectarse y se enciende al volver", v == ["false🟢 En líneatrue", "true⚫ Desconectadofalse", "false🟡 En carreratrue"], v)
        if "seenTx" in (ROOT / "index.html").read_text(encoding="utf-8"):
            v = g.evaluate("""()=>{const l=document.getElementById('frLists'),n=Date.now();window.DDNow=()=>Date.now();
                const F=m=>{l.innerHTML='<small data-pr="1"></small>';window.DDSeen={'1':{t:m===null?0:n-m*6e4,at:0}};window.DDPR={'1':'off'};DDPrPaint();return l.textContent};
                const r=[2,10,125,1500,4400,90000,null].map(F),A=['482915307','731004558','219874430'];DDG.save.fr={list:A,inc:[],out:[]};
                window.DDSeen={[A[0]]:{t:n-9e6},[A[1]]:{t:n-6e5},[A[2]]:{t:0}};window.DDPR={[A[0]]:'off',[A[1]]:'off',[A[2]]:'on'};document.getElementById('find').classList.remove('hidden');DDPrRender();
                r.push([...l.querySelectorAll('[data-pr]')].map(e=>A.indexOf(e.dataset.pr)).join(''));return r}""")
            ok("Amigos: el desconectado dice hace cuánto estuvo, y van primero los más recientes", v == ["⚫ Activo hace poco", "⚫ Activo hace 10 min", "⚫ Activo hace 2 h", "⚫ Activo hace 1 día", "⚫ Activo hace 3 días", "⚫ Activo hace +1 mes", "⚫ Desconectado", "210"], v)
        c.close()

        # --- números cortos en el menú (desde la v177)
        if "function kNum" in (ROOT / "index.html").read_text(encoding="utf-8"):
            c, g = abrir(partida(influencer=True, name="DripDash", coins=108487, gems=20320, best=2110))
            v = g.evaluate("[0,9999,10000,20320,99999,108487,999999,1000000,1250000].map(kNum)")
            ok("Los números grandes se acortan sin exagerar", v == ["0", "9999", "10K", "20.3K", "99.9K", "108K", "999K", "1M", "1.2M"], v)
            g.evaluate("DDR.show('menu')"); time.sleep(.3)
            for w in (360, 393, 412):
                g.set_viewport_size({"width": w, "height": 877}); time.sleep(.3)
                m = g.evaluate("(()=>{const q=s=>document.querySelector(s),n=q('#mName .nmt'),V=q('#mName .vchk').getBoundingClientRect(),C=q('#mChip').getBoundingClientRect(),sp=[...document.querySelectorAll('.ltop .cur>span')];return[q('#mCoins').innerText,q('#mGems').innerText,n.clientWidth>=36,V.right<=C.right,sp.every(e=>e.scrollWidth<=e.clientWidth+1),q('.ltop').getBoundingClientRect().right>=sp[sp.length-1].getBoundingClientRect().right-1]})()")
                ok(f"Menú a {w} px: se ven el nombre, la V y los números"  # sin medir si el nombre cabe justo: en GitHub no está la letra Barlow y la de repuesto es más ancha
                   , m == ["108K", "20.3K", True, True, True, True], m)
                if os.environ.get("DD_FOTOA"): g.screenshot(path=os.environ["DD_FOTOA"] + f"{w}.png", clip={"x": 0, "y": 0, "width": w, "height": 110})
            g.evaluate("renderShop()"); ok("La Tienda enseña la cantidad exacta", "108487" in g.evaluate("document.getElementById('shCoins').textContent") and "20320" in g.evaluate("document.getElementById('shCoins').textContent"))
            c.close()

        # --- set Viral: solo influencers, no se vende (desde la v175)
        if "id:'viral'" in (ROOT / "index.html").read_text(encoding="utf-8"):
            usa = []
            for inf in (True, False):
                c, g = abrir(partida(influencer=inf, banner="viral", pic="viral"))
                g.evaluate("document.getElementById('mChip').click()"); time.sleep(.9)
                usa.append([g.evaluate("document.getElementById('pBan').style.getPropertyValue('--bn')===DDX.BANS.find(b=>b.id==='viral').bn&&DDX.BANS.find(b=>b.id==='viral').bn.startsWith('url(')"), g.evaluate("document.getElementById('pBan').classList.contains('viralfx')")])
                if inf:
                    g.evaluate("DDR.show('menu')"); time.sleep(.3)
                    ok("El cuadrito del menú usa el banner Viral sin el 1M", g.evaluate("(b=>!!b.chip&&b.chip!==b.bn&&document.getElementById('mChip').style.background.includes(b.chip.slice(60,200)))(DDX.BANS.find(b=>b.id==='viral'))"))
                    if os.environ.get("DD_FOTO9"): g.screenshot(path=os.environ["DD_FOTO9"], clip={"x": 0, "y": 0, "width": 405, "height": 110})
                    g.evaluate("document.getElementById('mChip').click()"); time.sleep(.5)
                if inf and os.environ.get("DD_FOTO7"): g.screenshot(path=os.environ["DD_FOTO7"])
                if not inf:
                    g.evaluate("document.getElementById('bShop')?.click();renderShop()"); time.sleep(.5)
                    tj = g.evaluate("[...document.querySelectorAll('#shop button')].filter(b=>/^(p|b)$/.test(b.dataset.p==='viral'?'p':b.dataset.b==='viral'?'b':'')).map(b=>b.innerText.replace(/\\s+/g,' ')+(b.classList.contains('lk')?' [candado]':''))")
                    ok("En la Tienda el set Viral sale con candado y sin precio", len(tj) == 2 and all("Solo influencers verificados" in x and "[candado]" in x and "💎" not in x and "🪙" not in x for x in tj) and not g.evaluate("SHOP_POOL().some(x=>x.id==='viral')"), tj)
                    g.evaluate("[...document.querySelectorAll('#shop button')].filter(b=>b.dataset.b==='viral')[0]?.click()"); time.sleep(.3)
                    if os.environ.get("DD_FOTO8"): g.screenshot(path=os.environ["DD_FOTO8"])
                    ok("Tocarlo sin ser influencer no lo entrega", g.evaluate("curBan().id") != "viral" and "viral" not in g.evaluate("(DDG.save.ownedBans||[]).concat(DDG.save.ownedPics||[])"))
                ok(f"Set Viral sin errores ({'influencer' if inf else 'jugador'})", not g.errs, g.errs); c.close()
            ok("El set Viral solo lo pueden usar los influencers", usa == [[True, True], [False, False]], usa)

        # --- V dorada de los influencers, pegada al nombre
        c, g = abrir(partida(influencer=True))
        ok("La V dorada sale después del nombre en el menú", g.evaluate("document.querySelectorAll('#mName .vchk').length") == 1)
        g.evaluate("document.getElementById('mMini').click()"); time.sleep(.4)
        d = g.evaluate("(()=>{const n=document.getElementById('pName').getBoundingClientRect(),v=document.querySelector('#pVer .vchk').getBoundingClientRect();return n.width<130?v.left-n.right:999})()")
        ok("En el perfil la V va pegada al nombre", 0 <= d < 30, d)
        c.close()

        # --- mazo de los moderadores y set La Ley (desde la v185)
        if "id:'ley'" in (ROOT / "index.html").read_text(encoding="utf-8"):
            usa = []
            for md in (True, False):
                c, g = abrir(partida(mod=md, influencer=md, banner="ley", pic="ley"))
                n = g.evaluate("[...document.querySelectorAll('#mName .vchk')].map(e=>e.classList.contains('mod'))")
                if md and int((ROOT / "version.txt").read_text()) >= 187:
                    co = g.evaluate("(q=>[...document.querySelectorAll('#mName .vchk')].filter(v=>{const r=v.getBoundingClientRect();return r.top<q.top||r.bottom>q.bottom}).length)(document.getElementById('mName').getBoundingClientRect())")
                    ok("Las insignias del nombre no salen cortadas", co == 0, co)
                an = g.evaluate("(e=>e?getComputedStyle(e,'::after').animationDuration:'')(document.querySelector('#mName .vchk.mod'))")
                g.evaluate("document.getElementById('mChip').click()"); time.sleep(.4)
                usa.append([n, an, None, g.evaluate("document.querySelectorAll('#pVer .vchk.mod').length"), g.evaluate("(b=>b.bn.startsWith('url(')&&document.getElementById('pBan').style.getPropertyValue('--bn')===b.bn)(DDX.BANS.find(b=>b.id==='ley'))")])
                if md and os.environ.get("DD_FOTO10"): g.screenshot(path=os.environ["DD_FOTO10"])
                ok(f"Set La Ley sin errores ({'moderador' if md else 'jugador'})", not g.errs, g.errs); c.close()
            ok("El mazo va después del nombre y de la V, con brillo cada 4 segundos", usa[0][0] == [False, True] and usa[0][1] == "4s" and usa[0][3] == 1, usa)
            ok("El set La Ley solo lo pueden usar los moderadores", usa[0][4] is True and usa[1][0] == [] and usa[1][3] == 0 and usa[1][4] is False, usa)
            c, g = abrir(partida(mail=[mail("m", "Moderador", [{"t": "flag", "k": "mod"}])]))
            g.click("#bMail2"); time.sleep(.2); tx = g.inner_text("#mail"); g.click("#bClaimAll"); time.sleep(.3)
            ok("La insignia de moderador llega por el buzón", "Insignia de Moderador" in tx and g.evaluate("DDG.save.mod") is True, tx[:200]); c.close()

        # --- destello del Pino de Cristal (desde la v196)
        if "pinoSweep" in (ROOT / "index.html").read_text(encoding="utf-8"):
            c, g = abrir(partida())
            g.evaluate("()=>{const d=document.createElement('div');d.id='tPino';d.className='pban';d.style.cssText='position:fixed;left:0;top:0;width:235px;height:108px;z-index:9999';d.style.background=DDX.BANS.find(b=>b.id==='pino26').bn;document.body.appendChild(d)}"); time.sleep(1)
            r = g.evaluate("document.getElementById('tPino').getAnimations({subtree:true}).filter(a=>a.animationName==='pinoSweep').map(a=>[a.effect.getTiming().duration,a.startTime])")
            ok("El destello del Pino de Cristal pasa cada 5 segundos, a la par en imagen y banner", r == [[5000, 0]], r)
            g.evaluate("()=>{const v=document.createElement('canvas');v.width=v.height=120;const p=DDX.PICS.find(x=>x.id==='pino26'),o=performance.now;try{for(let t=0;t<5000;t+=100){performance.now=()=>t;p.draw(v.getContext('2d'),120,120)}}finally{performance.now=o}}")
            ok("Pino de Cristal sin errores", not g.errs, g.errs); c.close()

        # --- vitrina del perfil (desde la v205)
        if "vitMine=" in (ROOT / "index.html").read_text(encoding="utf-8"):
            lobo = ["s_lobo", "p_lobo", "z_lobo", "m_lobo"]
            c, g = abrir(partida(owned=["s_blanca", "p_jeans", "z_blancos", "s_roja"] + lobo, ownedEmotes=["e_fuego"], vit=["s:dragon", "xx"]))
            g.click("#mChip"); time.sleep(.4)
            ok("Vitrina: no enseña trajes que no tienes", g.evaluate("document.querySelectorAll('#pVit .vno').length") == 2)
            g.evaluate("document.querySelector('#pVit [data-v=\"0\"]').click()"); time.sleep(.3)
            ks = g.evaluate("[...document.querySelectorAll('#vitList button')].map(b=>b.dataset.k)")
            ok("Vitrina: solo ofrece los trajes completos que ya tienes", ks == ["s:lobo"], ks)
            g.click('#vitList [data-k="s:lobo"]'); time.sleep(.3)
            g.evaluate("document.querySelector('#pVit [data-v=\"1\"]').click()"); g.click('#vitTabs [data-t="e"]'); time.sleep(.2); g.click('#vitList [data-k="e:e_fuego"]'); time.sleep(.6)
            ok("Vitrina: se guardan los 2 espacios", g.evaluate("DDG.save.vit") == ["s:lobo", "e:e_fuego"] and g.evaluate("document.querySelectorAll('#pVit canvas').length") == 2, g.evaluate("DDG.save.vit"))
            if os.environ.get("DD_FOTO11"): g.evaluate("document.getElementById('pVit').scrollIntoView({block:'center'})"); time.sleep(.6); g.screenshot(path=os.environ["DD_FOTO11"])
            g.reload(wait_until="load"); g.wait_for_function("window.DDR&&window.DDG"); time.sleep(.8); g.click("#mChip"); time.sleep(.4)
            ok("Vitrina: sigue ahí al volver a abrir", g.evaluate("document.querySelectorAll('#pVit canvas').length") == 2)
            g.evaluate("document.querySelector('#pVit [data-v=\"0\"]').click()"); g.click("#vitDel"); time.sleep(.2)
            ok("Vitrina: un espacio se puede dejar vacío", g.evaluate("DDG.save.vit") == ["", "e:e_fuego"], g.evaluate("DDG.save.vit"))
            ok("Vitrina sin errores", not g.errs, g.errs); c.close()
            # La ficha de un amigo se quedaba con la primera copia y no enseñaba lo que cambió después
            if "DDProfNew" in (ROOT / "index.html").read_text(encoding="utf-8"):
                c, g = abrir(partida(), servidor=True)
                n = g.evaluate("""async()=>{const P=v=>({uid:'222222222',fuid:'x',name:'Amigo',xp:10,region:'México',pic:'llama',ban:'neon',founder:0,verified:false,mod:false,creator:false,look:DDG.save.look,hide:[],rkb:null,vit:v});
                  window.DDP={'222222222':P(['s:fugir',''])};window.DDProfNew=async u=>{await new Promise(r=>setTimeout(r,300));window.DDP[u]=P(['s:fugir','s:og23']);return true};
                  openPlayerPop('222222222');const q=()=>document.querySelectorAll('#ppVit canvas').length,a=q();await new Promise(r=>setTimeout(r,900));return[a,q()]}""")
                ok("Ficha de un amigo: se actualiza sola con lo más nuevo", n == [1, 2], n)
                ok("Ficha de un amigo sin errores", not g.errs, g.errs); c.close()

        # --- 🏆 Top 100 con VER MÁS (desde la v215)
        if "rkMax" in (ROOT / "index.html").read_text(encoding="utf-8"):
            c, g = abrir(partida(), servidor=True)
            g.evaluate("""()=>{const save=DDG.save;window.DDWeek();save.week.best=5;window.DDRANK={w:save.week.id,list:Array.from({length:150},(_,i)=>({n:'J'+(i+1),s:9000-i*10,f:0,reg:i<12?save.region:'X',u:'9'+i}))};window.DDLoadRank=()=>Promise.resolve();ddSinNube();
              document.getElementById('bRank').click();document.querySelector('#rkTabs [data-r="glo"],#rkTabs button:nth-child(2)').click()}"""); time.sleep(.3)
            q = "(()=>{const r=[...document.querySelectorAll('#rkList .rkr')];return[r.length,r.at(-1).innerText.replace(/\\s+/g,' '),!!document.getElementById('rkMore')]})()"
            v = g.evaluate(q); ok("Ranking: primero salen 20, tu puesto y VER MÁS", v[0] == 21 and "tú" in v[1] and "151" in v[1] and v[2], v)
            if os.environ.get("DD_FOTOS"): g.evaluate("document.getElementById('rkMore').scrollIntoView({block:'center'})"); time.sleep(.4); g.screenshot(path=f"{os.environ['DD_FOTOS']}top100.png")
            g.click("#rkMore"); time.sleep(.2); v = g.evaluate(q)
            ok("Ranking: VER MÁS enseña el Top 100 y tu puesto", v[0] == 101 and "151" in v[1] and not v[2], v)
            g.evaluate("document.querySelector('#rkTabs button:nth-child(1)').click()"); time.sleep(.2); v = g.evaluate(q)
            ok("Ranking: con menos de 20 no sale VER MÁS", v[0] == 13 and not v[2], v)
            ok("Top 100 sin errores", not g.errs, g.errs); c.close()

        # --- 🎖️ medallas de los pases (desde la v212)
        if "pMeds" in (ROOT / "index.html").read_text(encoding="utf-8"):
            M = "[...document.querySelectorAll('#pMeds button')].map(b=>b.dataset.m+(b.classList.contains('done')?'*':''))"
            c, g = abrir(partida()); g.click("#mChip"); time.sleep(.3)
            ok("Medallas: sin Pase Élite no sale ninguna", g.evaluate(M) == [] and "Todavía no tienes" in g.inner_text("#pMeds")); c.close()
            c, g = abrir(partida(**{"pass": {"season": "T1", "xp": 900, "elite": True, "cf": [], "ce": [], "cv": 2}})); g.click("#mChip"); time.sleep(.3)
            ok("Medallas: con el Pase Élite sale la de la temporada, sin brillo", g.evaluate(M) == ["T1"], g.evaluate(M))
            g.click("#pMeds button"); ok("Medallas: al tocarla se abre su ficha", g.is_visible("#rPop") and "CIUDAD DE FUEGO" in g.inner_text("#rPopB")); c.close()
            c, g = abrir(partida(psE=["T1", "x", "T1"], **{"pass": {"season": "T1", "xp": 35400, "elite": True, "cf": [], "ce": [], "cv": 2}})); g.click("#mChip"); time.sleep(.3)
            ok("Medallas: al completar los 30 niveles brilla", g.evaluate(M) == ["T1*"] and g.evaluate("DDG.save.psC") == ["T1"], g.evaluate(M))
            if os.environ.get("DD_FOTOS"): g.evaluate("document.getElementById('pMeds').scrollIntoView({block:'center'})"); time.sleep(.5); g.screenshot(path=f"{os.environ['DD_FOTOS']}medallas.png")
            g.evaluate("DDG.save.hideTags=['pases'];DDG.persist();document.getElementById('prof').scrollTop=0"); g.evaluate("openProf()")
            ok("Medallas: se pueden ocultar", g.evaluate(M) == [], g.evaluate(M))
            ok("Medallas sin errores", not g.errs, g.errs); c.close()
            c, g = abrir(partida(psC=["T1"], **{"pass": {"season": "T0", "xp": 0, "elite": False, "cf": [], "ce": [], "cv": 2}}, psE=["T1"])); g.click("#mChip"); time.sleep(.3)
            ok("Medallas: no se pierden al cambiar de temporada", g.evaluate(M) == ["T1*"] and not g.evaluate("DDG.save.pass.elite"), g.evaluate(M)); c.close()
            c, g = abrir(partida(psE=[f"T{i}" for i in range(1, 16)], psC=["T1", "T4"])); g.click("#mChip"); time.sleep(.3)
            f = "(id=>{const e=document.getElementById(id);return[e.children.length,new Set([...e.children].map(b=>b.offsetTop)).size,e.scrollWidth<=e.clientWidth]})"
            ok("Medallas: 15 pases caben en 2 filas del perfil", g.evaluate(f + "('pMeds')") == [15, 2, True], g.evaluate(f + "('pMeds')"))
            g.evaluate("openPlayerPop(DDG.save.uid)"); time.sleep(.3)
            ok("Medallas: 15 pases caben en 2 filas de la ficha", g.evaluate(f + "('ppMeds')") == [15, 2, True], g.evaluate(f + "('ppMeds')")); c.close()
            c, g = abrir(partida(), servidor=True)
            n = g.evaluate("""()=>{const P=(u,x)=>Object.assign({uid:u,fuid:'x',name:'Amigo',xp:900,region:'México',pic:'llama',ban:'neon',founder:14,verified:false,mod:false,creator:false,look:DDG.save.look,hide:[],rkb:null,vit:['s:fugir','']},x);
              window.DDP={'1':P('1',{pe:['T1','<b>'],pc:['T1']}),'2':P('2',{pe:['T1'],hide:['pases']}),'3':P('3',{}),'4':P('4',{pc:['T1']})};
              const R=['2','3','4','1'].map(u=>{openPlayerPop(u);return[...document.querySelectorAll('#ppMeds button')].map(b=>b.dataset.m+b.className)});return JSON.stringify(R)}""")
            ok("Medallas: los demás las ven en la ficha, sin las ocultas ni las inventadas", n == '[[],[],[],["T1done"]]', n)
            if os.environ.get("DD_FOTOS"): time.sleep(.8); g.screenshot(path=f"{os.environ['DD_FOTOS']}medallas-ficha.png")
            ok("Medallas en la ficha sin errores", not g.errs, g.errs); c.close()

        # --- todas las gemas son rojas (desde la v209)
        if "dd-g" in (ROOT / "index.html").read_text(encoding="utf-8"):
            c, g = abrir(partida(creator=True, influencer=True, gems=5000, mail=[mail("a", "Premio 💎20", [{"t": "gems", "v": 20}])]))
            azules = """()=>{const L=[],t=document.createTreeWalker(document.body,4);while(t.nextNode()){const n=t.currentNode,p=n.parentElement;
              if(n.data.includes('💎')&&!['SCRIPT','STYLE','TEXTAREA'].includes(p.tagName)&&!p.closest('.rg'))L.push(p.id+':'+n.data.slice(0,60))}return L}"""
            for bt in ["bShop", "bRank", "bMail"]:
                g.evaluate(f"()=>{{DDR.show('menu');document.getElementById('{bt}').click()}}"); time.sleep(.4)
                if os.environ.get("DD_FOTOS"): g.screenshot(path=f"{os.environ['DD_FOTOS']}{bt}.png")
                L = g.evaluate(azules); ok(f"No hay gemas azules ({bt})", not L, L)
            r = g.evaluate("""async()=>{const d=document.createElement('div');d.innerHTML='<p>Hola</p><select><option>🔥</option><option selected>💎</option></select>';document.body.append(d);
              const p=d.querySelector('p');p.textContent='Te faltan 💎 5 y 💎 6';await 0;await 0;const a=p.textContent,n=p.querySelectorAll('.rg').length;p.firstElementChild.lastChild.data=' 7';
              p.textContent='Otra 💎';await 0;await 0;return[a,n,p.querySelectorAll('.rg').length,d.querySelector('select').value,d.querySelectorAll('option')[1].textContent]}""")
            ok("Un aviso nuevo con gemas sale rojo y no cambia el texto", r == ["Te faltan 💎 5 y 💎 6", 2, 1, "💎", "♦️"], r)
            ok("Gemas rojas sin errores", not g.errs, g.errs); c.close()

        # --- sin internet: sale nuestra pantalla (no la de error) y el juego vuelve solo
        if (ROOT / "sw.js").exists():
            cae = {"si": False}

            class S(H):  # servidor que se puede "caer"
                def do_GET(self):
                    if cae["si"]: self.close_connection = True; return  # corta la conexión, como en el celular
                    super().do_GET()
            s2 = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(S, directory=str(ROOT)))
            threading.Thread(target=s2.serve_forever, daemon=True).start()
            c = b.new_context(viewport={"width": 405, "height": 877}, is_mobile=True, has_touch=True)
            g = c.new_page(); errs = []; g.on("pageerror", lambda e: errs.append(str(e)[:200]))
            g.goto(f"http://127.0.0.1:{s2.server_port}/", wait_until="load")
            g.evaluate("navigator.serviceWorker.ready.then(()=>1)")
            cae["si"] = True; g.reload()
            ok("Sin internet sale la pantalla de Drip Dash", g.is_visible("#re") and "señal" in g.inner_text("h1"))
            if os.environ.get("DD_FOTOS"): time.sleep(1); g.screenshot(path=f"{os.environ['DD_FOTOS']}sin-conexion.png")
            g.click("#re"); g.wait_for_function("document.getElementById('est').textContent.length>20")
            ok("Reintentar sin señal lo explica y no se queda trabado", g.is_enabled("#re"))
            cae["si"] = False
            try: g.wait_for_function("window.DDR&&window.DDG", timeout=20000); v = True
            except Exception: v = False
            ok("Al volver el internet el juego se abre solo", v)
            ok("Pantalla sin conexión sin errores", not errs, errs)
            ok("Solo se guarda la pantalla sin conexión, no el juego", g.evaluate("(async()=>{let n=[];for(const k of await caches.keys())for(const r of await(await caches.open(k)).keys())n.push(r.url.split('/').pop());return n})()") == ["sin-conexion.html"])
            c.close(); s2.shutdown()

        # --- música: pista preparada que no depende de lo ocupado que esté el juego, y Tienda ligera (v230)
        if "function muMake" in (ROOT / "index.html").read_text(encoding="utf-8"):
            c, g = abrir(partida(music=True), gfx="high")
            g.mouse.click(200, 5)
            try: g.wait_for_function("DDX.MU.src&&DDX.MU.src.s.loop", timeout=30000); v = True
            except Exception: v = False
            ok("La música del menú suena como pista en bucle", v and not g.evaluate("DDX.MU.live"))
            r = g.evaluate("""async()=>{const r={};for(const[k,bpm,n]of[['lofi',88,4],['trap',140,8],['regga',95,4],['phonk',130,4],['house',124,4]]){const b=await DDX.muMake(k),d=b.getChannelData(0),q=Math.floor(d.length/16);let min=9,pk=0;for(let i=0;i<16;i++){let e=0;for(let j=i*q;j<(i+1)*q;j++){e+=d[j]*d[j];pk=Math.max(pk,Math.abs(d[j]))}min=Math.min(min,Math.sqrt(e/q))}r[k]=[Math.abs(b.duration-n*240/bpm)<.001,min>.005,pk<4]}return r}""")
            ok("Los 5 estilos duran lo exacto y no tienen huecos", all(all(x) for x in r.values()), r)
            g.evaluate("()=>{document.getElementById('bShop').click();document.querySelector('#shNav [data-sc=traje]').click()}")
            s0 = g.evaluate("(window._s=DDX.MU.src,1)"); g.wait_for_function("document.querySelector('#shConj canvas')._ok", timeout=15000)
            ok("La Tienda usa el lienzo 3D pequeño y dibuja los trajes", g.evaluate("DDX.init3D().W") == 320)
            g.evaluate("()=>{const t=performance.now();while(performance.now()-t<900);}"); time.sleep(.3)
            ok("La música sigue igual aunque el juego se ocupe", g.evaluate("DDX.MU.src===window._s"))
            g.evaluate("DDR.show('menu')"); time.sleep(.6)
            ok("Al salir de la Tienda el personaje vuelve a su calidad", g.evaluate("DDX.init3D().W") == 1024, g.evaluate("DDX.init3D().W"))
            g.evaluate("document.getElementById('muOnOff').click()"); time.sleep(.3)
            ok("Apagar la música la detiene", g.evaluate("!DDX.MU.src"))
            ok("Música y Tienda sin errores", not g.errs, g.errs)
            c.close()

        # --- buzón, compras, ropa y guardado
        c, g = abrir(partida(mail=[mail("a", "Reclamado", PREMIO, claimed=True), mail("b", "Pendiente", PREMIO), mail("d", "Aviso", []), mail("e", "Expirado", PREMIO, exp=1000)]))
        g.click("#bMail2"); time.sleep(.2); g.click("#bMailClean"); g.click("#shPopOk"); time.sleep(.2)
        ok("Limpiar buzón deja los premios sin reclamar", g.evaluate("DDG.save.mail.map(m=>m.title)") == ["Pendiente"], g.evaluate("DDG.save.mail.map(m=>m.title)"))
        m = g.evaluate("DDG.save.coins"); g.click("#bClaimAll"); time.sleep(.3)
        ok("Reclamar un regalo da las monedas", g.evaluate("DDG.save.coins") == m + 100)
        g.evaluate("()=>{DDR.show('menu');document.getElementById('bShop').click()}"); time.sleep(.3)
        m, n = g.evaluate("[DDG.save.coins,DDG.save.owned.length]")
        g.evaluate("document.querySelector('#shDaily canvas[data-th]').parentNode.querySelector('button:not(.own)').click()"); time.sleep(.2); g.click("#shPopOk"); time.sleep(.3)
        ok("Comprar ropa cobra y entrega", g.evaluate("DDG.save.coins") < m and g.evaluate("DDG.save.owned.length") == n + 1)
        it = g.evaluate("(()=>{const id=DDG.save.owned.at(-1);DDG.save.look[DDX.catOf(id)]=id;DDG.persist();return id})()")
        s = "JSON.stringify([DDG.save.coins,DDG.save.owned,DDG.save.look])"
        a = g.evaluate(s); g.reload(); g.wait_for_function("window.DDR&&window.DDG"); time.sleep(.5)
        ok("Al cerrar y abrir se conserva todo", g.evaluate(s) == a and it in a)
        ok("Compras y buzón sin errores", not g.errs, g.errs)
        # Maniquí (v254): toda la ropa suelta se le puede poner, de hombre y de mujer; los trajes completos salen con su propio cuerpo
        if "function maniq(" in (ROOT / "index.html").read_text(encoding="utf-8"):
            r = g.evaluate("""()=>{const full=new Set(DDX.SUITS.filter(s=>s.full).flatMap(s=>s.items)),mal=[];let n=0;
              for(const g of['m','f']){const base={g,skin:1,hair:g==='m'?'corto':'largo',hc:0,shirt:'s_blanca',pants:'p_jeans',shoes:'z_blancos',hat:'h_none',chain:'c_none',mask:'m_none'};
               for(const k of['shirt','pants','shoes','hat','chain','mask'])for(const it of DDX.ITEMS[k]){n++;try{const U=model3D({...base,[k]:it.id}).userData;if(!!U.b2===full.has(it.id))mal.push(g+' '+it.id);}catch(e){mal.push(g+' '+it.id+' '+e.message)}}}
              return[n,mal]}""")
            ok("El maniquí se puede poner toda la ropa suelta", r[0] > 200 and not r[1], r)
            r = g.evaluate("""()=>{const B={g:'f',skin:1,hair:'largo',hc:1,shirt:'s_blanca',pants:'p_lunar',shoes:'z_blancos',hat:'h_none',chain:'c_none',mask:'m_none'},mal=[],n=L=>{let k=0;model3D(L).traverse(m=>{if(m.isMesh)k+=m.geometry.attributes.position.count});return k},calva=n({...B,hair:'calvo'});
              for(const h of['cola','largo','chongo'])if(n({...B,hair:h})<=calva)mal.push(h);
              const C={...B,g:'m'},cv=n({...C,hair:'calvo'});for(const h of['corto','rapado','rizado'])if(n({...C,hair:h})<=cv)mal.push(h);
              const D={...B,mask:'m_dragon',hat:'h_rubi'};if(n(D)<=n({...D,hair:'calvo'}))mal.push('sin cabello con la máscara Dragón');
              for(const g of['m','f'])for(const p of['p_lunar','p_ninja','p_dragon','p_lobo','p_jeans'])for(const f of model3D({...B,g,pants:p}).userData.feet)if(Math.abs(Math.abs(f.position.x)-.05)>.001)mal.push(g+p);
              return mal}""")
            ok("El maniquí lleva cabello (hombre y mujer) y la ropa sigue la forma de sus piernas", not r, r)
            r = g.evaluate("""()=>{const B={g:'m',skin:4,hair:'corto',hc:0,shirt:'s_blanca',pants:'p_jeans',shoes:'z_blancos',hat:'h_none',chain:'c_none',mask:'m_none'},O={...B,shirt:'s_og23',pants:'p_og23',shoes:'z_og23',mask:'m_og23'},c=document.createElement('canvas').getContext('2d'),mal=[];
              const pose=(L,ph)=>{draw3D(c,80,210,100,L,Math.PI,{sw:Math.sin(ph),ph});const U=model3D(L).userData;return[...U.legs,...U.knees,...U.arms,...U.elbows].map(o=>o.rotation.x)};let min=9;
              for(let i=0;i<12;i++){const ph=i/12*Math.PI*2,o=pose(O,ph);for(const g of['m','f']){const L={...B,g},q=pose(L,ph);if(q.some((v,j)=>Math.abs(v-o[j])>.01))mal.push(g+i);const G=model3D(L);G.updateMatrixWorld(true);const x=G.userData.feet.map(f=>new THREE.Vector3().setFromMatrixPosition(f.matrixWorld).x);min=Math.min(min,Math.abs(x[0]-x[1]));}}return[mal,min]}""")
            ok("El maniquí corre igual que el traje OG 23 y sin cruzar las piernas", not r[0] and .18 < r[1] < .3, r)
            ok("El maniquí carga sin errores", not g.errs, g.errs)
        c.close(); b.close()
    srv.shutdown()


archivos()
try:
    juego()
except Exception as e:
    ok("Las pruebas del juego llegaron hasta el final", False, str(e)[:500])
print(f"\n{total - len(fails)} de {total} pruebas pasaron")
if fails:
    print("NO PUBLICAR. Falló:\n - " + "\n - ".join(fails))
    sys.exit(1)

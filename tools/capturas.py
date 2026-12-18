# Toma capturas reales del juego para la ficha de Play Store (lo corre GitHub Actions).
import json, os, subprocess, time
from playwright.sync_api import sync_playwright
os.makedirs("capturas", exist_ok=True)
srv = subprocess.Popen(["python3", "-m", "http.server", "8000"], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1.5)
LOOKS = {
  "m": {"g": "m", "skin": 1, "hair": "corto", "hc": 0, "shirt": "s_alma", "pants": "p_cargo", "shoes": "z_retro", "hat": "h_fire", "chain": "c_gold", "mask": "m_none"},
  "f": {"g": "f", "skin": 2, "hair": "largo", "hc": 1, "shirt": "s_neon", "pants": "p_negro", "shoes": "z_altosn", "hat": "h_none", "chain": "c_gold", "mask": "m_none"},
}
def save(look):
    return {"coins": 2480, "gems": 520, "best": 3420, "xp": 5200, "games": 140, "wins": 31, "name": "DripKing",
            "founder": 27, "tester": False, "creator": False, "board": 3, "v2": 1, "v3": 1, "v4": 1, "v6": 1, "evMail": 1, "mail": [], "banner": "fuego", "pic": "llama", "influencer": False, "look": LOOKS[look],
            "owned": ["s_blanca","p_jeans","z_blancos","s_alma","p_cargo","z_retro","h_fire","c_gold","s_neon","p_negro","z_altosn"]}
SHOTS = [
  ("01_lobby", "m", "", 4),
  ("02_carrera_a", "m", "startSolo()", 3.5),
  ("03_carrera_b", "m", "startSolo()", 6),
  ("03_carrera_c", "m", "startSolo()", 8),
  ("04_vestidor", "m", "openWard()", 2.5),
  ("05_vestidor_mujer", "f", "openWard()", 2.5),
  ("06_tienda", "m", "document.getElementById('bShop').click()", 2.5),
  ("07_pase", "m", "document.getElementById('bPass').click()", 2.5),
  ("08_perfil", "m", "openProf()", 2.5),
  ("09_evento", "m", "document.getElementById('mEvent').click()", 2.5),
]
with sync_playwright() as p:
    b = p.chromium.launch(args=["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--autoplay-policy=no-user-gesture-required"])
    for name, look, js, wait in SHOTS:
        ctx = b.new_context(viewport={"width": 405, "height": 720}, device_scale_factor=2.6667, is_mobile=True, has_touch=True, locale="es-419")
        ctx.add_init_script("localStorage.setItem('cu_save', %s);" % json.dumps(json.dumps(save(look))))
        ctx.route("**/dd-firebase.js*", lambda r: r.abort())
        pg = ctx.new_page()
        pg.on("pageerror", lambda e: print("JS error:", e))
        pg.goto("http://localhost:8000/index.html", wait_until="load")
        time.sleep(3)
        if js:
            try: pg.evaluate(js)
            except Exception as e: print(name, "error:", e)
        time.sleep(wait)
        pg.screenshot(path=f"capturas/{name}.png")
        print("ok", name)
        ctx.close()
    b.close()
srv.terminate()

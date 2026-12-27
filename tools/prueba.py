#!/usr/bin/env python3
"""Versión de prueba de Drip Dash: https://misterleoapps.github.io/dripdash/prueba/

  python3 tools/prueba.py subir      Copia el juego de tu carpeta de trabajo a prueba/, corre las pruebas y sube SOLO prueba/.
                                     Los jugadores no ven nada. Los cambios de la raíz quedan sin subir.
  python3 tools/prueba.py publicar   Pasa lo que está en prueba/ al juego de todos (después de que Mister Leo lo apruebe).

Si una prueba falla, no se sube nada.
"""
import json, pathlib, re, subprocess, sys

R = pathlib.Path(__file__).resolve().parent.parent
P = R / "prueba"
FILES = ["index.html", "dd-firebase.js", "version.txt", "sw.js", "sin-conexion.html"]
BIN = ["lib/three.min.js", "icono.png", "icono-prueba.png"]  # se copian tal cual
INI, FIN = "<!--PRUEBA-INI-->", "<!--PRUEBA-FIN-->"
CINTA = INI + ("<style>#ddPrueba{position:fixed;left:50%;bottom:0;transform:translateX(-50%);z-index:99999;pointer-events:none;background:#ffd54a;color:#1a0b2e;"
               "font:800 11px Barlow,sans-serif;padding:2px 12px;border-radius:8px 8px 0 0}</style><div id=\"ddPrueba\">🧪 VERSIÓN DE PRUEBA</div>"
               "<meta name=\"robots\" content=\"noindex\">") + FIN


def git(*a, **k):
    return subprocess.run(["git", *a], cwd=R, check=True, text=True, **k)


def probar(d=""):
    if subprocess.run([sys.executable, str(R / "tests/probar.py")] + ([d] if d else [])).returncode:
        sys.exit("⛔ No se subió nada: hay pruebas que fallan.")


def ver(p):
    return int(p.read_text().strip())


def copiar(de, a):
    for f in BIN:
        (a / f).parent.mkdir(parents=True, exist_ok=True)
        (a / f).write_bytes((de / f).read_bytes())


def subir():
    git("fetch", "-q", "origin", "main")
    pub = int(git("show", "origin/main:version.txt", capture_output=True).stdout)
    if ver(R / "version.txt") <= pub:
        print(f"Aviso: la versión de trabajo no es mayor que la publicada (v{pub}).")
    P.mkdir(exist_ok=True)
    for f in FILES:
        t = (R / f).read_text(encoding="utf-8")
        if f == "index.html":
            assert t.count("</body>") <= 1
            t = t.replace('href="icono.png"', 'href="icono-prueba.png"')
            t = t.replace("</body>", CINTA + "</body>") if "</body>" in t else t + CINTA
        (P / f).write_text(t, encoding="utf-8")
    copiar(R, P)
    probar("prueba")
    git("add", "prueba")
    if subprocess.run(["git", "diff", "--cached", "--quiet", "--", "prueba"], cwd=R).returncode == 0:
        return print("La versión de prueba ya estaba al día.")
    git("commit", "-qm", f"Versión de prueba v{ver(P / 'version.txt')} (los jugadores no la ven)", "--", "prueba")
    git("push", "origin", "HEAD:main")
    print("🧪 Lista en https://misterleoapps.github.io/dripdash/prueba/")


def publicar():
    for f in FILES:
        t = (P / f).read_text(encoding="utf-8")
        t = re.sub(re.escape(INI) + ".*?" + re.escape(FIN), "", t, flags=re.S).replace('href="icono-prueba.png"', 'href="icono.png"')
        (R / f).write_text(t, encoding="utf-8")
    copiar(P, R)
    pj = R / "precios.json"; old = pj.read_text(encoding="utf-8")
    subprocess.run(["node", "tools/precios.mjs"], cwd=R, check=True)
    a, b = json.loads(old), json.loads(pj.read_text(encoding="utf-8")); a.pop("v"); b.pop("v")
    if a == b:
        pj.write_text(old, encoding="utf-8")
    probar()
    git("add", *FILES, *BIN, "precios.json")
    git("commit", "-qm", f"v{ver(R / 'version.txt')}: publicada desde la versión de prueba", "--", *FILES, *BIN, "precios.json")
    git("push", "origin", "HEAD:main")
    print("🚀 Publicada para todos los jugadores")


{"subir": subir, "publicar": publicar}.get(sys.argv[1] if len(sys.argv) > 1 else "", lambda: sys.exit(__doc__))()

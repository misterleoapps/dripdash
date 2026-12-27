# Drip Dash: cómo trabajar en este proyecto

Juego de Mister Leo. Hablar en español sencillo; él trabaja solo desde el celular.

## Qué hay
- `index.html`: casi todo el juego (dibujo, carrera, ropa, tienda, pase, buzón).
- `dd-firebase.js`: cuenta, nube, amigos, salas, voz, ranking, paneles del Creador.
- `worker/`: servidores de Cloudflare. **Se pegan a mano** en Cloudflare: cambiarlos aquí no los publica.
- `firestore.rules` y `database.rules.json`: reglas de Firebase. **Se pegan a mano** en la consola.
- `lib/three.min.js`: librería 3D (r149), con respaldo en internet. `icono.png` e `icono-prueba.png`: íconos.
- `sin-conexion.html`: pantalla sin internet; la enseña `sw.js`. Al cambiarla, subir el número de `CAJA` en `sw.js` y copiarla a `android/app/src/main/assets/`.
- `precios.json`: lo que cobra el servidor. Sale de `index.html` con `node tools/precios.mjs`.
- `android/`: la app de Play Store. Carga la página web, así que el juego se actualiza solo.
- `prueba/`: versión de prueba. No editar a mano, la genera `tools/prueba.py`.

La raíz de `main` es el juego de TODOS los jugadores: lo que se sube ahí les llega en minutos.

## Cómo hacer un cambio
1. Editar en la raíz (sin subir) y aumentar la versión en 3 lugares: `version.txt`, `window.DD_VER` y `dd-firebase.js?v=`.
2. `python3 tools/prueba.py subir` → corre las pruebas y sube solo `prueba/`.
3. Mister Leo la revisa en https://misterleoapps.github.io/dripdash/prueba/ (en Chrome, con su cuenta).
4. Con su aprobación: `python3 tools/prueba.py publicar`.

Si algo falla, no se publica. Para volver atrás: `git revert` y una versión con número mayor.
Al arreglar un error, agregar una prueba en `tests/probar.py` para que no regrese.

## Pruebas
`python3 tests/probar.py [prueba]`. Necesita `playwright`. Sin internet, usar `DD_THREE=/ruta/three.min.js`
(la r149 está en github.com/mrdoob/three.js, etiqueta `r149`, `build/three.min.js`).
`tests/guardado.py` prueba el guardado en la nube con una nube de mentira. No cubren lo demás de Firebase, Cloudflare, voz, anuncios ni la app de Android: eso se prueba en el celular.

## Cuidado
- La versión de prueba usa las cuentas y los datos reales.
- Nunca borrar ni bajar nivel, gemas, monedas o ropa de un jugador al cambiar el formato de la partida.
- Nunca subir llaves ni contraseñas (el repo es público).

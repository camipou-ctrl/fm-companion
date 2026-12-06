# FM Companion

Guía en español para Yu-Gi-Oh! Forbidden Memories de PS1. Los nombres de cartas se conservan en inglés y la colección se guarda en el navegador. Tras una primera carga completa por HTTPS, la PWA funciona sin conexión.

## Ejecutar y comprobar

Usa Node.js 20 o posterior y Python 3. Ejecuta `npm test` para probar los datos empaquetados y el motor. Ejecuta `npm start` y abre http://localhost:8080 para probar la aplicación y el service worker. No hay dependencias de producción ni compilación.
 La prueba de navegador se ejecuta con `python scripts/smoke.py` desde la raíz del proyecto, con el servidor iniciado y Playwright instalado. `FM_CHROMIUM` permite indicar otro binario de Chromium.

## Cloudflare Pages

Importa el repositorio **fm-companion** en Workers & Pages como proyecto de Pages conectado a GitHub. Selecciona la rama `main`, usa el preset **None**, deja el comando de compilación vacío y configura `public` como directorio de salida. La aplicación funciona directamente en el dominio HTTPS de Pages. Al cambiar los archivos precargados, incrementa `VERSION` en `public/sw.js`.

## Datos y verificación

- La fuente base es [YGOFM-gamedata](https://github.com/sg4e/YGOFM-gamedata/tree/bd91b5b0568059ec38555a3994c30a5068dc3dda/sqlite/json), con su aviso MIT en `UPSTREAM-LICENSE`. No se incluye la ROM ni arte del juego.
- Se compararon los nombres y estadísticas de 722 cartas, todos los códigos y costes canjeables, y los pesos de las 117 tablas de premios de los 39 duelistas con la [guía de FM Castell Mods](https://fmcastellmods.com/en/guide/). Se completaron los ceros iniciales de los códigos. Códigos internos como `fffffffe` se presentan como no disponibles, y el precio sin canje como tal. Las 8.666 entradas de premios conservan sus pesos enteros, que suman 2.048 por duelista y rango.
- Las 25.131 fusiones ordinarias coinciden exactamente entre ambas bases. Las otras 15 aparecen en YGOFM-gamedata y su origen se explica en el [mapa de ROM de Data Crystal](https://datacrystal.tcrf.net/wiki/Yu-Gi-Oh%21_Forbidden_Memories/ROM_map). Se pueden activar en la calculadora. Las cadenas usan el resultado de cada par como material para el siguiente. Si una fusión falla, continúa la segunda carta. La calculadora cubre fusiones de la tabla. Los efectos de equipo y los rituales quedan fuera.
- Las fusiones por tipo se agrupan a partir de pares reales. El filtro aplica al ATK del material más fuerte y los rangos de cada resultado se calculan con los pares encontrados. Los ejemplos de reglas generales tienen excepciones.
- Para reproducir el cruce, ejecuta `python3 scripts/import_data.py <directorio JSON de sg4e> <fm-original.json> <página de passwords> <directorio de páginas por duelista>`. La guía independiente publica `/datos/fm-original.json`, `/en/guide/passwords/` y los enlaces de los 39 duelistas desde `/en/guide/duelists/`. Guarda las páginas individuales con el slug del duelista y extensión `.html`.

Proyecto de fans sin afiliación con Konami.

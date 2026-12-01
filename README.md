# El Ciro TV en Cloudflare Pages

Cloudflare Pages publica la web desde GitHub y ejecuta la API. Cloudflare D1 guarda la caché de la agenda y las sesiones del contador. Las señales se reproducen en el reproductor publicado por TVF90.

## Configurar D1

1. En **Storage & databases → D1** crea una base de datos llamada `elcirotv`.
2. En su **Console** ejecuta el contenido de [cloudflare/schema.sql](cloudflare/schema.sql). También puedes ejecutarlo desde este directorio con `npx wrangler d1 execute elcirotv --remote --file=cloudflare/schema.sql`.

## Importar el repositorio en Pages

En [Workers & Pages](https://dash.cloudflare.com/?to=/:account/workers-and-pages), abre **Create application**, selecciona **Pages** e importa `elcirooooo-boop/elcirotv` desde GitHub.

| Ajuste | Valor |
| --- | --- |
| Rama de producción | `cloudflare-pages` |
| Preajuste | None |
| Directorio raíz | Raíz del repositorio |
| Comando de compilación | `node cloudflare/build.mjs` |
| Directorio de salida | `pages-dist` |

En los ajustes del proyecto, abre **Bindings**, añade un binding de tipo D1 con el nombre `ELCIRO_DB` y selecciona la base `elcirotv`. Vuelve a desplegar después de añadir el binding. Si habilitas vistas previas, vincúlalas a una base D1 de pruebas con el mismo esquema.

## Comprobación

Abre `/api/agenda` y `/api/viewers` en el dominio de Pages. Ambas rutas deben devolver JSON. Abre un partido, recarga su enlace directo y prueba una de las señales publicadas. El contador tarda hasta un ciclo de actualización en registrar la reproducción.

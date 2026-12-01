# El Ciro TV en Cloudflare Pages

Cloudflare Pages publica la web desde GitHub y ejecuta la API. La API consulta las fuentes públicas de la agenda y del catálogo de TVF90 y usa la caché de Cloudflare. Las señales se reproducen en el reproductor publicado por TVF90.

## Importar el repositorio en Pages

En [Workers & Pages](https://dash.cloudflare.com/?to=/:account/workers-and-pages), abre **Create application**, selecciona **Pages** e importa `elcirooooo-boop/elcirotv` desde GitHub.

| Ajuste | Valor |
| --- | --- |
| Rama de producción | `cloudflare-pages` |
| Preajuste | None |
| Directorio raíz | Raíz del repositorio |
| Comando de compilación | `node cloudflare/build.mjs` |
| Directorio de salida | `pages-dist` |

## Comprobación

Abre `/api/agenda` en el dominio de Pages y comprueba que devuelve JSON con `events` y `channels`. Abre un partido, recarga su enlace directo y prueba una de las señales publicadas.

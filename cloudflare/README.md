# El Ciro TV en Cloudflare Pages

La rama `cloudflare-pages` se basa en la edición de Hostinger. Cloudflare Pages sirve los archivos públicos. Las rutas de la API se remiten al dominio HTTPS de Hostinger, donde sigue ejecutándose PHP.

En [Workers & Pages](https://dash.cloudflare.com/?to=/:account/workers-and-pages), elige **Create application**, abre la opción **Pages** e importa `elcirooooo-boop/elcirotv` desde GitHub.

| Ajuste | Valor |
| --- | --- |
| Rama de producción | `cloudflare-pages` |
| Preajuste | None |
| Directorio raíz | Raíz del repositorio |
| Comando de compilación | `node cloudflare/build.mjs` |
| Directorio de salida | `pages-dist` |
| Variable `HOSTINGER_API_ORIGIN` | Origen HTTPS de la instalación PHP en Hostinger, sin ruta ni parámetros |

Usa el dominio de Hostinger que responde directamente a `/api.php?a=agenda`. Si vas a asignar a Pages el dominio público actual, configura en Hostinger otro dominio o subdominio para la API y usa esa dirección en la variable. Configura la variable en producción y también en las vistas previas que deban consultar la API.

Tras publicar, abre `/api.php?a=agenda` en el dominio de Pages y comprueba que devuelve JSON. En la web, abre un partido, recarga su enlace directo y prueba la reproducción y el contador. Los cambios enviados a `cloudflare-pages` activan un nuevo despliegue.

const actions = new Set(['agenda', 'play', 'media', 'presence', 'viewers']);

function error(message, status, headers = {}) {
  return Response.json({error: message}, {
    status,
    headers: {'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', ...headers},
  });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname.startsWith('/stream/live/')) {
      return error('La sesión anterior terminó. Actualiza la página.', 410);
    }

    const direct = url.pathname === '/api.php';
    if (!direct && url.pathname !== '/api' && !url.pathname.startsWith('/api/')) {
      return env.ASSETS.fetch(request);
    }
    const action = direct ? url.searchParams.get('a') : url.pathname.slice(5);
    if (!actions.has(action)) return error('Ruta no encontrada.', 404);

    const method = action === 'presence' ? 'POST' : 'GET';
    if (request.method !== method) return error('Método no permitido.', 405, {Allow: method});
    if (method === 'POST' && request.headers.get('Origin') !== url.origin) {
      return error('Origen no válido.', 403);
    }

    try {
      const origin = new URL(env.HOSTINGER_API_ORIGIN);
      if (origin.protocol !== 'https:' || origin.hostname === url.hostname ||
          origin.username || origin.password || origin.pathname !== '/' ||
          origin.search || origin.hash) {
        throw new Error('Invalid Hostinger origin');
      }

      const target = new URL('/api.php', origin);
      target.search = url.search;
      target.searchParams.set('a', action);
      const headers = new Headers();
      for (const name of ['range', 'content-type', 'accept']) {
        const value = request.headers.get(name);
        if (value) headers.set(name, value);
      }
      if (method === 'POST') headers.set('Origin', origin.origin);

      const upstream = await fetch(target, {
        method,
        headers,
        body: method === 'POST' ? request.body : undefined,
        redirect: 'manual',
      });
      if (upstream.status >= 300 && upstream.status < 400) {
        await upstream.body?.cancel();
        throw new Error('Unexpected redirect from Hostinger');
      }
      return upstream;
    } catch {
      return error('No se pudo conectar con la API de El Ciro TV.', 502);
    }
  },
};

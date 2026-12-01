const diaryURL = 'https://api.wqxag.com/diaries.json';
const catalogURL = 'https://tvf90.com/status.json';
const caracasDay = new Intl.DateTimeFormat('en-CA', {timeZone: 'America/Caracas', year: 'numeric', month: '2-digit', day: '2-digit'});
const caracasTime = new Intl.DateTimeFormat('en-GB', {timeZone: 'America/Caracas', hour: '2-digit', minute: '2-digit'});
const playerPattern = /^https:\/\/tvf90\.com\/(?:online|1|2|3|5|hd|canal|plus1)\.php\?stream=([a-z0-9_-]{1,80})$/i;
const canonicalPlayer = stream => 'https://tvf90.com/online.php?stream=' + stream;
const rows = value => Array.isArray(value) ? value : Array.isArray(value?.data) ? value.data : [];
const attrs = value => value?.attributes ?? value ?? {};
const slug = value => String(value).toLowerCase().replace(/[øłđæßı]/g, c => ({ø:'o',ł:'l',đ:'d',æ:'ae',ß:'ss',ı:'i'})[c]).normalize('NFD').replace(/\p{M}/gu, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const json = (value, status = 200, headers = {}) => Response.json(value, {
  status, headers: {'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', ...headers},
});

async function fingerprint(value) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest).subarray(0, 12), byte => byte.toString(16).padStart(2, '0')).join('');
}

function publishedPlayer(value) {
  if (typeof value !== 'string' || !value) return null;
  try {
    const url = new URL(value.replaceAll('&amp;', '&'), 'https://rojadirectatvplay.org/');
    const wrapped = url.searchParams.get('r');
    const player = wrapped ? atob(wrapped.replaceAll(' ', '+')).trim() : url.href;
    return playerPattern.test(player) ? player : null;
  } catch {
    return null;
  }
}

export async function normalizeEvents(payload, now) {
  const feed = payload?.data ?? payload?.events ?? payload;
  if (!Array.isArray(feed)) throw Error('Invalid agenda');
  const day = caracasDay.format(now);
  const events = new Map();
  for (const row of feed) {
    const a = attrs(row);
    const title = String(a.diary_description ?? a.title ?? '').trim();
    const hour = String(a.diary_hour ?? a.time ?? '');
    const date = String(a.date_diary ?? a.date ?? day).slice(0, 10);
    const wall = hour.includes('T') ? hour : date + 'T' + (hour || '12:00:00').slice(0, 8);
    const start = new Date(/[zZ]$|[+-]\d{2}:?\d{2}$/.test(wall) ? wall : wall + '-05:00');
    if (!title || !Number.isFinite(+start) || caracasDay.format(start) !== day) continue;
    const separator = title.indexOf(':');
    const league = separator < 0 ? String(a.sport ?? 'Deportes') : title.slice(0, separator).trim();
    const match = separator < 0 ? title : title.slice(separator + 1).trim();
    const startsAt = new Date(Math.floor(+start / 1000) * 1000).toISOString();
    const key = '|' + slug(league) + '|' + slug(match);
    const id = await fingerprint(startsAt + key);
    const legacyIds = [];
    const previous = new Date(hour.includes('T') ? hour : wall + (a.diary_description == null ? 'Z' : '-05:00'));
    if (Number.isFinite(+previous) && +previous !== +start) {
      legacyIds.push(await fingerprint(new Date(Math.floor(+previous / 1000) * 1000).toISOString() + key));
    }
    const signals = new Map();
    const preferred = new Map();
    for (const [index, entry] of rows(a.embeds).entries()) {
      const embed = attrs(entry);
      const playerUrl = publishedPlayer(embed.embed_iframe ?? embed.iframe ?? embed.url);
      if (!playerUrl || signals.has(playerUrl)) continue;
      const signal = {id: await fingerprint(playerUrl), name: String(embed.embed_name ?? embed.name ?? 'Opción ' + (index + 1)).slice(0, 100), playerUrl, lang: String(embed.lang ?? '')};
      signals.set(playerUrl, signal);
      if (playerUrl.match(playerPattern)[1] === 'winsports2') {
        const primary = canonicalPlayer('winsportsplus');
        preferred.set(primary, {...signal, id: await fingerprint('tvf90:' + primary), name: 'Win Sports Plus · Principal', playerUrl: primary});
      }
    }
    const event = events.get(id) ?? {id, legacyIds: [], title: match, league, startsAt, time: hour ? caracasTime.format(start) : '--:--', signals: []};
    event.legacyIds = [...new Set([...event.legacyIds, ...legacyIds])];
    const combined = new Map(event.signals.map(signal => [signal.playerUrl, signal]));
    for (const [url, signal] of [...preferred, ...signals]) if (!combined.has(url)) combined.set(url, signal);
    event.signals = [...combined.values()];
    events.set(id, event);
  }
  return [...events.values()].sort((a, b) => a.startsAt.localeCompare(b.startsAt) || a.title.localeCompare(b.title));
}

export async function normalizeCatalog(payload) {
  const channels = new Map();
  for (const group of Object.values(payload ?? {})) {
    for (const row of Object.values(group ?? {})) {
      const match = typeof row?.Link === 'string' && row.Link.match(playerPattern);
      if (!match || row.Estado !== 'Activo') continue;
      const playerUrl = canonicalPlayer(match[1]);
      const id = await fingerprint('tvf90:' + playerUrl);
      channels.set(id, {id, name: String(row.Canal ?? 'Canal').slice(0, 100), playerUrl, lang: ''});
    }
  }
  return [...channels.values()];
}

async function feed(url) {
  const response = await fetch(url, {redirect: 'manual', signal: AbortSignal.timeout(8000), headers: {Accept: 'application/json'}});
  if (!response.ok) throw Error('Feed unavailable');
  return response.json();
}

async function cached(url, name, ttl, load) {
  const cache = globalThis.caches?.default;
  const key = new URL('/__elciro_cache/v1/' + name, url.origin);
  let previous;
  try {
    previous = await (await cache?.match(key.href))?.json();
  } catch {
    // The feeds also work when the cache is unavailable.
  }
  const now = Date.now();
  if (previous && now - previous.updated < ttl) return previous;
  let data;
  try {
    data = await load();
  } catch {
    return {data: previous?.data ?? [], updated: previous?.updated ?? now, stale: true};
  }
  const result = {data, updated: now, stale: false};
  try {
    await cache?.put(key.href, Response.json(result, {headers: {'Cache-Control': 'public, max-age=1800'}}));
  } catch {
    // A cache write failure must not discard fresh data.
  }
  return result;
}

async function agenda(url) {
  const now = new Date();
  const day = caracasDay.format(now);
  const [fixtures, catalog] = await Promise.all([
    cached(url, 'fixtures/' + day, 90000, async () => ({day, events: await normalizeEvents(await feed(diaryURL), now)})),
    cached(url, 'catalog', 600000, async () => normalizeCatalog(await feed(catalogURL))),
  ]);
  const events = fixtures.data.day === day && Date.now() - fixtures.updated < 1800000 ? fixtures.data.events : [];
  const channels = new Map(catalog.data.map(signal => [signal.id, signal]));
  for (const event of events) for (const signal of event.signals) channels.set(signal.id, signal);
  return {provider: 'tvf90', day, updatedAt: new Date(fixtures.updated).toISOString(), stale: fixtures.stale || fixtures.data.day !== day, events, channels: [...channels.values()]};
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const action = url.pathname === '/api.php' ? url.searchParams.get('a') : url.pathname.slice(5);
    if (url.pathname.startsWith('/stream/live/') || action === 'media') return json({error: 'La sesión anterior terminó. Actualiza la página.'}, 410);
    if (url.pathname !== '/api.php' && url.pathname !== '/api' && !url.pathname.startsWith('/api/')) return env.ASSETS.fetch(request);
    if (!['agenda', 'play'].includes(action)) return json({error: 'Ruta no encontrada.'}, 404);
    if (request.method !== 'GET') return json({error: 'Método no permitido.'}, 405, {Allow: 'GET'});
    try {
      const data = await agenda(url);
      if (action === 'agenda') return json(data);
      const signal = data.channels.find(channel => channel.id === url.searchParams.get('source'));
      return signal ? json({transport: 'external', url: signal.playerUrl, name: signal.name}) : json({error: 'Esta señal ya no está publicada. Actualiza la agenda.'}, 404);
    } catch {
      return json({error: 'El servicio no está disponible. Intenta de nuevo.'}, 503);
    }
  },
};

import {cp, mkdir, writeFile} from 'node:fs/promises';

const source = new URL('../', import.meta.url);
const output = new URL('pages-dist/', source);
const publicFiles = [
  'index.html', 'api-client.js', 'app.js', 'country-flags-data.js', 'dark.css',
  'external-player.js', 'fullscreen.js', 'hls.min.js', 'live-player.js',
  'live-status.js', 'minimal.css', 'prepared-playback.js', 'schedule.js',
  'share.js', 'site.css', 'team-badges-data.js', 'team-badges-extra.js',
  'team-badges.js', 'flags', 'logos',
];

await mkdir(output, {recursive: true});
await Promise.all(publicFiles.map(path =>
  cp(new URL(path, source), new URL(path, output), {recursive: true}),
));
await cp(new URL('worker.mjs', import.meta.url), new URL('_worker.js', output));
await writeFile(new URL('_routes.json', output), JSON.stringify({
  version: 1,
  include: ['/api.php', '/api', '/api/*', '/stream/live/*'],
  exclude: [],
}));
await writeFile(new URL('_headers', output), [
  '/*',
  '  X-Content-Type-Options: nosniff',
  '  Referrer-Policy: same-origin',
  '  Permissions-Policy: camera=(), microphone=(), geolocation=()',
  '',
].join('\n'));
console.log('Cloudflare Pages: pages-dist');

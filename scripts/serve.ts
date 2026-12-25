/** Serves one folder on this computer: bun scripts/serve.ts apps/pongdang/dist */
import { join, normalize, resolve, sep } from 'node:path';

const root = resolve(process.argv[2] ?? '.');
const server = Bun.serve({
  hostname: '127.0.0.1',
  port: Number(process.env.PORT ?? 4500),
  async fetch(request) {
    let path: string;
    try { path = decodeURIComponent(new URL(request.url).pathname); } catch { return new Response('Bad request', { status: 400 }); }
    const file = normalize(join(root, path.endsWith('/') ? `${path}index.html` : path));
    if (!file.startsWith(root + sep)) return new Response('Not found', { status: 404 });
    const found = Bun.file(file);
    return (await found.exists()) ? new Response(found) : new Response('Not found', { status: 404 });
  },
});
console.log(`Open ${server.url}`);

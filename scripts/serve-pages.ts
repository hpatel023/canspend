import { readFile, stat } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, join, normalize } from 'node:path';

/** Serves apps/web/out the way GitHub Pages does, for tests: under one folder, no special headers, 404.html for anything missing. */
const base = process.env.BASE_PATH ?? '';
const root = join(import.meta.dirname, '..', 'apps', 'web', 'out');
const TYPES: Record<string, string> = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.txt': 'text/plain; charset=utf-8', '.webmanifest': 'application/manifest+json' };
const isFolder = async (path: string): Promise<boolean> => (await stat(path).catch(() => null))?.isDirectory() ?? false;

createServer((request, response) => {
  void (async () => {
    const path = decodeURIComponent(new URL(request.url ?? '/', 'http://localhost').pathname);
    const inside = path === base || path.startsWith(`${base}/`);
    const file = join(root, normalize(`/${path.slice(base.length)}`));
    if (inside && !path.endsWith('/') && await isFolder(file)) {
      response.writeHead(301, { Location: `${path}/` }).end();
      return;
    }
    const wanted = path.endsWith('/') ? join(file, 'index.html') : file;
    const found = inside ? await readFile(wanted).catch(() => null) : null;
    response.writeHead(found ? 200 : 404, { 'Content-Type': found ? (TYPES[extname(wanted)] ?? 'application/octet-stream') : 'text/html; charset=utf-8' });
    response.end(found ?? await readFile(join(root, '404.html')));
  })().catch(() => { response.writeHead(500).end(); });
}).listen(Number(process.env.PORT ?? 3200), '127.0.0.1');

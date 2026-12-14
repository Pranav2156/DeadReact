import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { attachRoomRelay } from './roomRelay.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIST_DIR = path.resolve(__dirname, '../dist');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
};

export function createAppServer(distDir = DIST_DIR) {
  const server = http.createServer((req, res) => {
    const rawUrl = (req.url || '/').split('?')[0];

    if (rawUrl === '/health') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: true, service: 'deadreact-fps' }));
      return;
    }

    const reqPath = rawUrl === '/' ? '/index.html' : rawUrl;
    const safeRel = path.normalize(reqPath).replace(/^(\.\.[/\\])+/, '');
    let filePath = path.resolve(distDir, `.${path.sep}${safeRel}`);

    if (filePath !== distDir && !filePath.startsWith(distDir + path.sep)) {
      res.writeHead(403);
      res.end('Forbidden');
      return;
    }

    if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
      // SPA fallback to index.html if built
      const fallback = path.join(distDir, 'index.html');
      if (!fs.existsSync(fallback)) {
        res.writeHead(404, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'dist/index.html not found. Run npm run build first.' }));
        return;
      }
      filePath = fallback;
    }

    const ext = path.extname(filePath).toLowerCase();
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';
    const isAsset = filePath.includes(`${path.sep}assets${path.sep}`);

    res.writeHead(200, {
      'Content-Type': contentType,
      'Cache-Control': isAsset ? 'public, max-age=31536000, immutable' : 'no-cache',
    });
    fs.createReadStream(filePath).pipe(res);
  });

  attachRoomRelay(server);
  return server;
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const PORT = Number(process.env.PORT || 8080);
  const server = createAppServer();
  server.listen(PORT, '0.0.0.0', () => {
    console.log(`DEADREACT server listening on http://0.0.0.0:${PORT} (WS at /ws)`);
  });
}

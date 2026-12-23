// Servidor de la landing. Sin dependencias: basta con "node index.js".
const http = require('http');
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const crypto = require('crypto');

// El panel asigna el puerto en SERVER_PORT. En local se usa el 8000.
const PORT = Number(process.env.SERVER_PORT || process.env.PORT || 8000);
const ROOT = path.join(__dirname, 'public');

const TYPES = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp',
  '.woff2': 'font/woff2', '.bin': 'application/octet-stream', '.txt': 'text/plain; charset=utf-8', '.ico': 'image/x-icon',
};
const COMPRESS = new Set(['.html', '.css', '.js', '.svg', '.bin', '.txt']);
const HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'SAMEORIGIN',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Content-Security-Policy': "default-src 'self'; img-src 'self' data: https:; style-src 'self' 'unsafe-inline'; script-src 'self'; font-src 'self'; connect-src 'self'; base-uri 'self'; form-action 'self'; frame-ancestors 'self'",
};

const cache = new Map(); // archivo -> { mtime, etag, raw, br, gzip }

function load(file, stat) {
  const hit = cache.get(file);
  if (hit && hit.mtime === stat.mtimeMs) return hit;
  const raw = fs.readFileSync(file);
  const item = { mtime: stat.mtimeMs, raw, etag: '"' + crypto.createHash('sha1').update(raw).digest('hex').slice(0, 16) + '"' };
  if (COMPRESS.has(path.extname(file))) {
    item.br = zlib.brotliCompressSync(raw, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 6 } });
    item.gzip = zlib.gzipSync(raw);
  }
  cache.set(file, item);
  return item;
}

function send(req, res, file, status) {
  const item = load(file, fs.statSync(file));
  const ext = path.extname(file);
  let body = item.raw;
  let encoded = item;
  if (path.basename(file) === 'index.html') {
    // Las vistas previas al compartir necesitan la direccion completa de la imagen
    const host = /^[\w.\-:[\]]+$/.test(req.headers.host || '') ? req.headers.host : 'localhost';
    const proto = String(req.headers['x-forwarded-proto'] || '').startsWith('https') ? 'https' : 'http';
    body = Buffer.from(item.raw.toString().replace('__ORIGIN__', proto + '://' + host));
    encoded = { gzip: zlib.gzipSync(body), etag: '"' + crypto.createHash('sha1').update(body).digest('hex').slice(0, 16) + '"' };
  }
  const headers = Object.assign({
    'Content-Type': TYPES[ext] || 'application/octet-stream',
    'Cache-Control': ext === '.woff2' ? 'public, max-age=2592000' : 'no-cache',
    ETag: encoded.etag, Vary: 'Accept-Encoding',
  }, HEADERS);
  if (status === 200 && req.headers['if-none-match'] === encoded.etag) { res.writeHead(304, headers); return res.end(); }
  const accept = String(req.headers['accept-encoding'] || '');
  if (encoded.br && /\bbr\b/.test(accept)) { body = encoded.br; headers['Content-Encoding'] = 'br'; }
  else if (encoded.gzip && /\bgzip\b/.test(accept)) { body = encoded.gzip; headers['Content-Encoding'] = 'gzip'; }
  headers['Content-Length'] = body.length;
  res.writeHead(status, headers);
  res.end(req.method === 'HEAD' ? undefined : body);
}

http.createServer((req, res) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405, { Allow: 'GET, HEAD' }); return res.end(); }
  try {
    const url = decodeURIComponent(req.url.split('?')[0]);
    let file = path.normalize(path.join(ROOT, url));
    if (file !== ROOT && !file.startsWith(ROOT + path.sep)) { res.writeHead(403); return res.end(); }
    if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, 'index.html');
    if (fs.existsSync(file)) return send(req, res, file, 200);
    send(req, res, path.join(ROOT, '404.html'), 404);
  } catch (err) {
    if (!(err instanceof URIError)) console.error(err);
    if (!res.headersSent) res.writeHead(err instanceof URIError ? 400 : 500);
    res.end();
  }
}).listen(PORT, '0.0.0.0', () => console.log('Humans en marcha en el puerto ' + PORT));

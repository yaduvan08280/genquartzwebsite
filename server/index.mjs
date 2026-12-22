// Production server for your own machine: serves the built site (dist/) and the API.
// Run: npm run build && npm start
import './env.mjs';
import http from 'node:http';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { extname, join, normalize, resolve } from 'node:path';
import { nodeApi } from './node-adapter.mjs';

const DIST = resolve('dist');
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg',
  '.mp4': 'video/mp4', '.woff2': 'font/woff2', '.woff': 'font/woff', '.ico': 'image/x-icon', '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
};

function fileFor(path) {
  const safe = normalize(decodeURIComponent(path)).replace(/^(\.\.[/\\])+/, '');
  for (const candidate of [safe, `${safe}.html`, join(safe, 'index.html')]) {
    const full = join(DIST, candidate);
    if (full.startsWith(DIST) && existsSync(full) && statSync(full).isFile()) return full;
  }
  return null;
}

http.createServer((req, res) => {
  // Behind Cloudflare (or any proxy that says how the visitor arrived): plain http goes to https.
  if (req.headers['x-forwarded-proto'] === 'http' && ['GET', 'HEAD'].includes(req.method) && /^[a-z0-9.-]+(:\d+)?$/i.test(req.headers.host || '')) {
    res.statusCode = 301;
    res.setHeader('Location', `https://${req.headers.host}${req.url}`);
    return res.end();
  }
  const path = req.url.split('?')[0];
  if (path.startsWith('/api')) return nodeApi(req, res);
  if (!['GET', 'HEAD'].includes(req.method)) { res.statusCode = 405; return res.end(); }
  let file;
  try { file = fileFor(path === '/' ? '/index.html' : path); } catch { file = null; }
  if (!file) { res.statusCode = 404; res.setHeader('Content-Type', 'text/plain'); return res.end('Not found'); }
  const ext = extname(file);
  res.setHeader('Content-Type', TYPES[ext] || 'application/octet-stream');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  // Vite fingerprints everything in /assets, so those can be cached for a year.
  res.setHeader('Cache-Control', path.startsWith('/assets/') ? 'public, max-age=31536000, immutable'
    : ext === '.html' ? 'no-cache' : 'public, max-age=86400');
  // Byte ranges: phones (iPhones especially) will not play video without them.
  const size = statSync(file).size;
  res.setHeader('Accept-Ranges', 'bytes');
  const m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || '');
  if (m && (m[1] || m[2])) {
    const start = m[1] ? Number(m[1]) : Math.max(0, size - Number(m[2]));
    const end = m[1] && m[2] ? Math.min(Number(m[2]), size - 1) : size - 1;
    if (start > end || start >= size) { res.statusCode = 416; res.setHeader('Content-Range', `bytes */${size}`); return res.end(); }
    res.statusCode = 206;
    res.setHeader('Content-Range', `bytes ${start}-${end}/${size}`);
    res.setHeader('Content-Length', end - start + 1);
    if (req.method === 'HEAD') return res.end();
    return createReadStream(file, { start, end }).pipe(res);
  }
  res.setHeader('Content-Length', size);
  if (req.method === 'HEAD') return res.end();
  createReadStream(file).pipe(res);
}).listen(Number(process.env.PORT) || 3000, () => console.log(`GenQuartz running on port ${Number(process.env.PORT) || 3000}`));

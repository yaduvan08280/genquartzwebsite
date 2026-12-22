// Development: Vite (hot reload) and the API on one port. Run: npm run dev
import './env.mjs';
import http from 'node:http';
import { createServer as createVite } from 'vite';
import { nodeApi } from './node-adapter.mjs';

const PAGES = new Set(['/smash', '/admin', '/privacy']);
const port = Number(process.env.DEV_PORT) || 3000;
const server = http.createServer();
const vite = await createVite({ server: { middlewareMode: true, hmr: { server } } });

server.on('request', (req, res) => {
  const path = req.url.split('?')[0];
  if (path.startsWith('/api')) return nodeApi(req, res);
  if (PAGES.has(path) || /^\/(quartz|guide)\/[a-z0-9-]+$/.test(path)) req.url = req.url.replace(path, `${path}.html`);
  vite.middlewares(req, res, () => { res.statusCode = 404; res.end('Not found'); });
});
server.on('error', (err) => {
  if (err.code !== 'EADDRINUSE') throw err;
  console.error(`\nPort ${port} is already in use, so the site is probably already running.\nOpen http://localhost:${port} or close the other copy first.\n`);
  process.exit(1);
});
server.listen(port, () => console.log(`GenQuartz dev: http://localhost:${port}`));

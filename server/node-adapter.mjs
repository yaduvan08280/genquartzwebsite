// Bridges Node's (req, res) to the Web-standard handler in app.mjs.
import { handleApi } from './app.mjs';

async function readBody(req) {
  // Vercel's Node runtime may have parsed the body already.
  if (process.env.VERCEL && req.body !== undefined) {
    return typeof req.body === 'string' || Buffer.isBuffer(req.body) ? req.body : JSON.stringify(req.body);
  }
  const chunks = [];
  let size = 0;
  for await (const c of req) {
    size += c.length;
    if (size > 64 * 1024) throw Object.assign(new Error('too large'), { status: 413 });
    chunks.push(c);
  }
  return Buffer.concat(chunks);
}

export async function nodeApi(req, res) {
  try {
    const proto = req.headers['x-forwarded-proto'] || 'http';
    const url = `${proto}://${req.headers.host || 'localhost'}${req.url}`;
    const hasBody = !['GET', 'HEAD'].includes(req.method);
    const request = new Request(url, { method: req.method, headers: req.headers, body: hasBody ? await readBody(req) : undefined });
    const response = await handleApi(request);
    res.statusCode = response.status;
    response.headers.forEach((v, k) => res.setHeader(k, v));
    res.end(Buffer.from(await response.arrayBuffer()));
  } catch (err) {
    res.statusCode = err.status || 500;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ error: 'server' }));
  }
}

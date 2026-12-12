// Keeps the public site running from this computer: the built site on port 8080 and the Cloudflare
// Tunnel that connects genquartz.com to it. If either one stops, it is started again.
//
//   node scripts/live.mjs        (or double-click live.cmd in the project folder)
//
// The public copy has its own database in data-live/, apart from the development one in data/.
// What happened and when is written to data-live/live.log.
import { spawn } from 'node:child_process';
import { mkdirSync, appendFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { homedir } from 'node:os';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dataDir = join(root, 'data-live');
mkdirSync(dataDir, { recursive: true });
const CLOUDFLARED = process.env.CLOUDFLARED || ['C:/Program Files (x86)/cloudflared/cloudflared.exe', 'C:/Program Files/cloudflared/cloudflared.exe'].find(existsSync) || 'cloudflared';
const TUNNEL_CONFIG = process.env.TUNNEL_CONFIG || join(homedir(), '.cloudflared', 'genquartz.yml');

const log = (line) => {
  const s = `${new Date().toISOString()} ${line}\n`;
  process.stdout.write(s);
  try { appendFileSync(join(dataDir, 'live.log'), s); } catch { /* the log is a convenience, never a reason to stop */ }
};

const children = new Set();
let closing = false;
function keep(name, cmd, args, opts) {
  let quickFailures = 0;
  const start = () => {
    const began = Date.now();
    const child = spawn(cmd, args, { ...opts, stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true });
    children.add(child);
    log(`${name}: started`);
    // keep the log short: only start-up lines and errors
    const note = (d) => String(d).split(/\r?\n/).filter((l) => /\bERR\b|error|running on port|Registered tunnel connection/i.test(l)).forEach((l) => log(`${name}: ${l.trim().slice(0, 240)}`));
    child.stdout.on('data', note);
    child.stderr.on('data', note);
    child.on('error', (e) => log(`${name}: could not start (${e.message})`));
    child.on('exit', (code) => {
      children.delete(child);
      if (closing) return;
      quickFailures = Date.now() - began > 60_000 ? 0 : quickFailures + 1;
      const wait = Math.min(60, 2 ** quickFailures);
      log(`${name}: stopped (code ${code}); starting again in ${wait}s`);
      setTimeout(start, wait * 1000);
    });
  };
  start();
}

keep('site', process.execPath, ['server/index.mjs'], { cwd: root, env: { ...process.env, PORT: '8080', DATA_DIR: join(dataDir, 'pg') } });
keep('tunnel', CLOUDFLARED, ['tunnel', '--config', TUNNEL_CONFIG, 'run', 'genquartz'], { cwd: root });

for (const sig of ['SIGINT', 'SIGTERM', 'SIGBREAK']) process.on(sig, () => { closing = true; for (const c of children) c.kill(); process.exit(0); });

import { spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectRoot = path.resolve(__dirname, '..');
const distDir = path.join(projectRoot, 'dist');

if (!fs.existsSync(path.join(distDir, 'index.html'))) {
  console.error('Production build not found in dist/. Run "npm run build" first.');
  process.exit(1);
}

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.glb': 'model/gltf-binary',
  '.gltf': 'model/gltf+json',
  '.wasm': 'application/wasm',
};

function findDesktopRuntime() {
  if (process.platform === 'win32') {
    const candidates = [
      'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
      'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
      'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
      'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    ];
    for (const candidate of candidates) {
      if (fs.existsSync(candidate)) return candidate;
    }
  } else if (process.platform === 'darwin') {
    const candidates = [
      '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
      '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    ];
    for (const candidate of candidates) {
      if (fs.existsSync(candidate)) return candidate;
    }
  }
  return null;
}

const server = http.createServer((req, res) => {
  const rawUrl = (req.url || '/').split('?')[0];
  let relPath = 'index.html';
  if (rawUrl !== '/') {
    try {
      relPath = decodeURIComponent(rawUrl).replace(/^\/+/, '');
    } catch {
      res.writeHead(400);
      res.end('Bad Request');
      return;
    }
  }
  const resolved = path.resolve(distDir, relPath);

  // Strict directory confinement inside dist/
  if (!resolved.startsWith(distDir + path.sep) && resolved !== path.join(distDir, 'index.html')) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }

  fs.readFile(resolved, (err, data) => {
    if (err) {
      res.writeHead(404);
      res.end('Not Found');
      return;
    }
    const ext = path.extname(resolved).toLowerCase();
    res.writeHead(200, {
      'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
      'Cache-Control': 'no-cache',
    });
    res.end(data);
  });
});

// Dedicated loopback port + isolated AppData profile so Crumb & Cup saves persist independently of regular browser data
const FIXED_PORT = 4173;
const appDataRoot =
  process.env.APPDATA || path.join(os.homedir(), '.config');
const profileDir = path.join(appDataRoot, 'CrumbAndCupDesktop');
fs.mkdirSync(profileDir, { recursive: true });

server.listen(FIXED_PORT, '127.0.0.1', () => {
  const appUrl = `http://127.0.0.1:${FIXED_PORT}/`;
  const runtime = findDesktopRuntime();

  if (!runtime) {
    console.log(`Crumb & Cup Desktop Server running at ${appUrl}`);
    console.log('Open this URL in Edge/Chrome to play.');
    return;
  }

  console.log(`Launching Crumb & Cup Standalone Desktop App (${appUrl})...`);
  const child = spawn(
    runtime,
    [
      `--app=${appUrl}`,
      `--user-data-dir=${profileDir}`,
      '--window-size=1440,860',
      '--no-first-run',
      '--no-default-browser-check',
      '--new-window',
    ],
    { stdio: 'ignore' },
  );

  child.on('error', (err) => {
    console.warn(`Could not auto-launch desktop window (${err.message}).`);
    console.log(`Open ${appUrl} manually in Edge or Chrome to play.`);
  });

  child.on('exit', () => {
    server.closeAllConnections?.();
    server.close(() => process.exit(0));
  });
});

server.on('error', (err) => {
  console.error(`Failed to start Crumb & Cup desktop server on port ${FIXED_PORT}:`, err.message);
  process.exit(1);
});

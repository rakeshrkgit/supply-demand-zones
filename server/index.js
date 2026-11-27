import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { analyzeCandles, parseCandles } from './analysis.js';

const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)));
const DATA_FILE = resolve(ROOT, 'data/nifty-50.csv');
const DIST_DIRECTORY = resolve(ROOT, 'dist');
const PORT = Number(process.env.PORT) || 3001;
const CONTENT_TYPES = new Map([
  ['.html', 'text/html; charset=utf-8'],
  ['.js', 'text/javascript; charset=utf-8'],
  ['.css', 'text/css; charset=utf-8'],
  ['.svg', 'image/svg+xml'],
]);

function sendJson(response, status, body) {
  response.writeHead(status, { 'content-type': 'application/json; charset=utf-8' });
  response.end(JSON.stringify(body));
}

async function serveFile(response, pathname) {
  const requestedPath = pathname === '/' ? '/index.html' : pathname;
  const filePath = resolve(DIST_DIRECTORY, `.${decodeURIComponent(requestedPath)}`);
  if (!filePath.startsWith(`${DIST_DIRECTORY}${sep}`)) {
    response.writeHead(403).end('Forbidden');
    return;
  }

  try {
    const content = await readFile(filePath);
    response.writeHead(200, {
      'content-type': CONTENT_TYPES.get(extname(filePath)) ?? 'application/octet-stream',
      'cache-control': 'no-store',
    });
    response.end(content);
  } catch {
    response.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' }).end('Not found');
  }
}

async function main() {
  const csvText = await readFile(DATA_FILE, 'utf8');
  const candles = parseCandles(csvText);

  const server = createServer(async (request, response) => {
    const url = new URL(request.url, `http://${request.headers.host ?? 'localhost'}`);
    if (url.pathname === '/api/analysis') {
      if (request.method !== 'GET') {
        sendJson(response, 405, { error: 'Only GET is supported.' });
        return;
      }
      const depthValue = url.searchParams.get('depth') ?? '3';
      const depth = Number(depthValue);
      if (!/^\d+$/.test(depthValue) || !Number.isInteger(depth) || depth < 1 || depth > 20) {
        sendJson(response, 400, { error: 'Swing depth must be an integer from 1 to 20.' });
        return;
      }
      const timeframe = url.searchParams.get('timeframe') ?? 'daily';
      if (!['daily', 'weekly', 'monthly'].includes(timeframe)) {
        sendJson(response, 400, { error: 'Timeframe must be daily, weekly, or monthly.' });
        return;
      }
      sendJson(response, 200, analyzeCandles(candles, depth, timeframe));
      return;
    }

    if (request.method !== 'GET') {
      response.writeHead(405).end('Method not allowed');
      return;
    }
    await serveFile(response, url.pathname);
  });

  server.listen(PORT, '127.0.0.1', () => {
    process.stdout.write(`Supply and demand API listening on http://127.0.0.1:${PORT}\n`);
  });
}

main().catch((error) => {
  process.stderr.write(`Unable to start server: ${error.message}\n`);
  process.exitCode = 1;
});

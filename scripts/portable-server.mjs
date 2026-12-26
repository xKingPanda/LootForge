import { execFile, spawn } from 'node:child_process';
import { readFileSync, existsSync } from 'node:fs';
import { createServer } from 'node:http';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import { POST as importBuild } from '../app/api/import/route.ts';
import { GET as item } from '../app/api/item/route.ts';
import { GET as version } from '../app/api/version/route.ts';
import { GET as example } from '../app/api/examples/route.ts';

const port = 41739;
const host = '127.0.0.1';
const address = host + ':' + port;
const origin = 'http://' + address;
const files = new Map(
  [
    ['/', ['index.html', 'text/html']],
    ['/app.js', ['app.js', 'text/javascript']],
    ['/app.css', ['app.css', 'text/css']],
    ['/favicon.svg', ['favicon.svg', 'image/svg+xml']],
  ].map(([path, [name, type]]) => [
    path,
    { type, body: readFileSync(join(import.meta.dirname, name)) },
  ]),
);

const fail = (error, status) => Response.json({ error }, { status });
async function route(req) {
  if (
    req.headers.host !== address ||
    (req.headers.origin && req.headers.origin !== origin) ||
    !req.url.startsWith('/') ||
    req.url.startsWith('//')
  )
    return fail('Use ' + origin, 403);
  const url = new URL(origin + req.url);
  if (req.method === 'GET') {
    if (url.pathname === '/api/version') return version();
    if (url.pathname === '/api/examples') return example(new Request(url));
    if (url.pathname === '/api/item') return item(new Request(url));
    const asset = files.get(url.pathname);
    if (asset)
      return new Response(asset.body, {
        headers: { 'Content-Type': asset.type + '; charset=utf-8' },
      });
  }
  if (req.method === 'POST' && url.pathname === '/api/import') {
    if (req.headers.origin !== origin)
      return fail('Open the editor first.', 403);
    if (req.headers['content-type']?.split(';')[0] !== 'application/json')
      return fail('Expected JSON.', 415);
    const length = Number(req.headers['content-length']);
    if (!Number.isInteger(length) || length > 3000)
      return fail('Build URL is too long.', 413);
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    return importBuild(
      new Request(url, {
        method: 'POST',
        body: Buffer.concat(chunks),
        headers: req.headers,
      }),
    );
  }
  return fail('Unknown route.', 404);
}

const server = createServer({ requestTimeout: 10000 }, async (req, res) => {
  try {
    const response = await route(req);
    const body = Buffer.from(await response.arrayBuffer());
    res.writeHead(response.status, {
      ...Object.fromEntries(response.headers),
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'no-referrer',
      'Content-Security-Policy':
        "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' https: data:; frame-ancestors 'none'; base-uri 'none'; object-src 'none'",
    });
    res.end(body);
  } catch {
    res.writeHead(500).end('Loot Forge could not complete the request.');
  }
});

function openBrowser() {
  console.log('Loot Forge   ' + origin);
  if (process.argv.includes('--no-open')) return;
  if (process.argv.includes('--mobalytics')) {
    const local = process.env.LOCALAPPDATA;
    const brave = [
      process.env['ProgramFiles(x86)'],
      process.env.ProgramFiles,
      local,
    ]
      .filter(Boolean)
      .map((dir) =>
        join(dir, 'BraveSoftware', 'Brave-Browser', 'Application', 'brave.exe'),
      )
      .find((file) => existsSync(file));
    const companion = join(import.meta.dirname, '..', 'Mobalytics');
    if (brave && local && existsSync(join(companion, 'manifest.json'))) {
      const browser = spawn(
        brave,
        [
          '--user-data-dir=' + join(local, 'LootForge', 'Brave'),
          '--no-first-run',
          '--no-default-browser-check',
          '--load-extension=' + companion,
          origin,
        ],
        { detached: true, stdio: 'ignore' },
      );
      browser.on('error', () =>
        console.log(
          'Could not open Brave. Use Start Loot Forge.cmd and load the companion manually.',
        ),
      );
      browser.unref();
      return;
    }
    console.log(
      'Brave or companion missing. Use the standard launcher or open the local address.',
    );
    return;
  }

  execFile(
    join(process.env.SystemRoot, 'System32', 'rundll32.exe'),
    [
      join(process.env.SystemRoot, 'System32', 'url.dll') +
        ',FileProtocolHandler',
      origin,
    ],
    (error) => {
      if (error) console.log('Open the address above in your browser.');
    },
  );
}

server.on('error', async (error) => {
  if (error.code === 'EADDRINUSE') {
    const current = await fetch(origin + '/api/version', {
      signal: AbortSignal.timeout(1500),
      redirect: 'error',
    })
      .then((response) => response.json())
      .catch(() => null);
    if (current?.source === (await version().json()).source)
      return openBrowser();
  }
  console.error(
    'Could not start Loot Forge. Close any older copy and try again.',
    error.code,
  );
  process.exitCode = 1;
});
server.listen(port, host, () => {
  openBrowser();
  const stop = () => {
    server.close();
    server.closeAllConnections();
  };
  process.once('SIGINT', stop);
  process.once('SIGTERM', stop);
  if (process.stdin.isTTY || process.argv.includes('--stop-on-input')) {
    const terminal = createInterface({
      input: process.stdin,
      output: process.stdout,
    });
    terminal.question(
      'Keep this window open while editing. Press Enter to stop.\n',
      () => terminal.close(),
    );
    terminal.on('close', stop);
  }
});

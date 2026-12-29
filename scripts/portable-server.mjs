import { execFile, spawn } from 'node:child_process';
import { readFileSync, readdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import { POST as importBuild } from '../app/api/import/route.ts';
import { GET as item } from '../app/api/item/route.ts';
import { GET as version } from '../app/api/version/route.ts';
import { GET as example } from '../app/api/examples/route.ts';

import { browserBuildKey, guideTimeout } from '../importers/guide-link';
import { randomUUID } from 'node:crypto';
import { browserSetup, waitForTransfer } from './browser-setup.mjs';
function launchGuide(address) {
  const { brave, local, companion } = browserSetup(import.meta.dirname);
  if (brave) {
    const args = [
      '--user-data-dir=' +
        join(
          local,
          'LootForge',
          address === origin ? 'Brave' : 'BackgroundImports',
        ),
      '--no-first-run',
      '--no-default-browser-check',
      '--load-extension=' + companion,
    ];
    if (address === origin)
      return spawn(brave, [...args, address], {
        detached: true,
        stdio: 'ignore',
      });
    // SW_SHOWMINNOACTIVE (7) keeps the editor focused. The only URL on the
    // command line is the local transfer address, never the pasted guide.
    args.push('--new-window', address);
    return spawn(
      join(
        process.env.SystemRoot,
        'System32',
        'WindowsPowerShell',
        'v1.0',
        'powershell.exe',
      ),
      [
        '-NoProfile',
        '-NonInteractive',
        '-Command',
        '(New-Object -ComObject WScript.Shell).Run(([char]34 + $env:LOOT_BROWSER + [char]34 + " " + $env:LOOT_ARGS),7,$false)',
      ],
      {
        windowsHide: true,
        stdio: 'ignore',
        env: {
          ...process.env,
          LOOT_BROWSER: brave,
          LOOT_ARGS: args.map((a) => '"' + a + '"').join(' '),
        },
      },
    );
  }
}
const transfers = new Map();
async function transfer(req, path) {
  if (
    req.headers.origin !== origin ||
    req.headers['content-type'] !== 'application/json'
  )
    return fail('Local editor required.', 403);
  const length = Number(req.headers['content-length']);
  if (
    !Number.isInteger(length) ||
    length > (path === '/api/receive' ? 4000000 : 4000)
  )
    return fail('Invalid transfer size.', 413);
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  let data;
  try {
    data = JSON.parse(Buffer.concat(chunks).toString());
  } catch {
    return fail('Invalid transfer data.', 400);
  }
  if (!data || typeof data !== 'object')
    return fail('Invalid transfer data.', 400);
  if (path === '/api/show-guide') {
    const job =
      typeof data.ticket === 'string' &&
      data.ticket &&
      [...transfers.values()].find((t) => t.ticket === data.ticket);
    if (!job) return fail('Import no longer active.', 410);
    job.show = true;
    return Response.json({ ok: true });
  }
  if (path === '/api/guide') {
    const key = browserBuildKey(data.url);
    if (!key) return fail('Use a public build link.', 400);
    if (transfers.size >= 4)
      return fail('Finish the other imports first.', 429);
    const id = randomUUID();
    let browser;
    try {
      browser = launchGuide(origin + '/transfer#' + id);
    } catch {
      return fail('Could not start Brave. Try saved HTML or an example.', 503);
    }
    if (!browser)
      return fail(
        'Browser helper unavailable. Try saved HTML or an example.',
        503,
      );
    browser.unref();
    return waitForTransfer(
      transfers,
      id,
      { key, ticket: data.ticket, url: data.url },
      browser,
      req.socket,
    );
  }
  const job = transfers.get(data.id);
  if (!job) return fail('This import has expired.', 410);
  if (path === '/api/claim' && data.check) {
    const show = job.show;
    job.show = false;
    return Response.json({ pending: true, show });
  }
  if (path === '/api/claim' && !job.claimed) {
    job.claimed = true;
    clearTimeout(job.timer);
    job.timer = setTimeout(
      () =>
        job.finish(
          fail(
            'The guide timed out. Complete verification in Brave and retry.',
            408,
          ),
        ),
      guideTimeout(job.key) + 2000,
    );
    return Response.json({ url: job.url });
  }
  if (path !== '/api/receive' || !job.claimed)
    return fail('Invalid transfer.', 409);
  clearTimeout(job.timer);
  if (data.helperUnavailable === true) {
    job.finish(
      fail('Browser helper disconnected. Try saved HTML or an example.', 503),
    );
    return fail('Browser helper disconnected.', 503);
  }
  if (data.payload?.guideSlug !== job.key) {
    job.finish(fail(data.error || 'Wrong guide received.', 422));
    return fail('Import failed.', 422);
  }
  job.finish(Response.json({ payload: data.payload }));
  return Response.json({ ok: true });
}
const port = 41739;
const host = '127.0.0.1';
const address = host + ':' + port;
const origin = 'http://' + address;
const files = new Map(
  [
    ...readdirSync(join(import.meta.dirname, 'gear'))
      .filter((name) => /\.(webp|png)$/.test(name))
      .map((name) => [
        '/gear/' + name,
        ['gear/' + name, name.endsWith('.png') ? 'image/png' : 'image/webp'],
      ]),
    ['/', ['index.html', 'text/html']],
    ['/app.js', ['app.js', 'text/javascript']],
    ['/app.css', ['app.css', 'text/css']],
    ['/favicon.svg', ['favicon.svg', 'image/svg+xml']],
    ['/armory.webp', ['armory.webp', 'image/webp']],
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
  if (
    req.method === 'POST' &&
    ['/api/guide', '/api/claim', '/api/receive', '/api/show-guide'].includes(
      url.pathname,
    )
  )
    return transfer(req, url.pathname);
  if (req.method === 'GET') {
    if (url.pathname === '/transfer')
      return new Response(
        '<!doctype html><meta charset="utf-8"><title>Loot Forge</title><body style="background:#161719;color:#eee;font:18px system-ui;padding:10vw">Opening your build in Brave…</body>',
        { headers: { 'Content-Type': 'text/html' } },
      );
    if (url.pathname === '/api/browser-status')
      return Response.json(browserSetup(import.meta.dirname).status);
    if (url.pathname === '/api/version') return version();
    if (url.pathname === '/api/examples') return example(new Request(url));
    if (url.pathname === '/api/item') return item(new Request(url));
    const asset = files.get(url.pathname);
    if (asset)
      return new Response(asset.body, {
        headers: {
          'Content-Type': asset.type.startsWith('text/')
            ? asset.type + '; charset=utf-8'
            : asset.type,
        },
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
    const browser = launchGuide(origin);
    if (browser) {
      browser.once('error', openDefaultBrowser);
      browser.unref();
      return;
    }
    console.log(
      'Brave helper unavailable. Opening the editor in your default browser.',
    );
  }
  openDefaultBrowser();
}

function openDefaultBrowser() {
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
    for (const job of transfers.values())
      job.finish(fail('Editor closed.', 503));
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

import test from 'node:test';
import { runInNewContext } from 'node:vm';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import {
  mkdtempDisposableSync,
  mkdirSync,
  writeFileSync,
  copyFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { browserSetup, waitForTransfer } from '../scripts/browser-setup.mjs';

test('browser preflight verifies companion files and reports only readiness to the editor', (t) => {
  const folder = mkdtempDisposableSync(join(tmpdir(), 'Loot Forge status '));
  t.after(() => folder.remove());
  const runtime = join(folder.path, 'runtime');
  const companion = join(folder.path, 'Mobalytics');
  const env = { LOCALAPPDATA: folder.path, SystemRoot: folder.path };
  const status = () => browserSetup(runtime, env).status;
  mkdirSync(companion);
  const manifest = join(companion, 'manifest.json');
  writeFileSync(manifest, '{');
  assert.equal(status().reason, 'missing-companion');
  copyFileSync(
    new URL('../companion/manifest.json', import.meta.url),
    manifest,
  );
  for (const name of ['worker', 'editor', 'guide']) {
    assert.equal(status().reason, 'missing-companion');
    writeFileSync(join(companion, name + '.js'), '// fixture');
  }
  assert.equal(status().reason, 'missing-brave');
  assert.equal(browserSetup(runtime, {}).status.reason, 'unavailable');
  const exe = join(
    env.LOCALAPPDATA,
    'BraveSoftware',
    'Brave-Browser',
    'Application',
    'brave.exe',
  );
  mkdirSync(dirname(exe), { recursive: true });
  writeFileSync(exe, 'fixture only');
  assert.deepEqual(status(), { available: true, reason: 'ready' });
  writeFileSync(join(companion, 'guide.js'), '');
  assert.deepEqual(status(), { available: false, reason: 'missing-companion' });
});

function fixture(delay) {
  const jobs = new Map();
  const child = new EventEmitter();
  const socket = new EventEmitter();
  const job = {};
  const result = waitForTransfer(jobs, 'case', job, child, socket, delay);
  const complete = async (status) => {
    assert.equal((await result).status, status);
    assert.equal(jobs.size, 0);
    assert.deepEqual(socket.eventNames(), []);
    assert.deepEqual(child.eventNames(), []);
  };
  return { child, socket, job, complete, jobs };
}

test('blocked launch, failed start and unclaimed timeouts signal direct fallback', async () => {
  const blocked = fixture();
  blocked.child.emit('error', Error('Could not launch'));
  await blocked.complete(503);
  const failed = fixture();
  failed.child.emit('exit', 1);
  await failed.complete(503);
  await fixture(5).complete(503);
});

test('a successful launcher exit waits for the companion and stale callbacks do not override completion', async () => {
  const { child, socket, job, jobs, complete } = fixture();
  child.emit('exit', 0);
  assert.equal(jobs.size, 1);
  job.claimed = true;
  job.finish(Response.json({ payload: { guideSlug: 'fixture' } }));
  socket.emit('close');
  job.finish(Response.json({ error: 'expired' }, { status: 410 }));
  await complete(200);
});

test('editor cancellation settles an active transfer and clears its listeners', async () => {
  const { socket, job, complete } = fixture();
  job.claimed = true;
  socket.emit('close');
  await complete(409);
});

test('a blocked companion connection requests fallback only for its own claimed job', async () => {
  const script = readFileSync(
    new URL('../companion/editor.js', import.meta.url),
    'utf8',
  );
  for (const claimed of [false, true]) {
    const requests = [];
    let start;
    const window = {
      addEventListener: (name, callback) => {
        if (name === 'DOMContentLoaded') start = callback;
      },
    };
    const context = {
      window,
      top: window,
      document: { body: {} },
      location: {
        origin: 'http://127.0.0.1:41739',
        pathname: '/transfer',
        hash: '#fixture',
      },
      chrome: {
        runtime: {
          connect() {
            throw Error('Companion blocked');
          },
        },
      },
      fetch: async (url, request) => {
        requests.push([url, JSON.parse(request.body)]);
        return Response.json(
          { url: 'https://mobalytics.gg/diablo-4/builds/example' },
          { status: claimed ? 200 : 410 },
        );
      },
      clearInterval,
    };
    runInNewContext(script, context);
    await start();
    const expected = [['/api/claim', { id: 'fixture' }]];
    if (claimed)
      expected.push([
        '/api/receive',
        { id: 'fixture', helperUnavailable: true },
      ]);
    assert.deepEqual(requests, expected);
  }
});

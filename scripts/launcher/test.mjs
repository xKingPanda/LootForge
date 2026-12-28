import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import {
  copyFileSync,
  mkdtempSync,
  readFileSync,
  rmdirSync,
  unlinkSync,
} from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { test } from 'node:test';

if (!process.argv[2])
  throw Error('Supply an extracted Windows package folder.');
const folder = resolve(process.argv[2]);
const exe = join(folder, 'Loot Forge.exe');
const metadata = JSON.parse(readFileSync(join(folder, 'release.json')));
const url = 'http://127.0.0.1:41739/api/version';

function launch(t, path = exe) {
  const child = spawn(path, ['--smoke-test'], {
    windowsHide: true,
    stdio: ['pipe', 'pipe', 'pipe'],
    timeout: 25000,
  });
  t.after(() => child.stdin.end());
  const done = once(child, 'close');
  let error = '';
  let output = '';
  child.stderr.on('data', (data) => (error += data));
  const ready = Promise.race([
    once(child.stdout, 'data').then(([data]) => String(data).trim()),
    done.then(() => output.trim()),
  ]);
  child.stdout.on('data', (data) => (output += data));
  return {
    ready,
    async stop(code = 0) {
      child.stdin.end();
      assert.deepEqual(await done, [code, null], error);
      return { output: output.trim(), error };
    },
  };
}

test(
  'Windows launcher owns one hidden runtime, reuses it and exits cleanly',
  { timeout: 40000 },
  async (t) => {
    const image = readFileSync(exe);
    const pe = image.readUInt32LE(0x3c);
    assert.equal(image.readUInt16LE(pe + 24 + 68), 2, 'Windows GUI subsystem');
    const owner = launch(t);
    assert.equal(
      await owner.ready,
      'ready',
      'Stop any running copy before testing.',
    );
    const info = await (await fetch(url)).json();
    assert.equal(info.source, metadata.source);
    assert.equal(info.version, metadata.version);
    assert.equal((await launch(t).stop()).output, 'reused');
    assert.deepEqual(await (await fetch(url)).json(), info);
    await owner.stop();
    await assert.rejects(fetch(url, { signal: AbortSignal.timeout(2500) }));
  },
);

test(
  'Windows launcher rejects incomplete extraction and leaves older servers alone',
  { timeout: 30000 },
  async (t) => {
    const scratch = mkdtempSync(join(tmpdir(), 'Loot Forge smoke '));
    const isolated = join(scratch, 'Loot Forge.exe');
    copyFileSync(exe, isolated);
    t.after(() => {
      unlinkSync(isolated);
      rmdirSync(scratch);
    });
    assert.match(
      (await launch(t, isolated).stop(1)).error,
      /Extract the entire/,
    );
    const older = createServer((req, res) => {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          source: 'older',
          version: metadata.version,
          channel: 'Portable',
        }),
      );
    });
    older.listen(41739, '127.0.0.1');
    await once(older, 'listening');
    t.after(() => older.close());
    assert.match((await launch(t).stop(1)).error, /41739/);
    assert.equal((await (await fetch(url)).json()).source, 'older');
  },
);

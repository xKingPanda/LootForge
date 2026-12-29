import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { test } from 'node:test';

const runtime = resolve(
  process.argv[2] || resolve(import.meta.dirname, '../../Portable'),
  'runtime',
);
const origin = 'http://127.0.0.1:41739';
const catalog = JSON.parse(
  readFileSync(new URL('../data/item-details.json', import.meta.url)),
);
const tooltips = JSON.parse(
  readFileSync(new URL('../data/item-tooltips.json', import.meta.url)),
);

test(
  'the portable package serves the editor and local routes, then stops on Enter',
  { timeout: 15000 },
  async (t) => {
    const child = spawn(
      resolve(runtime, 'node.exe'),
      [resolve(runtime, 'server.mjs'), '--no-open', '--stop-on-input'],
      { windowsHide: true, stdio: ['pipe', 'pipe', 'inherit'] },
    );
    t.after(() => {
      if (child.exitCode === null) child.kill();
    });
    const done = once(child, 'exit');
    let output = '';
    for await (const chunk of child.stdout) {
      output += chunk;
      if (output.includes('Press Enter')) break;
    }
    assert.ok(
      output.includes('Press Enter'),
      'Stop any other copy before the test.',
    );
    for (const path of ['/', '/app.js', '/app.css', '/favicon.svg']) {
      const response = await fetch(origin + path);
      assert.equal(response.status, 200);
      assert.ok((await response.text()).length > 0);
    }
    for (const name of ['gear/greater-affix.webp', 'gear/art-reference.png']) {
      const asset = await fetch(origin + '/' + name);
      assert.deepEqual(
        Buffer.from(await asset.arrayBuffer()),
        readFileSync(resolve(runtime, name)),
      );
    }
    const art = await fetch(origin + '/armory.webp');
    assert.equal(art.status, 200);
    assert.equal(art.headers.get('content-type'), 'image/webp');
    assert.deepEqual(
      Buffer.from(await art.arrayBuffer()),
      readFileSync(resolve(runtime, 'armory.webp')),
    );
    const companion = resolve(runtime, '../Mobalytics');
    const manifest = JSON.parse(
      readFileSync(resolve(companion, 'manifest.json'), 'utf8'),
    );
    assert.equal(manifest.manifest_version, 3);
    assert.equal(manifest.permissions, undefined);
    assert.equal(manifest.host_permissions, undefined);
    for (const file of [
      manifest.background.service_worker,
      ...manifest.content_scripts.flatMap((entry) => entry.js),
    ]) {
      assert.ok(readFileSync(resolve(companion, file)).length > 0);
      assert.equal((await fetch(origin + '/Mobalytics/' + file)).status, 404);
    }
    const status = await (await fetch(origin + '/api/browser-status')).json();
    assert.deepEqual(Object.keys(status).sort(), ['available', 'reason']);
    assert.equal(status.available, status.reason === 'ready');
    assert.ok(
      ['ready', 'missing-brave', 'unavailable'].includes(status.reason),
    );
    const release = await (await fetch(origin + '/api/version')).json();
    assert.equal(release.channel, 'Portable');
    const read = (name) => readFileSync(resolve(runtime, '..', name), 'utf8');
    const info = JSON.parse(read('release.json'));
    assert.equal(info.version, release.version);
    assert.equal(info.source, release.source);
    assert.equal(info.companion, manifest.version);
    assert.equal(
      info.catalog.revision,
      JSON.parse(
        readFileSync(new URL('../data/current-season.json', import.meta.url)),
      ).revision,
    );
    assert.ok(read('Game pilot.html').includes(info.version));
    assert.ok(read('Game pilot.html').includes(info.source));
    assert.match(read('Start Loot Forge.cmd'), /server.mjs/);
    assert.match(read('Start with browser.cmd'), /--mobalytics/);
    const folder = new URL(
      '../tests/fixtures/requested-builds/',
      import.meta.url,
    );
    const fixtures = readdirSync(folder).filter((name) =>
      name.endsWith('.json'),
    );
    assert.equal(fixtures.length, 9);
    for (const file of fixtures) {
      const response = await fetch(
        origin + '/api/examples?id=' + encodeURIComponent(file.slice(0, -5)),
      );
      assert.equal(response.status, 200);
      assert.deepEqual(
        (await response.json()).payload,
        JSON.parse(readFileSync(new URL(file, folder), 'utf8')),
      );
    }
    for (const query of [
      '',
      '?id=constructor',
      '?id=__proto__',
      '?id=../package',
      '?id=unknown',
    ])
      assert.equal((await fetch(origin + '/api/examples' + query)).status, 404);
    const item = catalog.find((x) => tooltips[x.id]);
    const detail = await (
      await fetch(origin + '/api/item?name=' + encodeURIComponent(item.name))
    ).json();
    assert.deepEqual(detail.stats, tooltips[item.id].stats);
    assert.equal((await fetch(origin + '/api/item?name=Unknown')).status, 404);
    const post = (source, body) =>
      fetch(origin + '/api/import', {
        method: 'POST',
        headers: { origin: source, 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: body }),
      });
    assert.equal((await post('https://example.org', 'invalid')).status, 403);
    assert.equal((await post(origin, 'invalid')).status, 422);
    const guide = await post(origin, 'https://mobalytics.gg/diablo-4/invalid');
    assert.equal(guide.status, 422);
    assert.match((await guide.json()).error, /public Mobalytics/);
    assert.equal((await post(origin, 'x'.repeat(3000))).status, 413);
    assert.equal((await fetch(origin + '/runtime/node.exe')).status, 404);
    child.stdin.end('\r\n');
    assert.deepEqual(await done, [0, null]);
  },
);

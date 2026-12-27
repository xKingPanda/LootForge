import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';
import { parseHTML } from 'linkedom';

if (!process.argv[2])
  throw Error('Usage: node scripts/usability-test.mjs <extracted directory>');
const html = readFileSync(
  resolve(process.argv[2], 'Usability study.html'),
  'utf8',
);
const data = new Map();
const storage = {
  setItem: (k, v) => data.set(k, v),
  getItem: (k) => data.get(k),
  removeItem: (k) => data.delete(k),
};

function open(localStorage = storage) {
  const { document, window } = parseHTML(html);
  const byId = (id) => document.getElementById(id);
  const report = () => JSON.parse(byId('report').value);
  const pick = (id, index) => {
    byId(id).options[index].selected = true;
    byId(id).dispatchEvent(new window.Event('change', { bubbles: true }));
  };
  let now = 0,
    accept = true,
    copied,
    download;
  const create = document.createElement.bind(document);
  document.createElement = (tag) => {
    const el = create(tag);
    if (tag === 'a')
      el.click = () => {
        download = el.download;
      };
    return el;
  };
  runInNewContext(document.querySelector('script').textContent, {
    document,
    localStorage,
    navigator: {
      clipboard: {
        writeText: async (text) => {
          copied = text;
        },
      },
    },
    confirm: () => accept,
    performance: { now: () => now },
    setInterval: () => 1,
    clearInterval: () => {},
    setTimeout: () => {},
    URL,
    Blob,
  });
  return {
    report,
    pick,
    byId,
    document,
    advance: () => {
      now += 7200;
    },
    decline: () => {
      accept = false;
    },
    copied: () => copied,
    download: () => download,
  };
}

test('offline moderator sheet excludes simulations and keeps client evidence separate', async () => {
  const ui = open();
  assert.equal(ui.document.querySelectorAll('select').length, 35);
  assert.equal(ui.document.querySelectorAll('[src],[href]').length, 0);
  assert.equal(ui.report().records.length, 0);
  for (let n = 1; n <= 5; n++) {
    for (const k of ['setup', 'export', 'update', 'safety', 'blocker'])
      ui.pick('P' + n + '-' + k, 1);
    ui.pick('P' + n + '-participant', n === 5 ? 2 : 1);
  }
  assert.equal(ui.report().completed, 4);
  assert.equal(ui.report().independent, 4);
  assert.match(ui.report().verdict, /Waiting/);
  ui.pick('P5-setup', 2);
  ui.pick('P5-participant', 1);
  ui.pick('P1-client', 1);
  assert.equal(ui.report().completed, 5);
  assert.equal(ui.report().independent, 4);
  assert.equal(ui.report().observedInGame, 0);
  assert.equal(ui.report().verdict, 'Editor target met');
  ui.pick('P4-update', 2);
  assert.equal(ui.report().verdict, 'Editor target missed');
  ui.pick('P4-update', 1);
  ui.pick('P5-safety', 2);
  assert.match(ui.report().verdict, /Stop/);
  ui.pick('P5-safety', 3);
  assert.equal(ui.report().completed, 4);
  ui.pick('P5-setup', 3);
  ui.pick('P5-export', 4);
  ui.pick('P5-update', 4);
  assert.equal(ui.report().verdict, 'Editor target met');
  ui.pick('P1-client', 5);
  assert.match(ui.report().verdict, /Stop/);
  ui.pick('P1-client', 4);
  assert.equal(ui.report().observedInGame, 1);
  const timer = ui.document.querySelector('[data-timer="P1-setup"]');
  timer.onclick();
  ui.advance();
  timer.onclick();
  assert.equal(ui.report().records[0].seconds.setup, 7);
  assert.equal(ui.report().records[0].seconds.update, null);
  await ui.byId('copy').onclick();
  assert.deepEqual(JSON.parse(ui.copied()), ui.report());
  ui.byId('download').onclick();
  assert.equal(ui.download(), 'loot-forge-study.json');
  const again = open();
  assert.deepEqual(again.report(), ui.report());
  ui.decline();
  ui.byId('reset').onclick();
  assert.equal(ui.report().completed, 5);
  again.byId('reset').onclick();
  assert.equal(again.report().completed, 0);
  assert.equal(data.size, 0);
  const blocked = open({});
  blocked.pick('P1-participant', 1);
  assert.equal(blocked.report().records.length, 1);
  assert.match(blocked.byId('storage').textContent, /unavailable/);
});

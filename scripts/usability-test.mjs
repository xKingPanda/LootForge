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
  runInNewContext(document.querySelector('script').textContent, {
    document: {
      getElementById: byId,
      querySelectorAll: (selector) => document.querySelectorAll(selector),
      addEventListener: document.addEventListener.bind(document),
      createElement(tag) {
        assert.equal(tag, 'a');
        return {
          click() {
            download = this.download;
          },
        };
      },
    },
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

const fixed = html.includes(
  'ca54f5fd2dc02715f56098c7698f7f1756b712edfe9861cc7ea3039f2c3a8552',
);
test('practice cannot be relabeled as a real visit, even after a reload', () => {
  const ui = open();
  ui.pick('P1-participant', 2);
  for (const field of [
    'setup',
    'export',
    'update',
    'safety',
    'blocker',
    'returnVisit',
  ])
    ui.pick('P1-' + field, 1);
  ui.byId('P1-days').value = '2';
  ui.byId('P1-export-seconds').value = '22';
  ui.pick('P1-client', 1);
  const again = open();
  again.pick('P1-participant', 1);
  assert.equal(again.report().completed, 0);
  assert.equal(again.report().records[0].seconds.export, null);
  assert.equal(again.report().records[0].followUp.visit, 'Pending');
  assert.equal(again.report().records[0].followUp.elapsedDays, null);
  again.pick('P1-setup', 1);
  again.decline();
  again.pick('P1-participant', 0);
  assert.equal(again.report().records[0].setup, 'Independent');
  open().byId('reset').onclick();
});

test(
  'the frozen sheet requires an explicit exception, then scores fallback separately',
  { skip: !fixed },
  () => {
    data.set(
      'loot-forge-study-v2:' + open().report().sha256,
      JSON.stringify({ 'P1-participant': 'First-time guide follower' }),
    );
    const ui = open();
    assert.equal(ui.report().records.length, 0);
    assert.equal(ui.report().protocol, 'rc3-endgame-v1');
    for (const field of [
      'participant',
      'setup',
      'export',
      'update',
      'safety',
      'blocker',
    ])
      ui.pick('P1-' + field, 1);
    assert.equal(ui.report().completed, 0);
    ui.pick('P1-ring', 2);
    assert.equal(ui.report().independent, 0);
    ui.pick('P1-ring', 1);
    assert.equal(ui.report().independent, 1);
    assert.equal(ui.report().manual.attempted, 0);
    for (const k of ['found', 'order', 'omission']) ui.pick('P1-' + k, 1);
    assert.deepEqual(ui.report().manual, {
      attempted: 1,
      unaided: 1,
      order: 1,
      omission: 1,
    });
    ui.pick('P1-found', 2);
    assert.equal(ui.report().manual.unaided, 0);
    assert.equal(ui.report().independent, 1);
    assert.deepEqual(open().report(), ui.report());
    ui.pick('P1-repeatSafety', 2);
    assert.match(ui.report().verdict, /Stop/);
    ui.byId('reset').onclick();
    data.clear();
  },
);

test('offline moderator sheet excludes simulations and keeps client evidence separate', async () => {
  const ui = open();
  assert.equal(ui.document.querySelectorAll('select').length, fixed ? 75 : 55);
  assert.equal(ui.document.querySelectorAll('[src],[href]').length, 0);
  assert.equal(ui.report().records.length, 0);
  for (let n = 1; n <= 5; n++) {
    ui.pick('P' + n + '-participant', n === 5 ? 2 : 1);
    for (const k of ['setup', 'export', 'update', 'safety', 'blocker'])
      ui.pick('P' + n + '-' + k, 1);
    if (fixed) ui.pick('P' + n + '-ring', 1);
  }
  assert.equal(ui.report().completed, 4);
  assert.equal(ui.report().independent, 4);
  assert.match(ui.report().verdict, /Waiting/);
  ui.pick('P5-participant', 1);
  ui.pick('P5-setup', 2);
  for (const k of ['export', 'update', 'safety', 'blocker'])
    ui.pick('P5-' + k, 1);
  if (fixed) ui.pick('P5-ring', 1);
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
  assert.equal(ui.download(), fixed ? 'study.json' : 'loot-forge-study.json');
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

test('return evidence separates reminders, assistance, missing data and observed client results', () => {
  const ui = open();
  const follow = () => ui.report().followUp;
  assert.equal(follow().eligible, 0);
  for (let i = 1; i <= 5; i++) {
    const id = 'P' + i + '-';
    ui.pick(id + 'participant', i === 5 ? 2 : 1);
    if (fixed) ui.pick(id + 'ring', 1);
    for (const task of ['setup', 'export', 'update', 'safety', 'blocker'])
      ui.pick(id + task, 1);
  }
  assert.equal(follow().eligible, 4);
  assert.equal(follow().pending, 4);
  ui.pick('P5-returnVisit', 4);
  ui.byId('P5-days').value = '2';
  ui.pick('P5-repeatExport', 1);
  ui.pick('P5-repeatSafety', 2);
  assert.equal(follow().returned, 0);
  assert.equal(follow().incidents, 0);
  ui.pick('P1-returnVisit', 4);
  ui.pick('P1-repeatExport', 1);
  assert.equal(follow().returned, 0);
  for (const days of ['-1', '0.5', '90000']) {
    ui.byId('P1-days').value = days;
    ui.pick('P1-repeatExport', 1);
    assert.equal(follow().repeatExports, 0);
  }
  ui.byId('P1-days').value = '0';
  ui.pick('P1-repeatExport', 0);
  assert.equal(follow().pendingExports, 1);
  ui.pick('P1-repeatExport', 3);
  assert.equal(follow().repeatExports, 0);
  assert.equal(follow().reportedOnly, 1);
  ui.pick('P1-repeatExport', 4);
  assert.equal(follow().noNewExport, 1);
  ui.pick('P1-repeatExport', 1);
  assert.equal(follow().independentRepeatExports, 1);
  assert.equal(follow().observedInGame, 0);
  ui.pick('P1-repeatClient', 4);
  assert.equal(follow().observedInGame, 1);
  assert.equal(ui.report().observedInGame, 0);
  ui.byId('P2-days').value = '3';
  ui.pick('P2-returnVisit', 5);
  ui.pick('P2-repeatExport', 1);
  ui.byId('P3-days').value = '4';
  ui.pick('P3-returnVisit', 4);
  ui.pick('P3-repeatExport', 2);
  assert.equal(follow().returned, 3);
  assert.equal(follow().prompted, 1);
  assert.equal(follow().selfInitiated, 2);
  assert.equal(follow().repeatExports, 3);
  assert.equal(follow().assistedRepeatExports, 1);
  assert.equal(follow().independentRepeatExports, 1);
  ui.byId('P4-days').value = '7';
  for (const [index, key] of [
    [1, 'noResponse'],
    [2, 'noGearChange'],
    [3, 'noReturn'],
  ]) {
    ui.pick('P4-returnVisit', index);
    assert.equal(follow()[key], 1);
    assert.equal(follow().pending, 0);
  }
  ui.pick('P4-repeatExport', 1);
  assert.equal(follow().pending, 1);
  assert.equal(follow().repeatExports, 3);
  ui.pick('P4-repeatExport', 0);
  ui.pick('P1-repeatSafety', 2);
  assert.equal(follow().incidents, 1);
  assert.match(ui.byId('later-stop').textContent, /Stop/);
  assert.equal(ui.report().independent, 4);
  assert.equal(ui.report().incidents, 0);
  assert.deepEqual(open().report(), ui.report());
  ui.pick('P1-setup', 3);
  ui.pick('P1-export', 4);
  ui.pick('P1-update', 4);
  ui.pick('P1-safety', 3);
  assert.equal(follow().eligible, 3);
  assert.equal(follow().independentRepeatExports, 0);
  assert.equal(follow().incidents, 1);
  ui.byId('reset').onclick();
  assert.equal(follow().eligible, 0);
  assert.equal(ui.byId('P1-days').value, '');
  assert.equal(data.size, 0);
});

test('legacy first-run fields restore only on an unbound sheet', () => {
  const key = 'loot-forge-study-v1:' + open().byId('candidate').textContent;
  data.set(
    key,
    JSON.stringify({
      'P1-participant': 'First-time guide follower',
      'P1-setup': 'Independent',
      'P1-export': 'Independent',
      'P1-update': 'Independent',
      'P1-safety': 'No unintended hides observed',
      'P1-blocker': 'None',
      'P1-export-seconds': '45',
    }),
  );
  const old = open();
  if (old.byId('archive')) {
    assert.equal(old.report().sha256, old.byId('archive').textContent);
    assert.equal(old.report().records.length, 0);
    assert.ok(data.has(key));
    return;
  }
  assert.equal(old.report().records[0].seconds.export, 45);
  assert.equal(old.report().independent, 1);
  assert.equal(old.report().followUp.pending, 1);
  assert.equal(old.report().followUp.returned, 0);
  assert.equal(old.report().records[0].followUp.elapsedDays, null);
  old.byId('reset').onclick();
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempDisposableSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { runInNewContext } from 'node:vm';
import { parseHTML } from 'linkedom';
import { studyHtml } from '../scripts/usability.mjs';
import { zipSync } from 'fflate';
import { evaluate, report } from '../scripts/readiness.mjs';

// These reports live in memory only. They exercise the decision logic, never release evidence.
function simulation(t) {
  const temp = mkdtempDisposableSync(join(tmpdir(), 'loot-readiness-'));
  t.after(() => temp.remove());
  execFileSync(process.execPath, ['scripts/game-pilot.mjs', temp.path]);
  const pilot = readFileSync(join(temp.path, 'Game pilot.html'), 'utf8');
  const title = pilot.match(
    /<h1>Diablo IV filter check<\/h1><p>([^<]+)<\/p>/,
  )[1];
  const candidate = title.split(' · Catalog ')[0];
  const source = candidate.split(' · ')[1];
  const version = candidate.split(' ')[2];
  const build = title.match(/\d+\.\d+\.\d+\.\d+/)[0];
  const release = {
    source,
    version,
    catalog: { build },
    commit: 'a'.repeat(40),
    channel: 'Portable',
  };
  writeFileSync(join(temp.path, 'release.json'), JSON.stringify(release));
  const archive = 'b'.repeat(64);
  const game = [
    title,
    'Game ' + build + ', PC',
    ...Array.from(
      pilot.matchAll(/data-item="([^"]+)"/g),
      (m) => m[1] + ' Pass',
    ),
    'ZIP SHA-256 ' + archive,
  ].join('\n');
  const records = Array.from({ length: 5 }, (_, i) => ({
    id: 'P' + (i + 1),
    complete: true,
    unsafe: false,
    independent: i !== 4,
    setup: i === 4 ? 'Helped' : 'Independent',
    firstExport: 'Independent',
    update: 'Independent',
    safety: 'No unintended hides observed',
    client: 'Not tested',
    followUp: {
      incident: false,
      eligible: true,
      elapsedDays: 3,
      visit: i === 0 ? 'Returned on own after gear change' : 'No response',
      incomplete: false,
      repeatExport: i === 0 ? 'Observed without help' : 'Pending',
      safety: 'No unintended hides observed',
      independently: i === 0,
    },
  }));
  const review = { commit: release.commit, source, build, sha256: archive };
  for (const [i, k] of [
    'distribution',
    'guide',
    'protection',
    'season',
    'players',
  ].entries())
    review[k] =
      'https://github.com/xKingPanda/LootForge/issues/1#issuecomment-' +
      (100 + i);
  return {
    dir: temp.path,
    release,
    pilot,
    study: { candidate, sha256: archive, records },
    game,
    archive,
    review,
  };
}
const frozen =
  'ca54f5fd2dc02715f56098c7698f7f1756b712edfe9861cc7ea3039f2c3a8552';
test('the frozen study requires a ring decision and isolates practice and fallback observations', (t) => {
  const s = simulation(t);
  const release = {
    ...s.release,
    source: 'fbae4b7f23a8',
    version: '0.9.0-rc.3',
  };
  const html = studyHtml(release, frozen);
  const dir = mkdtempDisposableSync(join(tmpdir(), 'rc3-study-'));
  t.after(() => dir.remove());
  writeFileSync(join(dir.path, 'Usability study.html'), html);
  const result = spawnSync(
    process.execPath,
    ['scripts/usability-test.mjs', dir.path],
    { encoding: 'utf8' },
  );
  assert.equal(result.status, 0, result.stdout + result.stderr);
  assert.match(html, /Shield of Retribution/);
  assert.doesNotMatch(studyHtml(release, s.archive), /Shield of Retribution/);
  assert.throws(
    () => studyHtml({ ...release, source: 'b'.repeat(12) }, frozen),
    /mismatch/,
  );
});

test('an unrelated sheet or a visible ring alone cannot clear the frozen study', (t) => {
  const s = simulation(t);
  s.archive = s.review.sha256 = s.study.sha256 = frozen;
  s.game = s.game.replace('b'.repeat(64), frozen);
  assert.equal(evaluate(s).ready, false);
  s.study.protocol = 'rc3-endgame-v1';
  for (const row of s.study.records) row.ring = 'Choice and preview verified';
  assert.equal(evaluate(s).ready, true);
  s.study.records[0].ring = 'Preview only';
  assert.equal(evaluate(s).ready, false);
});

test('changing both the ZIP and its review cannot transfer observations', (t) => {
  const s = simulation(t);
  const archive = 'c'.repeat(64);
  const swapped = { ...s, archive, review: { ...s.review, sha256: archive } };
  assert.equal(evaluate(swapped).ready, false);
  assert.equal(evaluate(s).ready, true);
  const game = s.game.replace(s.archive, archive);
  const study = { ...s.study, sha256: archive };
  assert.equal(evaluate({ ...swapped, game }).ready, false);
  assert.equal(evaluate({ ...swapped, study }).ready, false);
  assert.equal(evaluate({ ...swapped, game, study }).ready, true);
  assert.equal(
    evaluate({ ...s, study: { ...s.study, sha256: undefined } }).ready,
    false,
  );
  assert.equal(
    evaluate({ ...s, game: s.game.replace('ZIP SHA-256 ' + s.archive, '') })
      .ready,
    false,
  );
  assert.equal(
    evaluate({ ...s, game: s.game + '\nZIP SHA-256 ' + archive }).ready,
    false,
  );
});

test('two ZIPs with identical files produce isolated studies and distinct game reports', (t) => {
  const s = simulation(t);
  const temp = mkdtempDisposableSync(join(tmpdir(), 'loot-forms-'));
  t.after(() => temp.remove());
  const localStorage = new Map();
  const storage = {
    getItem: (key) => localStorage.get(key),
    setItem: (key, value) => localStorage.set(key, value),
  };
  const open = (dir, file) => {
    const { document, window } = parseHTML(
      readFileSync(join(dir, file), 'utf8'),
    );
    runInNewContext(document.querySelector('script').textContent, {
      document,
      localStorage: storage,
    });
    return {
      document,
      window,
      report: () => document.getElementById('report').value,
    };
  };
  const files = {
    'release.json': readFileSync(join(s.dir, 'release.json')),
    'Game pilot.html': readFileSync(join(s.dir, 'Game pilot.html')),
  };
  const prepare = (zip, dir) =>
    spawnSync(process.execPath, ['scripts/evidence.mjs', s.dir, zip, dir], {
      encoding: 'utf8',
    });
  for (const level of [0, 6]) {
    const zip = join(temp.path, level + '.zip');
    const dir = join(temp.path, 'forms-' + level);
    const data = zipSync(files, { level });
    writeFileSync(zip, data);
    const sha256 = createHash('sha256').update(data).digest('hex');
    const prepared = prepare(zip, dir);
    assert.equal(prepared.status, 0, prepared.stderr);
    const game = open(dir, 'Game pilot.html');
    const lines = game.report().split('\n');
    assert.equal(lines.filter((line) => line.endsWith(' Pending')).length, 33);
    assert.ok(lines.includes('ZIP SHA-256 ' + sha256));
    for (const code of ['0', 'A', 'B', 'C', 'D']) {
      const el = game.document.getElementById('code' + code);
      assert.ok(
        el.value.length > 0 && s.pilot.includes('>' + el.value + '</textarea>'),
      );
    }
    const study = open(dir, 'Usability study.html');
    const report = JSON.parse(study.report());
    assert.equal(report.sha256, sha256);
    assert.equal(report.records.length, 0);
    const participant = study.document.getElementById('P1-participant');
    participant.options[1].selected = true;
    participant.dispatchEvent(
      new study.window.Event('change', { bubbles: true }),
    );
    assert.equal(
      JSON.parse(open(dir, 'Usability study.html').report()).records.length,
      1,
    );
    assert.notEqual(prepare(zip, dir).status, 0);
    const strict = () =>
      spawnSync(
        process.execPath,
        ['scripts/readiness.mjs', s.dir, temp.path, zip, '--strict'],
        { encoding: 'utf8' },
      );
    const review = { ...s.review, sha256 };
    writeFileSync(join(temp.path, 'review.json'), JSON.stringify(review));
    assert.equal(strict().status, 2);
    writeFileSync(
      join(temp.path, 'study.json'),
      JSON.stringify({ ...s.study, sha256 }),
    );
    assert.equal(strict().status, 2);
    writeFileSync(
      join(temp.path, 'game.txt'),
      s.game.replace(s.archive, sha256),
    );
    const complete = strict();
    assert.equal(complete.status, 0, complete.stderr);
    assert.match(complete.stdout, /Ready for human review/);
  }
  const zip = join(temp.path, '6.zip');
  writeFileSync(
    join(s.dir, 'release.json'),
    JSON.stringify({ ...s.release, commit: 'd'.repeat(40) }),
  );
  const mismatch = prepare(zip, join(temp.path, 'wrong'));
  assert.notEqual(mismatch.status, 0);
  assert.match(mismatch.stderr, /ZIP content does not match/);
});
test('a fresh real pilot starts on HOLD, strict exits 2 and malformed input fails', (t) => {
  const s = simulation(t);
  for (const strict of [true, false]) {
    const run = spawnSync(
      process.execPath,
      ['scripts/readiness.mjs', s.dir, ...(strict ? ['--strict'] : [])],
      { encoding: 'utf8' },
    );
    assert.equal(run.status, strict ? 2 : 0);
    assert.match(run.stdout, /HOLD/);
  }
  assert.throws(() => evaluate({ ...s, pilot: '' }), /do not match/);
});
test('only complete evidence qualifies for review and mismatched, failed or repeated pilot rows block it', (t) => {
  const s = simulation(t);
  assert.equal(evaluate(s).ready, true);
  assert.match(report(evaluate(s)), /human review/);
  for (const game of [
    s.game.replace('self-import Pass', 'self-import Fail'),
    s.game.replace('D Rare helm Pass', 'D Rare helm Pending'),
    s.game.replace(s.release.catalog.build, '0.0.0.1'),
    s.game + '\nA import Fail',
    s.game.replace('Game ' + s.release.catalog.build, 'Game 1.2.3.4'),
  ])
    assert.equal(evaluate({ ...s, game }).ready, false);
  assert.equal(evaluate({ ...s, archive: 'c'.repeat(64) }).ready, false);
  assert.equal(
    evaluate({ ...s, review: { ...s.review, guide: null } }).ready,
    false,
  );
});
test('a repeated player, coached return, absent study or safety incident cannot be hidden by aggregate claims', (t) => {
  const s = simulation(t);
  assert.equal(evaluate({ ...s, study: null }).ready, false);
  for (const change of [
    (r) => (r[0].id = 'P2'),
    (r) => (r[1].complete = false),
    (r) => (r[0].firstExport = 'Helped'),
    (r) => (r[0].followUp.visit = 'Returned after a reminder or request'),
    (r) => (r[0].followUp.elapsedDays = null),
    (r) => (r[3].followUp.client = 'Unexpected hide'),
    (r) => (r[3].client = 'Unexpected hide'),
  ]) {
    const study = structuredClone(s.study);
    change(study.records);
    assert.equal(evaluate({ ...s, study }).ready, false);
  }
});

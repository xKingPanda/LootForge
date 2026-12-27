import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempDisposableSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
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
  assert.equal(evaluate({ ...s, study: { ...s.study, sha256: undefined } }).ready, false);
  assert.equal(evaluate({ ...s, game: s.game.replace('ZIP SHA-256 ' + s.archive, '') }).ready, false);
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

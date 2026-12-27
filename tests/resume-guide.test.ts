import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { DOMParser as TestDOMParser } from 'linkedom';
import { applyStage, newBuild, setSlotStage } from '../data/index';
import { matchingBuilds } from '../importers/resume-guide';
import { importWithVariants, switchVariant } from '../importers/variants';
import shield from './fixtures/requested-builds/maxroll-shield-of-retribution-paladin-guide.json';

function saved(file: string) {
  const html = readFileSync(
    'tests/fixtures/planners/' + file + '.html',
    'utf8',
  );
  const original = globalThis.DOMParser;
  try {
    Object.assign(globalThis, { DOMParser: TestDOMParser });
    return importWithVariants(html).build;
  } finally {
    if (original) globalThis.DOMParser = original;
    else Reflect.deleteProperty(globalThis, 'DOMParser');
  }
}

void test('a pasted guide returns the current edits before other saved builds without changing them', () => {
  const link =
    'https://maxroll.gg/d4/build-guides/shield-of-retribution-paladin-guide';
  const imported = applyStage(
    importWithVariants(shield, link).build,
    'starter',
  );
  const current = setSlotStage(imported, 'Ring 1', 'gaps');
  const another = { ...imported, id: 'second' };
  const older = { ...another, id: 'third' };
  const list = [another, imported, older];
  const before = structuredClone([current, list]);
  const results = matchingBuilds(
    link.replace('https://', 'https://www.') + '/?utm_source=example',
    current,
    list,
  );
  assert.deepEqual(results, [current, another, older]);
  assert.equal(results[0], current);
  assert.equal(results[1], another);
  assert.deepEqual([current, list], before);
  assert.deepEqual(matchingBuilds(link, newBuild(), [another]), [another]);
  for (const patch of [
    { source: undefined },
    { season: 'Season 15' },
    { season: 'Archived example' },
    { dataVersion: 'obsolete' },
    { source: link + '-other' },
  ])
    assert.deepEqual(matchingBuilds(link, { ...current, ...patch }, []), []);
});

void test('Maxroll planner links require the requested active profile even after switching', () => {
  const build = saved('maxroll');
  const link = 'https://maxroll.gg/d4/planner/abc123';
  const starter = switchVariant(build, '0');
  assert.deepEqual(matchingBuilds(link + '#1', build, [starter]), [starter]);
  assert.deepEqual(matchingBuilds(link + '/#2', starter, [build]), [build]);
  for (const wrong of ['#0', '#3', '#x', '?season=15#2', '?other=2', '4#2'])
    assert.deepEqual(matchingBuilds(link + wrong, build, []), []);
});

void test('Mobalytics resolves active and workspace selectors and declines conflicting or unprovable sections', () => {
  const base = 'https://mobalytics.gg/diablo-4/builds/variants';
  const first = saved('mobalytics');
  const second = switchVariant(first, '4');
  assert.deepEqual(
    matchingBuilds(base + '?activeVariantId=7', second, [first]),
    [first],
  );
  assert.deepEqual(
    matchingBuilds(base + '?ws-build=activeVariantId%2C4%2Ctab%2C1', first, [
      second,
    ]),
    [second],
  );
  for (const query of [
    '?activeVariantId=7&ws-test=activeVariantId,4',
    '?activeVariantId=',
    '?ws-test=activeVariantId',
    '#section-2-equipment-0',
  ])
    assert.deepEqual(matchingBuilds(base + query, first, [second]), []);
  const section = base + '#section-2-equipment-0';
  assert.deepEqual(
    matchingBuilds(section, { ...first, source: section }, []),
    [],
  );
});

void test('D4Builds loadouts stay separate and InfinityBuilds uses the active named identifier', () => {
  const starter = saved('d4builds-starter');
  const end = saved('d4builds-endgame');
  const d4 = 'https://www.d4builds.gg/builds/example';
  assert.deepEqual(matchingBuilds(d4, end, [starter]), [starter]);
  assert.deepEqual(matchingBuilds(d4 + '?var=1', starter, [end]), [end]);
  assert.deepEqual(matchingBuilds(d4 + '?var=1&var=0', starter, [end]), []);
  const gear = saved('infinitybuilds');
  const link = 'https://infinitybuilds.gg/builds/example?v=';
  assert.deepEqual(matchingBuilds(link + 'b', gear, [end]), [gear]);
  assert.deepEqual(matchingBuilds(link + 'v-b', gear, []), [gear]);
  assert.deepEqual(matchingBuilds(link + 'a', gear, []), []);
  assert.deepEqual(matchingBuilds(link + 'b&v=a', gear, []), []);
});

void test('only supported guide routes qualify, even when a backup contains a matching unsafe URL', () => {
  const gear = saved('icy-veins');
  const link = 'https://icy-veins.com/d4/guides/druid-example';
  assert.deepEqual(matchingBuilds(link, gear, []), [gear]);
  for (const url of [
    '',
    'example',
    'https://mobalytics.gg/',
    'https://maxroll.gg/d4/',
    'https://maxroll.gg/d4/planner/invalid/path',
    'https://user@icy-veins.com/d4/guides/druid-example',
    'https://icy-veins.com.evil.test/d4/guides/druid-example',
    'https://icy-veins.com:8080/d4/guides/druid-example',
    link.replace('https:', 'http:'),
  ])
    assert.deepEqual(matchingBuilds(url, { ...gear, source: url }, []), []);
});

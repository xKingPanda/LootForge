import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { browserBuildKey } from '../importers/guide-link';
import { parseBuildLink } from '../importers/paste-link';
import { guideKey } from '../importers/recent-guide';
import { matchingBuilds } from '../importers/resume-guide';
import { importWithVariants } from '../importers/variants';
import shield from './fixtures/requested-builds/maxroll-shield-of-retribution-paladin-guide.json';

const planner = 'https://maxroll.gg/d4/planner/abc123';
const guide =
  'https://maxroll.gg/d4/build-guides/shield-of-retribution-paladin-guide';
const moba = 'https://mobalytics.gg/diablo-4/builds/variants';
const d4 = 'https://d4builds.gg/builds/test/';
const infinity = 'https://www.infinitybuilds.gg/en/builds/druiD-x';

function accepted(text: string, expected: string) {
  const parsed = parseBuildLink(text);
  if ('error' in parsed) assert.fail(parsed.error);
  assert.equal(parsed.url, expected);
  assert.deepEqual(parseBuildLink(parsed.url), parsed);
  return parsed.url;
}

function reject(...inputs: string[]) {
  for (const input of inputs) {
    const parsed = parseBuildLink(input);
    assert.ok(
      'error' in parsed && parsed.error.length > 0,
      input.slice(0, 120),
    );
    assert.ok(!('url' in parsed));
  }
}

void test('chat formatting and sentence punctuation never change the Maxroll planner profile', () => {
  const link = planner + '#2';
  for (const text of [
    link + '.',
    'Try this Paladin build\n<' + link + '>\nMy private notes',
    '[Midgame](' + link + ').',
    'I use (' + link + ') for leveling.',
    '“' + link + '”',
    'Build — ' + link + ', then copy the code.',
    '**' + link + '**',
  ])
    accepted(text, link);
  const parsed = accepted(
    'My setup: ' + planner + '?utm_source=discord#2!',
    link,
  );
  const build = importWithVariants(shield, parsed).build;
  assert.equal(build.variant, 'Midgame');
  assert.deepEqual(matchingBuilds(parsed, build, []), [build]);
  assert.equal(
    guideKey(accepted(guide + '?utm_source=x&fbclid=a', guide)),
    guideKey(guide),
  );
});

void test('workspace selectors, equipment links and scoped cache parameters survive cleanup', () => {
  const url = moba + '?ws-build=activeVariantId%2C4%2Ctab%2C1';
  const clean = accepted(url + '&utm_medium=chat', url);
  const html = readFileSync('tests/fixtures/planners/mobalytics.html', 'utf8');
  assert.equal(importWithVariants(html, clean).build.variant, 'Endgame');
  const fragment = moba + '?activeVariantId=7#section-1-equipment-0';
  accepted('My guide: <' + fragment + '>', fragment);
  const loadout = accepted(d4 + '?utm_campaign=x&var=1&gclid=y', d4 + '?var=1');
  assert.notEqual(guideKey(loadout), guideKey(d4));
  assert.equal(browserBuildKey(loadout), 'd4builds.gg/builds/test?var=1');
  const english = accepted(
    infinity + '?v=v-build&fbclid=x',
    infinity + '?v=v-build',
  );
  assert.equal(
    browserBuildKey(english),
    'infinitybuilds.gg/builds/druiD-x?v=v-build',
  );
  const bare = 'https://infinitybuilds.gg/builds/druiD-x';
  accepted(bare, bare);
  const icy = 'https://www.icy-veins.com/d4/guides/druid-build/';
  accepted(icy + '?season=16&utm_source=x#gear', icy + '?season=16#gear');
});

void test('reject ambiguous shares and never choose a secondary link or a credentialed host', () => {
  reject(
    '',
    'no link',
    'maxroll.gg/d4/planner/test',
    guide + '\n' + planner,
    'https://example.com then ' + guide,
    planner + ' http://example.com',
    guide + ' www.example.com',
    'maxroll.gg/d4/planner/a and ' + guide,
    guide + '?next=' + moba,
    'https://elsewhere.test/?x=' + planner,
    planner.replace('https:', 'http:'),
    planner.replace('https:', 'ftp:'),
    planner.replace('maxroll', 'user:pass@maxroll'),
    planner.replace('maxroll', '@maxroll'),
    planner.replace('maxroll.gg', 'maxroll.gg.evil.test'),
    planner.replace('maxroll.gg', 'maxroll.gg:1234'),
    planner + '?' + 'x'.repeat(2000),
  );
});

void test('malformed routes or selectors cannot silently import the default variant', () => {
  reject(
    'https://maxroll.gg/',
    planner + '/extra',
    planner + '#0',
    planner + '#2abc',
    planner.replace('/d4/', '/other/%2e%2e/d4/'),
    planner + '?bad=%xx',
    'https://mobalytics.gg/diablo-4/builds/',
    moba + '?activeVariantId=',
    moba + '?activeVariantId=1&activeVariantId=2',
    moba + '?activeVariantId=1&activeVariantId=1',
    moba + '?ws-a=activeVariantId,1&activeVariantId=2',
    moba + '?ws-a=activeVariantId,',
    moba + '#section-1-equipment-x',
    'https://d4builds.gg/account',
    d4 + '?var=a',
    d4 + '??var=2',
    d4 + '?var=1&var=2',
    'https://icy-veins.com/d4/',
    infinity + '?v=',
    infinity + '?v=a&v=b',
    infinity.replace('/en/', '/de/'),
  );
});

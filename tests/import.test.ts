import test from 'node:test';
import assert from 'node:assert/strict';
import { POST } from '../app/api/import/route';
import { importWithVariants, switchVariant } from '../importers/variants';
import fixture from './fixtures/maxroll-shield-charge-current.json';

const planner = 'https://maxroll.gg/d4/planner/i339l008';
const guide = 'https://maxroll.gg/d4/build-guides/shield-charge-paladin-guide';
const request = (url: string) =>
  POST(
    new Request('http://localhost/api/import', {
      method: 'POST',
      body: JSON.stringify({ url }),
    }),
  );

void test('Razorplate charm keeps its native passive power separate from required stats', () => {
  const { build } = importWithVariants(
    {
      class: 'Paladin',
      data: {
        profiles: [{ items: { 1: 1 } }],
        items: {
          1: {
            id: 'Talisman_Charm_Unique_Chest_Unique_Generic_100',
            explicits: [{ nid: 1215063 }, { nid: 99999999 }],
          },
        },
      },
    },
    planner,
  );
  const charm = build.equipment.find((slot) => slot.slot === 'Charm 1')!;
  assert.deepEqual(charm.specificIds, [2584003]);
  assert.deepEqual(charm.notes, ['Item power: Chest_Unique_Generic_100']);
  assert.deepEqual(charm.affixes, []);
  assert.deepEqual(charm.unresolved, ['99999999']);
});

void test('Maxroll planner links use one-based profile numbers and retain season', () => {
  const source = { ...fixture, season: 16 };
  const { build } = importWithVariants(source, planner + '#1');
  assert.equal(build.variant, 'Starter');
  assert.equal(build.season, 'Season 16');
  assert.equal(switchVariant(build, '2').variant, 'Endgame');
  assert.equal(
    importWithVariants(source, planner + '#2').build.variant,
    'Midgame',
  );
  assert.throws(() => importWithVariants(source, planner + '#99'), /variant/);
});

void test('Maxroll guide follows its linked setup and rejects conflicting links', async (t) => {
  let html = '<a href="' + planner + '#1">Starter</a>';
  const calls: string[] = [];
  t.mock.method(globalThis, 'fetch', async (url: string) => {
    calls.push(url);
    return url === guide ? new Response(html) : Response.json(fixture);
  });
  const result = await request(guide);
  assert.equal(result.status, 200);
  const { payload, variant } = await result.json();
  assert.equal(
    importWithVariants(payload, guide, variant).build.variant,
    'Starter',
  );
  assert.deepEqual(calls, [
    guide,
    'https://planners.maxroll.gg/profiles/load/d4/i339l008',
  ]);
  for (const link of [planner + '#2', planner + 'x']) {
    html = planner + '#1 ' + link;
    const conflict = await request(guide);
    assert.equal(conflict.status, 422);
    assert.match((await conflict.json()).error, /several setups/);
  }
  assert.equal(calls.length, 4);
});

void test('Blocked and unsupported planner responses explain how to recover', async (t) => {
  const replies = [
    new Response(null, { status: 403 }),
    new Response(null, {
      status: 302,
      headers: { location: 'https://example.com/other' },
    }),
    new Response('<html>Unexpected page</html>'),
  ];
  t.mock.method(globalThis, 'fetch', async () => replies.shift());
  for (const reason of [
    /HTML/,
    /unsupported address/,
    /did not return a planner/,
  ]) {
    const result = await request(planner);
    assert.equal(result.status, 422);
    assert.match((await result.json()).error, reason);
  }
});

import assert from 'node:assert/strict';
import test from 'node:test';
import { applyStage } from '../data/index';
import tables from '../data/farm-sources.json';
import { seasonStart } from '../filter/season-start';
import { farmPlan, routeFor } from '../filter/farm-routes';
import { unavailableItem } from '../filter/seasonal';
import { gateFor, selectRun, supplies } from '../filter/farm-run';
import { carryFarmAccess, farmKey, readAccess } from '../storage/farm-access';
import { refreshBuild } from '../importers/refresh';
import { copyBuild } from '../storage/saved-builds';
import { seasonTargets } from '../filter/season-targets';
import { nextUpgrade } from '../filter/upgrade';
import { importWithVariants, switchVariant } from '../importers/variants';
import { validatedCode } from '../filter/codec';
import { compile } from '../filter/compiler';
import paladin from './fixtures/requested-builds/maxroll-shield-of-retribution-paladin-guide.json';
import druid from './fixtures/requested-builds/maxroll-trampleslide-druid-guide.json';

function starter() {
  const b = applyStage(
    importWithVariants(paladin, 'https://maxroll.gg/d4/planner/test').build,
    'starter',
  );
  const plan = seasonStart(b);
  assert.ok(plan?.kind === 'guide');
  return plan.next;
}

void test('the best run depends on keys, difficulty and the missing targets in this profile', () => {
  const build = applyStage(
    importWithVariants(druid, 'https://maxroll.gg/d4/planner/test').build,
    'starter',
  );
  const code = validatedCode(compile(build).filter);
  const { now } = farmPlan(build);
  const before = structuredClone(now);
  assert.equal(selectRun(now, {}), undefined);
  assert.equal(selectRun(now, { difficulty: 12 }), undefined);
  assert.equal(selectRun(now, { keys: ['lair'] }), undefined);
  assert.equal(selectRun(now, { difficulty: 0, keys: ['lair'] }), undefined);
  assert.equal(
    selectRun(now, { difficulty: 1, keys: ['lair'] })?.route.id,
    'grigoire',
  );
  assert.equal(
    selectRun(now, { difficulty: 1, keys: ['greater'] })?.route.id,
    'duriel',
  );
  assert.equal(
    selectRun(now, { difficulty: 1, keys: ['compass'] })?.route.id,
    'bartuc',
  );
  assert.equal(selectRun(now, { difficulty: 9, keys: ['coins'] }), undefined);
  assert.equal(
    selectRun(now, { difficulty: 10, keys: ['coins'] })?.route.id,
    'council',
  );
  const found = nextUpgrade(build, 'Two-handed weapon', 'found');
  if ('reason' in found) assert.fail(found.reason);
  assert.equal(
    selectRun(farmPlan(found.next).now, { difficulty: 12, keys: ['lair'] }),
    undefined,
  );
  assert.deepEqual(now, before);
  assert.equal(validatedCode(compile(build).filter), code);
});

void test('a Unique leaves the linked Mythic run available until that quality drops', () => {
  const build = applyStage(
    importWithVariants(druid, 'https://maxroll.gg/d4/planner/test').build,
    'starter',
  );
  const stage = seasonStart(build);
  assert.ok(stage?.kind === 'guide');
  const unique = nextUpgrade(stage.next, 'Two-handed weapon', 'found');
  if ('reason' in unique) assert.fail(unique.reason);
  const pick = selectRun(farmPlan(unique.next).next, {
    difficulty: 1,
    keys: ['lair'],
  });
  assert.equal(pick?.route.id, 'grigoire');
  assert.equal(pick?.targets[0].rarity, 32);
  assert.equal(pick?.targets[0].obtained, false);
  const mythic = nextUpgrade(unique.next, 'Two-handed weapon', 'mythic');
  if ('reason' in mythic) assert.fail(mythic.reason);
  assert.equal(
    selectRun(farmPlan(mythic.next).next, { difficulty: 1, keys: ['lair'] }),
    undefined,
  );
});

void test('shared targets break ties and incomplete access never promotes a locked run', () => {
  const { now, next } = farmPlan(starter());
  const boss = now.find((g) => g.route.id === 'duriel')!;
  const council = next.find((g) => g.route.id === 'council')!;
  const groups = [council, boss];
  assert.equal(
    selectRun(groups, { difficulty: 12, keys: ['coins', 'greater'] }),
    boss,
  );
  assert.equal(selectRun(next, { difficulty: 12, keys: ['crux'] }), undefined);
  assert.equal(
    selectRun(next, { difficulty: 10, keys: ['crux', 'lord'] })?.route.id,
    'mephisto',
  );
  assert.equal(
    selectRun(next, { difficulty: 9, keys: ['crux', 'lord'] }),
    undefined,
  );
  assert.equal(selectRun(groups, { difficulty: 10, keys: [] }), undefined);
  assert.equal(
    selectRun(
      now.filter((g) => g !== boss),
      { difficulty: 12, keys: ['greater', 'lair'] },
    ),
    undefined,
  );
});

void test('The Pit is a fallback for missing Charms when entry is confirmed', () => {
  const { now } = farmPlan(starter());
  const pit = now.find((g) => g.route.id === 'talisman')!;
  assert.equal(selectRun(now, { difficulty: 1, keys: ['lord'] }), undefined);
  assert.equal(selectRun(now, { difficulty: 1, keys: ['stones'] }), undefined);
  assert.equal(
    selectRun(now, { difficulty: 1, keys: ['lord', 'stones'] }),
    pit,
  );
  assert.equal(
    selectRun(now, { difficulty: 1, keys: ['lord', 'stones', 'greater'] })
      ?.route.id,
    'duriel',
  );
  for (const t of pit.targets) t.obtained = true;
  assert.equal(
    selectRun(now, { difficulty: 1, keys: ['lord', 'stones'] }),
    undefined,
  );
});

void test('farm access follows profiles within a build and ignores corrupt or unsupported settings', (t) => {
  const start = starter();
  const key = farmKey(start);
  assert.equal(key, farmKey(switchVariant(start, farmPlan(start).linkedId!)));
  assert.notEqual(key, farmKey(starter()));
  const prev = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const saved = new Map<string, string>();
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (k: string) => saved.get(k) ?? null,
      setItem: (k: string, v: string) => saved.set(k, v),
    },
  });
  t.after(() => {
    if (prev) Object.defineProperty(globalThis, 'localStorage', prev);
    else Reflect.deleteProperty(globalThis, 'localStorage');
  });
  for (const value of [
    '{',
    'null',
    '{"difficulty":13}',
    '{"difficulty":"1"}',
    '{"keys":["toString"]}',
    '{"keys":"greater"}',
  ]) {
    saved.set(key, value);
    assert.deepEqual(readAccess(key), {});
  }
  const access = { difficulty: 10, keys: ['coins'] };
  saved.set(key, JSON.stringify(access));
  const copy = copyBuild(start);
  assert.notEqual(farmKey(copy), key);
  assert.equal(readAccess(farmKey(copy)).keys, undefined);
  const fresh = importWithVariants(
    paladin,
    'https://maxroll.gg/d4/planner/test',
  ).build;
  const refreshed = refreshBuild(start, fresh, start).build;
  assert.ok(carryFarmAccess(start, refreshed));
  assert.deepEqual(readAccess(farmKey(refreshed)), access);
  const later = { ...refreshed, season: 'Season 17' };
  assert.ok(carryFarmAccess(start, later));
  assert.equal(readAccess(farmKey(later)).difficulty, undefined);
});

void test('a seasonal route applies only to matching item IDs, including same-name charms', () => {
  const t = seasonTargets(starter()).targets[0];
  const route = (ids: number[], rarity = 16) =>
    routeFor({ ...t, ids, rarity }).id;
  assert.equal(route([208264]), 'lair-bosses');
  assert.equal(route([2583994]), 'cube');
  assert.equal(route([2583994], 32), 'talisman');
  assert.equal(route([2684195]), 'council');
  assert.equal(route([2622269]), 'mephisto');
  assert.equal(route([2684354]), 'uber-diablo');
  assert.equal(route([609820, 2646291]), 'shared-mythics');
  assert.equal(route([2430686]), 'duriel');
  assert.equal(route([223465]), 'legacy');
  assert.equal(route([2676290]), 'disabled');
  assert.ok(unavailableItem(2676290));
  for (const ids of [[-1], [609820, 208264], [609820, -1], [2583994, 2673878]])
    assert.equal(route(ids), 'unverified');
});

void test('season 16 tables assign each native ID once and keep boss locations and costs', () => {
  assert.equal(tables.season, 16);
  const ids = new Set<number>();
  for (const source of tables.sources) {
    assert.ok(source.url.startsWith('https://'));
    if (source.kind === 'boss') {
      assert.ok(source.location && source.cost);
      const gate = gateFor({ ...source, kind: 'boss' });
      assert.ok(gate && source.cost.includes(supplies[gate.key]));
    }
    for (const id of source.items) {
      assert.ok(!ids.has(id));
      ids.add(id);
    }
  }
  assert.equal(ids.size, 278);
});

void test('planning leaves the export unchanged and distinguishes the next quality from an item in hand', () => {
  const b = starter();
  const code = validatedCode(compile(b).filter);
  const before = structuredClone(b);
  const plan = farmPlan(b);
  assert.equal(plan.now[0].route.id, 'duriel');
  assert.ok(plan.next.some((g) => g.route.id === 'council'));
  assert.ok(plan.next.some((g) => g.route.id === 'mephisto'));
  assert.ok(!plan.now.some((g) => g.route.id === 'council'));
  assert.ok(
    ![...plan.now, ...plan.next]
      .flatMap((g) => g.targets)
      .some((t) => t.ids.some(unavailableItem)),
  );
  assert.deepEqual(b, before);
  assert.equal(validatedCode(compile(b).filter), code);
  const upgraded = nextUpgrade(b, 'Boots', 'found');
  if ('reason' in upgraded) assert.fail(upgraded.reason);
  const later = farmPlan(upgraded.next);
  assert.equal(
    later.now.flatMap((g) => g.targets).find((t) => t.slot === 'Boots')
      ?.obtained,
    true,
  );
  const wanted = later.next
    .flatMap((g) => g.targets)
    .find((t) => t.slot === 'Boots');
  assert.equal(wanted?.rarity, 32);
  assert.equal(wanted?.canUpdate, false);
  const pause = nextUpgrade(upgraded.next, 'Boots', 'pause');
  if ('reason' in pause) assert.fail(pause.reason);
  const rest = farmPlan(pause.next);
  assert.ok(rest.paused.some((t) => t.slot === 'Boots'));
  assert.ok(
    !rest.now.flatMap((g) => g.targets).some((t) => t.slot === 'Boots'),
  );
});

void test('unresolved or ambiguous linked goals never count as a complete transition', () => {
  const b = starter();
  const linked = b.variants!.entries.find((e) => e.name === b.journey!.linked)!;
  linked.build!.equipment.find((s) => s.slot === 'Seal')!.unresolved = [
    'Unknown',
  ];
  assert.ok(farmPlan(b).skippedNext.includes('Seal'));
  b.variants!.entries.push({ ...linked, id: 'duplicate' });
  assert.equal(farmPlan(b).linkedId, undefined);
  assert.deepEqual(farmPlan(b).next, []);
});

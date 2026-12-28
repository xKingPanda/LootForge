import assert from 'node:assert/strict';
import test, { type TestContext } from 'node:test';
import { applyStage } from '../data/index';
import { manualSetup } from '../filter/manual-setup';
import { seasonStart, suggestSeasonStart } from '../filter/season-start';
import { planUpgrades } from '../filter/upgrade-plan';
import { refreshBuild } from '../importers/refresh';
import { importWithVariants, switchVariant } from '../importers/variants';
import { parseConfig } from '../storage/index';
import { lastUpgrade, saveLastUpgrade } from '../storage/last-upgrade';
import {
  draftKey,
  readUpgradeSelection,
  revision,
  saveUpgradeDraft,
} from '../storage/upgrade-draft';
import type { Build, SlotGoals } from '../types/index';
import shield from './fixtures/requested-builds/maxroll-shield-of-retribution-paladin-guide.json';

function memory(t: TestContext) {
  const prior = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const map = new Map<string, string>();
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (key: string) => map.get(key) ?? null,
      setItem: (key: string, value: string) => map.set(key, value),
      removeItem: (key: string) => map.delete(key),
    },
  });
  t.after(() => {
    if (prior) Object.defineProperty(globalThis, 'localStorage', prior);
    else Reflect.deleteProperty(globalThis, 'localStorage');
  });
  return map;
}

const fresh = () =>
  importWithVariants(shield, 'https://maxroll.gg/d4/planner/test').build;
const linked = () => applyStage(fresh(), 'starter');
const single = () => ({ ...fresh(), variants: undefined });
const suggestions = () =>
  suggestSeasonStart(applyStage(single(), 'starter'), ['Boots']);
function starter() {
  const plan = seasonStart(linked());
  assert.ok(plan?.kind === 'guide');
  return plan.next;
}
function update(b: Build, goals: SlotGoals, chasing: string[] = []) {
  const plan = planUpgrades(
    b,
    [...Object.keys(goals), ...chasing],
    chasing,
    goals,
  );
  if ('reason' in plan) assert.fail(plan.slot + ' ' + plan.reason);
  return plan;
}
const reload = (b: Build) => parseConfig(JSON.stringify(b));
const slot = (b: Build, name = 'Boots') =>
  b.equipment.find((s) => s.slot === name)!;
const code = (b: Build) => manualSetup(b, null).code;
const goals: SlotGoals = {
  Boots: 'found',
  Gloves: 'final',
  'Charm 6': 'pause',
};

void test('personal choices stay scoped to their profile and cannot be silently replaced by another action', (t) => {
  const data = memory(t);
  const b = starter();
  const chasing = ['Pants'];
  const slots = [...Object.keys(goals), ...chasing];
  assert.ok(saveUpgradeDraft(b, slots, chasing, goals));
  assert.deepEqual(readUpgradeSelection(reload(b)), { slots, chasing, goals });
  const other = switchVariant(b, linked().variants!.activeId);
  assert.deepEqual(readUpgradeSelection(other).slots, []);
  const key = draftKey(b);
  const raw = data.get(key)!;
  data.set(key, raw.replace('"found"', '"pause"'));
  assert.deepEqual(readUpgradeSelection(b).slots, []);
  for (const bad of [
    { Pants: 'pause' },
    { Helm: 'final' },
    { Boots: 'resume' },
    { 'Charm 6': 'found' },
  ] as SlotGoals[])
    assert.equal(saveUpgradeDraft(b, slots, chasing, bad), false);
});

void test('undo replays a mixed batch after reload and can undo a resume without losing a prior upgrade', (t) => {
  const data = memory(t);
  const b = starter();
  const plan = update(b, goals, ['Pants']);
  assert.ok(saveLastUpgrade(b, plan));
  const next = reload(plan.next);
  const previous = lastUpgrade(next)?.restore();
  assert.ok(previous);
  assert.equal(code(previous), code(b));
  assert.deepEqual(previous.equipment, reload(b).equipment);
  const [key, raw] = [...data][0];
  data.set(key, raw.replace('"found"', '"pause"'));
  assert.equal(lastUpgrade(next), null);
  const resume = update(next, { 'Charm 6': 'resume' });
  assert.ok(saveUpgradeDraft(next, ['Charm 6'], [], { 'Charm 6': 'resume' }));
  assert.deepEqual(readUpgradeSelection(reload(next)).goals, {
    'Charm 6': 'resume',
  });
  assert.ok(saveLastUpgrade(next, resume));
  const paused = lastUpgrade(reload(resume.next))?.restore();
  assert.ok(paused);
  assert.equal(code(paused), code(next));
  assert.ok(slot(paused, 'Charm 6').paused);
  assert.ok(slot(paused).obtained);
});

void test('RC11 named-only undo still restores its linked temporary slot', (t) => {
  const data = memory(t);
  const before = starter();
  const next = reload(update(before, {}, ['Boots']).next);
  delete slot(next).linkedTarget;
  data.set(
    draftKey(before) + '.last',
    JSON.stringify({
      items: [slot(before)],
      name: before.name,
      code: code(before),
      revision: revision(next, ['Boots']),
    }),
  );
  const restored = lastUpgrade(next)?.restore();
  assert.ok(restored);
  assert.equal(code(restored), code(before));
});

void test('refresh retains acquired, paused and final targets in linked, Starter and suggestion profiles', () => {
  for (const [setup, load] of [
    [linked, fresh],
    [starter, fresh],
    [suggestions, single],
  ] as const) {
    const original = setup();
    const next = update(original, goals).next;
    const paused = update(next, { Boots: 'pause' }).next;
    for (const state of [next, paused]) {
      const { build, notes } = refreshBuild(reload(state), load(), original);
      assert.deepEqual(notes, []);
      const after = reload(build);
      assert.equal(code(after), code(state));
      assert.ok(slot(after).obtained);
      assert.equal(slot(after).paused, slot(state).paused);
      assert.equal(slot(after, 'Gloves').stageOverride, 'final');
      assert.ok(slot(after, 'Charm 6').paused);
      if (slot(state).paused)
        assert.equal(code(update(after, { Boots: 'resume' }).next), code(next));
    }
  }
});

void test('a changed watch cannot inherit a found item and changed targets cannot stay silently paused', () => {
  const acquired = update(update(starter(), {}, ['Boots']).next, {
    Boots: 'found',
  }).next;
  const after = refreshBuild(acquired, fresh());
  assert.equal(code(after.build), code(acquired));
  assert.equal(slot(after.build).watch?.rarity, 32);
  const replaced = fresh();
  slot(replaced).specificIds = [];
  assert.throws(
    () => refreshBuild(acquired, replaced),
    /starting or linked gear/,
  );
  const previous = update(linked(), { Seal: 'pause', Boots: 'found' }).next;
  const changed = fresh();
  slot(changed, 'Seal').affixes.pop();
  slot(changed).specificIds = [];
  const { build, notes } = refreshBuild(previous, changed);
  assert.equal(slot(build).obtained, undefined);
  assert.equal(slot(build, 'Seal').paused, undefined);
  assert.ok(slot(build, 'Seal').enabled);
  for (const name of ['Boots', 'Seal'])
    assert.ok(notes.some((n) => n.includes(name)));
});

void test('a Mythic upgrade stays scoped to the same item through drafts, undo and a compatible watch refresh', (t) => {
  memory(t);
  const initial = starter();
  const previous = update(initial, { Boots: 'found' }).next;
  const goal: SlotGoals = { Boots: 'mythic' };
  assert.ok(saveUpgradeDraft(previous, ['Boots'], [], goal));
  assert.deepEqual(readUpgradeSelection(reload(previous)).goals, goal);
  const plan = update(previous, goal);
  assert.ok(saveLastUpgrade(previous, plan));
  const next = reload(plan.next);
  const restored = lastUpgrade(next)?.restore();
  assert.ok(restored);
  assert.equal(code(restored), code(previous));
  const after = refreshBuild(next, fresh());
  assert.deepEqual(after.notes, []);
  assert.equal(slot(after.build).rarity, 32);
  assert.equal(code(after.build), code(next));
  const narrow = fresh();
  for (const profile of narrow.variants!.entries)
    slot(profile.build!).rarity = 32;
  assert.equal(code(refreshBuild(next, narrow).build), code(next));
  slot(narrow).rarity = 16;
  for (const profile of narrow.variants!.entries)
    slot(profile.build!).rarity = 16;
  assert.throws(() => refreshBuild(next, narrow), /starting or linked gear/);
});

void test('a direct dual-rarity guide keeps the chosen Mythic threshold only while the source still supports it', () => {
  const b = linked();
  slot(b).rarity = 48;
  const next = update(b, { Boots: 'mythic' }).next;
  for (const rarity of [48, 32, 16]) {
    const source = fresh();
    slot(source).rarity = rarity;
    const result = refreshBuild(next, source, b);
    if (rarity === 16) {
      assert.equal(slot(result.build).obtained, undefined);
      assert.ok(result.notes.some((n) => n.includes('Boots')));
    } else {
      assert.ok(slot(result.build).obtained);
      assert.equal(code(result.build), code(next));
    }
  }
});

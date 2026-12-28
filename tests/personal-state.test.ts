import assert from 'node:assert/strict';
import test, { type TestContext } from 'node:test';
import { applyStage } from '../data/index';
import { manualSetup } from '../filter/manual-setup';
import { compile } from '../filter/compiler';
import { shareGear, localProfile } from '../filter/shared-gear';
import { seasonTargets } from '../filter/season-targets';
import { goalOptions, progressLabel } from '../filter/slot-goals';
import { seasonStart, suggestSeasonStart } from '../filter/season-start';
import { planUpgrades } from '../filter/upgrade-plan';
import { refreshBuild } from '../importers/refresh';
import {
  importWithVariants,
  resumeProfile,
  switchVariant,
} from '../importers/variants';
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
import warlock from './fixtures/requested-builds/maxroll-blazing-scream-warlock-guide.json';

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
function visit(build: Build, name: string) {
  const entry = build.variants!.entries.find((e) => e.name === name)!;
  const selected = switchVariant(build, entry.id);
  return reload(
    shareGear(selected.stage ? selected : applyStage(selected, 'starter')),
  );
}
void test('returning to a linked goal retains a stricter personal roll without counting a second find', () => {
  const found = update(visit(starter(), 'Endgame'), { Boots: 'found' }).next;
  const early = visit(found, 'Starter');
  assert.equal(slot(early).minGreater, 1);
  const raised = update(early, { Boots: 'found' }).next;
  const end = visit(raised, 'Endgame');
  assert.equal(slot(end).minGreater, 1);
  const again = visit(end, 'Starter');
  assert.equal(slot(again).minGreater, 2);
  assert.equal(code(again), code(raised));
  assert.ok(!slot(localProfile(again)).obtained);
});

void test('an acquired linked off-hand takes over from the temporary named item only while credited', () => {
  const initial = seasonStart(
    applyStage(
      importWithVariants(warlock, 'https://maxroll.gg/d4/planner/test').build,
      'starter',
    ),
  );
  assert.ok(initial?.kind === 'guide');
  const found = update(visit(initial.next, 'Endgame'), {
    'Off-hand': 'found',
  }).next;
  const back = visit(found, 'Starter');
  assert.ok(slot(back, 'Off-hand').obtained);
  assert.deepEqual(
    slot(back, 'Off-hand').specificIds,
    slot(found, 'Off-hand').specificIds,
  );
  assert.equal(code(localProfile(back)), code(initial.next));
});

void test('only confirmed matching gear carries through Midgame, never an unearned Mythic', () => {
  const unique = update(starter(), { Boots: 'found' }).next;
  const mid = visit(unique, 'Midgame');
  assert.equal(slot(mid).obtained, true);
  assert.equal(slot(mid).rarity, 16);
  const end = visit(mid, 'Endgame');
  assert.equal(slot(end).obtained, undefined);
  assert.equal(slot(end).minGreater, 0);
  const paused = update(starter(), { Boots: 'pause' }).next;
  assert.equal(slot(visit(paused, 'Endgame')).obtained, undefined);
  const earned = update(starter(), { Boots: 'mythic' }).next;
  const detour = visit(earned, 'Midgame');
  assert.equal(slot(detour).obtained, undefined);
  assert.equal(slot(visit(detour, 'Push')).obtained, true);
});

void test('shared gear preserves a profile’s stricter settings, visibility and compatible refresh', () => {
  const original = starter();
  const owned = update(original, { Boots: 'mythic' }).next;
  const active = visit(owned, 'Endgame');
  const refreshed = reload(refreshBuild(active, fresh(), original).build);
  assert.equal(slot(refreshed).obtained, true);
  assert.equal(code(refreshed), code(active));
  const destination = switchVariant(owned, active.variants!.activeId);
  slot(destination).minGreater = 3;
  slot(destination).minPower = 835;
  destination.unmatched = 'dim';
  const projected = shareGear(destination);
  assert.equal(slot(projected).minGreater, 3);
  assert.equal(slot(projected).minPower, 835);
  assert.ok(slot(projected).obtained);
  assert.equal(projected.unmatched, 'dim');
  const hidden = applyStage(destination, 'starter', 'hide');
  const credited = shareGear(hidden);
  assert.deepEqual(slot(credited), { ...slot(hidden), obtained: true });
  const result = compile(credited);
  assert.deepEqual(result.errors, []);
  assert.ok(!result.filter.rules.some((r) => r.visibility === 3));
  assert.deepEqual(
    result.filter,
    compile({ ...credited, unmatched: 'show' }).filter,
  );
  assert.deepEqual(
    compile(localProfile(credited)).filter,
    compile(hidden).filter,
  );
  const other = structuredClone(destination);
  other.source = 'https://maxroll.gg/d4/planner/other';
  assert.equal(slot(shareGear(other)).obtained, undefined);
  assert.ok(!seasonTargets(other).targets.some((t) => t.obtained));
});
void test('a shared Unique credits an either-quality target without tightening its Mythic stats', () => {
  const unique = update(starter(), { Boots: 'found' }).next;
  const target = switchVariant(unique, linked().variants!.activeId);
  slot(target).rarity = 48;
  slot(target).quality = 'either';
  const projected = reload(shareGear(target));
  const earned = seasonTargets(projected).targets.find(
    (t) => t.slot === 'Boots',
  );
  assert.equal(earned?.obtainedRarity, 16);
  assert.equal(code(projected), code(target));
  assert.equal(slot(localProfile(projected)).obtained, undefined);
});
void test('a saved profile uses the latest finds from its own build only', () => {
  const first = starter();
  const end = visit(first, 'Endgame');
  const earned = update(first, { Boots: 'mythic' }).next;
  const sibling = resumeProfile(end, [earned]);
  assert.equal(slot(sibling).obtained, true);
  assert.equal(
    slot(resumeProfile(reload(sibling), [first])).obtained,
    undefined,
  );
  const separate = visit(starter(), 'Endgame');
  assert.equal(slot(resumeProfile(separate, [earned])).obtained, undefined);
});

void test('named talisman finds persist without changing the filter and undo together', (t) => {
  memory(t);
  const build = linked();
  const goals: SlotGoals = { 'Charm 6': 'found', Seal: 'found' };
  const names = Object.keys(goals);
  assert.ok(saveUpgradeDraft(build, names, [], goals));
  assert.deepEqual(readUpgradeSelection(reload(build)).goals, goals);
  const plan = update(build, goals);
  assert.equal(plan.exportPlan.code, code(build));
  assert.ok(saveLastUpgrade(build, plan));
  const found = reload(plan.next);
  assert.equal(code(found), code(build));
  for (const name of names) {
    const item = slot(found, name);
    assert.deepEqual(item, { ...slot(reload(build), name), obtained: true });
    assert.equal(progressLabel(found, item), 'Found');
    assert.deepEqual(goalOptions(found, item), ['pause']);
    assert.ok('reason' in planUpgrades(found, [name], [], { [name]: 'found' }));
  }
  const refreshed = refreshBuild(found, fresh(), build).build;
  assert.equal(
    seasonTargets(refreshed).targets.filter((t) => t.obtained).length,
    2,
  );
  const push = visit(found, 'Push');
  assert.equal(code(push), code(visit(build, 'Push')));
  assert.equal(seasonTargets(push).targets.filter((t) => t.obtained).length, 2);
  const paused = update(push, { Seal: 'pause' }).next;
  const returned = visit(visit(paused, 'Endgame'), 'Push');
  assert.ok(slot(returned, 'Seal').paused);
  assert.ok(slot(returned, 'Seal').obtained);
  const restored = lastUpgrade(visit(push, 'Endgame'))?.restore();
  assert.ok(restored);
  assert.deepEqual(restored.equipment, reload(build).equipment);
  assert.ok(
    !seasonTargets(visit(restored, 'Push')).targets.some((t) => t.obtained),
  );
});

void test('a Charm can move slots but one find only credits one matching target', () => {
  const build = linked();
  const push = build.variants!.entries.find((v) => v.name === 'Push')!.build!;
  const charm = slot(push, 'Charm 6');
  for (const name of ['Charm 1', 'Charm 2'])
    Object.assign(slot(push, name), { ...charm, slot: name, setId: undefined });
  charm.enabled = false;
  const mixed = update(build, { 'Charm 6': 'found', Boots: 'found' }).next;
  assert.equal(code(mixed), code(update(build, { Boots: 'found' }).next));
  const credited = visit(mixed, 'Push');
  assert.equal(
    credited.equipment.filter((s) => s.slot.startsWith('Charm') && s.obtained)
      .length,
    1,
  );
  assert.equal(slot(visit(mixed, 'Midgame'), 'Charm 2').obtained, undefined);
  const other = visit(build, 'Push');
  slot(other, 'Charm 2').rarity = 32;
  const mythic = update(other, { 'Charm 2': 'found' }).next;
  assert.ok(!slot(visit(mythic, 'Endgame'), 'Charm 6').obtained);
});

void test('set and stat talismans record one local slot without claiming matching slots or profiles', () => {
  const early = starter();
  const found = reload(
    update(early, { 'Charm 1': 'found', 'Charm 3': 'found' }).next,
  );
  assert.equal(code(found), code(early));
  assert.equal(slot(found, 'Charm 1').setId, slot(found, 'Charm 2').setId);
  assert.deepEqual(
    seasonTargets(found)
      .targets.filter((t) => t.obtained)
      .map((t) => t.slot),
    ['Charm 1', 'Charm 3'],
  );
  const mid = visit(found, 'Midgame');
  assert.ok(!seasonTargets(mid).targets.some((t) => t.obtained));
  const earned = reload(update(mid, { Seal: 'found' }).next);
  assert.equal(code(earned), code(mid));
  assert.ok(slot(earned, 'Seal').obtained);
  const back = visit(earned, 'Starter');
  assert.ok(slot(back, 'Charm 1').obtained);
  assert.ok(!slot(back, 'Seal').obtained);
  assert.ok(!goalOptions(early, slot(early, 'Seal')).includes('found'));
  assert.ok('reason' in planUpgrades(early, ['Seal'], [], { Seal: 'found' }));
  slot(early, 'Seal').obtained = true;
  assert.throws(() => reload(early), /equipment/);
});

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
    { 'Charm 6': 'mythic' },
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

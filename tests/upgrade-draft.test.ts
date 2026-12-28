import test, { type TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { applyStage, setSlotStage } from '../data/index';
import { importWithVariants, switchVariant } from '../importers/variants';
import { parseConfig } from '../storage/index';
import { readUpgradeDraft, saveUpgradeDraft } from '../storage/upgrade-draft';
import shield from './fixtures/requested-builds/maxroll-shield-of-retribution-paladin-guide.json';

function setup(t: TestContext) {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  t.after(() => {
    if (original) Object.defineProperty(globalThis, 'localStorage', original);
    else Reflect.deleteProperty(globalThis, 'localStorage');
  });
  const data = new Map<string, string>();
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (key: string) => data.get(key) ?? null,
      setItem: (key: string, value: string) => data.set(key, value),
      removeItem: (key: string) => data.delete(key),
    },
  });
  const { build } = importWithVariants(
    shield,
    'https://maxroll.gg/d4/planner/abc123#2',
  );
  return { build: applyStage(build, 'starter'), data };
}

void test('a pending upgrade survives reload and profile switches until explicitly cleared', (t) => {
  const { build, data } = setup(t);
  build.equipment[0].notes = ['private notes'];
  const original = structuredClone(build);
  assert.deepEqual(readUpgradeDraft(build), []);
  const rings = ['Ring 2', 'Ring 1'];
  assert.ok(saveUpgradeDraft(build, rings));
  assert.deepEqual(build, original);
  assert.equal(data.size, 1);
  assert.doesNotMatch(
    JSON.stringify([...data]),
    /maxroll|private|affixes|equipment/i,
  );
  const restored = parseConfig(JSON.stringify(build));
  assert.deepEqual(readUpgradeDraft(restored), rings);
  const starter = applyStage(switchVariant(restored, '0'), 'starter');
  assert.deepEqual(readUpgradeDraft(starter), []);
  assert.ok(saveUpgradeDraft(starter, ['Boots']));
  const back = switchVariant(starter, restored.variants!.activeId);
  assert.deepEqual(readUpgradeDraft(back), rings);
  assert.ok(saveUpgradeDraft(back, []));
  assert.deepEqual(readUpgradeDraft(build), []);
  assert.deepEqual(readUpgradeDraft(starter), ['Boots']);
  assert.equal(data.size, 1);
});

void test('drafts require the exact profile, current stage and all gear, including unselected slots', (t) => {
  const { build, data } = setup(t);
  assert.ok(saveUpgradeDraft(build, ['Helm']));
  for (const changed of [
    { ...build, id: 'another' },
    { ...build, class: 'Necromancer' },
    { ...build, season: 'other' },
    { ...build, dataVersion: 'different' },
    { ...build, variant: 'other' },
    { ...build, variants: { ...build.variants!, activeId: '0' } },
    { ...build, source: 'https://maxroll.gg/d4/planner/xyz456' },
    applyStage(build, 'gaps'),
    setSlotStage(build, 'Helm', 'gaps'),
    setSlotStage(build, 'Ring 2', 'gaps'),
  ])
    assert.deepEqual(readUpgradeDraft(changed), []);
  const edited = structuredClone(build);
  edited.equipment[0].minPower = 500;
  assert.deepEqual(readUpgradeDraft(edited), []);
  assert.ok(saveUpgradeDraft(edited, ['Boots']));
  assert.equal(data.size, 1);
  assert.deepEqual(readUpgradeDraft(edited), ['Boots']);
  assert.deepEqual(readUpgradeDraft(build), []);
});

void test('wrong, ambiguous or ineligible slots never restore as a partial selection', (t) => {
  const { build, data } = setup(t);
  for (const name of ['Helm', 'Ring', 'Seal', 'Charm 1', 'Missing'])
    assert.equal(saveUpgradeDraft(build, ['Helm', name]), false);
  for (const changed of [
    setSlotStage(build, 'Helm', 'final'),
    applyStage(build, 'starter', 'hide'),
    { ...build, equipment: [...build.equipment, build.equipment[0]] },
  ])
    assert.equal(saveUpgradeDraft(changed, ['Helm']), false);
  const helm = build.equipment.find((s) => s.slot === 'Helm')!;
  helm.enabled = false;
  assert.equal(saveUpgradeDraft(build, ['Helm']), false);
  helm.enabled = true;
  helm.unresolved = ['unknown'];
  assert.equal(saveUpgradeDraft(build, ['Helm']), false);
  assert.equal(data.size, 0);
  assert.deepEqual(readUpgradeDraft(build), []);
});

void test('corruption, quota and unavailable storage leave no stale choices or collateral writes', (t) => {
  const { build, data } = setup(t);
  const existing = new Map([
    ['sanctum.current', 'current'],
    ['sanctum.copied.v1.example', 'copy'],
    ['sanctum.manual.v1.example', 'checklist'],
  ]);
  assert.ok(saveUpgradeDraft(build, ['Helm']));
  const [[key, raw]] = data;
  for (const [k, v] of existing) data.set(k, v);
  for (const damaged of [
    '{',
    'null',
    '{}',
    raw.replace('Helm', 'Boots'),
    raw.replace('["Helm"]', '["Helm","Missing"]'),
  ]) {
    data.set(key, damaged);
    assert.deepEqual(readUpgradeDraft(build), []);
  }
  data.set(key, raw);
  localStorage.setItem = () => {
    throw Error('Quota');
  };
  assert.equal(saveUpgradeDraft(build, ['Boots']), false);
  assert.deepEqual(readUpgradeDraft(build), []);
  assert.deepEqual(data, existing);
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    get() {
      throw Error('Denied');
    },
  });
  assert.deepEqual(readUpgradeDraft(build), []);
  assert.equal(saveUpgradeDraft(build, ['Boots']), false);
  assert.equal(saveUpgradeDraft(build, []), false);
});

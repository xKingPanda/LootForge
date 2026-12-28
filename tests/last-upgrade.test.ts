import test from 'node:test';
import assert from 'node:assert/strict';
import { applyStage } from '../data/index';
import { importWithVariants, switchVariant } from '../importers/variants';
import shield from './fixtures/requested-builds/maxroll-shield-of-retribution-paladin-guide.json';
import { planUpgrades } from '../filter/upgrade-plan';
import { parseConfig } from '../storage/index';
import { lastUpgrade, saveLastUpgrade } from '../storage/last-upgrade';
import { classicColors } from '../filter/pickup';
import { manualSetup } from '../filter/manual-setup';

void test('undo the most recent batch after reload only for its exact active profile and gear', (t) => {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const data = new Map<string, string>();
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (k: string) => data.get(k) ?? null,
      setItem: (k: string, v: string) => data.set(k, v),
    },
  });
  t.after(() => {
    if (original) Object.defineProperty(globalThis, 'localStorage', original);
    else Reflect.deleteProperty(globalThis, 'localStorage');
  });
  const b = applyStage(
    importWithVariants(shield, 'https://maxroll.gg/d4/planner/test').build,
    'starter',
  );
  const plan = planUpgrades(b, ['Helm', 'Boots']);
  if ('reason' in plan) assert.fail(plan.reason);
  assert.ok(saveLastUpgrade(b, plan));
  const next = parseConfig(JSON.stringify(plan.next));
  const action = lastUpgrade(next);
  assert.ok(action);
  const previous = action.restore();
  assert.ok(previous);
  assert.equal(manualSetup(b, null).code, manualSetup(previous, null).code);
  assert.deepEqual(
    previous.equipment,
    parseConfig(JSON.stringify(b)).equipment,
  );
  assert.equal(lastUpgrade(applyStage(next, 'greater')), null);
  assert.equal(lastUpgrade({ ...next, id: 'another' }), null);
  assert.equal(lastUpgrade(switchVariant(next, '0')), null);
  assert.equal(lastUpgrade(previous), null);
  const [key] = data.keys();
  const value = JSON.parse(data.get(key)!);
  value.code = manualSetup(classicColors(b), null).code;
  assert.notEqual(value.code, manualSetup(b, null).code);
  data.set(key, JSON.stringify(value));
  assert.deepEqual(lastUpgrade(next)?.restore()?.equipment, previous.equipment);
  value.code = 'stale';
  data.set(key, JSON.stringify(value));
  assert.equal(action.restore(), null);
  assert.equal(lastUpgrade(next)?.restore(), null);
  data.set(key, 'bad json');
  assert.equal(lastUpgrade(next), null);
});

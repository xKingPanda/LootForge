import assert from 'node:assert/strict';
import test from 'node:test';
import { applyStage } from '../data/index';
import { validatedCode } from '../filter/codec';
import { compile } from '../filter/compiler';
import { seasonStart, suggestSeasonStart } from '../filter/season-start';
import { nextUpgrade } from '../filter/upgrade';
import { refreshBuild } from '../importers/refresh';
import { importWithVariants } from '../importers/variants';
import { parseConfig } from '../storage/index';
import paladin from './fixtures/requested-builds/maxroll-shield-of-retribution-paladin-guide.json';
const fresh = () =>
  importWithVariants(paladin, 'https://maxroll.gg/d4/planner/season').build;
void test('an unchanged refresh retains active gear goals, the named-only choice and linked profile', () => {
  const plan = seasonStart(applyStage(fresh(), 'starter'));
  assert.ok(plan?.kind === 'guide');
  const step = nextUpgrade(plan.next, 'Boots', 'chase');
  if ('reason' in step) assert.fail(step.reason);
  for (const current of [plan.next, step.next]) {
    const result = refreshBuild(current, fresh(), plan.next);
    const after = parseConfig(JSON.stringify(result.build));
    assert.deepEqual(after.journey, current.journey);
    assert.equal(
      validatedCode(compile(after).filter),
      validatedCode(compile(current).filter),
    );
  }
});
void test('refresh keeps selected Loot Forge suggestions separate from their guide', () => {
  const single = () => ({ ...fresh(), variants: undefined });
  const current = suggestSeasonStart(applyStage(single(), 'starter'), [
    'Boots',
  ]);
  const after = refreshBuild(current, single(), current).build;
  assert.deepEqual(after.journey, current.journey);
  assert.equal(after.variants?.entries.length, 2);
  assert.equal(
    validatedCode(compile(after).filter),
    validatedCode(compile(current).filter),
  );
});

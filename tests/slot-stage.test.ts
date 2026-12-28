import test from 'node:test';
import assert from 'node:assert/strict';
import {
  affixes,
  applyStage,
  newBuild,
  preset,
  setSlotStage,
  stages,
} from '../data/index';
import { decode, validatedCode } from '../filter/codec';
import { compile } from '../filter/compiler';
import { previewDrop } from '../filter/preview';
import { targetSample } from '../filter/sample';
import { parseConfig } from '../storage/index';
import { applyTarget } from '../components/forge/target-search';
import { clearTarget } from '../components/forge/equipment-model';
import { switchVariant, variantSnapshot } from '../importers/variants';
import type { Build } from '../types/index';

function gear() {
  const build = newBuild('Necromancer');
  const helm = build.equipment[0];
  helm.affixes = ['Maximum Life', 'Armor', 'Intelligence', 'Thorns'].map(
    (name, i) => ({
      id: affixes.find((a) => a.name === name)!.id,
      greater: i === 0,
    }),
  );
  helm.behavior = 'highlight';
  build.equipment.find((s) => s.slot === 'Boots')!.baseSelected = true;
  return applyStage(build, 'starter', 'hide');
}
function rules(b: Build) {
  const result = compile(b);
  assert.deepEqual(result.errors, []);
  return decode(validatedCode(result.filter)).rules;
}

void test('all 36 build and slot combinations survive reload and follow the selected item stage', () => {
  const original = gear();
  for (const local of stages) {
    const pinned = setSlotStage(original, 'Helm', local.id);
    assert.equal(original.equipment[0].stageOverride, undefined);
    for (const global of stages) {
      const changed = applyStage(pinned, global.id, 'hide');
      const saved = parseConfig(JSON.stringify(changed));
      assert.deepEqual(saved, changed);
      const helm = saved.equipment[0];
      assert.equal(helm.stageOverride, local.id);
      assert.equal(helm.behavior, 'highlight');
      assert.equal(helm.minimum, local.stats);
      const boots = saved.equipment.find((s) => s.slot === 'Boots')!;
      assert.equal(boots.ancestral, global.ancestral);
      assert.equal(boots.minGreater, global.ga);
      const sample = targetSample(helm);
      const exported = rules(saved);
      const appearance = (count: number) =>
        previewDrop(exported, {
          ...sample,
          affixes: sample.affixes.slice(0, count),
          greater: sample.affixes.slice(0, local.ga),
        }).appearance;
      assert.equal(appearance(local.stats), 'Highlighted');
      assert.notEqual(appearance(local.stats - 1), 'Highlighted');
      assert.equal(appearance(0), 'Show normally');
      const reset = setSlotStage(saved, 'Helm');
      assert.deepEqual(reset, applyStage(original, global.id, 'hide'));
    }
  }
});

void test('pinned custom requirements survive whole-build progression until explicitly reset', () => {
  const pinned = setSlotStage(gear(), 'Helm', 'gaps');
  const helm = pinned.equipment[0];
  helm.affixes[0].mode = 'required';
  helm.affixes[3].mode = 'ignored';
  helm.minimum = 3;
  helm.minGreater = 1;
  helm.ancestral = true;
  const restored = parseConfig(JSON.stringify(pinned));
  for (const stage of stages) {
    const next = applyStage(restored, stage.id, 'show');
    assert.deepEqual(next.equipment[0], restored.equipment[0]);
    assert.notEqual(next.equipment[0], restored.equipment[0]);
    const reset = applyStage(restored, stage.id, 'show', {
      resetExceptions: true,
    }).equipment[0];
    assert.equal(reset.behavior, undefined);
    assert.equal(reset.stageOverride, undefined);
    assert.equal(reset.affixes[0].mode, 'preferred');
    assert.deepEqual(setSlotStage(next, 'Helm').equipment[0], {
      ...reset,
      behavior: 'highlight',
    });
    rules(next);
  }
});

void test('starred Greater Affixes follow the item stage in both directions', () => {
  const base = gear();
  const ordinary = setSlotStage(applyStage(base, 'final'), 'Helm', 'greater');
  const strict = setSlotStage(applyStage(base, 'greater'), 'Helm', 'final');
  const sample = targetSample(strict.equipment[0]);
  const miss = { ...sample, greater: sample.affixes.slice(1, 3) };
  assert.equal(previewDrop(rules(ordinary), miss).appearance, 'Highlighted');
  assert.notEqual(previewDrop(rules(strict), miss).appearance, 'Highlighted');
  assert.equal(previewDrop(rules(strict), sample).appearance, 'Highlighted');
});

void test('replacement, clear, preset simulation and legacy modes drop independent stages', () => {
  const b = setSlotStage(gear(), 'Helm', 'final');
  const replacement = applyTarget(
    b,
    {
      key: 'helmet',
      name: 'Legendary Helm',
      kind: 'base',
      typeId: b.equipment[0].typeIds[0],
      rarity: 8,
      rank: 0,
      subtitle: '',
    },
    'Helm',
  ).build;
  for (const target of [
    replacement,
    clearTarget(b, 'Helm'),
    applyStage(b, 'starter', 'show', { resetExceptions: true }),
    preset(b, 'Loose'),
  ])
    assert.equal(target.equipment[0].stageOverride, undefined);
  assert.equal(replacement.equipment[0].ancestral, false);
  assert.equal(replacement.equipment[0].behavior, undefined);
  assert.equal(b.equipment[0].stageOverride, 'final');
});

void test('build variants retain distinct stages and invalid saved overrides are rejected', () => {
  const base = gear();
  base.variants = {
    activeId: 'a',
    entries: ['a', 'b'].map((id) => ({
      name: id,
      id,
      build: variantSnapshot(base),
    })),
  };
  const pinned = setSlotStage(base, 'Helm', 'greater');
  const other = switchVariant(pinned, 'b');
  assert.equal(other.equipment[0].stageOverride, undefined);
  const back = switchVariant(parseConfig(JSON.stringify(other)), 'a');
  assert.equal(back.equipment[0].stageOverride, 'greater');
  assert.throws(() => setSlotStage(base, 'Seal', 'final'));
  assert.throws(() => setSlotStage(base, 'Helm', 'unknown'));
  for (const [slot, stage] of [
    ['Seal', 'final'],
    ['Helm', 'unknown'],
    ['Charm 1', 'gaps'],
  ]) {
    const invalid = structuredClone(base);
    invalid.equipment.find((x) => x.slot === slot)!.stageOverride = stage;
    assert.throws(
      () => parseConfig(JSON.stringify(invalid)),
      /invalid equipment/,
    );
    assert.match(compile(invalid).errors.join(' '), /equipment stage/);
  }
});

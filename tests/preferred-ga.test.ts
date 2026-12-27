import assert from 'node:assert/strict';
import test from 'node:test';
import { applyStage } from '../data/index';
import { decode, validatedCode } from '../filter/codec';
import { colorFor } from '../filter/colors';
import { compile } from '../filter/compiler';
import { firstFilter } from '../filter/first-filter';
import { previewDrop } from '../filter/preview';
import { targetSample } from '../filter/sample';
import { importWithVariants } from '../importers/variants';
import paladin from './fixtures/requested-builds/maxroll-shield-of-retribution-paladin-guide.json';

function starter() {
  return applyStage(
    importWithVariants(paladin, 'https://maxroll.gg/d4/planner/test#1').build,
    'starter',
  );
}

void test('Starter Paladin gloves with Life On Hit alone never get the preferred GA color', () => {
  const b = starter();
  const check = firstFilter(b);
  if ('error' in check) assert.fail(check.error);
  const { rules } = decode(check.plan.code);
  const gloves = b.equipment.find((s) => s.slot === 'Gloves')!;
  const lifeOnHit = 1924627;
  const strength = 1829570;
  const sample = targetSample(gloves);
  const preferred = colorFor(b, 'greater');
  for (const greater of [[], [lifeOnHit]]) {
    const hit = previewDrop(rules, {
      ...sample,
      ancestral: !!greater.length,
      affixes: [lifeOnHit],
      greater,
    });
    assert.equal(hit.appearance, 'Highlighted');
    assert.notEqual(hit.rule?.color, preferred, hit.rule?.name);
  }
  const hit = previewDrop(rules, {
    ...sample,
    ancestral: true,
    affixes: [strength],
    greater: [strength],
  });
  assert.equal(hit.rule?.color, preferred);
});

void test('preferred GA alternatives respect the match count and preserve stricter Final rolls', () => {
  const b = starter();
  const gloves = b.equipment.find((s) => s.slot === 'Gloves')!;
  b.equipment = [gloves];
  b.highlighting = { levels: [1] };
  const [a, z, third, fourth] = gloves.affixes
    .filter((s) => s.greater)
    .map((s) => s.id);
  const [x, y] = gloves.affixes.filter((s) => !s.greater).map((s) => s.id);
  const preferred = colorFor(b, 'greater');
  function matching(stage: string) {
    const result = compile(applyStage(b, stage));
    assert.deepEqual(result.errors, []);
    const { rules } = decode(validatedCode(result.filter));
    return (affixes: number[], greater: number[]) =>
      previewDrop(rules, {
        ...targetSample(gloves),
        ancestral: true,
        affixes,
        greater,
      });
  }
  const gaps = matching('gaps');
  assert.equal(gaps([x, y], []).appearance, 'Highlighted');
  assert.notEqual(gaps([x, y], []).rule?.color, preferred);
  assert.notEqual(gaps([x, y], [y]).rule?.color, preferred);
  assert.notEqual(gaps([a], [a]).appearance, 'Highlighted');
  assert.equal(gaps([a, x], [a]).rule?.color, preferred);
  assert.equal(gaps([a, z], [a, z]).rule?.color, preferred);
  const final = matching('final');
  assert.equal(final([a, z, x, y], [a, z]).appearance, 'Highlighted');
  assert.notEqual(
    final([a, z, third, fourth], [a, z]).appearance,
    'Highlighted',
  );
});

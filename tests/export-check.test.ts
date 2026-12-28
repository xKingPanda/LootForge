import test from 'node:test';
import assert from 'node:assert/strict';
import { affixes, applyStage, newBuild } from '../data/index';
import { validatedCode } from '../filter/codec';
import { compile } from '../filter/compiler';
import { exportSamples, newlyHidden } from '../filter/export-check';
import { partialHighlights } from '../filter/partial';
import type { Build } from '../types/index';

function fixture() {
  const build = newBuild('Necromancer');
  for (const s of build.equipment.filter((s) => /Ring|Helm/.test(s.slot))) {
    s.affixes = ['Maximum Life', 'Armor'].map((name) => ({
      id: affixes.find((a) => a.name === name)!.id,
      greater: false,
    }));
  }
  return applyStage(build, 'starter', 'hide');
}

function code(b: Build) {
  const compiled = compile(b);
  assert.deepEqual(compiled.errors, []);
  return validatedCode(compiled.filter);
}

void test('exact export follows the supplied code even when draft rules differ', () => {
  const b = fixture();
  const firstCode = code(b);
  b.equipment.find((s) => s.slot === 'Ring 1')!.behavior = 'highlight';
  const after = code(b);
  const ring = (value: string) =>
    exportSamples(b, value).find((s) => s.slot === 'Ring 2')!.samples;
  const miss = (value: string) =>
    ring(value).find((s) => s.label.startsWith('Legendary'))!;
  assert.equal(miss(firstCode).appearance, 'Hidden');
  assert.equal(miss(after).appearance, 'Shown');
  assert.match(miss(after).first, /^#\d+ · Show other/);
  assert.equal(ring(after)[0].appearance, 'Highlighted');
  assert.throws(() => exportSamples(b, '!'), /Invalid native/);
});

void test('a short target can satisfy the overall Greater Affix minimum with an unrelated roll', () => {
  const build = applyStage(fixture(), 'final', 'show');
  const helm = build.equipment[0];
  helm.affixes = helm.affixes.slice(0, 1);
  helm.minimum = 1;
  const rows = exportSamples(build, code(build))[0].samples;
  assert.match(rows[0].label, /2 GA/);
  assert.equal(rows[0].appearance, 'Highlighted');
  assert.equal(
    rows.find((x) => x.label === '1 listed stat · no GA')?.appearance,
    'Show normally',
  );
  assert.ok(!rows.some((x) => x.label.includes('2 listed stats')));
});

void test('stage comparison catches one-stat misses, loss of Ancestral eligibility and explicit resets', () => {
  const b = fixture();
  b.equipment.find((s) => s.slot === 'Ring 1')!.behavior = 'highlight';
  const next = applyStage(b, 'gaps', 'hide');
  next.equipment.find((s) => s.slot === 'Ring 1')!.behavior = 'highlight';
  const changes = newlyHidden(b, next)!;
  assert.deepEqual(
    changes.map((row) => row.slot),
    ['Helm'],
  );
  assert.equal(changes[0].before, 'Highlighted');
  assert.match(changes[0].example, /1 listed stat/);
  assert.match(changes[0].first, /^#\d+ · Hide/);
  const ancestral = applyStage(next, 'ancestral', 'hide');
  assert.ok(newlyHidden(next, ancestral)?.some((row) => row.slot === 'Helm'));
  delete next.equipment.find((s) => s.slot === 'Ring 1')!.behavior;
  assert.ok(
    newlyHidden(b, next)?.some(
      (row) => row.slot === 'Ring 2' && row.before === 'Shown',
    ),
  );
  assert.deepEqual(newlyHidden(b, applyStage(b, 'gaps', 'show')), []);
  assert.deepEqual(newlyHidden(b, b), []);
});

void test('blocked full export has no comparison and exact partial simulation skips unresolved slots', () => {
  const b = fixture();
  const next = applyStage(b, 'gaps', 'hide');
  next.equipment[0].unresolved.push('Unresolved helmet stat');
  assert.equal(newlyHidden(b, next), null);
  const partial = partialHighlights(next)!;
  const result = exportSamples(partial.preview, validatedCode(partial.filter));
  assert.equal(
    result.some((s) => s.slot === 'Helm'),
    false,
  );
  assert.ok(result.some((s) => s.slot === 'Ring 1'));
  assert.ok(
    result.every((s) => s.samples.every((row) => row.appearance !== 'Hidden')),
  );
});

import assert from 'node:assert/strict';
import test from 'node:test';
import { affixes, applyStage, newBuild } from '../data/index';
import { compareBuilds } from '../filter/comparison';

function gear() {
  const b = newBuild('Necromancer');
  for (const s of b.equipment.filter((s) =>
    ['Helm', 'Boots'].includes(s.slot),
  )) {
    s.affixes = ['Maximum Life', 'Armor'].map((name) => ({
      id: affixes.find((a) => a.name === name)!.id,
      greater: false,
    }));
  }
  return applyStage(b, 'starter', 'hide');
}

void test('secondary replacements show both the lost and newly highlighted stat with the same leading affix', () => {
  const before = gear();
  const after = structuredClone(before);
  after.equipment[0].affixes[1].id = affixes.find(
    (a) => a.name === 'Intelligence',
  )!.id;
  const { slots } = compareBuilds(before, after);
  assert.equal(slots.length, 1);
  assert.ok(
    slots[0].rows.some(
      (r) =>
        !r.hidden &&
        r.after.startsWith('Visible') &&
        r.sample.includes('Armor'),
    ),
  );
  assert.ok(
    slots[0].rows.some(
      (r) =>
        r.after.startsWith('Highlighted') && r.sample.includes('Intelligence'),
    ),
  );
});

void test('one-GA example reveals a stricter stage even when all-GA targets still pass', () => {
  const before = applyStage(gear(), 'greater', 'hide');
  const after = applyStage(before, 'final', 'hide');
  const { slots } = compareBuilds(before, after);
  assert.ok(
    slots.some((s) =>
      s.rows.some(
        (r) =>
          r.sample.includes('1 GA') &&
          r.before.startsWith('Highlighted') &&
          r.after.startsWith('Visible'),
      ),
    ),
  );
});

void test('comparison checks identical drops in both directions and reports the decoded first match', () => {
  const a = gear();
  const b = applyStage(a, 'gaps', 'hide');
  const saved = structuredClone(a);
  const more = compareBuilds(a, b);
  assert.deepEqual(
    more.slots.map((s) => s.slot),
    ['Helm', 'Boots'],
  );
  const first = more.slots[0].rows[0];
  assert.match(first.sample, /Maximum Life/);
  assert.match(first.before, /Highlighted .* · #\d+/);
  assert.match(first.after, /^Visible · No matching rule/);
  const less = compareBuilds(b, a);
  assert.ok(
    less.slots[0].rows.some(
      (r) => r.before === first.after && r.after === first.before,
    ),
  );
  assert.deepEqual(a, saved);
  assert.deepEqual(compareBuilds(a, structuredClone(a)).slots, []);
});

void test('comparison covers removed targets, new stats and visible exceptions', () => {
  const a = gear();
  const b = structuredClone(a);
  b.equipment[0].affixes = b.equipment[0].affixes.slice(1);
  b.equipment[0].behavior = 'highlight';
  b.equipment.find((s) => s.slot === 'Boots')!.enabled = false;
  const { slots } = compareBuilds(a, b);
  const boots = slots.find((s) => s.slot === 'Boots')!;
  assert.ok(!boots.hidden);
  assert.equal(boots.after, 'No active target');
  const helm = slots.find((s) => s.slot === 'Helm')!;
  assert.match(helm.before, /Maximum Life/);
  assert.doesNotMatch(helm.after, /Maximum Life/);
  assert.ok(
    helm.rows.some(
      (r) =>
        r.before.startsWith('Highlighted') && r.after.startsWith('Visible'),
    ),
  );
});

void test('partial comparison labels skipped gear and never simulates a blocked full export', () => {
  const a = gear();
  const b = structuredClone(a);
  b.equipment[0].unresolved.push('Unknown stat');
  const partial = compareBuilds(a, b);
  assert.deepEqual(partial.right.skipped, ['Helm']);
  assert.ok(
    partial.slots.some((s) =>
      s.rows.some((r) => r.after.startsWith('Visible')),
    ),
  );
  assert.ok(partial.slots.every((s) => !s.hidden));
  b.equipment.find((s) => s.slot === 'Boots')!.unresolved.push('Unknown stat');
  const blocked = compareBuilds(a, b);
  assert.ok(blocked.right.error);
  assert.equal(blocked.right.rules, undefined);
  assert.ok(blocked.slots.every((s) => s.rows.length === 0));
});

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { examples } from '../data/examples';
import { affixes, applyStage, newBuild, setSlotStage } from '../data/index';
import { decode, validatedCode } from '../filter/codec';
import { compile } from '../filter/compiler';
import { outcome } from '../filter/export-check';
import { firstFilter, slotExamples } from '../filter/first-filter';
import { partialHighlights } from '../filter/partial';
import { targetSample } from '../filter/sample';
import { stageResets } from '../filter/stage-changes';
import { importWithVariants } from '../importers/variants';
import type { Build } from '../types/index';

const slot = (build: Build, name: string) =>
  build.equipment.find((s) => s.slot === name)!;

function rings() {
  const b = newBuild('Necromancer');
  slot(b, 'Ring 1').affixes = ['Maximum Life', 'Critical Strike Chance'].map(
    (name) => ({
      id: affixes.find((a) => a.scope === 'gear' && a.name === name)!.id,
      greater: false,
    }),
  );
  return applyStage(b, 'starter');
}

function ready(build: Build) {
  const result = firstFilter(build);
  if ('error' in result) assert.fail(result.error);
  return result;
}

void test('changes to custom requirements need review while normal and pinned targets stay automatic', () => {
  const b = rings();
  const ring = slot(b, 'Ring 1');
  ring.ancestral = true;
  ring.minGreater = 1;
  ring.affixes[0].mode = 'required';
  assert.deepEqual(stageResets(b, applyStage(b, 'gaps')), [
    'Ring 1 (required stats, Ancestral, Greater Affix minimum)',
  ]);
  assert.deepEqual(stageResets(b, applyStage(b, 'greater')), [
    'Ring 1 (required stats)',
  ]);
  const pinned = setSlotStage(b, 'Ring 1', 'gaps');
  slot(pinned, 'Ring 1').affixes[0].mode = 'required';
  assert.deepEqual(stageResets(pinned, applyStage(pinned, 'final')), []);
  assert.deepEqual(stageResets(rings(), applyStage(rings(), 'final')), []);
});

void test('first filter shows the pinned threshold using the same decoded rules as the full export', () => {
  const build = setSlotStage(rings(), 'Ring 1', 'gaps');
  const item = slot(build, 'Ring 1');
  item.minPower = 750;
  const original = structuredClone(build);
  const { plan, gear, example } = ready(build);
  assert.deepEqual(build, original);
  assert.deepEqual(gear, ['Ring 1']);
  assert.equal(plan.code, validatedCode(compile(build).filter));
  const { rules } = decode(plan.code);
  assert.ok(example);
  assert.equal(example.slot, 'Ring 1');
  const hit = { ...targetSample(item), greater: [] };
  const miss = { ...hit, affixes: hit.affixes.slice(1) };
  assert.match(
    example.hit.label,
    /Legendary Ring.*Maximum Life, Critical Strike Chance/,
  );
  assert.match(example.miss.label, /Legendary Ring.*Critical Strike Chance/);
  assert.deepEqual(example.hit.result, outcome(rules, hit));
  assert.deepEqual(example.miss.result, outcome(rules, miss));
  assert.equal(example.hit.result.appearance, 'Highlighted');
  assert.equal(example.miss.result.appearance, 'Show normally');
});

void test('slot comparisons use the actual decoded first match without editing the filter', () => {
  const b = rings();
  const ring = slot(b, 'Ring 1');
  const before = structuredClone(b);
  const initial = ready(b);
  const [sample] = slotExamples(initial);
  assert.equal(sample.slot, 'Ring 1');
  assert.equal(sample.hit.cue, 'Possible');
  assert.ok(sample.stronger);
  assert.equal(sample.stronger.cue, 'Strong');
  const rules = decode(initial.plan.code).rules;
  assert.deepEqual(
    sample.stronger.result,
    outcome(rules, { ...targetSample(ring), greater: [] }),
  );
  assert.equal(sample.miss.result.appearance, 'Show normally');
  assert.equal(
    slotExamples(ready({ ...b, unmatched: 'dim' }))[0].miss.result.appearance,
    'Dimmed',
  );
  assert.deepEqual(b, before);
  assert.equal(
    slotExamples(ready({ ...b, highlighting: { style: 'classic' } }))[0]
      .stronger,
    undefined,
  );
  const strict = slotExamples(ready(applyStage(b, 'gaps')))[0];
  assert.equal(strict.hit.cue, 'Strong');
  assert.equal(strict.stronger, undefined);
});

void test('partial plans distinguish skipped targets, absent gear and ready talismans', () => {
  const b = rings();
  for (const name of ['Helm', 'Charm 2'])
    slot(b, name).unresolved = ['Unknown stat'];
  slot(b, 'Boots').enabled = false;
  slot(b, 'Boots').baseSelected = true;
  slot(b, 'Seal').baseSelected = true;
  slot(b, 'Charm 1').baseSelected = true;
  const { plan, gear, missing, talismans } = ready(b);
  assert.equal(plan.code, validatedCode(partialHighlights(b)!.filter));
  assert.deepEqual(plan.skipped, ['Helm', 'Charm 2']);
  assert.deepEqual(gear, ['Ring 1']);
  assert.deepEqual(talismans, ['Charm 1']);
  assert.ok(missing.includes('Boots') && missing.includes('Ring 2'));
  assert.ok(!missing.some((name) => /Charm|Seal|Helm|Ring 1/.test(name)));
});

void test('no active equipment and unavailable stats cannot enable a quick copy', () => {
  const empty = applyStage(newBuild(), 'starter');
  const talismans = structuredClone(empty);
  slot(talismans, 'Charm 1').baseSelected = true;
  assert.ok(compile(talismans).filter.rules.length);
  const partial = rings();
  slot(partial, 'Charm 1').baseSelected = true;
  slot(partial, 'Ring 1').unresolved = ['Unknown stat'];
  assert.ok(partialHighlights(partial));
  for (const b of [
    empty,
    talismans,
    partial,
    newBuild(),
    { ...rings(), protectCodex: false },

    applyStage(partial, 'starter', 'hide'),
  ])
    assert.ok('error' in firstFilter(b));
  const dormant = ready(applyStage(rings(), 'starter', 'hide'));
  assert.ok(decode(dormant.plan.code).rules.every((r) => r.visibility !== 3));
});

void test('Dim in quick view describes the exact copied miss and preserves protections', () => {
  const build = applyStage(rings(), 'starter', 'dim');
  const check = ready(build);
  assert.equal(check.plan.code, validatedCode(compile(build).filter));
  assert.equal(check.example?.miss.result.appearance, 'Dimmed');
  assert.equal(check.example?.miss.result.color, 0xff777777);
  const rules = decode(check.plan.code).rules;
  const item = targetSample(slot(build, 'Ring 1'));
  for (const extra of [
    { codex: true },
    { greater: [-1], ancestral: true },
    { rarity: 16 },
    { rarity: 32 },
  ]) {
    const hit = outcome(rules, {
      ...item,
      greater: [],
      affixes: [-1],
      ...extra,
    });
    assert.ok(!['Dimmed', 'Hidden'].includes(hit.appearance));
  }
});

void test('an overlapping ring fallback cannot be presented as a visible near miss', () => {
  const b = rings();
  slot(b, 'Ring 2').baseSelected = true;
  const result = ready(b);
  assert.deepEqual(result.gear, ['Ring 1', 'Ring 2']);
  assert.equal(result.example, undefined);
});

void test('every explicitly linked example profile gets its own verified first filter and normal Legendary example', () => {
  let checked = 0;
  for (const example of examples) {
    const data: unknown = JSON.parse(
      readFileSync(
        'tests/fixtures/requested-builds/' + example.id + '.json',
        'utf8',
      ),
    );
    const maxroll = example.provider === 'Maxroll';
    const link = maxroll
      ? 'https://maxroll.gg/d4/planner/test'
      : 'https://mobalytics.gg/diablo-4/builds/test';
    const defaults = importWithVariants(data, link).build;
    for (const entry of defaults.variants!.entries) {
      const selection = maxroll
        ? '#' + (Number(entry.id) + 1)
        : '?activeVariantId=' + entry.id;
      const b = applyStage(
        importWithVariants(data, link + selection).build,
        'starter',
      );
      const { plan, example: pair } = ready(b);
      assert.equal(plan.preview.variants?.activeId, entry.id);
      assert.equal(
        plan.code,
        validatedCode(compile(applyStage(entry.build!, 'starter')).filter),
      );
      assert.deepEqual(plan.filter, decode(plan.code));
      assert.ok(plan.filter.rules.every((r) => r.visibility !== 3));
      assert.ok(pair);
      assert.match(pair.hit.label, /^Legendary /);
      assert.match(pair.miss.label, /^Legendary .* · No listed stats$/);
      assert.equal(pair.hit.result.appearance, 'Highlighted');
      assert.ok(
        ['Shown', 'Show normally'].includes(pair.miss.result.appearance),
      );
      checked++;
    }
  }
  assert.equal(checked, 33);
});

import test from 'node:test';
import { readdirSync, readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { applyStage, setSlotStage, stages } from '../data/index';
import { compile } from '../filter/compiler';
import { validatedCode, decode } from '../filter/codec';
import { previewDrop } from '../filter/preview';
import { parseConfig } from '../storage/index';
import type { Build } from '../types/index';
import { refreshBuild } from '../importers/refresh';
import { importWithVariants, switchVariant } from '../importers/variants';
import fixture from './fixtures/requested-builds/mobalytics-sorcerer-firewall-endgame-tower-build-guide.json';

const url =
  'https://mobalytics.gg/diablo-4/builds/sorcerer-firewall-endgame-tower-build-guide';
const guide = () => importWithVariants(fixture, url).build;
const ring = (b: Build) => b.equipment.find((s) => s.slot === 'Ring 1')!;

void test('unchanged guide refresh preserves exact exports across 594 stage and visibility combinations', () => {
  const folder = 'tests/fixtures/requested-builds/';
  let cases = 0;
  for (const file of readdirSync(folder).filter((name) =>
    name.endsWith('.json'),
  )) {
    const load = () =>
      importWithVariants(
        JSON.parse(readFileSync(folder + file, 'utf8')),
        'https://' + file.split('-')[0] + '.gg/diablo-4/builds/test',
      ).build;
    const initial = load(),
      fresh = load();
    for (const variant of initial.variants!.entries)
      for (const stage of stages)
        for (const policy of ['show', 'dim', 'hide'] as const) {
          const current = applyStage(
            switchVariant(initial, variant.id),
            stage.id,
            policy,
          );
          const { build, notes } = refreshBuild(current, fresh, initial);
          const restored = compile(parseConfig(JSON.stringify(build)));
          const context =
            file + ' / ' + variant.name + ' / ' + stage.id + ' / ' + policy;
          assert.deepEqual(notes, [], context);
          assert.deepEqual(restored.errors, [], context);
          assert.equal(
            validatedCode(restored.filter),
            validatedCode(compile(current).filter),
            context,
          );
          cases++;
        }
  }
  assert.equal(cases, 594);
});
function custom(source: Build) {
  const b = setSlotStage(
    applyStage(source, 'final', 'hide'),
    'Ring 1',
    'starter',
  );
  b.name = 'My pushing build';
  b.colors = { legendary: '#aabbcc' };
  b.highlighting = { enabled: false };
  const target = ring(b);
  target.behavior = 'highlight';
  target.minPower = 600;
  target.affixes[0].mode = 'ignored';
  target.affixes[1].greater = false;
  return b;
}

void test('guide refresh retains choices by variant name after a profile reorder without overwriting the saved copy', () => {
  const original = guide();
  const previous = custom(original);
  const sibling = custom(
    switchVariant(previous, previous.variants!.entries[1].id),
  );
  const current = setSlotStage(sibling, 'Ring 1', 'leveling');
  const fresh = guide();
  fresh.variants!.entries.reverse();
  fresh.source = url.replace('https://', 'https://www.') + '/';
  const saved = structuredClone([current, fresh]);
  const { build, notes } = refreshBuild(current, fresh, original);
  assert.deepEqual(notes, []);
  assert.deepEqual([current, fresh], saved);
  assert.notEqual(build.id, current.id);
  assert.equal(build.name, current.name);
  assert.equal(build.variant, current.variant);
  assert.equal(build.stage, 'final');
  assert.equal(build.unmatched, 'hide');
  assert.deepEqual(build.colors, current.colors);
  assert.deepEqual(build.highlighting, current.highlighting);
  assert.equal(ring(build).stageOverride, 'leveling');
  assert.equal(ring(build).minPower, 600);
  assert.equal(ring(build).affixes[0].mode, 'ignored');
  assert.equal(ring(build).affixes[1].greater, false);
  const restored = parseConfig(JSON.stringify(build));
  assert.equal(
    ring(switchVariant(restored, previous.variants!.activeId)).stageOverride,
    'starter',
  );
  const result = compile(restored);
  assert.deepEqual(result.errors, []);
  const rules = decode(validatedCode(result.filter)).rules;
  assert.equal(
    previewDrop(rules, {
      typeId: ring(restored).typeIds[0],
      power: 800,
      rarity: 8,
      affixes: [],
      greater: [],
      ancestral: false,
      codex: false,
    }).appearance,
    'Show normally',
  );
});

void test('changed guide rolls update without losing compatible preferences and default other drops to Show', () => {
  const original = guide(),
    previous = custom(original),
    fresh = guide();
  ring(fresh).affixes.pop();
  ring(fresh).affixes[2].greater = true;
  const { build, notes } = refreshBuild(previous, fresh, original);
  assert.equal(build.unmatched, 'show');
  assert.ok(notes.some((n) => n.includes('Ring 1')));
  assert.equal(ring(build).stageOverride, 'starter');
  assert.equal(ring(build).behavior, 'highlight');
  assert.equal(ring(build).affixes.length, 3);
  assert.equal(ring(build).affixes[0].mode, 'ignored');
  assert.equal(ring(build).affixes[1].greater, false);
  assert.equal(ring(build).affixes[2].greater, true);
  assert.deepEqual(compile(build).errors, []);
});

void test('season changes or replaced items request review and never migrate an override to a different item', () => {
  const previous = custom(guide()),
    fresh = guide();
  fresh.season = 'Season 16';
  const season = refreshBuild(previous, fresh);
  assert.equal(season.build.unmatched, 'show');
  assert.ok(season.notes.some((msg) => msg.includes('Season 16')));
  fresh.season = previous.season;
  Object.assign(
    ring(fresh),
    structuredClone(fresh.equipment.find((s) => s.slot === 'Ring 2')),
    { slot: 'Ring 1' },
  );
  const { build, notes } = refreshBuild(previous, fresh);
  assert.equal(build.unmatched, 'show');
  assert.equal(ring(build).behavior, undefined);
  assert.equal(ring(build).stageOverride, undefined);
  assert.ok(notes.some((n) => n.includes('Ring 1')));
});

void test('reject a changed source, class, missing equipment or ambiguous active variant', () => {
  const previous = custom(guide()),
    fresh = guide();
  assert.throws(
    () => refreshBuild(previous, { ...fresh, source: url + '-other' }),
    /same public guide/,
  );
  assert.throws(
    () => refreshBuild(previous, { ...fresh, class: 'Druid' }),
    /class changed/,
  );
  assert.throws(
    () => refreshBuild(previous, { ...fresh, equipment: [] }),
    /No equipment/,
  );
  const [first, second] = fresh.variants!.entries;
  second.name = first.name;
  assert.throws(() => refreshBuild(previous, fresh), /missing or ambiguous/);
  first.name = 'Different';
  second.name = 'New';
  assert.throws(() => refreshBuild(previous, fresh), /missing or ambiguous/);
});

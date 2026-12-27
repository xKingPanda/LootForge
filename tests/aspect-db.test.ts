import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  aspects,
  aspectById,
  legacyAspectById,
  legacyAspects,
  aspectAliases,
} from '../data/aspect-catalog';
import { findAspect, normalize } from '../importers/shared';
import { newBuild, typeByName, classes } from '../data/index';
import { targetResults, applyTarget } from '../components/forge/target-search';
import nativeIds from '../data/aspect-native-ids.json';

void test('Current Codex contains active native identities with exact class availability', () => {
  assert.equal(aspects.length, 363);
  assert.equal(new Set(aspects.map((a) => a.id)).size, aspects.length);
  assert.deepEqual(new Set(nativeIds), new Set(aspects.map((a) => a.id)));
  for (const a of aspects) {
    assert.ok(a.labels.length);
    assert.ok(!legacyAspectById(a.id));
    for (const cls of classes) {
      const eligible =
        a.classes === 'All' || a.classes.split(', ').includes(cls);
      assert.equal(
        findAspect(a.name, cls)?.id,
        eligible ? a.id : undefined,
        a.name + ' ' + cls,
      );
    }
  }
  for (const a of legacyAspects) assert.equal(aspectById(a.id), undefined);
  for (const id of aspectAliases.keys()) assert.ok(!legacyAspectById(id));
  assert.equal(findAspect("Bold Chieftain's Aspect", 'Sorcerer'), undefined);
  assert.ok(findAspect("Bold Chieftain's Aspect", 'Barbarian'));
  assert.equal(
    findAspect('of Arcane Ward Aspect', 'Sorcerer')?.name,
    'Aspect of Arcane Ward',
  );
});
void test('Legacy numeric identity does not silently become its new namesake', () => {
  assert.equal(findAspect('Aspect of Apogeic Furor', 'Rogue')?.id, 2616416);
  const b = normalize(
    {
      name: 'Older guide',
      className: 'Rogue',
      rows: [
        {
          slot: 'Ring 2',
          aspectId: 2164685,
          notes: ['Aspect: Aspect of Apogeic Furor'],
          stats: [{ name: 'Maximum Life', greater: false }],
        },
      ],
      warnings: [],
    },
    '',
  );
  const item = b.equipment.find((s) => s.slot === 'Ring 2')!;
  assert.equal(item.aspectId, undefined);
  assert.ok(item.notes?.includes('Legacy: Aspect of Apogeic Furor'));
  assert.deepEqual(item.unresolved, []);
  assert.equal(item.affixes.length, 1);
});
void test('Aspect search respects native item labels even on a mixed off-hand', () => {
  const b = newBuild('Necromancer'),
    s = b.equipment.find((x) => x.slot === 'Off-hand')!;
  const result = targetResults(b, s, 'Aspect of Might').find(
    (x) => x.name === 'Aspect of Might',
  )!;
  assert.equal(result.slot, 'Off-hand');
  const applied = applyTarget(b, result, s.slot).build;
  assert.deepEqual(
    applied.equipment.find((x) => x.slot === 'Off-hand')?.typeIds,
    [typeByName('Shield')!.id],
  );
  const pants = b.equipment.find((x) => x.slot === 'Pants')!;
  const utility = targetResults(b, pants, 'Eluding Aspect').find(
    (x) => x.name === 'Eluding Aspect',
  )!;
  assert.equal(utility.slot, 'Pants');
});

void test('An outdated utility ring keeps its stats but never targets an invalid aspect', () => {
  const b = normalize(
    {
      name: 'S13',
      className: 'Necromancer',
      rows: [
        {
          slot: 'Ring 1',
          notes: ['Aspect: Tidal Aspect'],
          stats: [{ name: 'Maximum Life', greater: false }],
        },
      ],
      warnings: [],
    },
    '',
  );
  const item = b.equipment.find((s) => s.slot === 'Ring 1')!;
  assert.equal(item.aspectId, undefined);
  assert.ok(item.notes?.includes('Tidal Aspect cannot roll on Ring 1.'));
  assert.equal(item.affixes.length, 1);
  assert.deepEqual(item.unresolved, []);
});

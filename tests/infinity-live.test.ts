import test from 'node:test';
import assert from 'node:assert/strict';
import { DOMParser as TestDOMParser } from 'linkedom';
import { infinityGear } from '../importers/infinity-gear';
import { infinitybuilds } from '../importers/infinitybuilds';
import { normalize } from '../importers/shared';

const link = 'https://infinitybuilds.gg/en/builds/example';
function load(gear: unknown[], talisman?: unknown, classId = 'sorcerer') {
  const flight = JSON.stringify({
    build: {
      classId,
      season: '16',
      variants: [{ id: 'v-1', name: 'Gear', gear, talisman }],
    },
  });
  const doc = new TestDOMParser().parseFromString(
    '<html><head><title>Gear</title></head><body><script>self.__next_f.push(' +
      JSON.stringify([1, flight]) +
      ')</script></body></html>',
    'text/html',
  );
  return infinitybuilds.parse(infinityGear(doc as unknown as Document), link);
}
void test('InfinityBuilds only imports active affixes and counts a mirrored staff once', () => {
  const staff = {
    kind: 'custom_legendary',
    itemId: 'item-2hstaff-legendary-sorcerer-008-itm',
    affixes: [
      { affixId: 'affix-s04-luck', removed: true },
      { affixId: 'affix-s04-life', greater: true },
    ],
  };
  const parsed = load([
    { ...staff, slot: 'weapon' },
    { ...staff, slot: 'offhand' },
  ]);
  assert.equal(parsed.rows.length, 1);
  const slot = normalize(parsed, link).equipment.find((e) => e.enabled)!;
  assert.equal(slot.slot, 'Two-handed weapon');
  assert.deepEqual(slot.typeIds, [446803]);
  assert.deepEqual(
    slot.affixes.map((a) => [a.id, a.greater]),
    [[1829592, true]],
  );
});
void test('InfinityBuilds keeps sparse charm positions, greater flags and mythic seal identity', () => {
  const parsed = load([], {
    seal: 'item-talisman-seal-mythicunique-03-itm',
    charms: [null, 'Talisman_Charm_Set_Sorc_04_01'],
    charmAffixes: [null, [null, 'affix-talisman-charm-resistance-single-fire']],
    charmAffixGreater: [null, [null, true]],
  });
  const b = normalize(parsed, link);
  const charm = b.equipment.find((e) => e.slot === 'Charm 2')!;
  assert.equal(charm.setId, 2248932);
  assert.deepEqual(
    charm.affixes.map((a) => [a.id, a.greater]),
    [[2546085, true]],
  );
  assert.deepEqual(
    b.equipment.find((e) => e.slot === 'Seal')?.specificIds,
    [2622269],
  );
});
void test('InfinityBuilds resolves localized aspect IDs and Rogue weapon positions', () => {
  const p = load(
    [
      {
        slot: 'weapon',
        kind: 'custom_legendary',
        itemId: 'item-2hbow-legendary-generic-003-itm',
        aspectId: 'aspect-asp-legendary-druid-049-asp',
        itemName: '으스러뜨리는 위상',
      },
    ],
    null,
    'rogue',
  );
  const slot = normalize(p, link).equipment.find((e) => e.enabled)!;
  assert.equal(slot.slot, 'Ranged weapon');
  assert.deepEqual(slot.typeIds, [446823]);
  assert.equal(slot.aspectId, 2542658);
});

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { applyStage, newBuild } from '../data/index';
import { manualSetup } from '../filter/manual-setup';

// Hand-specified protobuf tags and lengths from filter/native.proto. Keep
// expected bytes independent of the application encoder and decoder.
const hex = (s: string) => Buffer.from(s.replaceAll(' ', ''), 'hex');
const critIds = '15 ceea1b00 15 d2ea1b00';

void test('historical D4LootBench control uses unpacked fixed32 affixes and a 4/4 trailer', () => {
  // ThunderEagle/D4LootBench@73d95ec0ed9419c3ed46ef77f13cf1fa2c95dba3
  // docs/reference-codes/crit-filter.txt. Client build and acceptance unknown.
  const bytes = Buffer.from(
    readFileSync('tests/real-export.txt', 'utf8'),
    'base64',
  );
  const firstTwo = Buffer.concat([
    hex('0a 23 0a 0e'),
    Buffer.from('Ancestral Gear'),
    hex('10 00 1d 0000ffff 22 08 08 00 20 8407 28 8407 28 01'),
    hex('0a 2b 0a 10'),
    Buffer.from('CDmg and CChance'),
    hex('10 02 1d e822d8ff 22 0e 08 06 ' + critIds + ' 20 02 28 01'),
  ]);
  assert.deepEqual(bytes.subarray(0, firstTwo.length), firstTwo);
  const trailer = Buffer.concat([
    hex('12 0e'),
    Buffer.from('GR Crit Filter'),
    hex('18 04 20 04'),
  ]);
  assert.deepEqual(bytes.subarray(-trailer.length), trailer);
});

void test('optimized ring export carries both critical stats, one required match and a UTF-8 byte length', () => {
  const build = applyStage(newBuild('Paladin'), 'starter');
  build.name = '戦士';
  const rings = build.equipment.filter((s) => s.slot.startsWith('Ring'));
  rings[0].affixes = [{ id: 1829586, greater: false }];
  rings[1].affixes = [{ id: 1829582, greater: false }];
  for (const ring of rings) ring.minPower = 900;
  const expected = Buffer.concat([
    hex('0a 46 0a 12'),
    Buffer.from('Matching equipment'),
    hex('10 02 1d b0b765ff'),
    hex('22 08 08 00 20 8407 28 8f4e'),
    hex('22 04 08 01 20 08 22 07 08 05 15 74d10600'),
    hex('22 0e 08 06 ' + critIds + ' 20 01'),
    hex('28 01 12 06 e688a6e5a3ab 18 03 20 03'),
  ]);
  assert.equal(manualSetup(build, null).code, expected.toString('base64'));
});

void test('Charm export encodes the set ID and all three Show guards before a gray highlight', () => {
  const build = applyStage(newBuild('Paladin'), 'starter');
  build.name = 'A';
  const charm = build.equipment.find((s) => s.slot === 'Charm 1')!;
  charm.rarity = 64;
  charm.setId = 2340043;
  build.categories = { Charm: 'dim' };
  const expected = Buffer.concat([
    hex('0a 34 0a 11'),
    Buffer.from('Upgrade - Charm 1'),
    hex('10 02 1d b0b765ff 22 04 08 01 20 40'),
    hex('22 07 08 05 15 05ed2200 22 07 08 09 15 cbb42300 28 01'),
    hex('0a 29 0a 18'),
    Buffer.from('Keep Uniques and Mythics'),
    hex('10 00 1d ffafcfff 22 04 08 01 20 30 28 01'),
    hex('0a 24 0a 13'),
    Buffer.from('Keep Codex upgrades'),
    hex('10 00 1d edc478ff 22 04 08 03 30 01 28 01'),
    hex('0a 29 0a 16'),
    Buffer.from('Keep any Greater Affix'),
    hex('10 00 1d cfffb5ff 22 06 08 04 20 01 30 01 28 01'),
    hex('0a 19 0a 05'),
    Buffer.from('Charm'),
    hex('10 02 1d 777777ff 22 07 08 05 15 05ed2200 28 01'),
    hex('12 01 41 18 03 20 03'),
  ]);
  assert.equal(manualSetup(build, null).code, expected.toString('base64'));
});

void test('native bytes preserve starred pairs, optional stats and the ordinary Unique fallback in order', () => {
  const build = applyStage(newBuild('Paladin'), 'final');
  build.name = '終';
  const gloves = build.equipment.find((s) => s.slot === 'Gloves')!;
  gloves.specificIds = [186283];
  gloves.rarity = 32;
  gloves.minimum = 2;
  gloves.affixes = [
    { id: 1829586, greater: true },
    { id: 1829582, greater: false },
    { id: 1829570, greater: false },
  ];
  const type = hex('22 07 08 05 15 71d10600');
  const fists = hex('22 07 08 08 15 abd70200');
  const expected = Buffer.concat([
    hex('0a 67 0a 0f'),
    Buffer.from('Target - Gloves'),
    hex('10 02 1d 7ad2ffff'),
    hex('22 04 08 01 20 20 22 04 08 02 20 04 22 06 08 04 20 02 30 01'),
    type,
    hex('22 15 08 06 15 d2ea1b00 1a 0a 0d d2ea1b00 15 d2ea1b00 20 01'),
    hex('22 0e 08 07 15 c2ea1b00 15 ceea1b00 20 01'),
    fists,
    hex('28 01 0a 32 0a 0f'),
    Buffer.from('Desired Uniques'),
    hex('10 02 1d b0b765ff 22 04 08 01 20 10'),
    type,
    fists,
    hex('28 01 12 03 e7b582 18 03 20 03'),
  ]);
  assert.equal(manualSetup(build, null).code, expected.toString('base64'));
});

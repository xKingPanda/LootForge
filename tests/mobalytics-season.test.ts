import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { affixFitsItem, applyStage } from '../data/index';
import { compile } from '../filter/compiler';
import { decode, validatedCode } from '../filter/codec';
import { previewDrop } from '../filter/preview';
import { targetSample } from '../filter/sample';
import { mobalytics, publicGuideState } from '../importers/mobalytics';
import { mobalyticsStat } from '../importers/mobalytics-mapping';
import { normalize } from '../importers/shared';

const path = 'tests/fixtures/requested-builds/';
const url = 'https://mobalytics.gg/diablo-4/builds/test';
function builds() {
  return readdirSync(path)
    .filter((f) => f.startsWith('mobalytics-') && f.endsWith('.json'))
    .flatMap((file) => {
      const page: unknown = JSON.parse(readFileSync(path + file, 'utf8'));
      return mobalytics
        .parse(page, url)
        .variants!.map(({ id }) =>
          normalize(mobalytics.parse(page, url, id), url),
        );
    });
}

void test('Mobalytics keeps the supplied class, item identity and native stats across all variants', () => {
  const all = builds();
  assert.equal(all.length, 16);
  const slots = all.flatMap((b) => b.equipment.filter((s) => s.enabled));
  assert.equal(slots.length, 262);
  const active = slots.flatMap((s) =>
    s.affixes.filter((a) => a.mode !== 'ignored'),
  );
  // One Red Sermon lists weapon-damage-min twice among the 745 source entries.
  assert.equal(active.length, 744);
  assert.equal(active.filter((a) => a.greater).length, 162);
  for (const b of all) {
    assert.deepEqual(
      b.equipment.flatMap((s) => s.unresolved),
      [],
      b.variant,
    );
    const slot = (name: string) => b.equipment.find((s) => s.slot === name)!;
    const ids = (name: string) => slot(name).affixes.map((a) => a.id);
    if (b.class === 'Sorcerer') {
      assert.ok(ids('Ring 2').includes(2624427));
      assert.ok(ids('Charm 1').includes(2619816));
      assert.deepEqual(slot('Seal').specificIds, [2622269]);
      assert.equal(slot('Seal').rarity, 32);
      assert.deepEqual(ids('Seal'), [2546431, 2590208, 2590218]);
      assert.ok(slot('Seal').notes?.some((n) => n.includes('Warlock')));
    }
    if (b.class === 'Druid') {
      assert.ok(
        ids('Seal').includes(b.variant === 'Pure Speed' ? 2581748 : 2581776),
      );
      assert.ok(ids('Seal').includes(2581760));
      if (slot('Weapon').specificIds.includes(2686548))
        assert.ok(ids('Weapon').includes(2676555));
    }
    if (b.class === 'Paladin' && b.variant?.includes('Leveling')) {
      assert.deepEqual(slot('Seal').specificIds, [2684354]);
      assert.deepEqual(ids('Seal'), [2684206, 2684209, 2684371]);
    }
    if (b.class === 'Paladin' && b.variant?.includes('Fortress')) {
      const weapon = slot('Two-handed weapon');
      assert.equal(weapon.affixes.length, 4);
      assert.ok(weapon.affixes.every((a) => a.greater));
    }
    if (b.class === 'Spiritborn') {
      const weapon = slot('Two-handed weapon');
      assert.equal(weapon.affixes.length, 5);
      assert.equal(weapon.alternatives, true);
      assert.ok(weapon.affixes.some((a) => a.id === 1829586 && a.greater));
      if (b.variant === 'Starter') {
        assert.equal(slot('Helm').affixes.length, 6);
        assert.ok(ids('Charm 1').includes(2619824));
      } else {
        assert.ok(ids('Gloves').includes(2624435));
        assert.ok(ids('Charm 2').includes(2619826));
      }
    }
    if (b.class === 'Warlock' && b.variant === 'Pit Push') {
      assert.equal(slot('Chest Armor').affixes.length, 5);
      assert.ok(ids('Chest Armor').includes(1829554));
    }
  }
});

void test('native Seal equivalents match either set without counting the same stat twice', () => {
  const b = applyStage(
    builds().find((b) => b.class === 'Spiritborn' && b.variant === 'Starter')!,
    'gaps',
  );
  const slot = b.equipment.find((s) => s.slot === 'Seal')!;
  const result = compile(b);
  assert.deepEqual(result.errors, []);
  const rules = decode(validatedCode(result.filter)).rules;
  const sample = targetSample(slot);
  const hit = (affixes: number[]) =>
    previewDrop(rules, { ...sample, affixes, greater: [] }).rule?.visibility ===
    2;
  assert.ok(hit([2546422, 2560987]));
  assert.ok(hit([2546422, 2561250]));
  assert.equal(hit([2560987, 2561250]), false);
});

void test('Mobalytics aliases respect class, stat scope and specific items', () => {
  const rank = 'ranks-to-spirit-forest-skills';
  assert.equal(mobalyticsStat(rank, 'gear', 'Druid', undefined).name, rank);
  assert.equal(
    mobalyticsStat(rank, 'seal', 'Spiritborn', undefined).name,
    rank,
  );
  assert.equal(
    mobalyticsStat('unknown', 'charm', 'Spiritborn', undefined).name,
    'unknown',
  );
  assert.equal(
    mobalyticsStat('ranks-to-all-skills', 'seal', 'Paladin', 'new-seal').name,
    'ranks-to-all-skills',
  );
  assert.equal(affixFitsItem(2676555, [2686548]), true);
  assert.equal(affixFitsItem(2676555, [2684354]), false);
  assert.equal(affixFitsItem(2684371, []), false);
});

void test('all five public guide shapes preserve archived targets through the companion', () => {
  let count = 0;
  for (const file of readdirSync(path).filter(
    (f) => f.startsWith('mobalytics-') && f.endsWith('.json'),
  )) {
    const page = JSON.parse(readFileSync(path + file, 'utf8'));
    const slug = file.slice('mobalytics-'.length, -5);
    const link = 'https://mobalytics.gg/diablo-4/builds/' + slug;
    const data = {
      status: 'PUBLISHED',
      type: 'builds',
      data: page.roots[0],
      content: [{ data: { childrenVariants: page.childrenVariants } }],
      tags: {
        data: [
          {
            groupSlug: 'class',
            slug: page.classLink.split('/').at(-1).replace('-builds', ''),
          },
          { groupSlug: 'season', slug: 'season-15' },
        ],
      },
    };
    const query = {
      queryKey: ['ngf-ug-featured-document-page', 'builds', slug, []],
      state: {
        data: [
          { game: { documents: { userGeneratedDocumentBySlug: { data } } } },
        ],
      },
    };
    const state = {
      diablo4State: { apollo: { graphqlV2: { queries: [query] } } },
    };
    const clean = publicGuideState(state, link);
    for (const v of mobalytics.parse(page, link).variants!) {
      const source = normalize(mobalytics.parse(page, link, v.id), link);
      const received = normalize(mobalytics.parse(clean, link, v.id), link);
      assert.equal(received.variant, source.variant);
      assert.equal(received.class, source.class);
      assert.deepEqual(received.equipment, source.equipment);
      count++;
    }
  }
  assert.equal(count, 16);
});
void test('Mobalytics Season 16 keeps class, scope and native Seal alternatives distinct', () => {
  const lightning = 'ranks-to-lightning-skills';
  assert.equal(
    mobalyticsStat(lightning, 'gear', 'sorcerer', undefined).name,
    '2624429',
  );
  assert.equal(
    mobalyticsStat(lightning, 'charm', 'sorcerer', undefined).name,
    '2619818',
  );
  assert.equal(
    mobalyticsStat(lightning, 'charm', 'druid', undefined).name,
    lightning,
  );
  assert.deepEqual(
    mobalyticsStat('centipede-damage', 'seal', 'spiritborn', undefined),
    { name: '2560917', equivalent: true },
  );
  assert.equal(
    mobalyticsStat('essence-per-second', 'gear', 'necromancer', undefined).name,
    '1924666',
  );
  assert.equal(
    mobalyticsStat('essence-per-second', 'seal', 'necromancer', undefined).name,
    'essence-per-second',
  );
});
void test('Mobalytics keeps Barbarian weapons and excludes only typed non-equipment powers', () => {
  const slots = ['slashing-weapon', 'bludgeoning-weapon'].map(
    (gameSlotSlug) => ({
      gameSlotSlug,
      gameEntity: {
        title: 'Weapon',
        modifiers: { gearStats: [{ id: 'strength', isGreater: true }] },
      },
    }),
  );
  const parsed = mobalytics.parse(
    {
      classLink: '/diablo-4/barbarian-builds',
      buildVariants: {
        values: [
          {
            id: '1',
            genericBuilder: {
              slots: [
                ...slots,
                {
                  gameSlotSlug: 'andariel-corrupted',
                  gameEntity: {
                    type: 'divineGifts',
                    title: 'Essence of Screams',
                  },
                },
                {
                  gameSlotSlug: 'season-11-elixir',
                  gameEntity: { type: 'elixirsAndIncenses', title: 'Elixir' },
                },
              ],
            },
          },
        ],
      },
    },
    url,
  );
  assert.equal(parsed.rows.length, 2);
  const weapons = normalize(parsed, url).equipment.filter((s) => s.enabled);
  assert.deepEqual(weapons.map((s) => s.slot).sort(), [
    'Two-handed bludgeoning',
    'Two-handed slashing',
  ]);
  assert.ok(
    weapons.every((s) => s.affixes.length === 1 && s.affixes[0].greater),
  );
  assert.ok(parsed.warnings.some((w) => w.includes('Essence of Screams')));
});

void test('Druid Storm requirements stay scoped by class and item', () => {
  const rank = 'ranks-to-nature-magic-storm-skills';
  for (const [slug, scope, expected] of [
    [rank, 'gear', '2624399'],
    [rank, 'charm', '2619784'],
    ['storm-damage', 'seal', '2581754'],
    ['nature-magic-damage', 'seal', '2581760'],
    [rank, 'seal', rank],
    ['storm-damage', 'charm', 'storm-damage'],
  ] as const) {
    assert.equal(
      mobalyticsStat(slug, scope, 'Druid', undefined).name,
      expected,
    );
    assert.equal(mobalyticsStat(slug, scope, 'Sorcerer', undefined).name, slug);
  }
});

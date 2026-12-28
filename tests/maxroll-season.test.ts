import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { maxroll } from '../importers/maxroll';
import { normalize } from '../importers/shared';

const planner = 'https://maxroll.gg/d4/planner/example';

function item(id: string, ids: number[], extras = {}) {
  return maxroll.parse(
    {
      class: 'Necromancer',
      season: 16,
      data: {
        profiles: [{ items: { 1: 1 } }],
        items: { 1: { id, explicits: ids.map((nid) => ({ nid })), ...extras } },
      },
    },
    planner,
  );
}

void test('Maxroll retains the full candidate list across 17 captured guide profiles', () => {
  let inspected = 0;
  for (const slug of [
    'blazing-scream-warlock',
    'blood-wave-necromancer',
    'shield-of-retribution-paladin',
    'trampleslide-druid',
  ]) {
    const source = JSON.parse(
      readFileSync(
        'tests/fixtures/requested-builds/maxroll-' + slug + '-guide.json',
        'utf8',
      ),
    );
    const data = JSON.parse(source.data);
    for (const [index, profile] of data.profiles.entries()) {
      const parsed = maxroll.parse(source, planner, String(index));
      assert.equal(parsed.candidatePool, true);
      const rows = Object.values<string | number>(profile.items).map(
        (id) => data.items[id],
      );
      assert.equal(parsed.rows.length, rows.length);
      parsed.rows.forEach((row, i) => {
        const stats = rows[i].explicits || [];
        assert.equal(row.stats.length, stats.length);
        row.stats.forEach((stat, j) => {
          const raw = stats[j];
          assert.equal(stat.greater, raw.greater === true);
          if (stat.name !== String(raw.nid))
            assert.ok(
              row.notes?.some(
                (note) =>
                  note.includes(String(raw.nid)) && note.includes(stat.name),
              ),
            );
        });
      });
      inspected++;
    }
  }
  assert.equal(inspected, 17);
});

void test('The fifteenth candidate survives and a sixteenth distinct stat requires review', () => {
  const ids = [
    1829554, 1829556, 1829558, 1829560, 1829566, 1829582, 1829586, 1829588,
    1829590, 1829592, 1829594, 1829596, 1829598, 1829600, 1829602,
  ];
  const target = item('Helm_Legendary_Generic_053', [...ids, 1829614, 2615143]);
  const helm = normalize(target, planner).equipment.find(
    (s) => s.slot === 'Helm',
  )!;
  assert.deepEqual(
    helm.affixes.map((a) => a.id),
    ids,
  );
  assert.ok(helm.affixes[0].greater);
  assert.ok(helm.alternatives);
  assert.ok(helm.minimum <= 4);
  assert.equal(helm.unresolved.length, 1);
  assert.match(helm.unresolved[0], /Fire Resistance/);
});

void test('Maxroll uses verified equivalents for rare and set charms and records the original ID', () => {
  for (const [name, magic, regular] of [
    ['Talisman_Charm_Rare', 2593578, 2547957],
    ['Talisman_Charm_Set_Necro_03_05', 2593595, 2546093],
  ] as const) {
    const result = item(name, [magic]);
    const charm = normalize(result, planner).equipment.find(
      (slot) => slot.slot === 'Charm 1',
    )!;
    assert.deepEqual(
      charm.affixes.map((a) => a.id),
      [regular],
    );
    assert.ok(
      charm.notes?.some(
        (note) =>
          note.includes(String(magic)) && note.includes(String(regular)),
      ),
    );
    assert.ok(result.warnings.some((w) => w.includes('Magic Charm')));
    for (const unrelated of [
      'Talisman_Charm_Magic',
      'Talisman_Charm_Set_Unknown',
      'Helm_Legendary_Generic_053',
    ])
      assert.equal(
        item(unrelated, [magic]).rows[0].stats[0].name,
        String(magic),
      );
  }
});

void test('Magic charm conversions keep unpaired stats and never change unrelated gear', () => {
  const ids = [2619728, 2619731, 2619742, 2588262, 2589252, 99999999];
  const result = item('Talisman_Charm_Magic', ids);
  const row = result.rows[0];
  assert.deepEqual(
    row.stats.map((stat) => Number(stat.name)),
    [2619836, 2619838, 2619846, ...ids.slice(3)],
  );
  assert.equal(row.notes?.length, 3);
  for (const id of ids.slice(0, 3))
    assert.ok(row.notes?.some((note) => note.includes(String(id))));
  for (const name of ['Talisman_Charm_Rare', 'Helm_Legendary_Generic_053'])
    assert.deepEqual(
      item(name, ids).rows[0].stats.map((stat) => Number(stat.name)),
      ids,
    );
});

void test('Season 16 Horadric properties remain distinct from base stats and unknown rolls still require review', () => {
  const result = item('Pants_Legendary_Generic_053', [1829592, 99999999], {
    horadric: { nid: 2605421 },
    tempered: [{ nid: 2611719 }],
  });
  const pants = normalize(result, planner).equipment.find(
    (slot) => slot.slot === 'Pants',
  )!;
  assert.deepEqual(
    pants.affixes.map((a) => a.id),
    [1829592],
  );
  assert.deepEqual(pants.unresolved, ['99999999']);
  assert.ok(
    pants.notes?.some(
      (note) => note.includes('Horadric') && note.includes('2605421'),
    ),
  );
  assert.ok(result.warnings.some((w) => w.includes('Horadric')));
});

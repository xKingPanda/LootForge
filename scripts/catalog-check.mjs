import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const source = (path) =>
  readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const data = (name) => JSON.parse(source('data/' + name + '.json'));

// Read pins without executing the network-backed updater.
export function readCatalog() {
  const audit = source('scripts/season-audit.mjs');
  const pin = (key) => {
    const value = audit.match(
      new RegExp('^const ' + key + ' = [\'"]([^\'"]+)[\'"];', 'm'),
    )?.[1];
    assert.ok(value, 'Missing literal ' + key + ' in scripts/season-audit.mjs');
    return value;
  };
  const game = data('game');
  const native = data('native-affixes');
  return {
    pins: {
      build: pin('build'),
      revision: pin('revision'),
      previous: pin('previousRevision'),
    },
    raw: source('data/current-season.json'),
    report: data('current-season-coverage'),
    notes: source('data/current-season.md'),
    sets: game.talismanSets,
    native,
    totals: {
      itemTypes: game.itemTypes.length,
      items: Object.keys(data('native-items')).length,
      uniques:
        game.uniques.length +
        data('current-uniques').length +
        data('seasonal-uniques').length,
      charms: Object.keys(data('charm-identifiers')).length,
      sets: game.talismanSets.length,
      setItems: game.talismanSets.reduce((sum, s) => sum + s.items.length, 0),
      affixes: Object.keys(native).length,
    },
  };
}

export function checkCatalog(
  { pins, raw, report, notes, sets, native, totals },
  release,
) {
  const season = JSON.parse(raw);
  assert.match(
    pins.build,
    /^\d+\.\d+\.\d+\.\d+$/,
    'Expected a four-part Diablo IV build',
  );
  for (const revision of [pins.revision, pins.previous])
    assert.match(revision, /^[0-9a-f]{40}$/, 'Pin full d4data commit IDs');
  assert.notEqual(
    pins.previous,
    pins.revision,
    'Compare distinct d4data revisions',
  );
  for (const [file, value] of [
    ['current-season', season],
    ['current-season-coverage', report],
  ]) {
    for (const key of ['build', 'revision'])
      assert.equal(
        value[key],
        pins[key],
        file + '.json ' + key + ' differs from season-audit.mjs',
      );
  }
  assert.equal(
    report.additionsAudit.previousRevision,
    pins.previous,
    'Wrong previous revision in the coverage report',
  );
  for (const value of Object.values(pins))
    assert.ok(
      notes.includes(value),
      'Document ' + value + ' in data/current-season.md',
    );

  for (const [group, count] of Object.entries(totals)) {
    const rows = report.coverage[group];
    assert.ok(rows && count > 0, 'Missing catalog coverage for ' + group);
    assert.equal(
      rows.total,
      count,
      'Reconcile the ' + group + ' row count with the season audit',
    );
    for (const field of ['missing', 'renamed'])
      assert.deepEqual(
        rows[field],
        [],
        'Review ' + field + ' ' + group + ' in current-season-coverage.json',
      );
  }

  const setById = new Map(sets.map((s) => [Number(s.hash), s]));
  assert.equal(setById.size, sets.length, 'Duplicate Talisman set ID');
  for (const item of season.setItems) {
    const set = setById.get(item.setId);
    assert.ok(
      set?.items.some(
        (other) =>
          Number(other.hash) === item.id &&
          other.internalName === 'Item_' + item.internal,
      ),
      'Verify pre-Torment item ' + item.id + ' against set ' + item.setId,
    );
  }
  assert.ok(
    setById
      .get(2297198)
      ?.items.some(
        (x) => x.internalName === 'Item_Talisman_Charm_Set_Necro_01_01',
      ),
    'Review Waking Touch linkage to set 2297198',
  );
  const pairs = new Set();
  for (const { magic, regular } of season.charmVariants) {
    const label = 'Review Charm pair ' + magic + ' / ' + regular;
    assert.ok(
      !pairs.has(magic) && !pairs.has(regular),
      'Duplicate mapping. ' + label,
    );
    pairs.add(magic);
    pairs.add(regular);
    assert.ok(
      native[magic]?.internal.endsWith('_MagicOnly') &&
        native[regular]?.labels.includes(71) &&
        !native[regular].internal.endsWith('_MagicOnly') &&
        native[magic].attributes.length,
      label,
    );
    assert.deepEqual(
      native[magic].attributes,
      native[regular].attributes,
      label,
    );
  }
  // Keep known identity changes explicit until reviewed against a successor snapshot.
  assert.equal(
    season.charmVariants.length,
    30,
    'Review the number of Magic Charm pairs',
  );
  assert.equal(
    season.setItems.length,
    13,
    'Review the number of pre-Torment aliases',
  );
  for (const [id, attribute] of [
    [2581780, 'Global_Raven_Attack_Period'],
    [2581784, 'Global_DR_Per_Companion'],
  ]) {
    const name = 'Review Druid Seal ' + id + ' and saved-build migration';
    const affix = season.affixes.find((a) => a.id === id);
    assert.ok(
      affix?.scope === 'seal' && affix.internal === native[id]?.internal,
      name,
    );
    for (const table of [native, season.nativeAffixes])
      assert.deepEqual(table[id]?.attributes, [[attribute, -1]], name);
  }
  const warlock = (id) =>
    season.itemTypes.find((t) => t.id === id)?.classes.includes('Warlock');
  assert.equal(
    warlock(446826),
    true,
    'Review ordinary Focus eligibility for Warlock',
  );
  assert.equal(
    warlock(1041238),
    false,
    'Book Focus runewords must not broaden Warlock eligibility',
  );
  assert.equal(
    season.checkedItems.find((i) => i.id === 2684354)?.typeId,
    2326144,
    'Annihilus needs its Seal type',
  );
  const catalog = {
    build: pins.build,
    revision: pins.revision,
    sha256: createHash('sha256')
      .update(raw.replace(/\r\n/g, '\n'))
      .digest('hex'),
  };
  if (release !== undefined)
    for (const [key, expected] of Object.entries(catalog))
      assert.equal(
        release?.catalog?.[key],
        expected,
        'release.json catalog.' + key + ' differs. Rebuild the package.',
      );
  return catalog;
}

if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  try {
    const path = process.argv[2];
    const result = checkCatalog(
      readCatalog(),
      path ? JSON.parse(readFileSync(path, 'utf8')) : undefined,
    );
    console.log(
      'Offline catalog checks passed',
      result.build,
      result.revision,
      path ? 'including release.json' : 'without a package',
    );
  } catch (error) {
    console.error(
      'Catalog check failed.',
      error.message,
      'See docs/season-update.md.',
    );
    process.exitCode = 1;
  }
}

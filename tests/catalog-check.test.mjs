import assert from 'node:assert/strict';
import test from 'node:test';
import { checkCatalog, readCatalog } from '../scripts/catalog-check.mjs';

const inputs = readCatalog();

function changed(edit) {
  const season = JSON.parse(inputs.raw);
  edit(season);
  return { ...inputs, raw: JSON.stringify(season) };
}

test('current catalog matches both reports and packaged metadata with either checkout line ending', () => {
  const catalog = checkCatalog(inputs);
  const windows = { ...inputs, raw: inputs.raw.replace(/\r?\n/g, '\r\n') };
  assert.deepEqual(checkCatalog(windows, { catalog }), catalog);
  for (const field of ['build', 'revision', 'sha256']) {
    assert.throws(
      () => checkCatalog(inputs, { catalog: { ...catalog, [field]: 'stale' } }),
      new RegExp('catalog[.]' + field),
    );
  }
  assert.throws(() => checkCatalog(inputs, null), /release.json/);
});

test('drift between audit pins, coverage, source data and notes prevents release', () => {
  const report = structuredClone(inputs.report);
  assert.throws(
    () => checkCatalog(changed((s) => (s.build = '0.0.0.1'))),
    /current-season.json build/,
  );
  assert.throws(
    () => checkCatalog({ ...inputs, notes: '' }),
    /current-season.md/,
  );
  report.additionsAudit.previousRevision = report.revision;
  assert.throws(() => checkCatalog({ ...inputs, report }), /previous revision/);
  report.additionsAudit.previousRevision = inputs.pins.previous;
  report.coverage.affixes.missing.push(2581780);
  assert.throws(() => checkCatalog({ ...inputs, report }), /missing affixes/);
  report.coverage.affixes.missing = [];
  report.coverage.items.total--;
  assert.throws(() => checkCatalog({ ...inputs, report }), /items row count/);
});

test('pre-Torment aliases, Druid effects and eligible item types are independently guarded', () => {
  const rejects = (edit, reason) =>
    assert.throws(() => checkCatalog(changed(edit)), reason);
  rejects((s) => (s.setItems[0].setId = 2297198), /pre-Torment item/);
  rejects(
    (s) => (s.charmVariants[0].regular = s.charmVariants[1].regular),
    /Charm pair/,
  );
  rejects((s) => s.charmVariants.pop(), /Magic Charm pairs/);
  rejects(
    (s) => (s.nativeAffixes[2581780].attributes = []),
    /Druid Seal 2581780/,
  );
  rejects(
    (s) => s.itemTypes.find((t) => t.id === 1041238).classes.push('Warlock'),
    /Book Focus/,
  );
  rejects(
    (s) => (s.checkedItems.find((i) => i.id === 2684354).typeId = 2288901),
    /Annihilus/,
  );
});

import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';

const revision = '889e094f956f30355951c9250c7e079a336f62f2';
const build = '3.3.1.74542';
const previousRevision = '33e0bfbb5f717d3e560d14a7fb27d5a7f17fd2c0';
const data = fileURLToPath(new URL('../data/', import.meta.url));
const read = async (name) =>
  JSON.parse(await readFile(join(data, name + '.json'), 'utf8'));
const game = await read('game');
const native = await read('native-affixes');
const talisman = await read('talisman-affixes');
const extras = await read('extended-affixes');
const magic = extras.filter(
  (a) => a.scope === 'charm' && a.internal.endsWith('_MagicOnly'),
);
const uniques = [
  ...game.uniques,
  ...(await read('current-uniques')),
  ...(await read('seasonal-uniques')),
];
const sets = new Set(game.talismanSets.map((x) => Number(x.hash)));
const classes = [
  'Sorcerer',
  'Druid',
  'Barbarian',
  'Rogue',
  'Necromancer',
  'Spiritborn',
  'Paladin',
  'Warlock',
];
const classList = (flags) => {
  assert.equal(flags.length, classes.length);
  return classes.filter((_, i) => flags[i] === 1);
};

async function metadata(path, source = revision) {
  const base =
    'https://raw.githubusercontent.com/DiabloTools/d4data/' +
    source +
    '/json/base/';
  const cache = join(
    tmpdir(),
    'lootforge-' + source + '-' + path.replaceAll('/', '_'),
  );
  if (process.argv.includes('--cached')) {
    try {
      return JSON.parse(await readFile(cache, 'utf8'));
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
    }
  }
  const response = await fetch(base + path, {
    signal: AbortSignal.timeout(60000),
  });
  if (!response.ok) throw Error(path + ' returned HTTP ' + response.status);
  const text = await response.text();
  const result = JSON.parse(text);
  await writeFile(cache, text);
  return result;
}

const toc = await metadata('CoreTOC.dat.json');
const previous = await metadata('CoreTOC.dat.json', previousRevision);
const additions = (group) =>
  Object.entries(toc[group]).filter(([id]) => !(id in previous[group]));
const newAffixes = additions(104).map(([, name]) => name);
const groups = {
  73: ['Item', 'itm'],
  98: ['ItemType', 'itt'],
  104: ['Affix', 'aff'],
};
const records = new Map();
const queue = [];
function request(group, name) {
  const [kind, extension] = groups[group];
  const path = 'meta/' + kind + '/' + name + '.' + extension + '.json';
  queue.push(async () => {
    const record = await metadata(path);
    assert.equal(toc[group][record.__snoID__], name, path);
    records.set(name, record);
  });
}
const normalFor = (a) =>
  a.internal
    .replace('_MagicOnly', '')
    .replace(
      'Charm_SkillRankBonus_Generic_Category_Core',
      'Charm_Affix_SkillRankBonus_Generic_Category_Core',
    );
for (const a of magic) {
  request(104, a.internal);
  request(104, normalFor(a));
}
const powerNames = [
  '1HShield_Unique_Necro_101',
  '2HAxe_Unique_Paladin_001',
  'Chest_Unique_Druid_003',
];
const replaced = [
  [
    'Talisman_SealAffix_Set_Druid_05_Bonus_Ravens',
    'Global_Raven_Attack_Period',
    'Raven attack interval',
  ],
  [
    'Talisman_SealAffix_Set_Druid_05_DR_Per_Companion',
    'Global_DR_Per_Companion',
    'Damage reduction per companion',
  ],
];
for (const [name] of replaced) request(104, name);
const torch = newAffixes.filter((n) => n.startsWith('HellfireTorch_'));
const reviewed = [
  'Talisman_Charm_Affix_Damage_to_Vulnerable',
  'Talisman_Charm_Affix_X2_SkillRankBonus_Paladin_Category_Aura',
];
for (const name of [...powerNames, ...newAffixes, ...reviewed])
  request(104, name);
const preTorment = Object.values(toc[73]).filter((n) =>
  n.startsWith('Talisman_Charm_Set_Small_PreTorment_'),
);
const books = Object.values(toc[73]).filter((n) =>
  /^Runeword_.*_(FocusBookOffHand|1HFocus)$/.test(n),
);
const baseItems = [
  '1HFocus_Normal_Generic_000',
  'X2_1HFocus_Legendary_Generic_base10',
  'Talisman_Charm_Magic',
  'Talisman_Charm_Rare',
  'Talisman_Charm_Set_Necro_03_05',
  'Talisman_Seal_Rare',
  'Talisman_Seal_Legendary',
  'S15_Charm_Unique_HellfireTorch',
  'S15_Charm_Unique_Annihilus',
  ...(await read('mythic-seals')).map((x) => x.internal),
];
for (const name of [...books, ...preTorment, ...baseItems]) request(73, name);
const types = [
  ...game.itemTypes.map((x) => x.internalName),
  ...(await read('item-subtypes')).map((x) => x.internal),
  'Glaive',
  'Quarterstaff',
  'Flail',
];
for (const name of types) request(98, name);
await Promise.all(
  Array.from({ length: 4 }, async () => {
    while (queue.length) await queue.shift()();
  }),
);

const attributes = (record) =>
  record.ptItemAffixAttributes.map(({ tAttribute: a }) => [
    a.__eAttribute_name__,
    a.nParam,
  ]);
const nativeAffixes = {};
for (const internal of [...powerNames, ...torch]) {
  const r = records.get(internal);
  const power = powerNames.includes(internal);
  assert.equal(r.eMagicType, power ? 2 : 1);
  const stats = attributes(r);
  assert.ok(
    stats.length &&
      stats.every(([name, param]) =>
        power
          ? /^Affix_Value_\d+$/.test(name) && param === -1
          : name === 'Set_Item_Count' && !!toc[109][param],
      ),
    internal,
  );
  nativeAffixes[r.__snoID__] = {
    internal,
    power,
    attributes: stats,
    ...(!power ? { secondary: 'Set contribution' } : {}),
  };
}
const charmEligibility = reviewed.map((internal) => {
  const r = records.get(internal);
  assert.equal(r.eMagicType, 0);
  assert.ok(
    r.arAllowedItemLabels.includes(71) &&
      records.get('Charm').arItemLabels.includes(71),
  );
  assert.deepEqual(attributes(r), native[r.__snoID__].attributes);
  return {
    id: r.__snoID__,
    internal,
    qualityMask: r.dwAllowedQualityLevels,
    labels: r.arAllowedItemLabels,
    family: r.gbidAffixFamily.name,
    classes: classList(r.fAllowedForPlayerClass),
    weight: r.nWeight,
  };
});
const additionsAudit = {
  previousRevision,
  namedUniqueItems: additions(73).filter(([, n]) => /unique/i.test(n)),
  unnamedItems: additions(73).filter(([, n]) => !n).length,
  itemTypes: additions(98),
  sets: additions(109),
  affixes: newAffixes.map((internal) => {
    const r = records.get(internal);
    return {
      id: r.__snoID__,
      internal,
      attributes: attributes(r),
      family: r.gbidAffixFamily?.name ?? null,
      labels: r.arAllowedItemLabels,
    };
  }),
};
const core = records.get(
  'Talisman_Charm_Affix_SkillRankBonus_Generic_Category_Core',
);
assert.equal(core.gbidAffixFamily.name, 'Talisman_Charm_PrimaryAffixes');
assert.ok(core.arAllowedItemLabels.includes(71) && core.nWeight > 0);
assert.deepEqual(attributes(core), native[core.__snoID__].attributes);
const affixes = [
  {
    id: core.__snoID__,
    name: 'Ranks to Core Skills',
    scope: 'charm',
    classes: classList(core.fAllowedForPlayerClass),
    internal: toc[104][core.__snoID__],
    keys: [toc[104][core.__snoID__], 'Core Skills'],
  },
];
for (const [internal, attribute, label] of replaced) {
  const r = records.get(internal);
  const id = r.__snoID__;
  assert.equal(r.gbidAffixFamily.name, 'Talisman_Seal_Legendary');
  assert.deepEqual(attributes(r), [[attribute, -1]]);
  assert.ok(r.arAllowedItemLabels.includes(70) && r.nWeight > 0);
  assert.deepEqual(classList(r.fAllowedForPlayerClass), ['Druid']);
  nativeAffixes[id] = { internal, power: false, attributes: attributes(r) };
  affixes.push({
    id,
    name: label + " · Nafain's Bestiary",
    scope: 'seal',
    classes: ['Druid'],
    internal,
    keys: [internal, label],
  });
}
const charmVariants = [];
for (const a of magic) {
  const m = records.get(a.internal);
  const r = records.get(normalFor(a));
  assert.equal(m.__snoID__, a.id);
  if (
    ![...talisman, ...affixes].some(
      (x) => x.id === r.__snoID__ && x.scope === 'charm',
    )
  )
    continue;
  if (
    m.dwAllowedQualityLevels !== 7 ||
    r.dwAllowedQualityLevels === 7 ||
    r.nWeight <= 0 ||
    !r.arAllowedItemLabels.includes(71) ||
    !/^Talisman_Charm_(Primary|Secondary)Affixes$/.test(r.gbidAffixFamily?.name)
  )
    continue;
  if (
    m.eMagicType !== 0 ||
    r.eMagicType !== 0 ||
    !attributes(r).length ||
    JSON.stringify(attributes(m)) !== JSON.stringify(attributes(r)) ||
    JSON.stringify(m.fAllowedForPlayerClass) !==
      JSON.stringify(r.fAllowedForPlayerClass)
  )
    continue;
  assert.deepEqual(attributes(r), native[r.__snoID__].attributes);
  const formulas = (row) =>
    row.ptItemAffixAttributes.map((a) => a.tAttribute.gbidFormula?.__raw__);
  assert.deepEqual(formulas(m), formulas(r));
  charmVariants.push({ magic: a.id, regular: r.__snoID__ });
}
const setItems = [];
for (const internal of preTorment) {
  const item = records.get(internal);
  const setId = item.snoSetItemBonus?.__raw__;
  if (!sets.has(setId)) continue;
  assert.equal(item.snoItemType.__raw__, records.get('Charm').__snoID__);
  assert.equal(item.eMagicType, 3);
  assert.equal(item.snoSetItemBonus.name, toc[109][setId]);
  setItems.push({ id: item.__snoID__, internal, setId });
}
const itemRow = (internal) => {
  const item = records.get(internal);
  return {
    id: item.__snoID__,
    internal,
    typeId: item.snoItemType.__raw__,
    forcedMaxAffixCount: item.nForcedMaxAffixCount,
    classes: classList(item.fUsableByClass),
  };
};
const runewords = books.map(itemRow);
const itemTypes = types.map((internal) => {
  const type = records.get(internal);
  return {
    id: type.__snoID__,
    internal,
    slots: type.arBodySlots,
    labels: type.arItemLabels,
    classes: classList(type.fUsableByClass),
  };
});
const checkedItems = baseItems.map(itemRow);
function check(group, rows) {
  const missing = [],
    renamed = [];
  for (const [id, name] of rows) {
    const actual = toc[group][id];
    if (!actual) missing.push(id);
    else if (name && name !== actual) renamed.push({ id, name, actual });
  }
  return { total: rows.length, missing, renamed };
}
const ids = (records) => Object.keys(records).map((id) => [Number(id)]);
const coverage = {
  itemTypes: check(
    98,
    game.itemTypes.map((x) => [Number(x.hash), x.internalName]),
  ),
  items: check(73, ids(await read('native-items'))),
  uniques: check(
    73,
    uniques.map((x) => [Number(x.snoId), x.internalName]),
  ),
  charms: check(
    73,
    Object.entries(await read('charm-identifiers')).map(([name, id]) => [
      id,
      name,
    ]),
  ),
  sets: check(
    109,
    game.talismanSets.map((x) => [Number(x.hash), x.internalName]),
  ),
  setItems: check(
    73,
    game.talismanSets.flatMap((x) =>
      x.items.map((y) => [
        Number(y.hash),
        y.internalName.replace(/^Item_/, ''),
      ]),
    ),
  ),
  affixes: check(
    104,
    Object.entries(native).map(([id, x]) => [Number(id), x.internal]),
  ),
};
const result = {
  build,
  revision,
  charmEligibility,
  affixes,
  charmVariants,
  nativeAffixes,
  runewords,
  setItems,
  itemTypes,
  checkedItems,
};
for (const [file, output] of Object.entries({
  'current-season': result,
  'current-season-coverage': { build, revision, coverage, additionsAudit },
})) {
  const path = join(data, file + '.json');
  const json = JSON.stringify(output, null, 2) + '\n';
  if (process.argv.includes('--write')) await writeFile(path, json);
  else assert.deepEqual(JSON.parse(await readFile(path, 'utf8')), output);
}
console.log(
  'Checked native definitions',
  records.size,
  'Charm variants',
  charmVariants.length,
  'set items',
  setItems.length,
);

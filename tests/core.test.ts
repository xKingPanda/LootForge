import './native-limits.test';
import './equipment-plan.test';
import './optimizer-priority.test';
import './native-codec.test';
import './native-wire.test';
import './slot-stage.test';
import './preferred-ga.test';
import './budget.test';
import './allocation.test';
import './pickup-key.test';
import './season-start.test';
import './seasonal-exports.test';
import './season-targets.test';
import './farm-routes.test';
import './slot-goals.test';
import './personal-preview.test';
import './personal-plan.test';
import './personal-state.test';
import './upgrade.test';
import './upgrade-plan.test';
import './upgrade-draft.test';
import './farming-plan.test';
import './last-upgrade.test';
import './copied-filter.test';
import './manual-setup.test';
import './manual-progress.test';
import './comparison.test';
import './refresh.test';
import './journey-refresh.test';
import './resume-guide.test';
import './paste-link.test';
import './first-filter.test';
import './export-check.test';
import './filter-safety.test';
import './identity.test';
import { verifyBuild } from '../filter/verify-build';
import { exportSamples, outcome } from '../filter/export-check';
import './infinity-live.test';
import './aspect-db.test';
import { browserBuildKey } from '../importers/guide-link';
import './moba-live.test';
import './stages.test';
import './import.test';
import './planner-html.test';
import './maxroll-season.test';
import './mobalytics-season.test';
import { rollLimit } from '../filter/roll-limit';
import {
  classifyReviewedStat,
  moveToCrafted,
} from '../components/forge/import-review';
import { optimize, optimizeWithStats } from '../filter/optimizer';
import shieldFixture from './fixtures/maxroll-shield-charge.json';
import { colorFor } from '../filter/colors';
import { progressionColor } from '../filter/progression';
import { requiresStarredGA } from '../filter/target-policy';
import { d4builds } from '../importers/d4builds';
import type { Rule } from '../types/index';
import { targetSample } from '../filter/sample';
import { unavailableItem } from '../filter/seasonal';
import { importWithVariants, switchVariant } from '../importers/variants';
import { DOMParser as TestDOMParser } from 'linkedom';
import maxrollFixture from './fixtures/maxroll-cataclysm.json';
import mobalyticsFixture from './fixtures/mobalytics-lightning.json';
import uniqueCharms from '../data/unique-charms.json';
import {
  findAffix,
  findAspect,
  findUnique,
  normalize,
} from '../importers/shared';
import extendedAffixes from '../data/extended-affixes.json';
import currentUniques from '../data/current-uniques.json';
import aspectCatalog from '../data/aspects.json';
import aspectIcons from '../data/aspect-icons.json';
import nativeAspectIds from '../data/aspect-native-ids.json';
import {
  aspectAliases,
  canonicalAspectId,
  aspects as canonicalAspects,
} from '../data/aspect-catalog';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import {
  newBuild,
  affixes,
  affixesForSlot,
  preset,
  slotsFor,
  classes,
  uniques,
} from '../data/index';
import { targetResults, applyTarget } from '../components/forge/target-search';
import { applyStage, hasTarget, blankSlot, talismanSets } from '../data/index';
import { compile } from '../filter/compiler';
import { encode, decode, validatedCode } from '../filter/codec';
import { parseImport } from '../importers/index';
import { parseConfig } from '../storage/index';
import { previewDrop } from '../filter/preview';
import { score, relevantMatches } from '../components/forge/search';
import { equipItem, clearTarget } from '../components/forge/equipment-model';
import { itemTypes } from '../data/index';
import { GET as itemDetail } from '../app/api/item/route';
import { nativeAffix } from '../data/native-affix-lookup';
import nativeTempering from '../data/native-tempering.json';
import affixVariants from '../data/affix-variants.json';
import seasonalUniques from '../data/seasonal-uniques.json';
import { maxroll } from '../importers/maxroll';
import { icyVeins } from '../importers/icy-veins';
import freshMaxroll from './fixtures/maxroll-shield-charge-current.json';
import secondaryNative from '../data/native-secondary.json';
import mythicSeals from '../data/mythic-seals.json';
const find = (name: string) => affixes.find((a) => a.name === name)!.id;

void test('Horadric gear follows the same decoded rules as ordinary gear until its property is supported', () => {
  const build = newBuild('Necromancer');
  const helm = build.equipment[0];
  helm.affixes = [{ id: find('Maximum Life'), greater: false }];
  const ordinary = {
    ...targetSample(helm),
    rarity: 8,
    ancestral: false,
    greater: [],
    affixes: [],
  };
  for (const mode of ['show', 'dim', 'hide'] as const) {
    const staged = applyStage(build, 'starter', mode);
    const result = compile(staged);
    assert.deepEqual(result.errors, []);
    const code = validatedCode(result.filter);
    const rules = decode(code).rules;
    for (const horadric of [false, true]) {
      const drop = { ...ordinary, horadric };
      const miss = previewDrop(rules, drop);
      assert.notEqual(miss.appearance, 'Hidden');
      assert.equal(
        previewDrop(rules, { ...drop, affixes: [find('Maximum Life')] })
          .appearance,
        'Highlighted',
      );
      for (const protection of [
        { greater: [find('Armor')], affixes: [find('Armor')] },
        { codex: true },
      ])
        assert.notEqual(
          previewDrop(rules, { ...drop, ...protection }).appearance,
          'Hidden',
        );
      assert.equal(miss.explanation.includes('Horadric'), horadric);
    }
    for (const rarity of [16, 32])
      assert.notEqual(
        previewDrop(rules, { ...ordinary, rarity }).appearance,
        'Hidden',
      );
    const slots = exportSamples(staged, code);
    const sample = slots
      .find((s) => s.slot === 'Helm')!
      .samples.find((s) => s.label.startsWith('Horadric'));
    assert.equal(
      sample?.appearance,
      mode === 'dim' ? 'Dimmed' : 'Show normally',
    );
    assert.ok(
      !slots.some(
        (s) =>
          /Charm|Seal/.test(s.slot) &&
          s.samples.some((row) => row.label.startsWith('Horadric')),
      ),
    );
    assert.equal(
      result.warnings.some((w) => w.includes('Hide is paused')),
      mode === 'hide',
    );
  }
});

void test('saved category, low rarity and slot Hide preferences warn without hiding drops', () => {
  const build = preset(newBuild('Necromancer'), 'Loose');
  build.categories = { 'Horadric Seal': 'hide', Charm: 'hide' };
  build.hideLowRarity = true;
  const helm = build.equipment[0];
  helm.affixes = [{ id: find('Maximum Life'), greater: false }];
  const special = compile(build);
  assert.deepEqual(special.errors, []);
  assert.ok(special.filter.rules.every((r) => r.visibility !== 3));
  assert.match(special.warnings.join(' '), /Hide is paused/);
  build.categories = {};
  build.hideLowRarity = false;
  helm.behavior = 'only';
  const targeted = compile(build);
  assert.deepEqual(targeted.errors, []);
  assert.ok(targeted.filter.rules.every((r) => r.visibility !== 3));
  assert.match(targeted.warnings.join(' '), /Hide is paused/);
});

void test('Current Maxroll build preserves Mythic Seals and classifies transformed properties', () => {
  const b = normalize(
    maxroll.parse(freshMaxroll, ''),
    'https://maxroll.gg/d4/build-guides/shield-charge-paladin-guide',
  );
  assert.deepEqual(b.warnings, []);
  assert.deepEqual(
    b.equipment.flatMap((s) => s.unresolved),
    [],
  );
  assert.equal(b.equipment.filter((s) => s.enabled).length, 17);
  assert.ok(
    b.equipment.some((s) =>
      s.notes?.some((n) => n.startsWith('Transfiguration:')),
    ),
  );
  const seal = b.equipment.find((s) => s.slot === 'Seal')!;
  assert.equal(seal.rarity, 32);
  assert.deepEqual(seal.specificIds, [2622269]);
  assert.ok(seal.notes?.some((n) => n.startsWith('Mythic Seal property:')));
  const starter = preset(
    normalize(maxroll.parse(freshMaxroll, '', '0'), ''),
    'Loose',
  );
  assert.equal(starter.variant, 'Starter');
  assert.deepEqual(
    starter.equipment.flatMap((s) => s.unresolved),
    [],
  );
  const result = compile(starter);
  assert.deepEqual(result.errors, []);
  assert.ok(result.filter.rules.every((r) => r.visibility !== 3));
});

void test('Secondary native families preserve their category across identifier forms', () => {
  for (const [id, record] of Object.entries(secondaryNative))
    for (const value of [id, '0x' + Number(id).toString(16), record.internal])
      assert.equal(nativeAffix(value)?.secondary, record.secondary);
  assert.equal(findAffix('1829584', 'Ring 1')?.id, 1829584);
  assert.equal(findAffix('1829584', 'Amulet'), undefined);
  for (const seal of mythicSeals) {
    const b = newBuild('Paladin');
    const slot = b.equipment.find((s) => s.slot === 'Seal')!;
    assert.ok(
      targetResults(b, slot, seal.name).some(
        (r) => r.rarity === 32 && r.ids?.includes(seal.ids[0]),
      ),
    );
    assert.equal(findUnique(seal.internal, true)?.mythic, true);
  }
});

void test('Icy Veins decorated slots retain items and reject tables with alternative rings', () => {
  Object.assign(globalThis, { DOMParser: TestDOMParser });
  const html =
    '<title>Druid gear</title><table><tr><th>Slot</th><th>Affixes</th></tr>' +
    '<tr><td>Unique Helm – Tempest Roar</td><td>Maximum Life</td></tr>' +
    '<tr><td>Two-Handed Mace</td><td>Willpower</td></tr>' +
    '<tr><td>Boots – Legendary Aspect</td><td>Inherent: Evade bonus</td></tr></table>';
  const p = icyVeins.parse(
    html,
    'https://www.icy-veins.com/d4/guides/druid-build/',
  );
  assert.equal(p.rows[0].unique, 'Tempest Roar');
  assert.equal(p.rows[1].slot, 'Weapon');
  assert.equal(p.rows[2].stats[0].kind, 'Inherent');
  const b = normalize(p, '');
  assert.deepEqual(b.warnings, []);
  assert.equal(b.equipment.filter((s) => s.enabled).length, 3);
  assert.throws(
    () =>
      icyVeins.parse(
        readFileSync('tests/fixtures/icy-veins-cataclysm-gear.html', 'utf8'),
        'https://www.icy-veins.com/d4/guides/cataclysm-druid-build/',
      ),
    /more than two rings/,
  );
});

void test('Maxroll HTML retains wrapper metadata and rejects genuinely separate planners', () => {
  const data = {
    profiles: [{ name: 'Starter', items: { helm: 'a' } }],
    items: { a: { id: 'Helm_Test', explicits: [{ name: 'Strength' }] } },
  };
  for (const embedded of [data, JSON.stringify(data)]) {
    const payload = { name: 'Named starter', class: 'Paladin', data: embedded };
    const html =
      '<script type="application/json">' +
      JSON.stringify({ page: { planner: payload } }) +
      '</script>';
    const parsed = maxroll.parse(html, '');
    assert.equal(parsed.name, payload.name);
    assert.equal(parsed.className, payload.class);
    assert.equal(parsed.variant, 'Starter');
    assert.deepEqual(normalize(parsed, '').warnings, []);
    assert.throws(() => maxroll.parse(html + html, ''), /multiple planners/);
    const siblings =
      '<script>' +
      JSON.stringify({ ...payload, otherPlanner: payload }) +
      '</script>';
    assert.throws(() => maxroll.parse(siblings, ''), /multiple planners/);
  }
});

void test('Maxroll variant IDs cannot be shadowed by numeric variant names', () => {
  const payload = {
    class: 'Paladin',
    data: {
      profiles: [
        { name: '1', items: { helm: 'a' } },
        { name: 'Starter', items: { helm: 'b' } },
      ],
      items: {
        a: { id: 'Helm_Test', explicits: [{ name: 'Armor' }] },
        b: { id: 'Helm_Test', explicits: [{ name: 'Strength' }] },
      },
    },
  };
  for (const requested of ['1', 'Starter']) {
    const parsed = maxroll.parse(payload, '', requested);
    assert.equal(parsed.activeVariantId, '1');
    assert.equal(parsed.variant, 'Starter');
    assert.equal(parsed.rows[0].stats[0].name, 'Strength');
  }
  assert.equal(maxroll.parse(payload, '', '0').variant, '1');
  assert.throws(() => maxroll.parse(payload, '', '9'), /could not be found/);
});

void test('Maxroll Barbarian arsenal keeps both two-handed slots and both one-handed slots', () => {
  for (const names of [
    ['2HMace_Test', '1HSword_Test', '2HAxe_Test', '1HAxe_Test'],
    ['1HAxe_Test', '2HAxe_Test', '1HSword_Test', '2HMace_Test'],
  ]) {
    const items = Object.fromEntries(
      names.map((id, i) => [
        String(i),
        { id, explicits: [{ name: 'Strength' }] },
      ]),
    );
    const parsed = maxroll.parse(
      {
        class: 'Barbarian',
        data: {
          items,
          profiles: [
            {
              name: 'Arsenal',
              items: Object.fromEntries(
                names.map((_, i) => [String(i), String(i)]),
              ),
            },
          ],
        },
      },
      'https://maxroll.gg/d4/planner/test',
    );
    const b = normalize(parsed, 'https://maxroll.gg/d4/planner/test');
    assert.deepEqual(b.warnings, []);
    for (const [slot, type] of [
      ['Two-handed bludgeoning', 'Two-Handed Mace'],
      ['Two-handed slashing', 'Two-Handed Axe'],
    ]) {
      const s = b.equipment.find((s) => s.slot === slot)!;
      assert.equal(s.enabled, true);
      assert.deepEqual(s.typeIds, [itemTypes.find((t) => t.name === type)!.id]);
    }
    assert.equal(b.equipment.filter((s) => s.enabled).length, 4);
    assert.ok(
      b.equipment
        .filter((s) => s.enabled)
        .every((s) => s.affixes.length === 1 && s.unresolved.length === 0),
    );
    assert.deepEqual(compile(b).errors, []);
  }
});

void test('Spiritborn Glaive and Quarterstaff imports select the two-handed layout', () => {
  for (const name of ['Glaive', 'Quarterstaff']) {
    const type = itemTypes.find((t) => t.name === name)!;
    const b = normalize(
      {
        name,
        className: 'Spiritborn',
        warnings: [],
        rows: [
          {
            slot: 'Weapon',
            type: type.id,
            stats: [{ name: 'Dexterity', greater: false }],
          },
        ],
      },
      'https://maxroll.gg/d4/test',
    );
    assert.equal(b.weaponMode, 'two-handed');
    assert.deepEqual(b.warnings, []);
    const s = b.equipment.find((s) => s.enabled)!;
    assert.equal(s.slot, 'Two-handed weapon');
    assert.deepEqual(s.typeIds, [type.id]);
    assert.deepEqual(compile(b).errors, []);
  }
});

void test('Greater native aliases preserve identity and GA across all identifier formats', () => {
  for (const [id, canonical] of Object.entries(affixVariants)) {
    const native = nativeAffix(id)!;
    const context = classes
      .flatMap((cls) =>
        newBuild(cls).equipment.map((s) => ({ cls, slot: s.slot })),
      )
      .find(({ cls, slot }) => findAffix(id, slot, cls)?.id === canonical);
    assert.ok(context, id);
    const { cls, slot } = context;
    for (const identifier of [
      id,
      '0x' + Number(id).toString(16),
      native.internal,
      'Affix_' + native.internal + '.aff',
    ]) {
      assert.equal(findAffix(identifier, slot, cls)?.id, canonical, identifier);
      for (const names of [
        [String(canonical), identifier],
        [identifier, String(canonical)],
      ]) {
        const b = normalize(
          {
            name: 'Native format regression',
            className: cls,
            warnings: [],
            rows: [
              { slot, stats: names.map((name) => ({ name, greater: false })) },
            ],
          },
          'https://maxroll.gg/d4/test',
        );
        const s = b.equipment.find((s) => s.slot === slot)!;
        assert.deepEqual(s.unresolved, [], identifier);
        assert.deepEqual(
          s.affixes,
          [{ id: canonical, greater: true, mode: 'required' }],
          identifier,
        );
      }
    }
  }
});
void test('Native tempering IDs and internal names are notes, never extra drop requirements', () => {
  for (const [id, name] of Object.entries(nativeTempering)) {
    for (const value of [id, '0x' + Number(id).toString(16), name])
      assert.ok(nativeAffix(value)?.tempered, value);
  }
  const [id, name] = Object.entries(nativeTempering)[0];
  const b = normalize(
    {
      name: 'Mixed source stats',
      className: 'Druid',
      warnings: [],
      rows: [
        {
          slot: 'Helm',
          stats: [
            ...['Maximum Life', 'Armor', 'Willpower', 'Cooldown Reduction'].map(
              (name) => ({ name, greater: false }),
            ),
            { name: '0x' + Number(id).toString(16), greater: false },
            { name, greater: false },
            { name: '0x' + (578836).toString(16), greater: false },
          ],
        },
      ],
    },
    'https://maxroll.gg/d4/test',
  );
  const s = b.equipment[0];
  assert.equal(s.affixes.length, 4);
  assert.equal(s.unresolved.length, 0);
  assert.equal(s.notes?.filter((n) => n.startsWith('Tempering:')).length, 2);
  assert.ok(s.notes?.some((n) => n.startsWith('Item power:')));
});
void test('the picker excludes disabled runewords at both rarities but preserves guide identities', () => {
  const disabled = new Set(
    seasonalUniques
      .filter((item) => item.sourceKind === 'runeword')
      .map((item) => Number(item.snoId)),
  );
  for (const cls of classes) {
    const build = newBuild(cls);
    const rows = targetResults(build, build.equipment[0], '');
    assert.ok(!rows.some((r) => r.ids?.some((id) => disabled.has(id))), cls);
  }
  for (const item of seasonalUniques) {
    const id = Number(item.snoId);
    assert.ok(findUnique(item.internalName)?.ids.includes(id));
    if (disabled.has(id)) continue;
    let checked = false;
    for (const cls of classes) {
      const b = preset(newBuild(cls), 'Loose');
      const row = targetResults(b, b.equipment[0], item.displayName).find(
        (r) => r.ids?.includes(id) && r.rarity === 16,
      );
      if (!row) continue;
      const next = applyTarget(b, row, b.equipment[0].slot).build;
      const result = compile(next);
      assert.deepEqual(result.errors, [], item.internalName);
      validatedCode(result.filter);
      checked = true;
      break;
    }
    assert.ok(checked, item.internalName);
  }
});
void test('manual selection rejects stale runewords and retains active IDs without mutating the guide', () => {
  const build = newBuild('Paladin');
  const chest = build.equipment.find((s) => s.slot === 'Chest Armor')!;
  const rows = targetResults(build, chest, 'Godly Plate of the Whale');
  const active = rows.find((r) => r.rarity === 16)!;
  assert.ok(active.ids?.length);
  const enigma = findUnique('Runeword_Enigma')!;
  for (const q of [
    'Enigma',
    'Mythic Enigma',
    "Ancient's Pledge",
    'Ancient’s Pledge',
  ])
    assert.deepEqual(targetResults(build, chest, q), []);
  assert.ok(
    targetResults(build, chest, 'Spirit').some((r) => r.kind === 'aspect'),
  );
  const before = structuredClone(build);
  const stale = { ...active, ids: enigma.ids };
  assert.throws(() => applyTarget(build, stale, chest.slot), /disabled/i);
  const mixed = { ...active, ids: [...enigma.ids, ...active.ids] };
  const applied = applyTarget(build, mixed, chest.slot).build;
  assert.deepEqual(
    applied.equipment.find((s) => s.slot === chest.slot)?.specificIds,
    active.ids,
  );
  assert.deepEqual(build, before);
  assert.ok(mixed.ids.length > active.ids.length);
});
void test('Maxroll recognizes known Uniques without Unique in their internal name', () => {
  for (const [internal, slot] of [
    ['Runeword_Stealth', 'Chest Armor'],
    ['S15_GodlyPlateOfTheWhale', 'Chest Armor'],
    ['Runeword_Ancients_Pledge_FocusBookOffHand', 'Off-hand'],
    ['Runeword_Grief_1HSword', 'Weapon'],
  ]) {
    const payload = {
      name: 'Seasonal',
      class: 'Necromancer',
      data: {
        items: { 1: { id: internal, explicits: [] } },
        profiles: [{ name: 'Starter', items: { chest: 1 } }],
      },
    };
    const parsed = maxroll.parse(payload, 'https://maxroll.gg/d4/test');
    assert.equal(parsed.rows[0].unique, internal);
    const b = normalize(parsed, 'https://maxroll.gg/d4/test');
    const s = b.equipment.find((s) => s.slot === slot)!;
    assert.equal(s.rarity, 16);
    assert.deepEqual(s.unresolved, []);
    assert.ok(s.specificIds.length);
  }
});
void test('Search keeps direct matches clear but retains typo fallback when needed', () => {
  assert.deepEqual(relevantMatches([{ rank: 80 }, { rank: 20 }, { rank: 0 }]), [
    { rank: 80 },
  ]);
  assert.deepEqual(relevantMatches([{ rank: 20 }, { rank: 0 }]), [
    { rank: 20 },
  ]);
  assert.deepEqual(relevantMatches([{ rank: 1 }, { rank: 1 }]), [
    { rank: 1 },
    { rank: 1 },
  ]);
});
void test('Provider Lucky Hit prose maps without confusing effects, elements, or resource units', () => {
  for (const effect of ['Daze', 'Freeze', 'Immobilize', 'Slow', 'Stun']) {
    const name = `Lucky Hit: Up to a +% Chance to ${effect} for 2 Seconds`;
    assert.equal(
      findAffix(name, 'Charm 1', 'Rogue', 8)?.id,
      findAffix('Lucky Hit: Chance to ' + effect, 'Charm 1', 'Rogue', 8)?.id,
    );
    assert.ok(findAffix(name, 'Charm 1', 'Rogue', 8));
    assert.ok(score(name, 'Lucky Hit: Chance to ' + effect) > 0);
  }
  for (const element of [
    'Cold',
    'Fire',
    'Lightning',
    'Physical',
    'Poison',
    'Shadow',
  ])
    assert.ok(
      findAffix(
        `Lucky Hit: Up to a 40% Chance to Deal + ${element} Damage`,
        'Charm 1',
        'Druid',
        8,
      ),
    );
  assert.equal(
    findAffix('Lucky Hit: Up to a 15% Chance to Restore + Primary Resource')
      ?.id,
    2380415,
  );
  assert.equal(
    findAffix('Lucky Hit: Up to a 15% Chance to Restore 20% Primary Resource')
      ?.id,
    1925873,
  );
  assert.equal(
    findAffix('Maximum Resolve Stacks', 'Charm 1', 'Spiritborn', 16)?.id,
    2592709,
  );
  assert.equal(findAffix('Lucky Hit: Chance to Deal Damage'), undefined);
});
void test('Reference-site aspect aliases produce one search result and preserve old IDs', () => {
  assert.ok(aspectAliases.size > 0);
  for (const [alias, id] of aspectAliases) {
    const a = canonicalAspects.find((a) => a.id === id)!;
    const cls = classes.find(
      (c) => a.classes === 'All' || a.classes.includes(c),
    )!;
    const b = newBuild(cls),
      rows = targetResults(b, b.equipment[0], a.name);
    assert.equal(rows.filter((r) => r.aspectId === id).length, 1, a.name);
    assert.ok(!rows.some((r) => r.aspectId === alias));
    assert.ok(rows.every((r) => r.rank >= 80));
    assert.equal(findAspect(a.name, cls, alias)?.id, id);
    b.equipment[0].aspectId = alias;
    assert.equal(parseConfig(JSON.stringify(b)).equipment[0].aspectId, alias);
  }
});
void test('Unique-native properties are imported separately from powers and restricted to their item', () => {
  const b = normalize(
    {
      name: 'Furnace',
      className: 'Barbarian',
      warnings: [],
      rows: [
        {
          slot: 'Weapon',
          unique: '2HMace_Unique_Generic_001',
          stats: [
            { name: '2667030', greater: false },
            { name: '578836', greater: false },
          ],
        },
      ],
    },
    'https://maxroll.gg/d4/test',
  );
  const s = b.equipment.find((s) => s.specificIds.includes(223465))!;
  assert.ok(s);
  assert.deepEqual(s.unresolved, []);
  assert.deepEqual(
    s.affixes.map((a) => a.id),
    [2667030],
  );
  assert.ok(s.notes?.some((n) => n.includes('Item power')));
  const c = compile(preset(b, 'Loose'));
  assert.deepEqual(c.errors, []);
  validatedCode(c.filter);
  assert.ok(affixesForSlot(s.slot, [223465], 16).some((a) => a.id === 2667030));
  assert.ok(!affixesForSlot(s.slot, [], 8).some((a) => a.id === 2667030));
  s.specificIds = [];
  assert.ok(
    compile(b).errors.some((e) => e.includes('affix cannot be mapped')),
  );
});
void test('Audited catalog has unique IDs, distinct resource semantics, and explicit artwork fallbacks', () => {
  assert.equal(new Set(affixes.map((a) => a.id)).size, affixes.length);
  assert.equal(findAffix('Resource Generation')?.id, 1829664);
  assert.equal(findAffix('Lucky Hit: Restore Primary Resource'), undefined);
  assert.equal(
    findAffix('Lucky Hit: Restore Primary Resource (Percent)')?.id,
    1925873,
  );
  assert.equal(
    findAffix('Lucky Hit: Restore Primary Resource (Flat)')?.id,
    2380415,
  );
  for (const a of aspectCatalog)
    assert.ok(Object.hasOwn(aspectIcons, String(a.id)));
  for (const u of currentUniques)
    assert.ok(
      findUnique(u.internalName)?.ids.includes(Number(u.snoId)),
      u.displayName,
    );
  assert.equal(
    findAffix('x% Critical Strike Damage')?.id,
    findAffix('Critical Strike Damage Multiplier')?.id,
  );
  assert.equal(findAffix('x% Movement Speed', 'Boots'), undefined);
});
void test('Audited Magic Charm affixes map only to their correct quality and survive native export', () => {
  for (const a of extendedAffixes.filter((a) => a.rarities.includes(2))) {
    const cls = a.classes.find((c) => classes.includes(c)) || 'Druid';
    const b = preset(newBuild(cls), 'Loose');
    b.highlighting = { enabled: false };
    const s = b.equipment.find((s) => s.slot === 'Charm 1')!;
    s.rarity = 2;
    s.baseSelected = true;
    s.affixes = [{ id: a.id, greater: false }];
    s.minimum = 1;
    assert.equal(findAffix(a.keys.at(-1)!, s.slot, cls, 2)?.id, a.id, a.name);
    assert.ok(!affixesForSlot(s.slot, undefined, 8).some((x) => x.id === a.id));
    const c = compile(b);
    assert.deepEqual(c.errors, [], a.name);
    validatedCode(c.filter);
  }
  const b = normalize(
    {
      name: 'Magic test',
      className: 'Druid',
      warnings: [],
      rows: [
        {
          slot: 'Charm 1',
          itemName: 'Magic Charm',
          stats: [{ name: 'Gold Find', greater: false }],
        },
      ],
    },
    'https://mobalytics.gg/diablo-4/builds/test',
  );
  const s = b.equipment.find((s) => s.slot === 'Charm 1')!;
  assert.equal(s.rarity, 2);
  assert.equal(s.unresolved.length, 0);
  assert.equal(s.affixes.length, 1);
});
void test('Aspect imports respect class eligibility and preserve ambiguous native identities', () => {
  for (const a of aspectCatalog.filter((a) => !a.name.includes('REDESIGN'))) {
    const cls = classes.find(
      (c) => a.classes === 'All' || a.classes.includes(c),
    )!;
    assert.equal(findAspect(a.name, cls, a.id)?.id, canonicalAspectId(a.id));
    const same = aspectCatalog.filter(
      (x) =>
        !x.name.includes('REDESIGN') &&
        x.name === a.name &&
        (x.classes === 'All' || x.classes.includes(cls)),
    );
    if (
      same.length > 1 &&
      same.filter((x) => nativeAspectIds.includes(x.id)).length !== 1
    )
      assert.equal(findAspect(a.name, cls), undefined);
  }
});
const setup = () => {
  const b = newBuild('Necromancer');
  b.highlighting = { enabled: false };
  b.unmatched = 'show';
  b.protectCodex = false;
  b.protectGA = false;
  b.hideLowRarity = false;
  b.equipment.forEach((s) => (s.ancestral = false));
  b.equipment[0].affixes = [
    'Maximum Life',
    'Cooldown Reduction',
    'Armor',
    'Intelligence',
  ].map((name) => ({ id: find(name), greater: false }));
  b.equipment[0].minimum = 3;
  return b;
};

void test('Progressive highlights are ordered, type-scoped, configurable, and preserve minimum requirements', () => {
  const b = preset(newBuild('Necromancer'), 'Loose');
  const boots = b.equipment.find((s) => s.slot === 'Boots')!;
  boots.affixes = [
    'Movement Speed',
    'Armor',
    'Maximum Life',
    'Dodge Chance',
  ].map((name) => ({ id: find(name), greater: false, mode: 'preferred' }));
  boots.minimum = 1;
  const compiled = compile(b);
  assert.deepEqual(compiled.errors, []);
  const sample = targetSample(boots);
  const colors = new Set();
  for (let mask = 0; mask < 16; mask++) {
    const ids = boots.affixes
      .filter((_, i) => mask & (1 << i))
      .map((a) => a.id);
    const drop = { ...sample, affixes: ids, greater: [] };
    const hit = previewDrop(compiled.filter.rules, drop).rule;
    if (!ids.length) assert.equal(hit?.visibility ?? 0, 0);
    else {
      assert.equal(hit?.visibility, 2);
      assert.equal(hit.color, progressionColor(b, ids.length, 4));
      colors.add(hit.color);
    }
    for (const slot of b.equipment.filter((s) =>
      ['Helm', 'Gloves', 'Pants'].includes(s.slot),
    ))
      assert.equal(
        previewDrop(compiled.filter.rules, { ...drop, typeId: slot.typeIds[0] })
          .rule?.visibility ?? 0,
        0,
      );
  }
  assert.equal(colors.size, 4);
  b.highlighting = { levels: [1, 4], colors: { 1: '#123456', 4: '#abcdef' } };
  const custom = compile(b);
  assert.equal(
    previewDrop(custom.filter.rules, {
      ...sample,
      affixes: sample.affixes.slice(0, 3),
      greater: [],
    }).rule?.color,
    0xff123456,
  );
  assert.equal(
    previewDrop(custom.filter.rules, { ...sample, greater: [] }).rule?.color,
    0xffabcdef,
  );
  assert.deepEqual(parseConfig(JSON.stringify(b)).highlighting, b.highlighting);
  assert.throws(() =>
    parseConfig(JSON.stringify({ ...b, highlighting: { levels: [0, 5] } })),
  );
  boots.minimum = 2;
  boots.affixes[0].mode = 'required';
  const strict = compile(b).filter.rules;
  assert.equal(
    previewDrop(strict, {
      ...sample,
      affixes: sample.affixes.slice(1),
      greater: [],
    }).rule?.visibility ?? 0,
    0,
  );
  assert.equal(
    previewDrop(strict, {
      ...sample,
      affixes: sample.affixes.slice(0, 1),
      greater: [],
    }).rule?.visibility ?? 0,
    0,
  );
  assert.equal(
    previewDrop(strict, {
      ...sample,
      affixes: sample.affixes.slice(0, 2),
      greater: [],
    }).rule?.visibility,
    2,
  );
  boots.affixes[0].greater = true;
  b.preset = 'Best-in-Slot';
  const ga = compile(b).filter.rules;
  assert.notEqual(
    previewDrop(ga, { ...sample, greater: [] }).rule?.visibility,
    2,
  );
  assert.equal(
    previewDrop(ga, { ...sample, greater: [sample.affixes[0]] }).rule
      ?.visibility,
    2,
  );
  validatedCode(compiled.filter);
});

void test('Show rules are removed only when they have no effect on later visibility or colors', () => {
  const show: Rule = {
    name: 'Keep type',
    enabled: true,
    visibility: 0,
    color: 123,
    conditions: [{ type: 5, ids: [10], greater: [] }],
  };
  assert.deepEqual(optimize([show]), []);
  for (const visibility of [2, 3]) {
    const later = { ...show, name: 'Later', visibility, color: 456 };
    assert.equal(
      optimize([show, later]).length,
      0,
      'The later rule is unreachable and Show then becomes unnecessary',
    );
    const broad = {
      ...later,
      conditions: [{ type: 5, ids: [10, 20], greater: [] }],
    };
    assert.equal(
      optimize([show, broad]).length,
      2,
      'A narrow Show must block a later broad hide or recolor',
    );
  }
});

void test('Stronger overlapping matches win while quality, identity and manual priority stay authoritative', () => {
  const b = preset(newBuild('Necromancer'), 'Loose');
  const [a, z] = b.equipment.filter((s) => s.slot.startsWith('Ring'));
  a.affixes = ['Maximum Life', 'Armor', 'Intelligence', 'Thorns'].map(
    (name) => ({ id: find(name), greater: false }),
  );
  z.affixes = [
    'Maximum Life',
    'Critical Strike Chance',
    'Critical Strike Damage',
  ].map((name) => ({ id: find(name), greater: false }));
  a.minimum = z.minimum = 1;
  const drop = { ...targetSample(z), greater: [] };
  assert.equal(
    previewDrop(compile(b).filter.rules, drop).rule?.color,
    progressionColor(b, 3, 3),
  );
  a.priority = 10;
  assert.equal(
    previewDrop(compile(b).filter.rules, drop).rule?.color,
    progressionColor(b, 1, 4),
  );
  a.enabled = false;
  z.ancestral = true;
  z.minPower = 800;
  z.specificIds = uniques.find((u) => u.typeId === z.typeIds[0])!.ids;
  z.rarity = 48;
  b.colors = { mythic: '#112233', unique: '#445566' };
  const checked = compile(b);
  assert.deepEqual(checked.errors, []);
  const rules = checked.filter.rules;
  const good = {
    ...drop,
    rarity: 16,
    uniqueId: z.specificIds[0],
    ancestral: true,
    power: 900,
  };
  assert.equal(previewDrop(rules, good).rule?.color, progressionColor(b, 3, 3));
  for (const wrong of [
    { ...good, ancestral: false },
    { ...good, power: 700 },
    { ...good, uniqueId: 54321 },
  ])
    assert.notEqual(
      previewDrop(rules, wrong).rule?.color,
      progressionColor(b, 3, 3),
    );
  z.affixes = z.affixes.slice(0, 1);
  assert.equal(
    previewDrop(compile(b).filter.rules, good).rule?.color,
    progressionColor(b, 1, 1),
    'Category colors cannot overwrite a one-affix target',
  );
});

void test('A Seal without requirements creates no target or preset hide rule, while Mythic safety is retained when meaningful', () => {
  for (const name of ['Loose', 'Upgrade Hunting', 'Endgame', 'Best-in-Slot']) {
    const b = preset(newBuild('Necromancer'), name);
    const seal = b.equipment.find((s) => s.slot === 'Seal')!;
    seal.baseSelected = true;
    const sample = targetSample(seal);
    const plain = compile(b);
    assert.deepEqual(plain.errors, []);
    assert.ok(
      !plain.filter.rules.some((r) =>
        r.conditions.some((c) => c.type === 5 && c.ids.includes(sample.typeId)),
      ),
    );
    for (const rarity of [4, 8, 32])
      assert.equal(
        previewDrop(plain.filter.rules, { ...sample, rarity }).rule
          ?.visibility ?? 0,
        0,
      );
    b.colors = { mythic: '#123456' };
    const recolored = compile(b).filter.rules;
    assert.equal(
      previewDrop(recolored, { ...sample, rarity: 32 }).rule?.visibility,
      0,
      'Mythic Seal guard prevents an unrelated global rarity recolor',
    );
  }
});
void test('manual build emits native protobuf and round-trips every condition', () => {
  const b = setup();
  b.equipment[1].affixes = [{ id: find('Armor'), greater: true }];
  b.equipment[1].minimum = 1;
  b.unmatched = 'dim';
  const c = compile(b);
  assert.deepEqual(c.errors, []);
  assert.equal(c.filter.rules.length, 3);
  const code = validatedCode(c.filter);
  assert.deepEqual(decode(code), c.filter);
  assert.equal(
    outcome(decode(code).rules, {
      ...targetSample(b.equipment[0]),
      affixes: [],
      greater: [],
    }).appearance,
    'Dimmed',
  );
  writeFileSync(
    'tests/generated-native.json',
    JSON.stringify(c.filter, null, 2),
  );
  writeFileSync('tests/generated-native.txt', code);
});
void test('Keep matches only acts as Highlight without losing its saved override', () => {
  const b = preset(setup(), 'Best-in-Slot');
  b.unmatched = 'dim';
  const slot = b.equipment[0];
  slot.behavior = 'highlight';
  const ordinary = {
    ...targetSample(slot),
    rarity: 4,
    ancestral: false,
    affixes: [],
    greater: [],
    power: 200,
  };
  assert.equal(
    previewDrop(compile(b).filter.rules, ordinary).rule?.visibility,
    0,
  );
  assert.equal(
    previewDrop(compile(b).filter.rules, targetSample(slot)).rule?.visibility,
    2,
  );
  const loose = preset(b, 'Loose');
  assert.equal(
    loose.equipment[0].behavior,
    'highlight',
    'Manual choice survives a preset change',
  );
  loose.equipment[0].behavior = 'only';
  const result = compile(loose);
  assert.deepEqual(result.errors, []);
  const rules = decode(validatedCode(result.filter)).rules;
  assert.equal(previewDrop(rules, ordinary).rule?.visibility ?? 0, 0);
  assert.equal(
    previewDrop(rules, targetSample(loose.equipment[0])).rule?.visibility,
    2,
  );
  assert.notEqual(
    previewDrop(rules, { ...ordinary, rarity: 32 }).rule?.visibility,
    3,
  );
  assert.notEqual(
    previewDrop(rules, { ...ordinary, typeId: -999 }).rule?.visibility,
    3,
  );
  assert.equal(
    parseConfig(JSON.stringify(loose)).equipment[0].behavior,
    'only',
  );
  loose.equipment[0].affixes[0].greater = true;
  const markedRules = compile(loose).filter.rules;
  assert.equal(
    previewDrop(markedRules, {
      ...targetSample(loose.equipment[0]),
      greater: [],
    }).rule?.visibility,
    2,
  );
  assert.equal(
    previewDrop(markedRules, targetSample(loose.equipment[0])).rule?.visibility,
    2,
  );
  const rings = loose.equipment.filter((s) => s.slot.startsWith('Ring'));
  rings.forEach((s, i) => {
    s.affixes = [{ id: find('Maximum Life'), greater: false }];
    s.minimum = 1;
    s.behavior = i ? 'highlight' : 'only';
  });
  assert.deepEqual(compile(loose).errors, []);
  assert.equal(
    previewDrop(compile(loose).filter.rules, {
      ...ordinary,
      typeId: rings[0].typeIds[0],
    }).rule?.visibility ?? 0,
    0,
    'Highlight wins shared-type fallback conflicts',
  );
});

void test('one-of affix unions reduce charm rules without allowing cross-pool two-of matches', () => {
  const rule = (ids: number[], count = 1): Rule => ({
    name: 'Charm',
    enabled: true,
    visibility: 2,
    color: 123,
    conditions: [
      { type: 5, ids: [999], greater: [] },
      { type: 6, ids, greater: [], value1: count },
    ],
  });
  const raw = [rule([1, 2]), rule([3, 4]), rule([1, 2])];
  const small = optimizeWithStats(raw);
  assert.equal(small.rules.length, 1);
  assert.equal(small.stats.conditionsMerged, 1);
  assert.equal(small.stats.unreachableRulesRemoved, 1);
  assert.equal(optimize([rule([1, 2], 2), rule([3, 4], 2)]).length, 2);
  for (let mask = 0; mask < 16; mask++) {
    const drop = {
      typeId: 999,
      rarity: 8,
      affixes: [1, 2, 3, 4].filter((_, i) => mask & (1 << i)),
      greater: [],
      ancestral: false,
      power: 800,
      codex: false,
    };
    assert.equal(
      previewDrop(raw, drop).rule?.visibility,
      previewDrop(small.rules, drop).rule?.visibility,
    );
  }
});

void test('Numeric gate optimization preserves boundaries, priority, and gaps', () => {
  const rule = (minimum: number, color = 10): Rule => ({
    name: 'GA',
    enabled: true,
    visibility: 2,
    color,
    conditions: [{ type: 4, ids: [], greater: [], value1: minimum }],
  });
  const cases: Rule[][] = [
    [rule(3), rule(2), rule(1)],
    [rule(3), rule(2, 20), rule(1)],
    [
      {
        ...rule(0),
        conditions: [
          { type: 0, ids: [], greater: [], value1: 500, value2: 900 },
        ],
      },
      {
        ...rule(0),
        conditions: [
          { type: 0, ids: [], greater: [], value1: 600, value2: 800 },
        ],
      },
    ],
    [
      {
        ...rule(0),
        conditions: [
          { type: 0, ids: [], greater: [], value1: 500, value2: 600 },
        ],
      },
      {
        ...rule(0),
        conditions: [
          { type: 0, ids: [], greater: [], value1: 800, value2: 900 },
        ],
      },
    ],
  ];
  assert.equal(optimize(cases[0]).length, 1);
  assert.equal(optimize(cases[1]).length, 3);
  assert.equal(optimize(cases[2]).length, 1);
  assert.equal(optimize(cases[3]).length, 2);
  for (const raw of cases)
    for (let count = 0; count <= 4; count++)
      for (const power of [
        499, 500, 599, 600, 601, 700, 799, 800, 801, 900, 901,
      ]) {
        const drop = {
          typeId: 1,
          rarity: 8,
          affixes: [],
          greater: [1, 2, 3, 4].slice(0, count),
          ancestral: true,
          power,
          codex: false,
        };
        const a = previewDrop(raw, drop).rule,
          b = previewDrop(optimize(raw), drop).rule;
        assert.deepEqual(
          [a?.visibility ?? 0, a?.visibility === 2 ? a.color : null],
          [b?.visibility ?? 0, b?.visibility === 2 ? b.color : null],
        );
      }
});

void test('Greater Affix wording policy follows compiler requirements across presets and overrides', () => {
  const b = setup();
  const s = b.equipment[0];
  for (const p of ['Loose', 'Upgrade Hunting', 'Endgame', 'Best-in-Slot'])
    for (const behavior of [undefined, 'highlight', 'only'] as const)
      for (const minGreater of [0, 1]) {
        b.preset = p;
        s.behavior = behavior;
        s.minGreater = minGreater;
        assert.equal(
          requiresStarredGA(b, s),
          p === 'Best-in-Slot' || (p === 'Endgame' && minGreater === 1),
        );
      }
});

void test('Seeded optimizer QA preserves mixed predicates, colors, disabled rules, and priority', () => {
  let state = 40713;
  const rand = (n: number) => {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    return (state >>> 0) % n;
  };
  const subset = (ids: number[]) => ids.filter(() => rand(2) === 1);
  for (let sample = 0; sample < 120; sample++) {
    const rules: Rule[] = Array.from({ length: 12 }, (_, i) => ({
      name: 'Rule ' + i,
      enabled: rand(6) !== 0,
      visibility: [0, 2, 3][rand(3)],
      color: [11, 22, 33][rand(3)],
      conditions: Array.from({ length: 1 + rand(3) }, () => {
        const type = [0, 1, 4, 5, 6, 7, 8, 9][rand(8)];
        if (type === 0) {
          const min = rand(4) * 200;
          return {
            type,
            ids: [],
            greater: [],
            value1: min,
            value2: min + 200 + rand(3) * 200,
          };
        }
        if (type === 1)
          return { type, ids: [], greater: [], value1: 1 + rand(127) };
        if (type === 4)
          return { type, ids: [], greater: [], value1: rand(5), value3: 1 };
        const ids = subset([1, 2, 3]);
        return {
          type,
          ids,
          greater: [6, 7].includes(type) ? subset(ids) : [],
          ...([6, 7].includes(type) ? { value1: rand(4) } : {}),
        };
      }),
    }));
    rules.push(structuredClone(rules[rand(rules.length)]));
    const original = JSON.stringify(rules),
      small = optimize(rules);
    assert.equal(JSON.stringify(rules), original);
    assert.deepEqual(optimize(small), small);
    for (let d = 0; d < 80; d++) {
      const affixes = subset([1, 2, 3]);
      const drop = {
        typeId: 1 + rand(4),
        rarity: 1 << rand(7),
        affixes,
        greater: subset(affixes),
        uniqueId: 1 + rand(4),
        setId: 1 + rand(4),
        ancestral: !!rand(2),
        power: rand(1101),
        codex: !!rand(2),
      };
      const a = previewDrop(rules, drop).rule,
        b = previewDrop(small, drop).rule;
      assert.deepEqual(
        [a?.visibility ?? 0, a?.visibility === 2 ? a.color : null],
        [b?.visibility ?? 0, b?.visibility === 2 ? b.color : null],
        `seeded case ${sample}/${d}`,
      );
    }
  }
});

void test('Real Maxroll Paladin Starter imports all slots and produces a non-hiding leveling filter', () => {
  const source =
    'https://maxroll.gg/d4/build-guides/shield-charge-paladin-guide';
  const imported = importWithVariants(shieldFixture, source);
  assert.deepEqual(
    imported.build.variants?.entries.map((e) => e.name),
    ['Starter', 'Midgame', 'Endgame'],
  );
  assert.equal(imported.build.variants?.activeId, '2');
  const starter = preset(switchVariant(imported.build, '0'), 'Loose');
  assert.equal(starter.class, 'Paladin');
  assert.equal(starter.variant, 'Starter');
  assert.equal(starter.equipment.filter((s) => s.enabled).length, 17);
  assert.equal(starter.equipment.flatMap((s) => s.unresolved).length, 0);
  assert.equal(starter.equipment.flatMap((s) => s.affixes).length, 41);
  assert.equal(starter.equipment.filter((s) => s.aspectId).length, 10);
  assert.equal(
    starter.equipment.find((s) => s.slot === 'Weapon')?.typeIds[0],
    2312856,
  );
  assert.equal(
    starter.equipment.find((s) => s.slot === 'Off-hand')?.typeIds[0],
    446834,
  );
  assert.equal(
    starter.equipment.find((s) => s.slot === 'Ring 1')?.aspectId,
    2445818,
  );
  assert.ok(
    starter.equipment
      .find((s) => s.slot === 'Off-hand')
      ?.affixes.some((a) => a.id === 1829668 && !a.greater),
  );
  assert.ok(
    starter.equipment
      .find((s) => s.slot === 'Helm')
      ?.affixes.some(
        (a) =>
          affixes.find((f) => f.id === a.id)?.name === 'Faith Regeneration',
      ),
  );
  assert.equal(starter.equipment.filter((s) => s.setId).length, 5);
  assert.equal(starter.equipment.find((s) => s.slot === 'Charm 6')?.rarity, 16);
  assert.ok(
    starter.equipment
      .find((s) => s.slot === 'Charm 6')
      ?.notes?.some((n) => n.startsWith('Item power:')),
  );
  assert.ok(
    starter.equipment
      .find((s) => s.slot === 'Ring 1')
      ?.notes?.some((n) => n.includes('S15_SoulSplinter')),
  );
  const result = compile(starter),
    raw = compile(starter, { optimize: false });
  assert.deepEqual(result.errors, []);
  assert.equal(raw.filter.rules.length, 45);
  assert.equal(result.filter.rules.length, 24);
  assert.deepEqual(result.highlightLevels, [1, 2, 4]);
  const stats = optimizeWithStats(raw.filter.rules).stats;
  const charmId = itemTypes.find((t) => t.name === 'Charm')!.id;
  const sealId = itemTypes.find((t) => t.name === 'Horadric Seal')!.id;
  const scoped = (rules: Rule[], id: number) =>
    rules.filter((r) =>
      r.conditions.some((c) => c.type === 5 && c.ids.includes(id)),
    ).length;
  const legacy = compile({ ...starter, highlighting: { enabled: false } });
  writeFileSync(
    'tests/starter-progression-report.json',
    JSON.stringify(
      {
        ...stats,
        highlightLevels: result.highlightLevels,
        legacyColorsRulesAfter: legacy.filter.rules.length,
        keepTypeBefore: raw.filter.rules.filter((r) =>
          r.name.startsWith('Keep '),
        ).length,
        keepTypeAfter: result.filter.rules.filter((r) =>
          r.name.startsWith('Keep '),
        ).length,
        sealRulesBefore: scoped(raw.filter.rules, sealId),
        sealRulesAfter: scoped(result.filter.rules, sealId),
        charmRulesBefore: scoped(raw.filter.rules, charmId),
        charmRulesAfter: scoped(result.filter.rules, charmId),
      },
      null,
      2,
    ),
  );
  assert.ok(result.filter.rules.every((r) => [0, 2].includes(r.visibility)));
  assert.equal(
    new Set(
      result.filter.rules.map((r) =>
        JSON.stringify([r.conditions, r.visibility, r.color]),
      ),
    ).size,
    result.filter.rules.length,
  );
  for (const slot of starter.equipment) {
    assert.equal(slot.ancestral, false);
    assert.equal(slot.minGreater, 0);
    const sample = targetSample(slot),
      win = previewDrop(result.filter.rules, sample).rule;
    assert.equal(win?.visibility, 2, slot.slot);
    const category = /Charm/.test(slot.slot)
      ? 'charm'
      : slot.slot === 'Seal'
        ? 'seal'
        : slot.affixes.some((a) => a.greater)
          ? 'greater'
          : 'legendary';
    assert.equal(
      win?.color,
      win?.conditions.some((c) => c.greater.length > 0)
        ? colorFor(starter, 'greater')
        : slot.affixes.length
          ? progressionColor(
              starter,
              sample.affixes.length,
              slot.affixes.length,
            )
          : colorFor(starter, category),
      slot.slot + ' color',
    );
    for (const rarity of [1, 2, 4, 8]) {
      const drop = {
        ...sample,
        rarity,
        affixes: [],
        greater: [],
        ancestral: false,
        power: 100,
        setId: undefined,
        uniqueId: undefined,
      };
      assert.notEqual(
        previewDrop(result.filter.rules, drop).rule?.visibility ?? 0,
        3,
      );
      assert.deepEqual(
        previewDrop(result.filter.rules, drop).rule?.visibility ?? 0,
        previewDrop(raw.filter.rules, drop).rule?.visibility ?? 0,
      );
    }
  }
  validatedCode(result.filter);
  for (const id of ['1', '2']) {
    const other = switchVariant(starter, id);
    other.equipment[0].minimum = 0;
    const restored = switchVariant(other, '0');
    assert.deepEqual(restored.equipment, starter.equipment);
    assert.equal(restored.preset, 'Loose');
    assert.equal(restored.variants?.activeId, '0');
  }
});

void test('real independent game export decodes and re-encodes byte-for-byte', () => {
  const code = readFileSync('tests/real-export.txt', 'utf8').trim();
  const f = decode(code);
  assert.equal(f.name, 'GR Crit Filter');
  assert.equal(f.rules.length, 10);
  assert.equal(encode(f), code);
});
void test('desired Greater constraints produce exact alternatives', () => {
  const b = setup();
  b.equipment[0].greater = 1;
  const c = compile(b);
  assert.deepEqual(c.errors, []);
  assert.equal(c.filter.rules.length, 4);
  assert.deepEqual(
    new Set(
      c.filter.rules.flatMap((r) => r.conditions.flatMap((a) => a.greater)),
    ),
    new Set(b.equipment[0].affixes.map((a) => a.id)),
  );
  assert.ok(
    c.filter.rules
      .filter((r) => r.conditions.some((c) => c.type === 6))
      .every(
        (r) => r.conditions.find((c) => c.type === 6)?.greater.length === 1,
      ),
  );
  validatedCode(c.filter);
});
void test('explicit Greater stars remain mandatory even with lower match count', () => {
  const b = setup();
  b.equipment[0].affixes[0].greater = true;
  b.equipment[0].minimum = 1;
  const c = compile(b);
  const a = c.filter.rules
    .find((r) => r.conditions.some((c) => c.type === 6))!
    .conditions.find((c) => c.type === 6)!;
  assert.deepEqual(a.ids, [find('Maximum Life')]);
  assert.deepEqual(a.greater, a.ids);
});
void test('rule overflow stops export without removing requirements', () => {
  const b = setup();
  let power = 650;
  for (const s of b.equipment.filter((s) => !/Charm|Seal/.test(s.slot))) {
    s.affixes = structuredClone(b.equipment[0].affixes);
    s.minimum = 3;
    s.greater = 2;
    s.minPower = power++;
  }
  const c = compile(b);
  assert.ok(c.errors.some((e) => e.includes('allows 25')));
  assert.ok(c.filter.rules.length > 25);
});
void test('preset changes behavior and saved configuration reloads faithfully', () => {
  const b = preset(setup(), 'Endgame');
  assert.equal(b.equipment[0].minimum, 3);
  assert.equal(b.equipment[0].ancestral, true);
  assert.deepEqual(parseConfig(JSON.stringify(b)), b);
  assert.throws(() => parseConfig('{"format":9}'));
});
void test('class layouts never combine two-handed weapon and offhand', () => {
  for (const cls of classes) {
    const ss = slotsFor(cls, 'two-handed');
    if (!['Barbarian', 'Rogue'].includes(cls))
      assert.ok(!ss.some((s) => s.slot === 'Off-hand'));
    assert.ok(
      ss.every((s) => s.typeIds.length > 0),
      cls + ' empty slot types',
    );
  }
});
void test('Mobalytics real focused fixture detects class, section fragment and variant', () => {
  const url =
    'https://mobalytics.gg/diablo-4/builds/lazy-shadow-reapers-ancestral-mythic#ca42cba6-c1b3-4cb4-9cce-70b15a4a5d94-equipment-0';
  const imported = parseImport(
    readFileSync('tests/mobalytics-live.html', 'utf8'),
    url,
  );
  const b = imported.build;
  assert.equal(b.class, 'Necromancer');
  assert.equal(b.variant, 'Variant 2');
  assert.equal(b.weaponMode, 'two-handed');
  assert.equal(b.equipment.filter((s) => s.specificIds.length).length, 5);
  assert.equal(imported.parsed.rows.length, 10);
  assert.equal(
    imported.parsed.rows.reduce((n, r) => n + r.stats.length, 0),
    16,
  );
  assert.ok(b.warnings.some((w) => w.includes('not a variant')));
  assert.ok(
    b.equipment.every((s) =>
      s.affixes.every((a) => affixes.some((x) => x.id === a.id)),
    ),
  );
  writeFileSync('tests/import-review.json', JSON.stringify(b, null, 2));
  const unknown = b.equipment.flatMap((s) => s.unresolved);
  console.log('Real import unresolved:', unknown);
  assert.ok(!b.equipment.flatMap((s) => s.affixes).some((a) => a.id === 0));
});
void test('unknown fields block generation and broken URLs fail clearly', () => {
  const b = setup();
  b.equipment[0].unresolved = ['unknown affix'];
  assert.ok(compile(b).errors.length);
  for (const u of [
    'invalid',
    'https://mobalytics.gg.evil.test/builds/a',
    'http://mobalytics.gg/a',
  ])
    assert.throws(() => parseImport('', u));
  assert.throws(() =>
    parseImport('deleted page', 'https://mobalytics.gg/diablo-4/builds/a'),
  );
});
void test('native decoder rejects malformed and truncated input', () => {
  assert.throws(() => decode('not native'));
  assert.throws(() => decode('Cg=='));
  assert.throws(() => decode('AAAA'));
});

void test('empty and partially configured builds produce valid filters', () => {
  const empty = newBuild('Necromancer');
  empty.name = '';
  empty.equipment[2].rarity = 16;
  assert.deepEqual(compile(empty).errors, []);
  assert.equal(
    decode(validatedCode(compile(empty).filter)).name,
    'Sanctum filter',
  );
  const partial = setup();
  partial.equipment[5].typeIds = [];
  assert.deepEqual(compile(partial).errors, []);
});
void test('required preferred and ignored affixes preserve matching semantics', () => {
  const b = setup();
  b.equipment[0].affixes[0].mode = 'required';
  b.equipment[0].affixes[3].mode = 'ignored';
  b.equipment[0].minimum = 2;
  b.unmatched = 'dim';
  const c = compile(b);
  assert.deepEqual(c.errors, []);
  const base = {
    typeId: b.equipment[0].typeIds[0],
    rarity: 8,
    affixes: [find('Maximum Life'), find('Armor')],
    greater: [],
    ancestral: false,
    power: 800,
    codex: false,
  };
  assert.equal(outcome(c.filter.rules, base).appearance, 'Highlighted');
  assert.equal(
    outcome(c.filter.rules, {
      ...base,
      affixes: [find('Cooldown Reduction'), find('Armor')],
    }).appearance,
    'Dimmed',
  );
  assert.ok(
    !c.filter.rules
      .flatMap((r) => r.conditions)
      .some((c) => c.ids.includes(find('Intelligence'))),
  );
});
void test('safety rules preserve unmatched drops without stealing target highlights', () => {
  const b = setup();
  b.unmatched = 'dim';
  b.protectGA = true;
  b.protectCodex = true;
  const rules = compile(b).filter.rules;
  const target = {
    typeId: b.equipment[0].typeIds[0],
    rarity: 8,
    affixes: b.equipment[0].affixes.map((a) => a.id),
    greater: [find('Armor')],
    ancestral: false,
    power: 800,
    codex: true,
  };
  assert.equal(previewDrop(rules, target).appearance, 'Highlighted');
  assert.equal(
    previewDrop(rules, { ...target, affixes: [], codex: false }).appearance,
    'Shown',
  );
  assert.equal(
    previewDrop(rules, { ...target, affixes: [], greater: [] }).appearance,
    'Shown',
  );
  assert.equal(
    outcome(rules, { ...target, affixes: [], greater: [], codex: false })
      .appearance,
    'Dimmed',
  );
});
void test('unique Greater requirements are encoded and safety remains visible', () => {
  const b = newBuild('Necromancer');
  b.equipment.forEach((s) => (s.ancestral = false));
  const u = uniques.find((u) => u.name === 'Harlequin Crest')!;
  b.equipment[0].specificIds = u.ids;
  b.equipment[0].typeIds = [u.typeId!];
  b.equipment[0].rarity = 32;
  b.equipment[0].affixes = [{ id: find('Maximum Life'), greater: true }];
  b.equipment[0].minimum = 1;
  const c = compile(b);
  assert.deepEqual(c.errors, []);
  const d = {
    typeId: u.typeId!,
    rarity: 32,
    uniqueId: u.ids[0],
    affixes: [find('Maximum Life')],
    greater: [],
    ancestral: false,
    power: 800,
    codex: false,
  };
  assert.equal(previewDrop(c.filter.rules, d).appearance, 'Show normally');
  assert.equal(
    previewDrop(c.filter.rules, { ...d, greater: d.affixes }).appearance,
    'Highlighted',
  );
  validatedCode(c.filter);
});
void test('item selection infers weapon layout and preserves armor', () => {
  const b = setup();
  const u = uniques.find((u) => u.name === 'The Grandfather')!;
  const r = equipItem(b, u.typeId!, u, 'Helm');
  assert.equal(r.build.weaponMode, 'two-handed');
  assert.ok(!r.build.equipment.some((s) => s.slot === 'Off-hand'));
  assert.deepEqual(r.build.equipment[0], b.equipment[0]);
  const wand = itemTypes.find((t) => t.name === 'Wand')!;
  const one = equipItem(r.build, wand.id, undefined, r.slot);
  assert.equal(one.build.weaponMode, 'one-handed');
  assert.ok(one.build.equipment.some((s) => s.slot === 'Off-hand'));
  assert.equal(b.weaponMode, 'one-handed');
});
void test('ring selection honors the selected ring slot', () => {
  const b = newBuild('Necromancer');
  const ring = itemTypes.find((t) => t.name === 'Ring')!;
  const r = equipItem(b, ring.id, undefined, 'Ring 2');
  assert.equal(r.slot, 'Ring 2');
});
void test('charms and seals have scoped rules while unknown categories cannot hide', () => {
  const b = newBuild('Necromancer');
  b.categories = { Charm: 'hide', 'Horadric Seal': 'dim' };
  const c = compile(b);
  assert.deepEqual(c.errors, []);
  validatedCode(c.filter);
  const charm = itemTypes.find((t) => t.name === 'Charm')!;
  const d = {
    typeId: charm.id,
    rarity: 8,
    affixes: [],
    greater: [],
    ancestral: false,
    power: 800,
    codex: false,
  };
  assert.equal(outcome(c.filter.rules, d).appearance, 'Show normally');
  assert.equal(
    outcome(c.filter.rules, {
      ...d,
      typeId: itemTypes.find((t) => t.name === 'Horadric Seal')!.id,
    }).appearance,
    'Dimmed',
  );
  assert.notEqual(
    previewDrop(c.filter.rules, { ...d, rarity: 32 }).appearance,
    'Hidden',
  );
  b.categories = { 'Quest items': 'hide' };
  const paused = compile(b);
  assert.deepEqual(paused.errors, []);
  assert.ok(paused.filter.rules.every((r) => r.visibility !== 3));
  b.categories = { 'Quest items': 'dim' };
  assert.ok(compile(b).errors.length);
});
void test('nickname abbreviation and fuzzy searches resolve useful results', () => {
  assert.ok(score('shako', 'Harlequin Crest'));
  assert.ok(score('gf', 'The Grandfather'));
  assert.ok(score('cdr', 'Cooldown Reduction'));
  assert.ok(score('grndfthr', 'The Grandfather'));
  assert.equal(score('notanitem', 'Harlequin Crest'), 0);
});
void test('new settings survive backup validation and malformed settings fail', () => {
  const b = setup();
  b.protectGA = true;
  b.categories = { Charm: 'dim' };
  b.equipment[0].minPower = 800;
  b.equipment[0].priority = 5;
  b.equipment[0].affixes[0].mode = 'required';
  assert.deepEqual(parseConfig(JSON.stringify(b)), b);
  assert.throws(() => parseConfig(JSON.stringify({ ...b, protectGA: 'yes' })));
  b.equipment[0].priority = Infinity;
  assert.throws(() => parseConfig(JSON.stringify(b)));
});
void test('import preserves crafting notes separately from drop affixes', () => {
  const b = parseImport(
    readFileSync('tests/mobalytics-live.html', 'utf8'),
    'https://mobalytics.gg/diablo-4/builds/lazy-shadow-reapers-ancestral-mythic',
  ).build;
  assert.ok(
    b.equipment.some((s) => s.notes?.some((n) => n.startsWith('Aspect:'))),
  );
  assert.ok(
    b.equipment.some((s) => s.notes?.some((n) => n.startsWith('Tempering:'))),
  );
  assert.ok(
    !b.equipment.some((s) =>
      s.unresolved.some((n) => n.includes('worldly-endurance')),
    ),
  );
});
void test('item power thresholds round-trip and dim below-threshold drops', () => {
  const b = newBuild('Necromancer');
  b.equipment.forEach((s) => (s.ancestral = false));
  b.equipment[0].minPower = 800;
  b.unmatched = 'dim';
  const c = compile(b);
  assert.deepEqual(c.errors, []);
  const rules = decode(validatedCode(c.filter)).rules;
  const d = {
    typeId: b.equipment[0].typeIds[0],
    rarity: 8,
    affixes: [],
    greater: [],
    ancestral: false,
    power: 799,
    codex: false,
  };
  assert.equal(outcome(rules, d).appearance, 'Dimmed');
  assert.equal(outcome(rules, { ...d, power: 800 }).appearance, 'Highlighted');
});

void test('bundled item tooltip serves safe text and rejects unknown lookups', async () => {
  const r = await itemDetail(
    new Request('http://localhost/api/item?name=Harlequin%20Crest'),
  );
  assert.equal(r.status, 200);
  const d = (await r.json()) as {
    stats: string[];
    effects: string[];
    source: string;
  };
  assert.ok(d.stats.includes('Maximum Life'));
  assert.ok(d.effects.some((x) => x.includes('Ranks to all Skills')));
  assert.ok(d.source.startsWith('https://d4guides.gg/'));
  const unknown = await itemDetail(
    new Request('http://localhost/api/item?name=https://example.com'),
  );
  assert.equal(unknown.status, 404);
});
void test('Best-in-Slot requires exact affixes and protects its highlights', () => {
  const b = preset(setup(), 'Best-in-Slot');
  assert.ok(b.equipment[0].affixes.every((a) => a.mode === 'required'));
  assert.equal(b.protectGA, false);
  const c = compile(b);
  assert.deepEqual(c.errors, []);
  validatedCode(c.filter);
  assert.deepEqual(parseConfig(JSON.stringify(b)), b);
});

void test('malformed or oversized configuration cannot reach the editor compiler', () => {
  const b = newBuild('Necromancer');
  assert.throws(() => parseConfig(JSON.stringify({ ...b, season: {} })));
  assert.throws(() => parseConfig(JSON.stringify({ ...b, equipment: [] })));
  b.equipment[0].affixes = Array.from({ length: 100 }, () => ({
    id: 1,
    greater: true,
  }));
  assert.throws(() => parseConfig(JSON.stringify(b)));
  assert.equal(compile(b).filter.rules.length, 0);
});

void test('Upgrade Hunting keeps Dim and pauses its low-rarity Hide preference', () => {
  const b = preset(setup(), 'Upgrade Hunting');
  const c = compile(b);
  assert.deepEqual(c.errors, []);
  assert.equal(b.hideLowRarity, true);
  assert.match(c.warnings.join(' '), /Hide is paused/);
  const d = {
    typeId: b.equipment[0].typeIds[0],
    rarity: 2,
    affixes: [],
    greater: [],
    ancestral: false,
    power: 800,
    codex: false,
  };
  assert.equal(outcome(c.filter.rules, d).appearance, 'Dimmed');
  assert.equal(
    outcome(c.filter.rules, {
      ...d,
      rarity: 8,
      affixes: b.equipment[0].affixes.map((a) => a.id),
    }).appearance,
    'Highlighted',
  );
});

void test('new builds default to Best-in-Slot with six charms and a central seal', () => {
  const b = newBuild('Necromancer');
  assert.equal(b.preset, 'Best-in-Slot');
  assert.equal(b.unmatched, 'hide');
  assert.equal(
    b.equipment.filter((s) => s.slot.startsWith('Charm ')).length,
    6,
  );
  assert.equal(b.equipment.filter((s) => s.slot === 'Seal').length, 1);
  assert.deepEqual(compile(b).errors, []);
  const relaxed = preset(preset(setup(), 'Best-in-Slot'), 'Loose');
  assert.ok(relaxed.equipment[0].affixes.every((a) => a.mode === 'preferred'));
});
void test('older saved equipment layouts gain optional talisman slots without losing targets', () => {
  const b = setup();
  b.equipment = b.equipment.filter((s) => !/Charm|Seal/.test(s.slot));
  const loaded = parseConfig(JSON.stringify(b));
  assert.deepEqual(loaded.equipment[0], b.equipment[0]);
  assert.equal(loaded.equipment.length, b.equipment.length + 7);
});
void test('dedicated charm and seal affixes emit scoped native requirements', () => {
  const b = setup();
  b.equipment[0].affixes = [];
  for (const slot of ['Charm 1', 'Seal']) {
    const s = b.equipment.find((s) => s.slot === slot)!;
    s.affixes = [
      {
        id: affixesForSlot(slot).find((a) => a.name === 'Maximum Life')!.id,
        greater: true,
        mode: 'required',
      },
    ];
    if (slot.startsWith('Charm')) {
      s.setId = talismanSets.find((t) => t.classes.includes('Necromancer'))!.id;
      s.rarity = 64;
    }
    s.minimum = 1;
  }
  const c = compile(b);
  assert.deepEqual(c.errors, []);
  validatedCode(c.filter);
  const targets = c.filter.rules.filter((r) =>
    r.conditions.some((c) => c.type === 6),
  );
  assert.equal(targets.length, 2);
  assert.ok(
    targets.every((r) =>
      r.conditions
        .find((c) => c.type === 6)!
        .greater.some(
          (id) => affixes.find((a) => a.id === id)?.name === 'Maximum Life',
        ),
    ),
  );
});
void test('custom colors preserve Mythic and Unique distinctions and survive native encoding', () => {
  const b = preset(newBuild('Necromancer'), 'Loose');
  b.protectGA = true;
  b.colors = { mythic: '#123456', unique: '#fedcba', greater: '#abcdef' };
  const c = compile(b);
  assert.deepEqual(c.errors, []);
  const decoded = decode(validatedCode(c.filter));
  const d = {
    typeId: itemTypes.find((t) => t.name === 'Ring')!.id,
    rarity: 32,
    specificId: 0,
    affixes: [],
    greater: [find('Armor')],
    ancestral: true,
    power: 800,
    codex: false,
  };
  const mythic = previewDrop(decoded.rules, d);
  assert.equal(mythic.rule?.color, 0xff123456);
  assert.equal(
    previewDrop(decoded.rules, { ...d, rarity: 16 }).rule?.color,
    0xfffedcba,
  );
  assert.throws(() =>
    parseConfig(JSON.stringify({ ...b, colors: { mythic: 'red' } })),
  );
});
void test('ordinary Unique supports either rarity without invented conditions', () => {
  const u = uniques.find((u) => u.name === 'Deathless Visage')!;
  for (const rarity of [16, 32, 48]) {
    const b = equipItem(newBuild('Necromancer'), u.typeId!, u, 'Helm').build;
    b.equipment[0].rarity = rarity;
    const c = compile(b);
    assert.deepEqual(c.errors, []);
    assert.equal(
      c.filter.rules
        .find((r) => r.conditions.some((c) => c.type === 8))!
        .conditions.find((c) => c.type === 1)?.value1,
      rarity,
    );
    validatedCode(c.filter);
  }
});
void test('aspect identity is saved as reference and never emitted as a fake filter condition', () => {
  const b = setup();
  const before = compile(b).filter;
  b.equipment[0].aspectId = 578779;
  assert.deepEqual(compile(b).filter, before);
  assert.equal(parseConfig(JSON.stringify(b)).equipment[0].aspectId, 578779);
});
void test('current weapon Unique mappings include wand, dagger, shield, staff and seasonal IDs', () => {
  for (const name of [
    'The Oculus',
    'Black River',
    'Lidless Wall',
    'Ahavarion, Spear of Lycander',
  ])
    assert.ok(
      uniques.some((u) => u.name === name),
      name,
    );
  const u = uniques.find((u) => u.name === 'Harlequin Crest')!;
  const b = equipItem(newBuild('Necromancer'), u.typeId!, u, 'Helm').build;
  b.equipment[0].specificIds = [u.ids[0]];
  assert.deepEqual(compile(b).errors, []);
});

void test('clearing an explicit base item removes its target rule', () => {
  const b = newBuild('Necromancer');
  assert.ok(b.equipment.every((s) => !hasTarget(s)));
  const equipped = equipItem(
    b,
    b.equipment[0].typeIds[0],
    undefined,
    'Helm',
  ).build;
  assert.ok(hasTarget(equipped.equipment[0]));
  assert.ok(
    compile(equipped).filter.rules.some((r) => r.name.endsWith('Helm')),
  );
  equipped.equipment[0] = blankSlot('Helm', b.equipment[0].typeIds);
  assert.ok(
    !compile(equipped).filter.rules.some((r) => r.name.endsWith('Helm')),
  );
});
void test('one target search finds both quality variants, Legendary bases and aspects', () => {
  const b = newBuild('Necromancer'),
    s = b.equipment[0];
  const shako = targetResults(b, s, 'shako');
  assert.ok(
    shako
      .filter((r) => r.name.includes('Harlequin Crest'))
      .every((r) => r.rarity === 32),
  );
  const ordinary = targetResults(b, s, 'Deathless Visage');
  assert.ok(ordinary.some((r) => r.rarity === 16));
  assert.ok(ordinary.some((r) => r.rarity === 32));
  assert.ok(shako.some((r) => r.kind === 'unique' && r.rarity === 32));
  assert.ok(
    targetResults(b, s, 'accelerating').some((r) => r.kind === 'aspect'),
  );
  assert.ok(
    targetResults(b, s, 'legendary helm').some((r) => r.kind === 'base'),
  );
});
void test('charms and seals search never leaks equipment or aspects', () => {
  const b = newBuild('Necromancer'),
    charm = b.equipment.find((s) => s.slot === 'Charm 1')!,
    seal = b.equipment.find((s) => s.slot === 'Seal')!;
  assert.ok(targetResults(b, charm, '').every((r) => r.kind === 'charm'));
  assert.ok(targetResults(b, charm, '').some((r) => r.setId));
  assert.ok(targetResults(b, seal, 'seal').every((r) => r.kind === 'seal'));
  assert.ok(targetResults(b, seal, 'seal').length > 0);
  assert.equal(targetResults(b, seal, 'grandfather').length, 0);
});
void test('charm-set requirements round-trip and only match that set', () => {
  const b = newBuild('Necromancer'),
    s = b.equipment.find((s) => s.slot === 'Charm 1')!,
    set = talismanSets.find((t) => t.classes.includes('Necromancer'))!;
  s.baseSelected = true;
  s.setId = set.id;
  s.rarity = 64;
  s.affixes = [{ id: 2619728, greater: false }];
  s.minimum = 1;
  const c = compile(b);
  assert.deepEqual(c.errors, []);
  const f = decode(validatedCode(c.filter));
  const d = {
    typeId: s.typeIds[0],
    rarity: 64,
    setId: set.id,
    affixes: [2619728],
    greater: [],
    ancestral: false,
    power: 800,
    codex: false,
  };
  assert.equal(previewDrop(f.rules, d).appearance, 'Highlighted');
  assert.equal(
    previewDrop(f.rules, { ...d, setId: set.id + 1 }).appearance,
    'Show normally',
  );
});
void test('presets change real matching outcomes and fit a complete build under 25 rules', () => {
  const original = setup(),
    outcomes = [];
  for (const name of ['Loose', 'Upgrade Hunting', 'Endgame', 'Best-in-Slot']) {
    const b = preset(original, name),
      f = compile(b);
    assert.deepEqual(f.errors, []);
    outcomes.push(JSON.stringify(f.filter.rules));
    const d = {
      typeId: b.equipment[0].typeIds[0],
      rarity: 8,
      affixes: b.equipment[0].affixes.slice(0, 1).map((a) => a.id),
      greater: [],
      ancestral: false,
      power: 800,
      codex: false,
    };
    assert.equal(
      outcome(f.filter.rules, d).appearance,
      name === 'Loose'
        ? 'Highlighted'
        : name === 'Upgrade Hunting'
          ? 'Dimmed'
          : 'Show normally',
    );
  }
  assert.equal(new Set(outcomes).size, 4);
  const full = setup();
  for (const s of full.equipment) {
    if (/Charm|Seal/.test(s.slot)) {
      s.affixes = affixesForSlot(s.slot)
        .filter((a) => a.classes.includes('Necromancer'))
        .slice(0, 2)
        .map((a) => ({ id: a.id, greater: false }));
      if (s.slot.startsWith('Charm')) {
        s.setId = talismanSets.find((t) =>
          t.classes.includes('Necromancer'),
        )!.id;
        s.rarity = 64;
      }
    } else s.affixes = structuredClone(full.equipment[0].affixes);
    s.minimum = Math.min(4, s.affixes.length);
  }
  const c = compile(preset(full, 'Best-in-Slot'));
  assert.deepEqual(c.errors, []);
  assert.ok(c.filter.rules.length <= 25);
  assert.ok(
    c.filter.rules.some((r) =>
      r.conditions.some((c) => c.type === 4 && c.value1 === 2),
    ),
  );
  validatedCode(c.filter);
});
void test('all presets keep unrecognized utility drops outside hide rules', () => {
  for (const name of ['Loose', 'Upgrade Hunting', 'Endgame', 'Best-in-Slot'])
    for (const rarity of [1, 2, 4, 8, 16, 32, 64]) {
      const f = compile(preset(setup(), name)).filter;
      const d = {
        typeId: 4294967294,
        rarity,
        affixes: [],
        greater: [],
        ancestral: false,
        power: 1,
        codex: false,
      };
      assert.notEqual(previewDrop(f.rules, d).appearance, 'Hidden');
    }
});
void test('full build titles survive saving while native names stay within 30 characters', () => {
  const b = setup();
  b.name =
    'Season 14 Necromancer - Full Ancestral Shadow Reapers Endgame Build';
  assert.equal(parseConfig(JSON.stringify(b)).name, b.name);
  const c = compile(b);
  assert.deepEqual(c.errors, []);
  assert.equal(Array.from(c.filter.name).length, 30);
  validatedCode(c.filter);
});
void test('Custom backups restore Show without introducing a Unique hide rule', () => {
  const b = setup();
  b.preset = 'Custom';
  b.categories = {};
  b.protectGA = true;
  const loaded = parseConfig(JSON.stringify(b));
  const result = compile(loaded);
  assert.deepEqual(result.errors, []);
  const rules = decode(validatedCode(result.filter)).rules;
  assert.ok(!rules.some((r) => r.visibility === 3));
  assert.equal(loaded.preset, 'Loose');
  assert.equal(loaded.unmatched, 'show');
  assert.deepEqual(loaded.restoredFrom, {
    preset: 'Custom',
    unmatched: 'show',
  });
  assert.ok(loaded.warnings.some((message) => message.includes('Show')));
  assert.deepEqual(loaded.equipment, b.equipment);
});

void test('unknown presets keep recoverable preferences across restores and variant switches', () => {
  const current = setup();
  const legacy = setup();
  legacy.preset = 'Old profile';
  legacy.unmatched = 'hide';
  legacy.equipment[0].behavior = 'only';
  legacy.equipment[0].affixes[0].greater = true;
  legacy.equipment[0].minPower = 777;
  legacy.hideLowRarity = true;
  const backup = {
    ...current,
    variants: {
      activeId: 'a',
      entries: [
        { id: 'a', name: 'Current', build: current },
        { id: 'b', name: 'Legacy', build: legacy },
      ],
    },
  };
  const first = parseConfig(JSON.stringify(backup));
  const again = parseConfig(JSON.stringify(first));
  assert.deepEqual(again, first);
  const restored = switchVariant(again, 'b');
  assert.equal(restored.preset, 'Loose');
  assert.equal(restored.unmatched, 'show');
  assert.deepEqual(restored.restoredFrom, {
    preset: legacy.preset,
    unmatched: legacy.unmatched,
  });
  assert.deepEqual(restored.equipment, legacy.equipment);
  assert.deepEqual(restored.categories, legacy.categories);
  assert.equal(restored.hideLowRarity, true);
  assert.deepEqual(parseConfig(JSON.stringify(restored)), restored);
});

void test('missing or unknown visibility defaults to Show without resetting gear', () => {
  const b = preset(setup(), 'Upgrade Hunting');
  for (const unmatched of [undefined, 'other']) {
    const saved = parseConfig(JSON.stringify({ ...b, unmatched }));
    assert.equal(saved.preset, b.preset);
    assert.equal(saved.unmatched, 'show');
    assert.equal(saved.restoredFrom?.unmatched, unmatched);
    assert.deepEqual(saved.equipment, b.equipment);
    assert.deepEqual(parseConfig(JSON.stringify(saved)), saved);
  }
});

void test('a stale preset label retains the saved stage and manual slot exceptions', () => {
  const build = applyStage(setup(), 'starter', 'hide');
  build.equipment[0].stageOverride = 'greater';
  const restored = parseConfig(JSON.stringify({ ...build, preset: 'Custom' }));
  assert.equal(restored.preset, build.preset);
  assert.equal(restored.stage, build.stage);
  assert.equal(restored.unmatched, 'show');
  assert.deepEqual(restored.equipment, build.equipment);
  assert.deepEqual(parseConfig(JSON.stringify(restored)), restored);
});

void test('aspect replacement clears Unique identity without inventing a weapon subtype', () => {
  const b = newBuild('Necromancer'),
    slot = b.equipment.find((s) => s.slot === 'Weapon')!;
  const row = targetResults(b, slot, 'accelerating').find(
    (r) => r.kind === 'aspect',
  )!;
  const aspect = applyTarget(b, row, slot.slot);
  const target = aspect.build.equipment.find((s) => s.slot === aspect.slot)!;
  assert.deepEqual(target.typeIds, slot.typeIds);
  assert.equal(target.specificIds.length, 0);
  assert.ok(target.aspectId);
  const unique = targetResults(b, b.equipment[0], 'shako').find(
    (r) => r.rarity === 32,
  )!;
  const replaced = applyTarget(aspect.build, unique, aspect.slot);
  const item = replaced.build.equipment.find((s) => s.slot === replaced.slot)!;
  assert.ok(item.specificIds.length);
  assert.equal(item.aspectId, undefined);
});

void test('Clear Slot removes aspect, base, set and GA metadata instead of merging a blank card', () => {
  let b = newBuild('Necromancer');
  b.equipment[0] = {
    ...b.equipment[0],
    baseSelected: true,
    aspectId: 578779,
    minGreater: 2,
  };
  b = clearTarget(b, 'Helm');
  assert.equal(b.equipment[0].aspectId, undefined);
  assert.equal(b.equipment[0].baseSelected, undefined);
  assert.equal(b.equipment[0].minGreater, undefined);
  assert.equal(hasTarget(b.equipment[0]), false);
  const slot = b.equipment.find((s) => s.slot === 'Charm 1')!;
  slot.setId = talismanSets[0].id;
  slot.baseSelected = true;
  assert.equal(
    hasTarget(
      clearTarget(b, 'Charm 1').equipment.find((s) => s.slot === 'Charm 1')!,
    ),
    false,
  );
});

void test('current Mobalytics import maps equipment, set charms, Unique charms and seals without losing GA', () => {
  const r = parseImport(
    readFileSync('tests/mobalytics-talisman.html', 'utf8'),
    'https://mobalytics.gg/diablo-4/builds/lazy-shadow-reapers-ancestral-mythic',
  );
  assert.equal(r.build.class, 'Necromancer');
  const slots = r.build.equipment;
  assert.ok(slots.every((s) => s.unresolved.length === 0));
  assert.ok(
    slots
      .find((s) => s.slot === 'Boots')!
      .affixes.some((a) => a.id === 1928783 && a.greater),
  );
  const charm = slots.find((s) => s.slot === 'Charm 1')!;
  assert.equal(charm.setId, 2297196);
  assert.deepEqual(
    charm.affixes.map((a) => a.id),
    [2619794, 2619832],
  );
  assert.deepEqual(
    slots.find((s) => s.slot === 'Charm 5')!.specificIds,
    [2583987],
  );
  assert.deepEqual(
    slots.find((s) => s.slot === 'Seal')!.affixes.map((a) => a.id),
    [2546460],
  );
  const c = compile(r.build);
  assert.deepEqual(c.errors, []);
  assert.ok(c.filter.rules.length <= 25);
  validatedCode(c.filter);
});

void test('unmatched weapon types and Mythic seals stay visible for every class', () => {
  for (const cls of classes) {
    const b = newBuild(cls);
    b.categories = { 'Horadric Seal': 'hide', Charm: 'hide' };
    const c = compile(b);
    assert.deepEqual(c.errors, []);
    const d = {
      typeId: 0,
      rarity: 8,
      affixes: [],
      greater: [],
      ancestral: false,
      power: 800,
      codex: false,
    };
    for (const typeId of [2312856, 1462897, 1495597])
      assert.equal(
        previewDrop(c.filter.rules, { ...d, typeId }).appearance,
        'Show normally',
      );
    for (const rarity of [16, 32])
      assert.notEqual(
        previewDrop(c.filter.rules, {
          ...d,
          typeId: itemTypes.find((t) => t.name === 'Horadric Seal')!.id,
          rarity,
        }).appearance,
        'Hidden',
      );
  }
});

void test('Best-in-Slot keeps unmatched charms visible without giving them the set highlight', () => {
  const b = newBuild('Necromancer');
  const s = b.equipment.find((s) => s.slot === 'Charm 1')!;
  s.baseSelected = true;
  assert.ok(
    compile(b).errors.some((e) => e.includes('charm set with desired affixes')),
  );
  s.setId = talismanSets.find((t) => t.classes.includes(b.class))!.id;
  s.rarity = 64;
  s.affixes = [{ id: 2619728, greater: true, mode: 'required' }];
  s.minimum = 1;
  b.colors = { charm: '#112233', greater: '#ff0000' };
  b.categories = { Charm: 'show' };
  const c = compile(b);
  assert.deepEqual(c.errors, []);
  const d = {
    typeId: s.typeIds[0],
    rarity: 64,
    setId: s.setId,
    affixes: [2619728],
    greater: [2619728],
    ancestral: false,
    power: 800,
    codex: false,
  };
  const rules = decode(validatedCode(c.filter)).rules;
  const target = previewDrop(rules, d);
  assert.equal(target.appearance, 'Highlighted');
  assert.ok(target.rule?.conditions.some((c) => c.type === 9));
  for (const miss of [
    { ...d, affixes: [], greater: [] },
    { ...d, setId: s.setId + 1 },
    { ...d, rarity: 16, uniqueId: 2583987 },
    { ...d, rarity: 32 },
  ]) {
    const result = previewDrop(rules, miss);
    assert.notEqual(result.appearance, 'Hidden');
    assert.notEqual(result.rule, target.rule);
  }
});

void test('provider alias normalization is category-aware and merges duplicate Greater flags', () => {
  const p = {
    name: 'Mapping',
    className: 'Necromancer',
    warnings: [],
    rows: [
      {
        slot: 'boots',
        stats: [
          { name: 'Ranks to Skeletal Warrior Mastery', greater: false },
          { name: 'ranks-to-skeletal-warrior-mastery', greater: true },
        ],
      },
      {
        slot: 'season-12-charm-1',
        itemName: 'Fer of the Black Shroud',
        stats: [{ name: 'all-stats', greater: true }],
      },
      { slot: 'season-12-seal', stats: [{ name: 'all-stats', greater: true }] },
    ],
  };
  const b = normalize(p, 'https://mobalytics.gg/diablo-4/builds/test');
  assert.deepEqual(b.equipment.find((s) => s.slot === 'Boots')!.affixes, [
    { id: 1928783, greater: true, mode: 'required' },
  ]);
  assert.equal(findAffix('all-stats', 'Charm 1', 'Necromancer')!.id, 2619728);
  assert.equal(findAffix('all-stats', 'Seal', 'Necromancer')!.id, 2546460);
  assert.equal(
    findAffix('completely-unknown-affix', 'Boots', 'Necromancer'),
    undefined,
  );
  assert.ok(b.equipment.find((s) => s.slot === 'Seal')!.affixes[0].greater);
});

void test('identical charm targets merge with an accurate name and preserve exact set requirements', () => {
  const b = newBuild('Necromancer');
  for (const s of b.equipment.filter((s) => s.slot.startsWith('Charm'))) {
    s.setId = talismanSets.find((t) => t.classes.includes(b.class))!.id;
    s.rarity = 64;
    s.affixes = [{ id: 2619728, greater: false }];
    s.minimum = 1;
  }
  const c = compile(b);
  assert.deepEqual(c.errors, []);
  const targets = c.filter.rules.filter((r) =>
    r.conditions.some((c) => c.type === 9),
  );
  assert.equal(targets.length, 1);
  assert.equal(targets[0].name, 'Matching charms');
  assert.ok(
    targets[0].conditions.some((c) => c.type === 6 && c.ids.includes(2619728)),
  );
});

void test('higher priority overlapping targets win before lower priority and safety rules', () => {
  const b = newBuild('Necromancer');
  const rings = b.equipment.filter((s) => s.slot.startsWith('Ring'));
  rings[0].baseSelected = true;
  rings[0].priority = 1;
  rings[0].action = 0;
  rings[1].baseSelected = true;
  rings[1].priority = 10;
  rings[1].action = 2;
  const c = compile(b);
  assert.deepEqual(c.errors, []);
  const r = previewDrop(c.filter.rules, {
    typeId: rings[0].typeIds[0],
    rarity: 8,
    affixes: [],
    greater: [],
    ancestral: true,
    power: 800,
    codex: true,
  });
  assert.equal(r.appearance, 'Highlighted');
  assert.ok(r.rule!.name.endsWith('Ring 2'));
});

void test('every bundled talisman affix resolves by its visible name in its own category', () => {
  for (const a of affixes.filter((a) => a.scope !== 'gear')) {
    const slot = a.scope === 'charm' ? 'Charm 1' : 'Seal';
    const cls = a.classes[0];
    assert.equal(findAffix(a.name, slot, cls)?.id, a.id, slot + ': ' + a.name);
  }
});

void test('every Unique charm is searchable under a compatible class without a weapon collision', () => {
  for (const u of uniqueCharms) {
    const b = newBuild(u.classes[0]);
    const slot = b.equipment.find((s) => s.slot === 'Charm 1')!;
    assert.ok(
      targetResults(b, slot, u.name).some((r) => r.ids?.includes(u.ids[0])),
      u.name,
    );
  }
});

void test('skill-list-only ranks retain aliases while ambiguous native records require review', () => {
  assert.equal(findAffix('ranks-to-zeal', 'Boots', 'Paladin')?.id, 0x00261ab7);
  // Both native Grenade records target the same skill tag; names alone cannot identify which SNO the drop carries.
  assert.equal(
    findAffix('ranks-to-grenade-skills', 'Boots', 'Rogue'),
    undefined,
  );
});

void test('supplied Mobalytics build retains Mythics, charm slots and canonical Druid terminology', () => {
  const r = parseImport(
    mobalyticsFixture,
    'https://mobalytics.gg/diablo-4/builds/druid-screamheart-lightning-god',
  );
  assert.equal(r.build.class, 'Druid');
  assert.equal(r.build.equipment.find((s) => s.slot === 'Gloves')?.rarity, 32);
  assert.equal(
    r.build.equipment.filter((s) => s.slot.startsWith('Charm') && s.enabled)
      .length,
    6,
  );
  assert.deepEqual(
    r.build.equipment.flatMap((s) => s.unresolved),
    [],
  );
  assert.ok(r.build.warnings.some((w) => w.includes('season-10')));
});
void test('Maxroll isolates its active profile and preserves Mythics and all stat alternatives', () => {
  const r = parseImport(
    maxrollFixture,
    'https://maxroll.gg/d4/planner/ydgfxw0h',
  );
  assert.equal(r.build.variant, 'Endgame');
  assert.equal(r.build.equipment.find((s) => s.slot === 'Helm')?.rarity, 32);
  assert.equal(
    r.build.equipment.filter((s) => s.slot.startsWith('Charm') && s.enabled)
      .length,
    6,
  );
  assert.deepEqual(
    r.build.equipment.flatMap((s) => s.unresolved),
    [],
  );
  assert.deepEqual(
    r.build.equipment
      .filter((s) => s.affixes.length > 4)
      .map((s) => s.affixes.length),
    [6, 6, 6, 6, 6, 6, 6, 6, 5],
  );
  assert.ok(
    r.build.equipment.every(
      (s) =>
        s.minimum <= rollLimit(s) &&
        (s.affixes.length <= rollLimit(s) || s.alternatives),
    ),
  );
  assert.ok(
    r.build.equipment.some((s) =>
      s.notes?.some((n) => n.startsWith('Item power')),
    ),
  );
  const starter = parseImport(
    maxrollFixture,
    'https://maxroll.gg/d4/planner/ydgfxw0h',
    '0',
  );
  assert.equal(starter.build.variant, 'Starter');
});
void test('HTML imports identify their provider without a URL and preserve variant selection', () => {
  const html =
    '<script>window.__PRELOADED_STATE__ = ' +
    JSON.stringify(mobalyticsFixture) +
    '</script>';
  const r = parseImport(html);
  assert.equal(r.build.class, 'Druid');
  assert.ok(r.parsed.variants?.length);
  const max =
    '<script type="application/json">' +
    JSON.stringify(maxrollFixture) +
    '</script>';
  assert.equal(parseImport(max).build.variant, 'Endgame');
  assert.throws(() => parseImport('<html>unrelated page</html>'), /identify/);
});
void test('native seasonal item types keep Locran and Basilisk searchable', () => {
  const b = newBuild('Druid');
  for (const query of ["Locran's Amulet", 'The Basilisk'])
    assert.ok(
      targetResults(b, b.equipment[0], query).some((r) => r.kind === 'unique'),
      query,
    );
  assert.ok(
    uniques.find(
      (u) =>
        u.name === 'The Basilisk' &&
        itemTypes.find((t) => t.id === u.typeId)?.name === 'Staff',
    ),
  );
});
void test('class-aware affix mapping preserves multiplier semantics and Seal bonus IDs', () => {
  assert.equal(
    findAffix('Primary Core Stat', 'Helm', 'Druid')?.name,
    'Willpower',
  );
  assert.equal(
    findAffix('Ranks to Bear Skills', 'Ring 1', 'Druid')?.id,
    findAffix('Werebear Skills (Druid)', 'Ring 1', 'Druid')?.id,
  );
  assert.ok(findAffix('Resource Generation', 'Helm', 'Druid'));
  assert.ok(findAffix('Maximum Resolve', 'Seal', 'Spiritborn'));
  assert.equal(
    findAffix('Critical Strike Damage Multiplier', 'Ring 1')?.id,
    1829586,
  );
  assert.equal(findAffix('Movement Speed Multiplier', 'Boots'), undefined);
});
void test('all presets keep unrelated Uniques and Rare Seals visible regardless of colors', () => {
  const drop = {
    typeId: itemTypes.find((t) => t.name === 'Ring')!.id,
    rarity: 16,
    affixes: [],
    greater: [],
    ancestral: true,
    power: 900,
    codex: false,
  };
  for (const p of ['Loose', 'Upgrade Hunting', 'Endgame', 'Best-in-Slot']) {
    const b = preset(newBuild('Necromancer'), p);
    b.equipment.find((s) => s.slot === 'Seal')!.affixes = [
      { id: 2546460, greater: false },
    ];
    for (const colors of [undefined, { unique: '#abcdef', seal: '#112233' }]) {
      const result = compile({ ...b, colors });
      assert.deepEqual(result.errors, []);
      const rules = decode(validatedCode(result.filter)).rules;
      assert.notEqual(previewDrop(rules, drop).appearance, 'Hidden');
      assert.notEqual(
        previewDrop(rules, {
          ...drop,
          typeId: itemTypes.find((t) => t.name === 'Horadric Seal')!.id,
          rarity: 4,
        }).appearance,
        'Hidden',
      );
    }
  }
});

void test('D4Builds page shells fail honestly and rendered HTML keeps Mythic flags', () => {
  globalThis.DOMParser = TestDOMParser as unknown as typeof DOMParser;
  assert.throws(
    () =>
      parseImport(
        readFileSync('tests/fixtures/d4builds-shell.html', 'utf8'),
        'https://d4builds.gg/builds/cataclysm-druid-endgame/?var=0',
      ),
    /loaded planner/,
  );
  const html = `<link rel="canonical" href="https://d4builds.gg/builds/example/?var=0"><div class="stat__dropdown druid"></div><div class="builder__gear__name builder__gear__name--mythic">Fists of Fate</div><div class="builder__stats__group"><span class="builder__stats__slot">Gloves</span><div class="builder__stat"><div class="stat__dropdown filled"><button class="dropdown__button"><span>Maximum Life</span></button></div><span class="greater__affix__button--filled"></span></div></div>`;
  const r = parseImport(html);
  const gloves = r.build.equipment.find((s) => s.slot === 'Gloves')!;
  assert.equal(gloves.rarity, 32);
  assert.equal(gloves.affixes[0].greater, true);
});
void test('Icy Veins imports a single labelled gear table and never merges variant tables', () => {
  globalThis.DOMParser = TestDOMParser as unknown as typeof DOMParser;
  const table = (slot: string, stat: string) =>
    `<table><tr><th>Slot</th><th>Affix Priority</th></tr><tr><td>${slot}</td><td><ul><li>${stat}</li></ul></td></tr></table>`;
  const html =
    '<link rel="canonical" href="https://www.icy-veins.com/d4/guides/druid-build">' +
    table('Helm', 'Maximum Life') +
    table('Boots', 'Movement Speed');
  const a = parseImport(html),
    b = parseImport(html, '', '1');
  assert.equal(a.build.equipment.filter((s) => s.enabled).length, 1);
  assert.equal(b.build.equipment.filter((s) => s.enabled).length, 1);
  assert.equal(b.build.equipment.find((s) => s.enabled)?.slot, 'Boots');
  assert.throws(
    () =>
      parseImport(
        '<p>No equipment here</p>',
        'https://www.icy-veins.com/d4/guides/druid-build',
      ),
    /no supported gear/,
  );
});

void test('supplied Mobalytics build compiles within the native rule limit', () => {
  const { build } = parseImport(
    mobalyticsFixture,
    'https://mobalytics.gg/diablo-4/builds/druid-screamheart-lightning-god',
  );
  const c = compile(build);
  assert.deepEqual(c.errors, []);
  assert.ok(c.filter.rules.length <= 25);
  assert.ok(validatedCode(c.filter));
});

void test('explicit variant selection overrides the original Mobalytics URL state', () => {
  const ids = mobalyticsFixture.buildVariants.values.map((v) => v.id);
  const url =
    'https://mobalytics.gg/diablo-4/builds/druid-screamheart-lightning-god?ws-test=activeVariantId,' +
    ids[0];
  const r = parseImport(mobalyticsFixture, url, ids[1]);
  assert.equal(
    r.build.variant,
    mobalyticsFixture.childrenVariants.find((v) => v.id === ids[1])!.title,
  );
});

void test('reimporting a source does not mutate or duplicate its original notes', () => {
  const source = {
    name: 'Repeat import',
    className: 'Druid',
    rows: [
      {
        slot: 'Helm',
        notes: ['Source note'],
        stats: [
          { name: 'Maximum Life', greater: false },
          { name: 'weapon-damage-min', greater: false },
        ],
      },
    ],
    warnings: [],
  };
  const before = structuredClone(source);
  const first = normalize(source, 'https://mobalytics.gg/example');
  const second = normalize(source, 'https://mobalytics.gg/example');
  assert.deepEqual(source, before);
  assert.deepEqual(first.equipment[0].notes, second.equipment[0].notes);
});
void test('duplicate source equipment slots are rejected instead of merging variants', () => {
  assert.throws(
    () =>
      normalize(
        {
          name: 'Mixed build',
          className: 'Druid',
          rows: [
            { slot: 'Helm', stats: [{ name: 'Maximum Life', greater: false }] },
            { slot: 'helmet', stats: [{ name: 'Armor', greater: false }] },
          ],
          warnings: [],
        },
        'https://mobalytics.gg/example',
      ),
    /multiple equipment rows for Helm/,
  );
});
void test('enhanced native duplicates preserve their Greater state regardless of source order', () => {
  for (const names of [
    ['1829586', '2602164'],
    ['2602164', '1829586'],
  ]) {
    const b = normalize(
      {
        name: 'Greater duplicate',
        className: 'Druid',
        rows: [
          {
            slot: 'Ring 1',
            stats: names.map((name) => ({ name, greater: false })),
          },
        ],
        warnings: [],
      },
      'https://maxroll.gg/d4/planner/example',
    );
    const ring = b.equipment.find((s) => s.slot === 'Ring 1')!;
    assert.equal(ring.affixes.length, 1);
    assert.equal(ring.affixes[0].greater, true);
  }
});
void test('overflow source affixes preserve Greater information for review', () => {
  const names = [
    'Maximum Life',
    'Armor',
    'Willpower',
    'Movement Speed',
    'Critical Strike Damage',
  ];
  const b = normalize(
    {
      name: 'Overflow',
      className: 'Druid',
      rows: [
        {
          slot: 'Boots',
          stats: names.map((name, i) => ({ name, greater: i === 4 })),
        },
      ],
      warnings: [],
    },
    'https://maxroll.gg/d4/planner/example',
  );
  const boots = b.equipment.find((s) => s.slot === 'Boots')!;
  assert.equal(boots.affixes.length, 4);
  assert.ok(boots.unresolved[0].includes('Greater Affix'));
  assert.ok(compile(b).errors.length);
});

void test('variants preserve individual edits and active identity across backup reloads', () => {
  const { build } = importWithVariants(
    maxrollFixture,
    'https://maxroll.gg/d4/planner/ydgfxw0h',
  );
  assert.ok(build.variants);
  const active = build.variants.activeId;
  const other = build.variants.entries.find((v) => v.id !== active && v.build)!;
  build.name = 'Edited Endgame';
  build.equipment[0].minPower = 850;
  const switched = switchVariant(build, other.id);
  assert.notEqual(switched.name, 'Edited Endgame');
  switched.name = 'Edited Starter';
  const restored = switchVariant(parseConfig(JSON.stringify(switched)), active);
  assert.equal(restored.name, 'Edited Endgame');
  assert.equal(restored.equipment[0].minPower, 850);
  assert.equal(switchVariant(restored, other.id).name, 'Edited Starter');
  assert.ok(restored.variants!.entries.every((v) => !v.build?.variants));
});
void test('source variant labels and HTML workspaces are retained without exposing single-variant UI', () => {
  const html =
    '<script>window.__PRELOADED_STATE__ = ' +
    JSON.stringify(mobalyticsFixture) +
    '</script>';
  const r = importWithVariants(html);
  assert.ok(r.build.variants!.entries.some((v) => v.name.includes('Balanced')));
  const only = structuredClone(maxrollFixture);
  only.data.profiles = [only.data.profiles[0]];
  only.data.activeProfile = 0;
  assert.equal(
    importWithVariants(only, 'https://maxroll.gg/d4/planner/test').build
      .variants,
    undefined,
  );
});
void test('disabled equipment remains disabled when saved builds reload', () => {
  const b = newBuild('Necromancer');
  b.equipment[0].enabled = false;
  assert.equal(parseConfig(JSON.stringify(b)).equipment[0].enabled, false);
});

void test('GA preference boosts softer presets without rejecting a non-GA target', () => {
  for (const name of ['Loose', 'Upgrade Hunting', 'Endgame', 'Best-in-Slot']) {
    const b = preset(newBuild('Necromancer'), name);
    b.protectGA = false;
    b.protectCodex = false;
    const s = b.equipment[0];
    s.baseSelected = true;
    s.affixes = [
      { id: find('Maximum Life'), greater: true, mode: 'preferred' },
    ];
    s.minimum = 1;
    s.minGreater = name === 'Endgame' ? 1 : 0;
    const rules = compile(b).filter.rules;
    const drop = {
      typeId: s.typeIds[0],
      rarity: 8,
      affixes: [find('Maximum Life')],
      greater: [],
      ancestral: true,
      power: 900,
      codex: false,
    };
    const ordinary = previewDrop(rules, drop),
      ga = previewDrop(rules, { ...drop, greater: drop.affixes });
    assert.equal(ga.rule?.visibility, 2);
    assert.ok(
      ga.rule?.conditions.some((c) => c.greater.includes(find('Maximum Life'))),
    );
    if (name === 'Loose' || name === 'Upgrade Hunting') {
      assert.equal(ordinary.rule?.visibility, 2);
      assert.notEqual(ordinary.rule?.color, ga.rule?.color);
    } else assert.ok(!ordinary.rule?.name.startsWith('Greater -'));
  }
});

void test('new blank builds default to Barbarian without changing import class detection', () => {
  assert.equal(newBuild().class, 'Barbarian');
  assert.ok(
    newBuild().equipment.some((s) => s.slot === 'Two-handed bludgeoning'),
  );
  assert.equal(
    parseImport(
      mobalyticsFixture,
      'https://mobalytics.gg/diablo-4/builds/druid-screamheart-lightning-god',
    ).build.class,
    'Druid',
  );
});

void test('Best-in-Slot accepts an exact Unique Charm without inventing base affixes', () => {
  const imported = parseImport(
    maxrollFixture,
    'https://maxroll.gg/d4/planner/ydgfxw0h',
  ).build;
  const charm = imported.equipment.find((s) => s.slot === 'Charm 6')!;
  assert.ok(charm.specificIds.length);
  assert.equal(charm.affixes.length, 0);
  const build = {
    ...imported,
    equipment: imported.equipment.map((s) => ({
      ...s,
      enabled: s.slot === charm.slot,
    })),
  };
  const result = compile(build);
  assert.deepEqual(result.errors, []);
  assert.ok(result.filter.rules.some((r) => r.name.includes('Charm 6')));
});

void test('Drop samples use a single rarity and at most four desired affixes', () => {
  const slot = setup().equipment[0];
  slot.rarity = 48;
  slot.affixes.push({ id: find('Movement Speed'), greater: true });
  const sample = targetSample(slot);
  assert.equal(sample.rarity, 32);
  assert.equal(sample.affixes.length, 4);
  assert.ok(sample.greater.includes(find('Movement Speed')));
  slot.rarity = 12;
  assert.equal(targetSample(slot).rarity, 8);
});

void test('Every Mobalytics variant and preset either round-trips or reports native rule capacity', () => {
  const imported = importWithVariants(
    mobalyticsFixture,
    'https://mobalytics.gg/diablo-4/builds/druid-screamheart-lightning-god',
  );
  for (const entry of imported.build.variants!.entries) {
    assert.ok(entry.build, entry.error);
    for (const strictness of [
      'Loose',
      'Upgrade Hunting',
      'Endgame',
      'Best-in-Slot',
    ]) {
      for (const colors of [
        undefined,
        { mythic: '#cc00ff', unique: '#ffbb00', greater: '#ffffff' },
      ]) {
        const result = compile({ ...preset(entry.build, strictness), colors });
        if (result.errors.length) {
          assert.ok(result.filter.rules.length > 25);
          assert.ok(
            result.errors.every((e) => e.includes('Diablo IV allows 25')),
          );
          assert.throws(() => validatedCode(result.filter));
        } else
          assert.deepEqual(decode(validatedCode(result.filter)), result.filter);
      }
    }
  }
});

void test('Icy Veins uses source table labels and persists separate table variants', () => {
  globalThis.DOMParser = TestDOMParser as unknown as typeof DOMParser;
  const table = (caption: string, slot: string) =>
    `<table><caption>${caption}</caption><tr><th>Slot</th><th>Affix Priority</th></tr><tr><td>${slot}</td><td>Maximum Life</td></tr></table>`;
  const result = importWithVariants(
    table('Bossing', 'Helm') + table('Speed farming', 'Boots'),
    'https://www.icy-veins.com/d4/guides/druid-build',
  );
  assert.deepEqual(
    result.build.variants!.entries.map((v) => v.name),
    ['Bossing', 'Speed farming'],
  );
  const second = switchVariant(result.build, '1');
  assert.equal(second.variant, 'Speed farming');
  assert.equal(second.equipment.filter((s) => s.enabled).length, 1);
  assert.equal(second.equipment.find((s) => s.enabled)!.slot, 'Boots');
});

void test('D4Builds pairs reordered gear by slot and classifies icons after the GA icon', () => {
  globalThis.DOMParser = TestDOMParser as unknown as typeof DOMParser;
  const item = (slot: string, name: string) =>
    `<div class="builder__gear__info"><div class="builder__gear__name builder__gear__name--unique">${name}</div><div class="builder__gear__slot">${slot}</div></div>`;
  const stat = (name: string, role = '') =>
    `<div class="builder__stat"><button class="greater__affix__button greater__affix__button--filled"><img alt="greater affix"></button><div class="stat__dropdown druid filled"><button class="dropdown__button">${role ? `<img class="dropdown__button__tempering" alt="${role}">` : ''}<span>${name}</span></button></div></div>`;
  const group = (slot: string, stats: string) =>
    `<div class="builder__stats__group"><div class="builder__stats__slot">${slot}</div>${stats}</div>`;
  const html =
    item('Helm', "Gathlen's Birthright") +
    item('Amulet', "Locran's Talisman") +
    item('2H Weapon', 'The Basilisk') +
    group(
      'Amulet',
      stat('Primary Core Stat') +
        stat('Maximum Resolve Stacks', 'Tempering Stat') +
        stat('Overcharged Aspect', 'Transifiguration Stat'),
    ) +
    group('Helm', stat('Maximum Life')) +
    group('Weapon', stat('Willpower')) +
    group('Offhand', '') +
    '<div class="builder__charm active"><img alt="Fractured Runestone"></div>';
  const parsed = d4builds.parse(html, 'https://d4builds.gg/builds/test/?var=0');
  assert.deepEqual(
    parsed.rows.map((r) => [r.slot, r.unique]),
    [
      ['Amulet', "Locran's Talisman"],
      ['Helm', "Gathlen's Birthright"],
      ['Weapon', 'The Basilisk'],
      ['Charm 1', 'Fractured Runestone'],
    ],
  );
  assert.deepEqual(
    parsed.rows[0].stats.map((s) => s.kind),
    [undefined, 'Tempering', 'Transfiguration'],
  );
  assert.ok(parsed.rows[0].stats.every((s) => s.greater));
  assert.ok(
    parsed.warnings.some((w) => w.includes('Charms matched by identity')),
  );
  assert.throws(
    () =>
      d4builds.parse(
        html + item('Helm', 'Other Helm'),
        'https://d4builds.gg/builds/test/',
      ),
    /multiple equipment setups/,
  );
});

void test('D4Builds preserves labelled secondary stats as notes without requiring them', () => {
  globalThis.DOMParser = TestDOMParser as unknown as typeof DOMParser;
  const stat = (name: string, kind: string) =>
    `<div class="builder__stat"><img class="${kind}"><div class="stat__dropdown filled druid"><button class="dropdown__button"><span>${name}</span></button></div></div>`;
  const html = `<div class="builder__stats__group"><span class="builder__stats__slot">Helm</span>${stat('Maximum Life', '')}${stat('Cooldown Reduction', 'tempered')}${stat('Armor', 'implicit')}${stat('Willpower', 'masterwork')}</div>`;
  const build = parseImport(
    html,
    'https://d4builds.gg/builds/test/?var=0',
  ).build;
  const helm = build.equipment.find((s) => s.slot === 'Helm')!;
  assert.equal(helm.affixes.length, 1);
  assert.equal(helm.affixes[0].id, find('Maximum Life'));
  assert.ok(helm.notes?.some((n) => n === 'Tempering: Cooldown Reduction'));
  assert.ok(helm.notes?.some((n) => n === 'Inherent stat: Armor'));
  assert.ok(helm.notes?.some((n) => n === 'Masterworking: Willpower'));
});

void test('Equivalent GA targets across disjoint slots fit without changing requirements', () => {
  const b = setup();
  for (const s of b.equipment.filter((s) => !/Charm|Seal/.test(s.slot))) {
    s.affixes = structuredClone(b.equipment[0].affixes);
    s.minimum = 3;
    s.greater = 2;
  }
  const raw = compile(b, { optimize: false }),
    small = compile(b);
  assert.ok(raw.filter.rules.length > 25);
  assert.deepEqual(small.errors, []);
  assert.ok(small.filter.rules.length <= 25);
});

void test('Optimization preserves winning visibility and color across all source variants and presets', () => {
  const report: object[] = [];
  let comparisons = 0;
  const imported = importWithVariants(
    mobalyticsFixture,
    'https://mobalytics.gg/diablo-4/builds/druid-screamheart-lightning-god',
  );
  const outcome = (rules: Rule[], drop: ReturnType<typeof targetSample>) => {
    const r = previewDrop(rules, drop).rule;
    return [r?.visibility ?? 0, r?.visibility === 2 ? r.color : null];
  };
  for (const entry of imported.build.variants!.entries)
    for (const p of ['Loose', 'Upgrade Hunting', 'Endgame', 'Best-in-Slot'])
      for (const colors of [
        undefined,
        { mythic: '#cc00ff', unique: '#ffbb00', greater: '#ffffff' },
      ])
        for (const behavior of [undefined, 'highlight', 'only'] as const) {
          const b = { ...preset(entry.build!, p), colors };
          b.equipment.forEach((s) => {
            s.behavior = behavior;
          });
          const raw = compile(b, { optimize: false }).filter.rules,
            small = compile(b).filter.rules;
          const stats = optimizeWithStats(raw).stats;
          const charmTypes = itemTypes
            .filter((t) => t.name === 'Charm')
            .map((t) => t.id);
          const charmRules = (rs: Rule[]) =>
            rs.filter((r) =>
              r.conditions.some(
                (c) =>
                  c.type === 5 && c.ids.some((id) => charmTypes.includes(id)),
              ),
            ).length;
          report.push({
            variant: entry.name,
            preset: p,
            customColors: !!colors,
            behavior: behavior || 'preset',
            ...stats,
            charmRulesBefore: charmRules(raw),
            charmRulesAfter: charmRules(small),
          });
          assert.ok(small.length <= raw.length);
          for (const slot of b.equipment) {
            const target = targetSample(slot);
            for (const rarity of [1, 2, 4, 8, 16, 32, 64])
              for (const ga of [true, false])
                for (const match of [true, false]) {
                  const drop = {
                    ...target,
                    rarity,
                    greater: ga ? target.greater : [],
                    ...(match
                      ? {}
                      : {
                          affixes: [],
                          uniqueId: undefined,
                          setId: undefined,
                          ancestral: false,
                          power: 500,
                        }),
                  };
                  assert.deepEqual(
                    outcome(small, drop),
                    outcome(raw, drop),
                    entry.name + ' ' + p + ' ' + slot.slot,
                  );
                  comparisons++;
                }
          }
        }
  writeFileSync(
    'tests/optimization-report.json',
    JSON.stringify(
      { comparisons, behaviorDifferences: 0, cases: report },
      null,
      2,
    ),
  );
});

void test('Optimizer preserves overlaps, canonicalizes conditions, and merges only safe alternatives', () => {
  const c = (type: number, ids: number[] = [], value1?: number) => ({
    type,
    ids,
    greater: [],
    ...(value1 === undefined ? {} : { value1 }),
  });
  const rule = (
    name: string,
    conditions: Rule['conditions'],
    color: number,
    visibility = 2,
  ): Rule => ({ name, conditions, color, visibility, enabled: true });
  const list = [
    rule('A', [c(5, [1]), c(1, [], 8), c(1, [], 8)], 1),
    rule('different priority', [c(5, [2]), c(6, [10], 1)], 2),
    rule('B', [c(1, [], 8), c(5, [2])], 1),
    rule('C', [c(5, [3]), c(1, [], 8)], 1),
  ];
  const original = JSON.stringify(list),
    small = optimize(list);
  assert.equal(
    JSON.stringify(list),
    original,
    'Optimizer must not mutate source rules',
  );
  assert.ok(
    small.every(
      (r) =>
        new Set(r.conditions.map((c) => JSON.stringify(c))).size ===
        r.conditions.length,
    ),
  );
  for (const typeId of [1, 2, 3, 4])
    for (const rarity of [4, 8, 16])
      for (const affixes of [[], [10]]) {
        const drop = {
          typeId,
          rarity,
          affixes,
          greater: [],
          ancestral: false,
          power: 700,
          codex: false,
        };
        const a = previewDrop(list, drop).rule,
          b = previewDrop(small, drop).rule;
        assert.equal(a?.visibility, b?.visibility);
        assert.equal(a?.color, b?.color);
      }
  const merged = optimize([
    rule('unique 1', [c(8, [11]), c(1, [], 16)], 1),
    rule('unique 2', [c(8, [12]), c(1, [], 16)], 1),
  ]);
  assert.equal(merged.length, 1);
  assert.deepEqual(
    merged[0].conditions.find((c) => c.type === 8)!.ids,
    [11, 12],
  );
});

void test('Rarity color themes do not override the preferred GA highlight', () => {
  const b = preset(setup(), 'Loose');
  const slot = b.equipment[0];
  const item = uniques.find((u) => u.typeId === slot.typeIds[0] && !u.mythic)!;
  assert.ok(item);
  slot.specificIds = item.ids;
  slot.rarity = 48;
  slot.affixes[0].greater = true;
  b.colors = { mythic: '#654321', unique: '#123456', greater: '#ffffff' };
  const c = compile(b);
  assert.deepEqual(c.errors, []);
  const preferred = c.filter.rules.filter((r) =>
    r.conditions.some((c) => c.greater.includes(slot.affixes[0].id)),
  );
  assert.ok(preferred.length);
  assert.ok(preferred.every((r) => r.color === 0xffffffff));
});

void test('Retribution variants retain source requirements, powers and Mythic quality', () => {
  const payload = JSON.parse(
    readFileSync('tests/fixtures/maxroll-shield-of-retribution.json', 'utf8'),
  );
  const result = importWithVariants(
    payload,
    'https://maxroll.gg/d4/build-guides/shield-of-retribution-paladin-guide',
  );
  const entries = result.build.variants!.entries;
  assert.deepEqual(
    entries.map((v) => v.name),
    ['Starter', 'Midgame', 'Endgame', 'Push'],
  );
  assert.equal(result.build.class, 'Paladin');
  assert.equal(result.build.variants!.activeId, '2');
  for (const entry of entries) {
    assert.ok(entry.build);
    assert.equal(entry.build.equipment.filter((s) => s.enabled).length, 17);
    const unresolved = entry.build.equipment.flatMap((s) => s.unresolved);
    assert.deepEqual(unresolved, []);
    assert.ok(
      entry.build.equipment.some((s) => s.affixes.some((a) => a.greater)),
    );
    assert.ok(entry.build.equipment.some((s) => s.aspectId));
    assert.ok(
      entry.build.equipment.some((s) => s.alternatives && s.affixes.length > 4),
    );
    for (const name of [
      'Loose',
      'Upgrade Hunting',
      'Endgame',
      'Best-in-Slot',
    ]) {
      const compiled = compile(preset(entry.build, name));
      if (entry.name === 'Starter' && name === 'Best-in-Slot') {
        assert.deepEqual(
          compiled.errors,
          [3, 4, 6].map(
            (n) =>
              'Charm ' +
              n +
              ': choose a specific Unique, or a charm set with desired affixes, for Best-in-Slot.',
          ),
        );
        assert.equal(compiled.filter.rules.length, 0);
      } else {
        assert.deepEqual(compiled.errors, []);
        assert.deepEqual(
          decode(validatedCode(compiled.filter)),
          compiled.filter,
        );
      }
    }
  }
  const starter = switchVariant(result.build, '0');
  assert.ok(
    starter.equipment
      .find((s) => s.slot === 'Charm 4')!
      .affixes.some((a) => a.id === 2589252),
  );
  assert.ok(
    starter.equipment
      .find((s) => s.slot === 'Charm 4')!
      .affixes.some((a) => a.id === 2588262),
  );
  assert.ok(
    entries
      .find((v) => v.name === 'Push')!
      .build!.equipment.some((s) => s.rarity === 32),
  );
  const original = JSON.stringify(starter.equipment);
  const roundTrip = switchVariant(switchVariant(starter, '3'), '0');
  assert.equal(JSON.stringify(roundTrip.equipment), original);
  for (const id of [578831, 2430688])
    assert.equal(nativeAffix(String(id))?.power, true);
  assert.equal(
    findAffix('1924609', 'Helm')?.name,
    'Life Regeneration (Lesser)',
  );
});

void test('Herald remains visible across legacy presets without the preferred Strength GA', () => {
  const initial = newBuild('Paladin');
  initial.equipment.forEach((s) => (s.enabled = false));
  const shield = initial.equipment.find((s) => s.slot === 'Off-hand')!;
  shield.enabled = true;
  shield.typeIds = [446834];
  shield.specificIds = [2472779];
  shield.rarity = 48;
  shield.affixes = [1829570, 1928803, 1829582, 1829560].map((id, i) => ({
    id,
    greater: i === 0,
    mode: 'preferred' as const,
  }));
  const drop = {
    typeId: 446834,
    uniqueId: 2472779,
    rarity: 16,
    affixes: [1829570, 1928803, 1829582],
    greater: [1928803],
    ancestral: true,
    power: 850,
    codex: false,
  };
  for (const p of ['Loose', 'Upgrade Hunting', 'Endgame', 'Best-in-Slot']) {
    const b = preset(initial, p);
    const compiled = compile(b);
    assert.deepEqual(compiled.errors, []);
    const rules = decode(validatedCode(compiled.filter)).rules;
    const raw = compile(b, { optimize: false });
    assert.deepEqual(raw.errors, []);
    for (const list of [raw.filter.rules, rules]) {
      const hit = previewDrop(list, drop);
      assert.notEqual(hit.appearance, 'Hidden', p);
      if (p !== 'Best-in-Slot') assert.equal(hit.appearance, 'Highlighted', p);
      assert.equal(
        previewDrop(list, {
          ...drop,
          affixes: [...drop.affixes, 1829560],
          greater: [1829570, 1928803],
        }).appearance,
        'Highlighted',
      );
    }
    if (p === 'Endgame') {
      assert.equal(
        requiresStarredGA(
          b,
          b.equipment.find((s) => s.slot === 'Off-hand')!,
        ),
        false,
      );
      assert.equal(
        previewDrop(rules, { ...drop, uniqueId: 999999 }).rule?.visibility ?? 0,
        0,
      );
      b.equipment.find((s) => s.slot === 'Off-hand')!.behavior = 'only';
      assert.equal(
        previewDrop(compile(b).filter.rules, drop).rule?.visibility,
        2,
      );
    }
  }
});

void test('Export rejects the impossible shield requirement from the reported filter', () => {
  const old = decode(
    'CmwKFDQgYWZmaXhlcyAtIE9mZi1oYW5kEAIdiv/1/yIECAEgMCIECAIgBCIGCAQgATABIgcIBRVy0QYAIhUIBhXC6hsAGgoNwuobABXC6hsAIAIiDggHFWNuHQAVzuobACACIgcICBVLuyUAKAE=',
  );
  const bad = old.rules[0].conditions.find((c) => c.type === 6)!;
  assert.deepEqual(bad.ids, [1829570]);
  assert.equal(bad.value1, 2);
  assert.throws(() => validatedCode(old), /impossible affix requirements/);
});

void test('Maxroll snapshots isolate all profiles and retain complete candidate pools', () => {
  for (const name of [
    'shield-charge-paladin-guide',
    'shield-of-retribution-paladin-guide',
    'fist-of-the-heavens-paladin-guide',
    'apocalypse-warlock-guide',
  ]) {
    const payload = JSON.parse(
      readFileSync('tests/fixtures/' + name + '.json', 'utf8'),
    );
    const { build } = importWithVariants(
      payload,
      'https://maxroll.gg/d4/build-guides/' + name,
    );
    assert.equal(
      build.class,
      name.startsWith('apocalypse') ? 'Warlock' : 'Paladin',
    );
    assert.ok(build.variants!.entries.length > 1);
    for (const entry of build.variants!.entries) {
      assert.ok(entry.build, entry.name);
      assert.ok(entry.build.equipment.filter((s) => s.enabled).length >= 16);
      assert.deepEqual(
        entry.build.equipment.flatMap((s) => s.unresolved),
        [],
        entry.name,
      );
      for (const p of ['Loose', 'Upgrade Hunting', 'Endgame', 'Best-in-Slot']) {
        const c = compile(preset(entry.build, p));
        if (c.errors.length) {
          assert.equal(p, 'Best-in-Slot');
          assert.ok(
            c.errors.every((e) =>
              /^Charm \d: choose a specific Unique/.test(e),
            ),
          );
          assert.equal(c.filter.rules.length, 0);
        } else {
          validatedCode(c.filter);
          for (const r of c.filter.rules)
            for (const a of r.conditions)
              if ([6, 7].includes(a.type))
                assert.ok((a.value1 || 0) <= new Set(a.ids).size);
        }
      }
    }
    let b = build;
    for (const entry of build.variants!.entries) b = switchVariant(b, entry.id);
    b = switchVariant(b, build.variants!.activeId);
    assert.deepEqual(b.equipment, build.equipment);
  }
});

void test('Automatic rule budgeting removes only optional GA colors, preserving visibility', () => {
  const payload = JSON.parse(
    readFileSync('tests/fixtures/apocalypse-warlock-guide.json', 'utf8'),
  );
  const { build } = importWithVariants(
    payload,
    'https://maxroll.gg/d4/build-guides/apocalypse-warlock-guide',
  );
  const b = preset(build, 'Endgame');
  b.colors = { unique: '#abcdef' };
  const compact = compile(b);
  assert.deepEqual(compact.errors, []);
  assert.ok(compact.filter.rules.length <= 25);
  assert.match(compact.warnings.join(' '), /bonus Greater Affix colors/);
  const detailed = compile({
    ...b,
    highlighting: { ...b.highlighting, levels: [1] },
  });
  assert.ok(detailed.filter.rules.length > 25);
  for (const slot of b.equipment.filter((s) => s.enabled)) {
    const sample = targetSample(slot);
    for (let mask = 0; mask < 16; mask++)
      for (let ga = 0; ga < 16; ga++) {
        const drop = {
          ...sample,
          affixes: sample.affixes.filter((_, i) => mask & (1 << i)),
          greater: sample.affixes.filter(
            (_, i) => mask & (1 << i) && ga & (1 << i),
          ),
        };
        assert.equal(
          previewDrop(compact.filter.rules, drop).rule?.visibility ?? 0,
          previewDrop(detailed.filter.rules, drop).rule?.visibility ?? 0,
        );
      }
  }
});

void test('Ordinary native stat aliases do not fabricate Greater Affix state', () => {
  for (const greater of [false, true]) {
    const b = normalize(
      {
        name: 'Two handed',
        className: 'Warlock',
        warnings: [],
        rows: [{ slot: 'Weapon', stats: [{ name: '2625642', greater }] }],
      },
      'https://maxroll.gg/d4/planner/test',
    );
    const stat = b.equipment.find((s) => s.slot === 'Weapon')!.affixes[0];
    assert.equal(stat.id, 1924627);
    assert.equal(stat.greater, greater);
  }
});

void test('Crafted-stat review retains notes and never requires crafted additions on drops', () => {
  const b = setup();
  b.equipment.forEach((s, i) => (s.enabled = i === 0));
  const slot = b.equipment[0];
  slot.unresolved = [
    'Source lists more than four base affixes — review: Critical Strike Damage (Greater Affix)',
  ];
  assert.throws(() => classifyReviewedStat(slot, 0, false), /Move or remove/);
  const removed = slot.affixes[0].id;
  Object.assign(slot, moveToCrafted(slot, removed));
  assert.ok(slot.notes!.some((n) => n.startsWith('Crafted stat (reviewed)')));
  Object.assign(slot, classifyReviewedStat(slot, 0, false));
  assert.equal(slot.affixes.length, 4);
  assert.equal(slot.unresolved.length, 0);
  assert.ok(
    slot.affixes.find((a) => a.id === find('Critical Strike Damage'))!.greater,
  );
  const result = compile(preset(b, 'Loose'));
  assert.deepEqual(result.errors, []);
  assert.ok(
    result.filter.rules.every((r) =>
      r.conditions
        .filter((c) => [6, 7].includes(c.type))
        .every((c) => !c.ids.includes(removed)),
    ),
  );
  slot.unresolved = [
    'Source lists more than four base affixes — review: Armor (Greater Affix)',
  ];
  Object.assign(slot, classifyReviewedStat(slot, 0, true));
  assert.equal(slot.unresolved.length, 0);
  assert.ok(slot.notes!.some((n) => n.includes('Armor (Greater Affix)')));
});

void test('Reviewed duplicate affixes preserve requirements and merge explicit GA state', () => {
  const slot = setup().equipment[0];
  const selected = slot.affixes[0];
  selected.mode = 'required';
  selected.greater = false;
  slot.unresolved = [
    'Source lists more than four base affixes — review: ' +
      affixes.find((a) => a.id === selected.id)!.name +
      ' (Greater Affix)',
  ];
  const count = slot.affixes.length;
  Object.assign(slot, classifyReviewedStat(slot, 0, false));
  assert.equal(slot.affixes.length, count);
  assert.equal(slot.unresolved.length, 0);
  assert.equal(slot.affixes[0].mode, 'required');
  assert.equal(slot.affixes[0].greater, true);
});

void test('Optimizer removes weaker checks within a rule without changing outcomes', () => {
  const raw: Rule[] = [
    {
      name: 'Target',
      enabled: true,
      visibility: 2,
      color: 123,
      conditions: [
        { type: 4, ids: [], greater: [], value1: 1 },
        { type: 4, ids: [], greater: [], value1: 2 },
        { type: 0, ids: [], greater: [], value1: 500, value2: 900 },
        { type: 0, ids: [], greater: [], value1: 600, value2: 800 },
        { type: 5, ids: [1, 2, 3], greater: [] },
        { type: 5, ids: [2], greater: [] },
      ],
    },
  ];
  const result = optimizeWithStats(raw);
  assert.equal(result.rules[0].conditions.length, 3);
  assert.equal(result.stats.redundantConditionsRemoved, 3);
  assert.deepEqual(optimize(result.rules), result.rules);
  for (const typeId of [1, 2, 3, 4])
    for (const power of [499, 500, 599, 600, 700, 800, 801, 900, 901])
      for (let ga = 0; ga <= 4; ga++) {
        const drop = {
          typeId,
          power,
          greater: [1, 2, 3, 4].slice(0, ga),
          affixes: [],
          rarity: 8,
          ancestral: true,
          codex: false,
        };
        const before = previewDrop(raw, drop).rule;
        const after = previewDrop(result.rules, drop).rule;
        assert.deepEqual(
          [before?.visibility, before?.color],
          [after?.visibility, after?.color],
        );
      }
});

void test('Provider aliases preserve native identity and exact Runeword weapon variants', () => {
  assert.equal(
    findAffix('Primary Core Stat', 'Helm', 'Warlock')?.name,
    'Willpower',
  );
  assert.equal(
    findAffix('attacks-reduce-evades-cooldown', 'Boots')?.id,
    2540908,
  );
  assert.equal(findAffix('maximum-evade-charges', 'Boots')?.id, 2540910);
  assert.equal(
    findAffix('strength-s04-corestat', 'Helm', 'Paladin')?.name,
    'Strength',
  );
  assert.equal(
    findAffix('all-damage-multipler', 'Gloves')?.id,
    findAffix('All Damage Multiplier', 'Gloves')?.id,
  );
  assert.equal(findAffix('1-charm-slot', 'Seal')?.id, 2609197);
  assert.equal(findAffix('583206', 'Helm')?.id, 1829556);
  assert.equal(findAffix('All Stats', 'Weapon')?.id, 2604528);
  assert.equal(findAffix('Haste', 'Charm 1')?.id, 2404654);
  for (const [name, id] of [
    ['Infinity (Staff)', 2685831],
    ['Insight (Quarterstaff)', 2686147],
    ['Grief (1h Axe)', 2686548],
  ] as const)
    assert.ok(findUnique(name)?.ids.includes(id), name);
  assert.equal(findUnique('Infinity (Unknown Weapon)'), undefined);
  for (const id of [
    2559985, 2559885, 2559894, 2538585, 1559733, 1882770, 2110237, 2589357,
    1439444, 2016203,
  ]) {
    assert.equal(nativeAffix(String(id))?.power, true);
    assert.equal(findAffix(String(id)), undefined);
  }
  assert.equal(nativeAffix('2684307')?.secondary, 'Set contribution');
});

void test('Nine requested build snapshots preserve class, named variants, mythic flags, and file imports', () => {
  const cases = [
    ['maxroll', 'blazing-scream-warlock-guide', 'Warlock', 5],
    ['maxroll', 'shield-of-retribution-paladin-guide', 'Paladin', 4],
    ['maxroll', 'blood-wave-necromancer-guide', 'Necromancer', 4],
    ['maxroll', 'trampleslide-druid-guide', 'Druid', 4],
    ['mobalytics', 'blazing-scream-warlock-endgame-build', 'Warlock', 4],
    ['mobalytics', 'spiritborn-storm-stinger-endgame', 'Spiritborn', 4],
    [
      'mobalytics',
      'sorcerer-firewall-endgame-tower-build-guide',
      'Sorcerer',
      2,
    ],
    ['mobalytics', 'tornado-druid-endgame-build-guide', 'Druid', 3],
    ['mobalytics', 'zealspin-paladin-aoelena', 'Paladin', 3],
  ] as const;
  for (const [site, slug, cls, count] of cases) {
    const payload = JSON.parse(
      readFileSync(
        'tests/fixtures/requested-builds/' + site + '-' + slug + '.json',
        'utf8',
      ),
    );
    const url = 'https://' + site + '.gg/diablo-4/builds/' + slug;
    const sourceUrl =
      site === 'maxroll' ? 'https://maxroll.gg/d4/build-guides/' + slug : url;
    const { build, parsed } = importWithVariants(payload, sourceUrl);
    assert.equal(build.class, cls, slug);
    assert.equal(build.variants!.entries.length, count, slug);
    assert.deepEqual(
      build.variants!.entries.map((e) => e.name),
      parsed.variants!.map((e) => e.name),
    );
    let switched = build;
    for (const e of build.variants!.entries) {
      assert.ok(e.build, e.name);
      switched = switchVariant(switched, e.id);
      assert.deepEqual(switched.equipment, e.build!.equipment);
      for (const s of switched.equipment) {
        assert.deepEqual(s.unresolved, [], e.name + ' ' + s.slot);
        assert.ok(s.affixes.length <= 15);
        assert.ok(s.minimum <= rollLimit(s));
        if (s.affixes.length > rollLimit(s)) assert.equal(s.alternatives, true);
      }
      const source = parseImport(payload, sourceUrl, e.id).parsed;
      for (const row of source.rows.filter((r) => r.mythic && r.unique)) {
        const unique = findUnique(row.unique!, /charm|seal/i.test(row.slot));
        if (unique)
          assert.ok(
            switched.equipment.some(
              (s) =>
                s.specificIds.some((id) => unique.ids.includes(id)) &&
                s.rarity === 32,
            ),
            row.unique,
          );
      }
    }
    switched = switchVariant(switched, build.variants!.activeId);
    assert.deepEqual(switched.equipment, build.equipment);
    const html =
      '<link rel="canonical" href="' +
      sourceUrl +
      '"><script' +
      (site === 'maxroll'
        ? ' type="application/json">'
        : '>window.__PRELOADED_STATE__=') +
      JSON.stringify(payload) +
      '</script>';
    assert.deepEqual(importWithVariants(html).build.equipment, build.equipment);
    if (site === 'mobalytics') {
      assert.equal(build.season, 'Season 15');
      assert.ok(
        build.equipment
          .flatMap((s) => s.notes || [])
          .some((n) => n.startsWith('Socket: ')),
        slug,
      );
    }
  }
});

void test('Validated Mobalytics progression variants highlight targets and preserve utility drops', () => {
  for (const [slug, names] of [
    ['blazing-scream-warlock-endgame-build', ['Endgame', 'Midgame', 'Starter']],
    [
      'zealspin-paladin-aoelena',
      [
        'Zealspin Fortress (Pit 120+ Pushing)',
        "AoElena's Zealspin Arbiter (NOT UP TO DATE)",
      ],
    ],
  ] as const) {
    const payload = JSON.parse(
      readFileSync(
        'tests/fixtures/requested-builds/mobalytics-' + slug + '.json',
        'utf8',
      ),
    );
    const { build } = importWithVariants(
      payload,
      'https://mobalytics.gg/diablo-4/builds/' + slug,
    );
    for (const entry of build.variants!.entries.filter((e) =>
      names.includes(e.name as never),
    )) {
      for (const policy of ['Loose', 'Upgrade Hunting', 'Endgame']) {
        const configured = preset(entry.build!, policy);
        const result = compile(configured);
        assert.deepEqual(result.errors, [], entry.name);
        validatedCode(result.filter);
        for (const s of configured.equipment.filter(
          (s) => s.enabled && s.slot !== 'Seal',
        )) {
          const hit = previewDrop(result.filter.rules, targetSample(s)).rule;
          if (s.specificIds.some(unavailableItem)) {
            assert.notEqual(hit?.visibility, 2, s.slot);
          } else assert.equal(hit?.visibility, 2, s.slot);
        }
        const drop = {
          typeId: 446830,
          rarity: 1,
          affixes: [],
          greater: [],
          ancestral: false,
          power: 300,
          codex: false,
        };
        assert.equal(
          outcome(result.filter.rules, drop).appearance,
          policy === 'Upgrade Hunting' ? 'Dimmed' : 'Show normally',
        );
        assert.notEqual(
          previewDrop(result.filter.rules, { ...drop, typeId: 9999999 }).rule
            ?.visibility,
          3,
        );
        assert.notEqual(
          previewDrop(result.filter.rules, {
            ...drop,
            typeId: itemTypes.find((t) => t.name === 'Horadric Seal')!.id,
            rarity: 32,
          }).rule?.visibility,
          3,
        );
      }
    }
  }
});

void test('browser build requests bind public paths and variants', () => {
  const link = 'https://d4builds.gg/builds/test/';
  assert.equal(browserBuildKey(link), browserBuildKey(link + '?var=0'));
  assert.notEqual(browserBuildKey(link), browserBuildKey(link + '?var=1'));
  for (const invalid of [
    link + '?var=0&var=1',
    link + 'edit',
    link.replace('https:', 'http:'),
    link.replace('d4builds.gg', 'd4builds.gg.example.com'),
    'https://infinitybuilds.gg/account',
    'https://www.icy-veins.com/d4/',
  ])
    assert.equal(browserBuildKey(invalid), undefined);
});
void test('D4Builds separates a Crossbow base and rolled stats', () => {
  Object.assign(globalThis, { DOMParser: TestDOMParser });
  const stat = (name: string) =>
    '<div class="builder__stat"><div class="stat__dropdown filled rogue"><button class="dropdown__button"><span>' +
    name +
    '</span></button></div></div>';
  const row = d4builds.parse(
    '<div class="builder__stats__group"><span class="builder__stats__slot">Ranged Weapon</span>' +
      stat('Crossbow') +
      stat('26.25% Attack Speed') +
      '</div>',
    'https://d4builds.gg/builds/example/',
  ).rows[0];
  assert.ok(row.type);
  assert.deepEqual(
    row.stats.map((a) => a.name),
    ['Attack Speed'],
  );
});
void test('Icy Veins retains the off-hand, both ring aspects and greater affix icons', () => {
  Object.assign(globalThis, { DOMParser: TestDOMParser });
  const parsed = icyVeins.parse(
    '<table><tr><th>Slot</th><th>Gearing Affixes</th></tr><tr><td>Totem</td><td>Weapon Damage<br><img src="greater_affix.webp">Willpower</td></tr><tr><td>Rings – Legendary<span class="d4-codex-text">Crushing Aspect</span><span class="d4-codex-text">Envenomed Aspect</span></td><td>Maximum Life</td></tr></table>',
    'https://www.icy-veins.com/d4/guides/druid/',
  );
  assert.deepEqual(
    parsed.rows.map((x) => x.slot),
    ['Off-hand', 'Ring 1', 'Ring 2'],
  );
  assert.equal(parsed.rows[0].stats[1].greater, true);
  assert.equal(parsed.rows[1].itemName, 'Crushing Aspect');
  assert.equal(parsed.rows[2].itemName, 'Envenomed Aspect');
});
void test('InfinityBuilds honors linked variants and separates transfiguration from actual drops', () => {
  Object.assign(globalThis, { DOMParser: TestDOMParser });
  const gear = [
    {
      slot: 'helm',
      kind: 'legendary',
      affixes: [
        { affixId: 'affix-s04-corestat-intelligence', greater: true },
        {
          affixId: 'affix-x2-transfiguration-damagetypepercent-fire',
          transfigured: true,
        },
      ],
    },
  ];
  const flight = JSON.stringify({
    classId: 'sorcerer',
    variants: [
      { id: 'v-a', gear },
      { id: 'v-b', gear },
    ],
  });
  const html =
    '<html><head><title>Firewall</title></head><body><script>self.__next_f.push(' +
    JSON.stringify([1, flight]) +
    ')</script></body></html>';
  const result = importWithVariants(
    html,
    'https://infinitybuilds.gg/en/builds/firewall?v=b',
  );
  assert.equal(result.build.variants?.activeId, 'v-b');
  const helm = result.build.equipment.find((x) => x.slot === 'Helm')!;
  assert.deepEqual(helm.unresolved, []);
  assert.equal(helm.affixes.length, 1);
  assert.ok(helm.notes?.some((n) => n.startsWith('Transfiguration')));
});

void test('requested Mythic Seal and each of its affixes highlight before the fallback', () => {
  const b = normalize(maxroll.parse(freshMaxroll, ''), '');
  for (const policy of ['show', 'dim', 'hide'] as const) {
    const current = applyStage(b, 'starter', policy);
    const seal = current.equipment.find((s) => s.slot === 'Seal')!;
    const c = compile(current);
    assert.deepEqual(c.errors, []);
    const rules = decode(validatedCode(c.filter)).rules;
    const d = targetSample(seal);
    assert.equal(d.rarity, 32);
    assert.equal(previewDrop(rules, d).appearance, 'Highlighted');
    for (const affix of seal.affixes) {
      assert.equal(
        previewDrop(rules, { ...d, affixes: [affix.id], greater: [] })
          .appearance,
        'Highlighted',
      );
    }
    const other = previewDrop(rules, { ...d, uniqueId: 1 });
    assert.notEqual(other.appearance, 'Hidden');
    assert.notEqual(other.appearance, 'Highlighted');
  }
});
void test('Maxroll only marks a verified forced power on its own item', () => {
  const row = (id: string) =>
    maxroll.parse(
      {
        data: {
          profiles: [{ class: 1, items: { gloves: 'a' } }],
          items: { a: { id, explicits: [{ nid: 2570632 }, { nid: 1829592 }] } },
        },
      },
      '',
    ).rows[0];
  assert.equal(row('Gloves_Unique_Druid_01_x2').stats[0].kind, 'Item power');
  assert.equal(row('Gloves_Unique_Druid_01_x2').stats[1].kind, undefined);
  assert.equal(row('Gloves_Unique_Druid_100').stats[0].kind, undefined);
});
void test('D4Builds preserves explicit weapon bases, charm identities and cooldown wording', () => {
  Object.assign(globalThis, { DOMParser: TestDOMParser });
  const stat = (name: string) =>
    '<div class="builder__stat"><div class="stat__dropdown filled druid"><button class="dropdown__button"><span>' +
    name +
    '</span></button></div></div>';
  const slot = (name: string, stats: string) =>
    '<div class="builder__stats__group"><span class="builder__stats__slot">' +
    name +
    '</span>' +
    stats +
    '</div>';
  const parsed = d4builds.parse(
    slot('Weapon', stat('1h Axe') + stat('Willpower')) +
      slot('Boots', stat("Attacks Reduce Evade's Cooldown")) +
      '<div class="builder__charm active"><img alt="Hellfire Torch"></div>',
    'https://d4builds.gg/builds/test/',
  );
  const b = normalize(parsed, '');
  assert.deepEqual(
    b.equipment.flatMap((s) => s.unresolved),
    [],
  );
  assert.deepEqual(
    b.equipment.find((s) => s.slot === 'Weapon')?.typeIds,
    [446801],
  );
  assert.equal(
    b.equipment.find((s) => s.slot === 'Boots')?.affixes[0].id,
    2540908,
  );
  assert.deepEqual(
    b.equipment.find((s) => s.slot === 'Charm 1')?.specificIds,
    [2684195],
  );
  assert.equal(findAspect('Aspect of Siphoning Strikes', 'Rogue')?.id, 2152208);
});

void test('Maxroll Annihilus occupies a seal slot even though its internal name contains Charm', () => {
  const x = maxroll.parse(
    {
      data: {
        profiles: [{ class: 2, items: { 20: 1, 21: 2 } }],
        items: {
          1: {
            id: 'S15_Charm_Unique_Annihilus',
            explicits: [{ nid: 2684356 }],
          },
          2: { id: 'S15_Charm_Unique_HellfireTorch' },
        },
      },
    },
    '',
  );
  assert.deepEqual(
    x.rows.map((r) => r.slot),
    ['Seal', 'Charm 1'],
  );
  const seal = normalize(x, '').equipment.find((s) => s.slot === 'Seal')!;
  assert.deepEqual(seal.specificIds, [2684354]);
  assert.deepEqual(
    seal.affixes.map((a) => a.id),
    [2684356],
  );
});
void test('Seal damage and its multiplier retain distinct native IDs', () => {
  assert.equal(
    findAffix('Talisman_SealAffix_Set_Generic_01_AllDamage', 'Seal')?.id,
    2561284,
  );
  assert.equal(
    findAffix('Talisman_SealAffix_Set_Generic_06_AllDamage', 'Seal')?.id,
    2565012,
  );
});

void test('an empty Maxroll profile stays editable without borrowing gear or the wrapper class', () => {
  const data = {
    profiles: [
      { class: 1, name: 'Hulk', items: {} },
      { class: 2, name: 'Variant 1', items: { helm: 1 } },
    ],
    activeProfile: 1,
    items: { 1: { id: 'Helm_Legendary', explicits: [{ nid: 1829592 }] } },
  };
  const { build } = importWithVariants(
    { class: 'Barbarian', data },
    'https://maxroll.gg/d4/planner/example#1',
  );
  assert.equal(build.class, 'Druid');
  assert.equal(
    build.equipment.some((s) => s.enabled),
    false,
  );
  const other = switchVariant(build, '1');
  assert.equal(other.class, 'Barbarian');
  assert.equal(other.equipment.filter((s) => s.enabled).length, 1);
  const report = verifyBuild(other);
  assert.equal(report.excluded, 18);
  assert.equal(report.total, 18);
  assert.equal(report.passed, 18);
  assert.throws(
    () =>
      importWithVariants(
        {
          class: 'Druid',
          data: {
            ...data,
            activeProfile: 0,
            profiles: data.profiles.slice(0, 1),
          },
        },
        'https://maxroll.gg/d4/planner/example',
      ),
    /No equipment/,
  );
});
void test('talisman-only setups pause Hide across all stages and preserve the dagger charm power', () => {
  const data = {
    profiles: [{ class: 7, items: { 26: 1 } }],
    items: {
      1: {
        id: 'Talisman_Charm_Unique_1HDagger_Unique_Generic_001',
        explicits: [{ nid: 2538879 }, { nid: 2545972 }],
      },
    },
  };
  const b = importWithVariants(
    { data },
    'https://maxroll.gg/d4/planner/test',
  ).build;
  const s = b.equipment.find((s) => s.enabled)!;
  assert.deepEqual(s.specificIds, [2583985]);
  assert.deepEqual(s.unresolved, []);
  assert.deepEqual(
    s.affixes.map((x) => x.id),
    [2545972],
  );
  assert.ok(s.notes?.includes('Item power: 2538879'));
  const report = verifyBuild(b);
  assert.equal(report.excluded, 0);
  assert.equal(report.passed, 18);
  const result = compile(applyStage(b, 'starter', 'hide'));
  assert.deepEqual(result.errors, []);
  const rules = decode(validatedCode(result.filter)).rules;
  assert.ok(rules.every((r) => r.visibility !== 3));
  assert.equal(previewDrop(rules, targetSample(s)).appearance, 'Highlighted');
});
void test('Barbarian Martial ranks resolve to the skill-tag charm, retaining the old alias', () => {
  for (const name of ['ranks-to-martial-skills', 'ranks-to-dual-wield-skills'])
    assert.equal(findAffix(name, 'Charm 2', 'Barbarian', 64)?.id, 2619776);
  assert.equal(nativeAffix('2619776')?.attributes[0][1], 116596264);
  assert.equal(
    findAffix('ranks-to-martial-skills', 'Charm 2', 'Druid', 64),
    undefined,
  );
});
void test('Maxroll quest seal preserves fixed bonuses separately from planner rolls', () => {
  const rolls = [2546431, 2605350, 2609197];
  const data = {
    profiles: [{ class: 6, items: { 20: 1 } }],
    items: {
      1: {
        id: 'Talisman_Seal_QST_Skovos_Atanos_Mephisto',
        explicits: rolls.map((nid) => ({ nid })),
        aspects: [{ nid: 2620512 }, { nid: 2620503 }],
      },
    },
  };
  const b = importWithVariants(
    { data },
    'https://maxroll.gg/d4/planner/test',
  ).build;
  const seal = b.equipment.find((s) => s.slot === 'Seal')!;
  assert.deepEqual(seal.notes, [
    'Fixed seal bonus: Movement Speed',
    'Fixed seal bonus: Bonus Experience',
  ]);
  const result = compile(applyStage(b, 'starter'));
  assert.deepEqual(result.errors, []);
  const rules = decode(validatedCode(result.filter)).rules;
  const targets = rules.flatMap((rule) =>
    rule.conditions.filter((c) => c.type === 6).flatMap((c) => c.ids),
  );
  assert.deepEqual(new Set(targets), new Set(rolls));
});

void test('D4Builds distinguishes same-name aspects by the equipped Codex icon', () => {
  const read = (icon: string) =>
    d4builds.parse(
      '<div class="builder__gear__item"><button class="builder__gear__icon"><img src="/Codex/1/' +
        icon +
        '.png"></button><div><div class="builder__gear__name">Aspect of Apogeic Furor</div>' +
        '<div class="builder__gear__slot">Ring 2</div></div></div>' +
        '<div class="builder__stats__group"><span class="builder__stats__slot">Ring 2</span></div>',
      'https://d4builds.gg/builds/test/',
    ).rows[0].aspectId;
  assert.equal(read('resource'), 2616416);
  assert.equal(read('offensive'), 2164685);
  assert.equal(read('unknown'), undefined);
});

void test('Necromancer set labels agree with the charm families', async () => {
  const { talismanSets } = await import('../data/index');
  assert.equal(
    talismanSets.find((s) => s.aliases.includes('Mlor of the Waking Touch'))
      ?.name,
    "Rathma's Waking Touch",
  );
  assert.equal(
    talismanSets.find((s) => s.aliases.includes('Mlor of Desecration'))?.name,
    "Radament's Desecration",
  );
});

void test('D4Builds keeps tooltip rolls separate from the seal power and catches stale charms', () => {
  const html = `<div class="stat__dropdown necromancer"></div>
 <div class="builder__stats__group"><span class="builder__stats__slot">Helm</span></div>
 <div class="builder__seal active"><div class="seal__tooltip__name">Seal of the Diamond Mind</div>
 <div class="seal__tooltip__value"><b class="seal__tooltip__value__bold">Rathma's Waking Touch:</b><span class="seal__tooltip__value__text">Minion Damage</span></div>
 <div class="seal__tooltip__value seal__tooltip__value--mythic">Set bonus</div></div>
 <div class="builder__charm active"><img alt="Mlor of the Waking Touch">
 <div class="charm__tooltip"><span class="charm__tooltip__name">Mlor of the Waking Touch</span><span class="charm__tooltip__value">Fire Resistance</span></div></div>`;
  const read = (text: string) =>
    d4builds.parse(text, 'https://d4builds.gg/builds/test/');
  const { rows } = read(html);
  assert.deepEqual(
    rows.map((r) => r.stats.map((s) => s.name)),
    [
      ['Talisman_SealAffix_Set_Necromancer_01_MinionDamage'],
      ['Fire Resistance'],
    ],
  );
  assert.throws(
    () => read(html.replace('>Mlor of the Waking Touch<', '>Another charm<')),
    /Charm details changed/,
  );
});

void test('Berserker’s Crucible targets Elite Damage on the seal, never the generic set bonus', async () => {
  const html = `<div class="stat__dropdown barbarian"></div><div class="builder__stats__group"></div>
 <div class="builder__seal active"><div class="seal__tooltip__name">Seal of the Diamond Mind</div>
 <div class="seal__tooltip__value"><b class="seal__tooltip__value__bold">Berserker's Crucible:</b><span class="seal__tooltip__value__text">Elite Damage</span></div></div>`;
  const { build } = importWithVariants(
    html,
    'https://d4builds.gg/builds/test/',
  );
  const seal = build.equipment.find((s) => s.slot === 'Seal')!;
  assert.deepEqual(seal.unresolved, []);
  assert.deepEqual(
    seal.affixes.map((x) => x.id),
    [2568397],
  );
  const { nativeAffix } = await import('../data/native-affix-lookup');
  assert.deepEqual(nativeAffix('2568397')?.attributes, [
    ['Multiplicative_Damage_Percent_Bonus_Vs_Elites', -1],
  ]);
});

void test('gear names and aliases preserve active skill identity and slot scope', () => {
  for (const [name, cls, slot, id] of [
    ['Martial Skills', 'Barbarian', 'Amulet', 2624389],
    ['ranks-to-dual-wield-skills', 'Barbarian', 'Amulet', 2624389],
    ['Combat Skills', 'Barbarian', 'Amulet', 2624387],
    ['Judicator Skills', 'Paladin', 'Amulet', 2420787],
    ['Concussive Stomp', 'Spiritborn', 'Chest Armor', 2019418],
    ['Justice Skills', 'Paladin', 'Boots', 2497228],
    ['Life on Kill', 'Warlock', 'Ring 1', 2623771],
    ['Life on Kill', 'Barbarian', 'Ring 2', 2480780],
    ['Lucky Hit Chance', 'Druid', 'Ring 2', 1829675],
    ['Lucky Hit Chance', 'Druid', 'Gloves', 1829596],
  ] as const)
    assert.equal(findAffix(name, slot, cls)?.id, id, name);
  assert.equal(findAffix('Judicator Skills', 'Ring 2', 'Paladin'), undefined);
  assert.equal(findAffix('1829590', 'Ring 1', 'Paladin'), undefined);
  assert.equal(
    nativeAffix('Affix_X2_Runeword_DamageReduction_20Percent')?.id,
    2661973,
  );
  assert.equal(nativeAffix('2041556')?.secondary, 'Legacy');
});

void test('InfinityBuilds helper can read every accepted host and localized path', () => {
  const { content_scripts } = JSON.parse(
    readFileSync('companion/manifest.json', 'utf8'),
  );
  const routes = content_scripts.find((entry: { js: string[] }) =>
    entry.js.includes('guide.js'),
  ).matches;
  for (const host of ['infinitybuilds.gg', 'www.infinitybuilds.gg'])
    for (const prefix of ['/builds/', '/en/builds/']) {
      const base = 'https://' + host + prefix;
      assert.equal(
        browserBuildKey(base + 'abc?v=test'),
        'infinitybuilds.gg/builds/abc?v=test',
      );
      assert.ok(routes.includes(base + '*'));
    }
});
import './guide-identity.test';

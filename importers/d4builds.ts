import { itemTypes, norm, talismanSets } from '../data/index';
import { type Adapter, findUnique, type ImportedRow } from './shared';
import { aspects, legacyAspects } from '../data/aspect-catalog';

// A Codex icon can distinguish two native aspects with the same display name.
function aspectFromIcon(item: Element | undefined) {
  if (!item || /--(unique|mythic)/.test(item.className)) return;
  const src = item
    .closest('.builder__gear__item')
    ?.querySelector('.builder__gear__icon img')
    ?.getAttribute('src');
  const category =
    item.getAttribute('data-codex-category') ||
    src?.match(/\/Codex\/\d+\/([a-z]+)\.png(?:[?#]|$)/i)?.[1];
  if (!category) return;
  const name = item.textContent?.trim();
  const matches = [...aspects,...legacyAspects].filter((a) => a.name === name);
  if (matches.length < 2) return;
  const candidates = matches.filter((a) => norm(a.category) === norm(category));
  if (candidates.length === 1) return candidates[0].id;
}

// Planner tooltips pair a seal roll with its set. Keep both parts when the
// displayed combination has no native equivalent, so it can be reviewed.
function sealRoll(label: string, cls?: string) {
  const aliases: Record<string, string> = {
    // The Necromancer_01 seal condition requires Waking Touch set 2297198.
    "Rathma's Waking Touch: Minion Damage": 'Necromancer_01_MinionDamage',
    "Rathma's Waking Touch: Ranks to Skeleton Mage":
      'Necromancer_01_SkeletonMageRanks',
    "Cathan's Righteous Will: Maximum Resolve Stacks":
      'Paladin_01_MaximumResolve',
    // 2568397 retains its old internal name. Its native effect is now damage vs elites.
    "Berserker's Crucible: Elite Damage": 'Barbarian_02_BerserkDamage',
    "Bloodletter's Flow: Vulnerable Damage": 'Barbarian_04_VulnerableDamage',
    "Tal Rasha's Threefold Way: Maximum Mana": 'Sorcerer_04_MaximumMana',
    'Legacy of the Sightless: Maximum Energy': 'Rogue_05_MaximumEnergy',
    'Legacy of the Sightless: Ranks to Ultimate Skills':
      'Rogue_05_UltimateSkillRanks',
    'Way of the Blurring Blade: Cutthroat Skill Damage':
      'Rogue_02_CutthroatSkillDamage',
    ...(cls === 'sorcerer'
      ? {
          'Shock Skill Damage': 'Sorcerer_03_ShockSkillDamage',
          'Lightning Damage': 'Sorcerer_03_LightningDamage',
        }
      : {}),
  };
  return Object.hasOwn(aliases, label)
    ? 'Talisman_SealAffix_Set_' + aliases[label]
    : label;
}

export const d4builds: Adapter = {
  parse(html, url) {
    if (typeof html !== 'string')
      throw Error('Choose the saved D4Builds planner HTML.');
    const doc = new DOMParser().parseFromString(html, 'text/html');
    const className = doc
      .querySelector('.stat__dropdown')
      ?.className.split(/\s+/)
      .find((x) =>
        [
          'barbarian',
          'druid',
          'necromancer',
          'rogue',
          'sorcerer',
          'spiritborn',
          'paladin',
          'warlock',
        ].includes(x),
      );
    const groups = [...doc.querySelectorAll('.builder__stats__group')];
    if (!groups.length)
      throw Error(
        'D4Builds requires its loaded planner. Import a saved rendered HTML page; a blank page is not a successful import.',
      );
    const items = [...doc.querySelectorAll('.builder__gear__name')];
    const slotKey = (name: string) =>
      name
        .toLowerCase()
        .replace(/[^a-z0-9]/g, '')
        .replace(/^(2h|twohanded)weapon$/, 'weapon');
    const gear = new Map<string, Element>();
    for (const item of items) {
      const slot = item.parentElement
        ?.querySelector('.builder__gear__slot')
        ?.textContent?.trim();
      if (!slot) continue;
      const key = slotKey(slot);
      if (gear.has(key))
        throw Error(
          'D4Builds contains multiple equipment setups for the same slot. Save one selected variant.',
        );
      gear.set(key, item);
    }
    const charms: ImportedRow[] = [];
    const missing: string[] = [];
    const seal = doc.querySelector('.builder__seal.active');
    const sealName = seal
      ?.querySelector('.seal__tooltip__name')
      ?.textContent?.trim();
    if (seal && sealName) {
      const unique = findUnique(sealName, true);
      const stats = [
        ...seal.querySelectorAll(
          '.seal__tooltip__value:not(.seal__tooltip__value--mythic)',
        ),
      ].map((li) => {
        const set = li
          .querySelector('.seal__tooltip__value__bold')
          ?.textContent?.trim();
        const value =
          li
            .querySelector('.seal__tooltip__value__text')
            ?.textContent?.trim() || '';
        return {
          greater: false,
          name: sealRoll(set ? set + ' ' + value : value, className),
        };
      });
      if (unique || stats.length)
        charms.push({
          slot: 'Seal',
          itemName: sealName,
          unique: sealName !== 'Seal' ? sealName : undefined,
          mythic: !!unique?.mythic,
          notes:
            stats.filter((s) => s.name === '+1 Charm Slot').length > 1
              ? ['+1 Charm Slot ×2 requested. The filter checks for one.']
              : [],
          stats,
        });
    }
    let missingTips = false;
    const charmType = itemTypes.find((t) => t.name === 'Charm')!.id;
    for (const [index, el] of [
      ...doc.querySelectorAll('.builder__charm.active'),
    ].entries()) {
      const name = el.querySelector('img')?.getAttribute('alt')?.trim();
      if (!name) {
        missing.push('Charm ' + (index + 1));
        continue;
      }
      const unique = findUnique(name, true)?.typeId === charmType;
      const set = talismanSets.some(
        (t) =>
          t.aliases.some((v) => norm(v) === norm(name)) ||
          norm(t.name) === norm(name),
      );
      if (!unique && !set) {
        missing.push(name);
        continue;
      }
      const tip = el.querySelector('.charm__tooltip');
      if (!tip) missingTips = true;
      if (
        tip &&
        tip.querySelector('.charm__tooltip__name')?.textContent?.trim() !== name
      )
        throw Error(
          'Charm details changed. Import the selected variant again.',
        );
      const stats = [
        ...(tip?.querySelectorAll('.charm__tooltip__value') || []),
      ].map((li) => ({
        greater: false,
        name:
          li.textContent
            ?.trim()
            .replace(/^Imbuement Skills$/, 'Imbuements Skills') ||
          'Unknown charm affix',
      }));
      charms.push({
        slot: 'Charm ' + (index + 1),
        itemName: name,
        unique: unique ? name : undefined,
        stats,
      });
    }
    return {
      name:
        (doc.querySelector('.builder__header__name') as HTMLInputElement)
          ?.value ||
        doc.title.replace(/ Build Guide - Diablo 4 .*D4 Builds$/i, ''),
      className,
      variant:
        doc
          .querySelector('input[id^="renameVariant"]')
          ?.getAttribute('value') ||
        'Variant ' + (new URL(url).searchParams.get('var') || '0'),
      rows: [
        ...groups.flatMap((g) => {
          const slot =
            g.querySelector('.builder__stats__slot')?.textContent?.trim() ||
            'Unknown slot';
          const item =
            gear.get(slotKey(slot)) ||
            (groups.length === 1 && items.length === 1 ? items[0] : undefined);
          const stats = [...g.querySelectorAll('.builder__stat')].filter((s) =>
            s.querySelector('.stat__dropdown.filled'),
          );
          const base = /weapon|off.?hand/i.test(slot)
            ? stats[0]
                ?.querySelector('.dropdown__button span')
                ?.textContent?.trim()
            : undefined;
          const baseName = base
            ?.split(':')[0]
            .replace(/^1h /i, '')
            .replace(/^2h /i, 'Two-Handed ');
          const weapon = itemTypes.find(
            (t) => t.category === 'Weapons' && t.name === baseName,
          );
          if (weapon) stats.shift();
          if (!item && !weapon && !stats.length) return [];
          if (!item && items.length > 1 && !gear.size)
            throw Error(
              'D4Builds gear has no slot labels. Save the fully loaded planner before importing.',
            );
          return [
            {
              slot,
              type: weapon?.id,
              aspectId: aspectFromIcon(item),
              unique: /--(unique|mythic)/.test(item?.className || '')
                ? item?.textContent?.trim()
                : undefined,
              itemName: item?.textContent?.trim(),
              mythic: /--mythic/.test(item?.className || ''),
              notes: [
                ...(weapon && base?.includes(':')
                  ? ['Inherent stat: ' + base]
                  : []),
                ...(item && !/--(unique|mythic)/.test(item.className)
                  ? ['Aspect: ' + item.textContent?.trim()]
                  : []),
              ],
              stats: stats.map((s) => ({
                name:
                  s
                    .querySelector('.dropdown__button span')
                    ?.textContent?.trim()
                    .replace(/^\+?\d+(?:\.\d+)?%?\s+(?=[A-Za-z])/, '')
                    .replace(
                      /^Attacks Reduce Evade's Cooldown$/,
                      'Attacks Reduce Evade Cooldown',
                    )
                    .replace(/^Vigor per Second$/, 'Vigor Regeneration')
                    .replace(/^Thorns \(x4\)$/, 'Thorns')
                    .replace(
                      /^Ranks to Shadow Imbue$/,
                      'Ranks to Shadow Imbuement',
                    ) || 'Unknown affix',
                greater: !!s.querySelector('.greater__affix__button--filled'),
                kind: /transi?fig/i.test(
                  [...s.querySelectorAll('img')]
                    .map((img) => img.getAttribute('alt') || '')
                    .join(' '),
                )
                  ? 'Transfiguration'
                  : /temper/i.test(
                        [...s.querySelectorAll('img')]
                          .map((img) => img.className)
                          .join(' '),
                      )
                    ? 'Tempering'
                    : /implicit/i.test(
                          [...s.querySelectorAll('img')]
                            .map((img) => img.className)
                            .join(' '),
                        )
                      ? 'Inherent stat'
                      : /masterwork/i.test(
                            [...s.querySelectorAll('img')]
                              .map((img) => img.className)
                              .join(' '),
                          )
                        ? 'Masterworking'
                        : undefined,
              })),
            },
          ];
        }),
        ...charms,
      ],
      warnings: [
        ...(seal && !sealName ? ['Seal stats unavailable. Set manually.'] : []),
        ...(missingTips ? ['Charms matched by identity only.'] : []),
        ...(missing.length ? ['Check charms: ' + missing.join(', ')] : []),
      ],
    };
  },
};

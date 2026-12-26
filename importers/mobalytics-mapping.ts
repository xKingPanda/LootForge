import { mobaEquivalents } from '../data/moba-season';

type Scope = 'seal' | 'charm' | 'gear';

// The native SkillTags string table labels Skill_Fire, Spirit_Forest and
// Spirit_Plains as Pyromancy, Gorilla and Jaguar. Gear and charm SNOs differ.
const rankIds = new Map([
  [
    'druid:ranks-to-nature-magic-storm-skills',
    { gear: 2624399, charm: 2619784 },
  ],
  ['sorcerer:ranks-to-fire-skills', { gear: 2624427, charm: 2619816 }],
  [
    'spiritborn:ranks-to-spirit-forest-skills',
    { gear: 2624435, charm: 2619824 },
  ],
  [
    'spiritborn:ranks-to-spirit-plains-skills',
    { gear: 2624437, charm: 2619826 },
  ],
]);

const sealIds = new Map([
  ['sorcerer:pyromancy-damage', 2590208],
  // Both class records use Multiplicative_Damage_Type_Percent_Bonus with parameter 1.
  [
    'sorcerer:fire-damage-multiplier-talisman-sealaffix-set-warlock-02-firedamage',
    2590218,
  ],
  [
    'warlock:fire-damage-multiplier-talisman-sealaffix-set-warlock-02-firedamage',
    2608635,
  ],
  ['spiritborn:gorilla-damage', 2560987],
  ['spiritborn:jaguar-damage', 2561098],
  ['druid:nature-magic-damage', 2581760],
  ['druid:storm-damage', 2581754],
  ['druid:enemies-are-petrified-for-seconds', 2581776],
  // The form-dependent counterpart reads "Damage while in Werewolf".
  ['druid:werewolf-damage', 2581748],
]);

const annihilusIds = new Map([
  ['all-stats', 2684206],
  ['resistance-to-all-elements', 2684209],
  ['ranks-to-all-skills', 2684371],
]);

export function mobalyticsStat(
  slug: string,
  scope: Scope,
  cls: string | undefined,
  item: string | undefined,
) {
  const key = cls?.toLowerCase() + ':' + slug;
  const id =
    scope === 'seal'
      ? item === 'annihilus'
        ? annihilusIds.get(slug)
        : sealIds.get(key)
      : rankIds.get(key)?.[scope];
  if (!id) return { name: slug };
  return mobaEquivalents[id]
    ? { name: String(id), equivalent: true }
    : { name: String(id) };
}

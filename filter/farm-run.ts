import type { FarmGroup, FarmRoute } from './farm-routes';

export const supplies = {
  lair: 'Lair Key',
  greater: 'Greater Lair Key',
  sigil: 'Escalation Sigil',
  compass: 'Compass',
  coins: 'Wirt’s Lucky Coin',
  crux: 'Crux of the False Prophet',
  stones: '3 Artificer’s Stones',
  vessel: 'Vessel of Hatred',
  lord: 'Lord of Hatred',
};

export type Supply = keyof typeof supplies;
export type FarmAccess = { difficulty?: number; keys?: Supply[] };
type Gate = { tier: 1 | 10; key: Supply; expansion?: Supply };

const lair: Gate = { tier: 1, key: 'lair' };
const greater: Gate = { tier: 1, key: 'greater' };
const gates: Record<string, Gate | undefined> = {
  varshan: lair,
  grigoire: lair,
  'beast-in-ice': lair,
  'lord-zir': lair,
  urivar: { ...lair, expansion: 'vessel' },
  duriel: greater,
  andariel: greater,
  'harbinger-of-hatred': { ...greater, expansion: 'vessel' },
  butcher: greater,
  astaroth: { tier: 1, key: 'sigil' },
  bartuc: { tier: 1, key: 'compass' },
  council: { tier: 10, key: 'coins' },
  mephisto: { tier: 10, key: 'crux', expansion: 'lord' },
  talisman: { tier: 1, key: 'stones', expansion: 'lord' },
};

export function gateFor(route: FarmRoute) {
  return route.kind === 'boss' || route.kind === 'activity'
    ? gates[route.id]
    : undefined;
}

export function selectRun(
  groups: FarmGroup[],
  { difficulty, keys }: FarmAccess,
) {
  if (!difficulty || !keys) return;
  let pick: FarmGroup | undefined;
  let fallback: FarmGroup | undefined;
  let shared = 0;
  let total = 0;
  for (const group of groups) {
    const gate = gateFor(group.route);
    if (
      !gate ||
      difficulty < gate.tier ||
      !keys.includes(gate.key) ||
      (gate.expansion && !keys.includes(gate.expansion))
    )
      continue;
    const missing = group.targets.filter(
      (t) => t.state === 'wanted' && !t.obtained,
    );
    if (group.route.kind === 'activity') {
      if (missing.length) fallback = group;
      continue;
    }
    const linked = missing.filter((t) => t.alsoNeededNext).length;
    if (linked > shared || (linked === shared && missing.length > total)) {
      pick = group;
      shared = linked;
      total = missing.length;
    }
  }
  return pick ?? fallback;
}

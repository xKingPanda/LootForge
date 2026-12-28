import { uniques } from '../data/index';
import tables from '../data/farm-sources.json';
import seals from '../data/mythic-seals.json';
import charms from '../data/unique-charms.json';
import legacy from '../data/current-uniques.json';
import seasonal from '../data/seasonal-uniques.json';
import type { Build } from '../types/index';
import { seasonTargets, type SeasonTarget } from './season-targets';

export type FarmRoute = {
  id: string;
  name: string;
  location?: string;
  cost?: string;
  url?: string;
  kind: 'boss' | 'shared' | 'activity' | 'gear' | 'unknown' | 'disabled';
};

export type FarmGroup = { route: FarmRoute; targets: SeasonTarget[] };

export const farmSeason = tables.season;
const talismans =
  'https://www.duskforge.gg/d4/guides/farming/charm-seal-farming';
const guides = 'https://d4guides.gg/en/guides/endgame/';
const disabled: FarmRoute = {
  id: 'disabled',
  name: 'Disabled in Season 16',
  kind: 'disabled',
  url: 'https://us.forums.blizzard.com/en/d4/t/hotfix-1-december-16-2026-331/274527',
};
const random: FarmRoute = {
  id: 'legacy',
  name: 'Random drops',
  kind: 'shared',
  url: 'https://d4guides.gg/en/loot-table',
};
const seal: FarmRoute = {
  id: 'mephisto',
  name: 'Echo of Mephisto',
  location: 'The Birthplace',
  cost: '1 Crux of the False Prophet',
  kind: 'boss',
  url: 'https://infinitybuilds.gg/en/news/diablo-4-seal-of-the-diamond-mind-drop-rate-season-16-blizzard-response',
};
const torch: FarmRoute = {
  id: 'council',
  name: 'Prime Evil Council',
  location: 'Uber Tristram',
  cost: '1 Wirt’s Lucky Coin',
  kind: 'boss',
  url: guides + 'uber-tristram-in-season-16-how-to-farm-the-prime-evil-council',
};
const annihilus: FarmRoute = {
  id: 'uber-diablo',
  name: 'Echo of Uber Diablo',
  location: 'After a World Boss',
  kind: 'boss',
  url: 'https://d4guides.gg/en/news/diablo-4-annihilus-drops-from-uber-diablo-after-world-bosses',
};
const cube: FarmRoute = {
  id: 'cube',
  name: 'Horadric Cube',
  location: 'Unique Charm · Matching Ancestral Unique + 3 Unique Charms',
  kind: 'activity',
  cost: '1 Enhanced + 50 Raw Primordial Dust · 100 Infused Horadric Resin',
  url: 'https://d4guides.gg/en/guides/crafting-items/horadric-cube-recipes-in-season-16-every-cost-and-what-s-new',
};
const talisman: FarmRoute = {
  id: 'talisman',
  name: 'The Pit',
  location: 'Artificer’s Obelisk',
  cost: '3 Artificer’s Stones',
  kind: 'activity',
  url: talismans,
};
const ordinary: FarmRoute = { id: 'gear', name: 'Gear upgrades', kind: 'gear' };
const unverified: FarmRoute = {
  id: 'unverified',
  name: 'Source unverified',
  kind: 'unknown',
};

const byItem = new Map<number, FarmRoute>();
for (const { items, kind, ...info } of tables.sources) {
  const route: FarmRoute =
    kind === 'boss'
      ? { ...info, kind: 'boss' }
      : {
          ...info,
          kind: 'shared',
          location: kind === 'mythic' ? 'Iconic Mythics' : 'Shared pool',
        };
  for (const id of items) byItem.set(id, route);
}
for (const u of legacy) byItem.set(Number(u.snoId), random);
for (const item of seasonal)
  if (item.sourceKind === 'runeword') byItem.set(Number(item.snoId), disabled);
for (const item of seals) for (const id of item.ids) byItem.set(id, seal);
byItem.set(2684354, annihilus);
const charmIds = new Set(charms.flatMap((c) => c.ids));
const torchId = 2684195;

export function unavailableItem(id: number) {
  return byItem.get(id) === disabled;
}

export function routeFor(target: SeasonTarget): FarmRoute {
  const ids = target.ids;
  if (!ids.length)
    return /^(Charm( |$)|Seal$)/.test(target.slot) ? talisman : ordinary;
  if (
    ids.length > 1 &&
    !uniques.some((u) => ids.every((id) => u.ids.includes(id)))
  )
    return unverified;
  if (ids.every((id) => charmIds.has(id))) {
    if (ids.every((id) => id === torchId)) return torch;
    if (ids.includes(torchId)) return unverified;
    return target.rarity === 32 ? talisman : cube;
  }
  const route = ids.map((id) => byItem.get(id)).find(Boolean);
  if (!route) return unverified;
  return ids.every((id) => !byItem.has(id) || byItem.get(id) === route)
    ? route
    : unverified;
}

function groupBySource(targets: SeasonTarget[]) {
  const groups = new Map<string, FarmGroup>();
  for (const target of targets) {
    const route = routeFor(target);
    const group = groups.get(route.id) ?? { route, targets: [] };
    group.targets.push(target);
    groups.set(route.id, group);
  }
  const priority = (t: SeasonTarget) =>
    t.state === 'wanted' ? (t.alsoNeededNext ? 0 : 1) : 2;
  const pending = (g: FarmGroup) =>
    g.targets.filter((t) => t.state === 'wanted').length;
  const tier = (g: FarmGroup) => {
    if (g.route.kind === 'disabled') return 5;
    if (g.route.kind === 'unknown') return 4;
    if (g.route.kind === 'gear' || !g.targets.some((t) => t.ids.length))
      return 3;
    if (!pending(g)) return 2;
    return g.route.kind === 'boss' ? 0 : 1;
  };
  const all = [...groups.values()];
  for (const g of all) g.targets.sort((a, b) => priority(a) - priority(b));
  return all.sort(
    (a, b) =>
      tier(a) - tier(b) ||
      pending(b) - pending(a) ||
      priority(a.targets[0]) - priority(b.targets[0]) ||
      b.targets.length - a.targets.length,
  );
}

export function farmPlan(build: Build) {
  const { targets, next, skipped, linkedId, skippedNext } =
    seasonTargets(build);
  const active = targets.filter((t) => t.state !== 'paused');
  const linked = targets
    .filter((t) => t.alsoNeededNext)
    .map((t) => ({
      ...t,
      rarity: t.nextRarity,
      obtained: false,
      obtainedRarity: 0,
      state: 'wanted' as const,
      canUpdate: false,
    }));
  return {
    now: groupBySource(active),
    next: groupBySource([...linked, ...next]),
    linkedId,
    skippedNext,
    paused: targets.filter((t) => t.state === 'paused'),
    skipped,
  };
}

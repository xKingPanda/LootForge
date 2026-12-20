import { affixWording } from '@/data/affix-wording';
export function relevantMatches<T extends { rank: number }>(rows: T[]): T[] {
  const direct = rows.some((row) => row.rank >= 80);
  return rows.filter((row) => (direct ? row.rank >= 80 : row.rank > 0));
}
export const nicknames: Record<string, string[]> = {
  'Harlequin Crest': ['shako', 'harley'],
  'The Grandfather': ['gf', 'grandfather'],
  'Ring of Starless Skies': ['ross', 'starless'],
  'Tyrael’s Might': ['tyrael', 'tm'],
  Doombringer: ['doom', 'db'],
};
const abbreviations: Record<string, string> = {
  cdr: 'cooldown reduction',
  ms: 'movement speed',
  ias: 'attack speed',
  chc: 'critical strike chance',
  chd: 'critical strike damage',
  maxlife: 'maximum life',
  allres: 'resistance to all elements',
};
export function score(query: string, name: string, aliases: string[] = []) {
  const entered = affixWording(query).toLowerCase().trim();
  const q = abbreviations[entered] || entered;
  const text = [name, ...aliases, ...(nicknames[name] || [])]
    .join(' ')
    .toLowerCase();
  if (!q) return 1;
  if (text === q) return 100;
  if (text.includes(q)) return 80;
  let at = 0;
  for (const c of text) if (c === q[at]) at++;
  return at === q.length ? 20 : 0;
}
export const affixCategory = (name: string) =>
  /cooldown|resource|essence|mana|spirit|energy|fury|speed/i.test(name)
    ? 'Utility'
    : /rank|skill/i.test(name)
      ? 'Skills'
      : /life|armor|resist|reduction|dodge|barrier|healing/i.test(name)
        ? 'Defense'
        : /resource|essence|mana|spirit|energy|fury|cooldown|speed/i.test(name)
          ? 'Utility'
          : 'Offense';

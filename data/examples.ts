export const examples = [
  {
    id: 'maxroll-blazing-scream-warlock-guide',
    name: 'Blazing Scream',
    provider: 'Maxroll',
    variants: 5,
    hero: 'Warlock',
  },
  {
    id: 'maxroll-blood-wave-necromancer-guide',
    name: 'Blood Wave',
    provider: 'Maxroll',
    variants: 4,
    hero: 'Necromancer',
  },
  {
    id: 'maxroll-shield-of-retribution-paladin-guide',
    name: 'Shield of Retribution',
    provider: 'Maxroll',
    variants: 4,
    hero: 'Paladin',
  },
  {
    id: 'maxroll-trampleslide-druid-guide',
    name: 'Landslide',
    provider: 'Maxroll',
    variants: 4,
    hero: 'Druid',
  },
  {
    id: 'mobalytics-blazing-scream-warlock-endgame-build',
    name: 'Blazing Scream',
    provider: 'Mobalytics',
    variants: 4,
    hero: 'Warlock',
  },
  {
    id: 'mobalytics-sorcerer-firewall-endgame-tower-build-guide',
    name: 'Firewall',
    provider: 'Mobalytics',
    variants: 2,
    hero: 'Sorcerer',
  },
  {
    id: 'mobalytics-spiritborn-storm-stinger-endgame',
    name: 'Storm Stinger',
    provider: 'Mobalytics',
    variants: 4,
    hero: 'Spiritborn',
  },
  {
    id: 'mobalytics-tornado-druid-endgame-build-guide',
    name: 'Werenado',
    provider: 'Mobalytics',
    variants: 3,
    hero: 'Druid',
  },
  {
    id: 'mobalytics-zealspin-paladin-aoelena',
    name: 'Zealspin',
    provider: 'Mobalytics',
    variants: 3,
    hero: 'Paladin',
  },
] as const;

export function archivedGuide(link: string) {
  if (!URL.canParse(link)) return;
  const url = new URL(link);
  if (url.protocol !== 'https:' || url.username || url.password || url.port)
    return;
  const host = url.hostname.replace(/^www[.]/, '');
  return examples.find((e) => {
    const provider = e.provider.toLowerCase();
    const prefix =
      provider === 'maxroll' ? '/d4/build-guides/' : '/diablo-4/builds/';
    return (
      host === provider + '.gg' &&
      url.pathname.replace(/[/]$/, '') ===
        prefix + e.id.slice(provider.length + 1)
    );
  });
}

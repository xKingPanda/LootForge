import { icyVeins } from './icy-veins';
import { provider, normalize } from './shared';
import { mobalytics } from './mobalytics';
import { d4builds } from './d4builds';
import { infinitybuilds } from './infinitybuilds';
import { maxroll } from './maxroll';
const adapters = {
  mobalytics,
  d4builds,
  infinitybuilds,
  maxroll,
  'icy-veins': icyVeins,
};
export function parseImport(payload: unknown, url = '', variant?: string) {
  let inferredRoot = false;
  if (!url && typeof payload === 'string') {
    const links = [...payload.matchAll(/<(?:link|meta)\b[^>]*>/gi)].filter(
      (m) => /canonical|og:url/i.test(m[0]),
    );
    for (const m of links) {
      const link = /(?:href|content)=["'](https:\/\/[^"']+)["']/i.exec(
        m[0],
      )?.[1];
      if (link)
        try {
          provider(link);
          url = link.replace(/&amp;/g, '&');
          break;
        } catch {}
    }
    if (!url) {
      inferredRoot = true;
      if (/__PRELOADED_STATE__/.test(payload) && /genericBuilder/.test(payload))
        url = 'https://mobalytics.gg/';
      else if (/builder__stats__group/.test(payload))
        url = 'https://d4builds.gg/';
      else if (/maxroll\.gg|"profiles"\s*:/.test(payload))
        url = 'https://maxroll.gg/';
      else if (/icy-veins\.com/.test(payload))
        url = 'https://www.icy-veins.com/';
    }
    if (!url)
      throw Error(
        'Could not identify this saved build page. Save the loaded page from a supported build site.',
      );
  }
  const source = provider(url) as keyof typeof adapters;
  if (!adapters[source])
    throw Error('This provider does not expose a supported import format.');
  const parsed = adapters[source].parse(payload, url, variant);
  const build = normalize(parsed, url);
  if (inferredRoot) build.source = undefined;
  return { build, parsed, provider: source, sourceUrl: url };
}

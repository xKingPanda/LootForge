import { browserBuildKey } from './guide-link';
import { provider } from './provider';

const oneLink = 'Paste one public HTTPS build link at a time.';

function mobalyticsSelection(url: URL) {
  const direct = url.searchParams.getAll('activeVariantId');
  if (direct.length > 1) return false;
  const ids = new Set(direct);
  for (const [key, value] of url.searchParams) {
    if (!key.startsWith('ws-')) continue;
    const fields = value.split(',');
    fields.forEach((field, i) => {
      if (field === 'activeVariantId') ids.add(fields[i + 1] ?? '');
    });
  }
  return (
    ids.size <= 1 &&
    [...ids].every((id) => /^[a-zA-Z0-9_-]{1,128}$/.test(id)) &&
    (!url.hash.includes('-equipment-') ||
      /^#[a-zA-Z0-9_-]{1,128}-equipment-\d+$/.test(url.hash))
  );
}

export function parseBuildLink(
  text: string,
): { url: string } | { error: string } {
  const match = /(?:^|[\s(<[{"'“‘\x60*])(https:\/\/[^\s<>"'”’\x60]+)/i.exec(
    text,
  );
  if (!match || text.split('://').length !== 2) return { error: oneLink };
  const rest =
    text.slice(0, match.index) +
    ' ' +
    text.slice(match.index + match[0].length);
  if (/(?:^|[\s(<[{"'])(?:\/\/|www\.|(?:[a-z0-9-]+\.)+[a-z]{2,}\/)/i.test(rest))
    return { error: oneLink };
  const raw = match[1].replace(/[.,;:!?)\]}*…。！）]+$/u, '');
  if (raw.length > 2000) return { error: 'Paste a shorter public build link.' };
  if (!/^https:\/\/[a-z0-9.-]+(?::443)?\//i.test(raw) || raw.includes('\\'))
    return {
      error:
        'Use a public HTTPS link without account details or a custom port.',
    };
  if (
    /\/(?:\.|%2e){1,2}(?:\/|$)/i.test(raw.split(/[?#]/, 1)[0]) ||
    /%(?![a-f0-9]{2})/i.test(raw)
  )
    return { error: oneLink };
  try {
    const site = provider(raw);
    const u = new URL(raw);
    if (u.search.startsWith('??') || u.href.length > 2000)
      return { error: oneLink };
    if (site === 'maxroll') {
      if (/^\/d4\/planner\/[a-zA-Z0-9]+\/?$/.test(u.pathname)) {
        if (u.hash && !/^#[1-9]\d*$/.test(u.hash))
          return { error: 'Use a Maxroll planner profile number such as #2.' };
      } else if (!/^\/d4\/build-guides\/[a-zA-Z0-9_-]+\/?$/.test(u.pathname))
        return {
          error: 'Paste a Maxroll Diablo IV build guide or planner link.',
        };
    } else if (!browserBuildKey(raw)) {
      const errors: Record<string, string> = {
        d4builds:
          'Paste a D4Builds /builds/ link with at most one numeric var value.',
        infinitybuilds:
          'Use an InfinityBuilds /builds/ or /en/builds/ link with one setup at most.',
        'icy-veins':
          'Paste an Icy Veins Diablo IV link containing /d4/guides/.',
        mobalytics:
          'Paste a public Mobalytics link containing /diablo-4/builds/.',
      };
      return { error: errors[site] ?? oneLink };
    } else if (site === 'mobalytics' && !mobalyticsSelection(u))
      return {
        error: 'Choose one Mobalytics variant and copy its link again.',
      };

    u.search = u.search
      .slice(1)
      .split('&')
      .filter((field) => !/^(utm_[^=]*|gclid|fbclid)(=|$)/i.test(field))
      .join('&');
    return { url: u.href };
  } catch (error) {
    return { error: (error as Error).message };
  }
}

import { currentSeason, version } from '../data/index';
import type { Build } from '../types/index';
import { browserBuildKey } from './guide-link';
import { provider } from './provider';

function guide(link?: string) {
  if (!link || link.length > 2000) return;
  try {
    const site = provider(link);
    const u = new URL(link);
    u.hostname = u.hostname.replace(/^www\./, '');
    u.pathname = u.pathname.replace(/\/$/, '');
    const params = u.searchParams;
    const ids = new Set<string>();
    if (site === 'maxroll') {
      if (/^\/d4\/planner\/[a-zA-Z0-9]+$/.test(u.pathname)) {
        if (u.hash) {
          if (!/^#[1-9]\d*$/.test(u.hash)) return;
          ids.add(String(Number(u.hash.slice(1)) - 1));
          u.hash = '';
        }
      } else if (!/^\/d4\/build-guides\/[a-zA-Z0-9_-]+$/.test(u.pathname))
        return;
    } else if (!browserBuildKey(link)) return;
    if (site === 'd4builds' && !params.has('var')) params.set('var', '0');
    if (site === 'infinitybuilds') {
      u.pathname = u.pathname.replace(/^\/en\//, '/');
      if (params.has('v')) ids.add(params.get('v')!);
      params.delete('v');
    }
    for (const [key, value] of new URLSearchParams(params)) {
      if (/^(utm_.*|gclid|fbclid)$/i.test(key)) params.delete(key);
      if (/^season(id)?$/i.test(key) && 'Season ' + value !== currentSeason)
        return;
      if (site !== 'mobalytics') continue;
      if (key === 'activeVariantId') {
        ids.add(value);
        params.delete(key);
      } else if (key.startsWith('ws-')) {
        const fields = value.split(',');
        fields.forEach((field, i) => {
          if (field === 'activeVariantId') ids.add(fields[i + 1] ?? '');
        });
        params.delete(key);
      }
    }
    if (ids.size > 1 || ids.has('')) return;
    params.sort();
    const equipment =
      site === 'mobalytics' && /^#.+-equipment-\d+$/.test(u.hash);
    return { key: u.href, site, selection: [...ids][0], equipment };
  } catch {
    return;
  }
}

function matches(request: NonNullable<ReturnType<typeof guide>>, build: Build) {
  if (
    build.dataVersion !== version ||
    (build.season !== currentSeason && build.season !== 'Season unknown')
  )
    return false;
  const source = guide(build.source);
  if (!source || source.key !== request.key) return false;
  const variants = build.variants;
  if (request.equipment && variants && source.selection !== variants.activeId)
    return false;
  if (!request.selection) return true;
  if (!variants) return source.selection === request.selection;
  const selected = variants.entries.filter(
    ({ id }) =>
      id === request.selection ||
      (request.site === 'infinitybuilds' && id === 'v-' + request.selection),
  );
  return selected.length === 1 && selected[0].id === variants.activeId;
}

export function matchingBuilds(
  link: string,
  current: Build,
  saved: Build[],
): Build[] {
  const request = guide(link);
  if (!request) return [];
  const seen = new Set<string>();
  return [current, ...saved].filter((build) => {
    if (seen.has(build.id)) return false;
    seen.add(build.id);
    return matches(request, build);
  });
}

import type { Build, Equipment } from '@/types/index';
import { canonicalAspectId } from '@/data/aspect-catalog';
import { importWithVariants } from '@/importers/variants';
import { browserBuildKey } from '@/importers/guide-link';
import { companionReady, readGuide } from '@/importers/browser-guide';
import { provider } from '@/importers/shared';
import { parseBuildLink } from '@/importers/paste-link';
import { compile } from '@/filter/compiler';
import { validatedExport } from '@/filter/export-check';

export type Gear = {
  owned: boolean;
  tier: 'base' | 'ancestral' | 'myth';
  stats: number[];
  greater: number[];
};
export type Plan = {
  id: string;
  name: string;
  build: Build;
  gear: Record<string, Gear>;
};
export type Character = { id: string; name: string; plans: Plan[] };
export type Library = { characters: Character[] };
export const storageKey = 'loot-forge/equipment/v1';
export function target(e: Equipment) {
  return JSON.stringify([
    e.slot,
    e.specificIds.length
      ? [...e.specificIds].sort((a, b) => a - b)
      : e.aspectId
        ? canonicalAspectId(e.aspectId)
        : e.notes?.find((n) => n.startsWith('Aspect:')) || e.typeIds,
  ]);
}
export function blank(): Gear {
  return { owned: false, tier: 'base', stats: [], greater: [] };
}
export function toggleStat(g: Gear, id: number, star: boolean): Gear {
  const remove = (star ? g.greater : g.stats).includes(id);
  return {
    ...g,
    tier: star && !remove && g.tier === 'base' ? 'ancestral' : g.tier,
    stats:
      remove && !star
        ? g.stats.filter((x) => x !== id)
        : [...new Set([...g.stats, id])],
    greater: remove
      ? g.greater.filter((x) => x !== id)
      : star
        ? [...g.greater, id]
        : g.greater,
  };
}
export function exportPlan(plan: Plan) {
  const { filter, errors } = compile(plan.build);
  if (errors.length) throw Error(errors.join(' '));
  return validatedExport(plan.build, filter);
}
export async function loadPlan(input: string, signal: AbortSignal) {
  const link = parseBuildLink(input);
  if ('error' in link) throw Error(link.error);
  const { url } = link;
  const slug = browserBuildKey(url);
  let data: unknown, variant: string | undefined;
  if (slug && (companionReady() || location.hostname === '127.0.0.1')) {
    let payload;
    if (companionReady()) payload = await readGuide(url, slug, signal);
    else {
      const response = await fetch('/api/guide', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url, ticket: crypto.randomUUID() }),
        signal,
      });
      if (![503, 404].includes(response.status)) {
        const result = await response.json();
        if (!response.ok || result.payload?.guideSlug !== slug)
          throw Error(result.error || 'Guide did not match the link.');
        payload = result.payload;
      }
    }
    if (payload)
      data =
        provider(url) === 'mobalytics'
          ? payload
          : provider(url) === 'infinitybuilds'
            ? (payload as { gear: unknown }).gear
            : (payload as { html: string }).html;
  }
  if (data === undefined) {
    const r = await fetch('/api/import', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url }),
      signal: AbortSignal.any([signal, AbortSignal.timeout(25000)]),
    });
    const result = await r.json();
    if (!r.ok) throw Error(result.error || 'Import failed.');
    data = result.payload;
    variant = result.variant;
  }
  const { build } = importWithVariants(data, url, variant);
  return {
    id: crypto.randomUUID(),
    name: build.name,
    build,
    gear: {},
  } satisfies Plan;
}

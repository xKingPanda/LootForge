import type { Build } from '../types/index';
import { localProfile } from '../filter/shared-gear';
import { parseImport } from './index';
export function variantSnapshot(build: Build): Build {
  const { variants: _variants, ...snapshot } = build;
  return structuredClone(snapshot);
}
export function importWithVariants(
  payload: unknown,
  url = '',
  requested?: string,
) {
  const result = parseImport(payload, url, requested);
  const choices = result.parsed.variants || [];
  if (choices.length > 20)
    throw Error(
      'This source contains more than 20 variants. Save the specific planner variant instead.',
    );
  if (choices.length > 1) {
    const active = choices.find((v) =>
      result.parsed.activeVariantId
        ? v.id === result.parsed.activeVariantId
        : v.name === result.build.variant,
    );
    if (!active) throw Error('The source did not identify its active variant.');
    const entries = choices.map((v) => {
      try {
        return {
          id: v.id,
          name: v.name,
          build:
            v.id === active.id
              ? variantSnapshot(result.build)
              : variantSnapshot(
                  parseImport(payload, result.sourceUrl, v.id).build,
                ),
        };
      } catch (error) {
        return { id: v.id, name: v.name, error: (error as Error).message };
      }
    });
    result.build.variants = { activeId: active.id, entries };
  }
  return result;
}
export function switchVariant(build: Build, id: string): Build {
  const workspace = build.variants;
  if (!workspace || workspace.activeId === id) return build;
  const target = workspace.entries.find((v) => v.id === id);
  if (!target?.build)
    throw Error(target?.error || 'This variant is unavailable.');
  const entries = workspace.entries.map((v) =>
    v.id === workspace.activeId
      ? { ...v, build: variantSnapshot(localProfile(build)) }
      : v,
  );
  return {
    ...variantSnapshot(target.build),
    variants: { activeId: id, entries },
  };
}

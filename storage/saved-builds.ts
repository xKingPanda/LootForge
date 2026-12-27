import type { Build } from '../types/index';
import { parseConfig } from './index';

export type SavedBuild = { snapshot: Build; draft?: Build };

export function parseSavedBuild(value: unknown): SavedBuild {
  if (!value || typeof value !== 'object') throw Error('Invalid saved build.');
  const { draft, ...saved } = value as { draft?: unknown };
  const snapshot = parseConfig(JSON.stringify(saved));
  if (draft === undefined) return { snapshot };
  const current = parseConfig(JSON.stringify(draft));
  if (current.id !== snapshot.id)
    throw Error('Draft belongs to another build.');
  return { snapshot, draft: current };
}

export function serializeSavedBuilds(entries: SavedBuild[]) {
  return JSON.stringify(
    entries.map(({ snapshot, draft }) => ({ ...snapshot, draft })),
  );
}

export function copyBuild(build: Build): Build {
  const copy = structuredClone(build);
  copy.id = crypto.randomUUID();
  for (const entry of copy.variants?.entries ?? []) {
    if (entry.build)
      entry.build.id =
        entry.id === copy.variants?.activeId ? copy.id : crypto.randomUUID();
  }
  return copy;
}

import { supplies, type FarmAccess } from '../filter/farm-run';
import type { Build } from '../types/index';

export function farmKey(build: Build) {
  const profiles = build.variants?.entries;
  const family = profiles?.find((v) => v.build)?.build?.id;
  const id = profiles?.some(
    (v) => v.id === build.variants?.activeId && v.build?.id === build.id,
  )
    ? family
    : build.id;
  return 'sanctum.farm.v1.' + JSON.stringify([build.season, build.class, id]);
}

export function readAccess(key: string): FarmAccess {
  try {
    const { difficulty, keys } = JSON.parse(localStorage.getItem(key) ?? '{}');
    if (
      difficulty !== undefined &&
      (!Number.isInteger(difficulty) || difficulty < 0 || difficulty > 12)
    )
      return {};
    if (
      keys !== undefined &&
      (!Array.isArray(keys) ||
        !keys.every((k) => typeof k === 'string' && Object.hasOwn(supplies, k)))
    )
      return {};
    return { difficulty, keys };
  } catch {
    return {};
  }
}

export function carryFarmAccess(current: Build, next: Build) {
  if (current.season !== next.season || current.class !== next.class)
    return true;
  const access = readAccess(farmKey(current));
  if (access.difficulty === undefined && !access.keys) return true;
  try {
    localStorage.setItem(farmKey(next), JSON.stringify(access));
    return true;
  } catch {
    return false;
  }
}

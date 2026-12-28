import type { Build } from '@/types/index';

export function copyLabel(build: Build) {
  const profile = build.variants?.entries.find(
    (v) => v.id === build.variants?.activeId,
  )?.name;
  return profile ? 'Copy ' + profile + ' filter' : 'Copy filter';
}

export function guideTitle(build: Build) {
  const suffix = build.variants?.entries.find((v) =>
    build.name.endsWith(' ' + v.name),
  );
  return suffix
    ? build.name.slice(0, -suffix.name.length).trim() || build.name
    : build.name;
}

export function strictness(id: string | undefined, label: string) {
  return id === 'starter' ? 'Broad' : label;
}

import type { Build } from '@/types/index';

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

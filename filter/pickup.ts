import type { Build } from '../types/index';

export const pickupColors = {
  named: 0xffffd27a,
  strong: 0xff58bfff,
  possible: 0xff65b7b0,
  preferred: 0xffb5ffcf,
  dim: 0xff777777,
} as const;

export function classicColors(build: Build): Build {
  return {
    ...build,
    highlighting: { ...build.highlighting, style: 'classic' },
  };
}

export function isPickupMode(build: Build) {
  const h = build.highlighting;
  return (
    !!build.stage &&
    h?.style !== 'classic' &&
    h?.enabled !== false &&
    !h?.levels &&
    !Object.keys(h?.colors ?? {}).length &&
    !Object.keys(build.colors ?? {}).length
  );
}

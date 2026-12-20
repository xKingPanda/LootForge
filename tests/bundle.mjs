import { build } from 'esbuild';
await build({
  entryPoints: ['tests/core.test.ts'],
  outfile: 'tests/.core.test.mjs',
  bundle: true,
  platform: 'node',
  format: 'esm',
});

await build({
  entryPoints: ['tests/page.test.tsx'],
  outfile: 'tests/.page.test.mjs',
  bundle: true,
  platform: 'node',
  format: 'esm',
  packages: 'external',
  jsx: 'automatic',
});

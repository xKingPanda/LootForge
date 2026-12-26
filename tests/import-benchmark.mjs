import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildSync } from 'esbuild';

async function importer(root) {
  const [file] = buildSync({
    entryPoints: [join(root, 'importers/variants.ts')],
    platform: 'node',
    format: 'esm',
    bundle: true,
    write: false,
  }).outputFiles;
  const mod = await import(
    'data:text/javascript;base64,' +
      Buffer.from(file.contents).toString('base64')
  );
  return mod.importWithVariants;
}

const folder = 'tests/fixtures/requested-builds';
const fixtures = readdirSync(folder)
  .filter((name) => name.endsWith('.json'))
  .sort()
  .map((name) => [
    JSON.parse(readFileSync(join(folder, name), 'utf8')),
    'https://' + name.split('-')[0] + '.gg/diablo-4/builds/test',
  ]);
const roots = process.argv[2] ? [process.argv[2], '.'] : ['.'];
const runs = await Promise.all(roots.map(importer));
const run = (index) =>
  fixtures.map(([payload, url]) => runs[index](payload, url).build);
const snapshots = runs.map((_, index) =>
  JSON.stringify(run(index), (key, value) =>
    key === 'id' && typeof value === 'string' && value.length === 36
      ? 'UUID'
      : value,
  ),
);
assert.ok(
  snapshots.every((snapshot) => snapshot === snapshots[0]),
  'Imported builds differ',
);
const samples = runs.map(() => []);
for (let i = 0; i < 7; i++) {
  const order = runs.map((_, index) => index);
  for (const index of i % 2 ? order.reverse() : order) {
    const start = performance.now();
    run(index);
    samples[index].push(Number((performance.now() - start).toFixed(1)));
  }
}
console.log(process.version, fixtures.length, 'builds per run');
samples.forEach((ms, index) =>
  console.log(roots[index], ms, 'median ms', ms.toSorted((a, b) => a - b)[3]),
);

import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

// Check the public route without an account. Never execute downloaded content.
const directory = process.argv[2];
if (!directory) throw Error('Supply the extracted package directory.');
const { version, commit } = JSON.parse(
  readFileSync(join(directory, 'release.json'), 'utf8'),
);
assert.match(version, /^\d+\.\d+\.\d+(?:-rc\.\d+)?$/);
assert.match(commit, /^[a-f0-9]{40}$/);
const repo = 'xKingPanda/LootForge';
const tag = 'v' + version;
const base = 'https://github.com/' + repo + '/releases/download/' + tag + '/';
const file = 'LootForge-' + version + '-Windows-x64.zip';
async function get(url) {
  const response = await fetch(url, { signal: AbortSignal.timeout(120000) });
  assert.equal(
    response.status,
    200,
    'Anonymous request to ' + url + ' returned ' + response.status,
  );
  return response;
}
const api = 'https://api.github.com/repos/' + repo;
const release = await (await get(api + '/releases/tags/' + tag)).json();
assert.equal(release.tag_name, tag);
assert.equal(release.draft, false);
assert.equal(release.prerelease, version.includes('-rc.'));
const ref = await (await get(api + '/commits/' + tag)).json();
assert.equal(ref.sha, commit, 'Public tag does not match release.json');
const listing = await (await get(base + 'SHA256SUMS.txt')).text();
const sums = listing
  .trim()
  .split(/\r?\n/)
  .filter((line) => line.slice(66) === file);
assert.equal(sums.length, 1, 'Missing or duplicate archive checksum');
const sha = sums[0].slice(0, 64);
assert.match(sha, /^[a-f0-9]{64}$/);
const asset = release.assets.find((a) => a.name === file);
assert.ok(asset && asset.size > 0);
assert.equal(asset.digest, 'sha256:' + sha);
const hash = createHash('sha256');
let size = 0;
for await (const chunk of (await get(base + file)).body) {
  size += chunk.length;
  assert.ok(size <= asset.size);
  hash.update(chunk);
}
assert.equal(size, asset.size);
assert.equal(hash.digest('hex'), sha);
console.log(
  'Verified anonymous download',
  JSON.stringify({ tag, commit, file, size, sha256: sha }),
);

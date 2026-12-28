import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { resolve } from 'node:path';
import { parseHTML } from 'linkedom';
import { format } from 'oxfmt';

const { values } = parseArgs({
  options: { from: { type: 'string' }, write: { type: 'boolean' } },
});
const op = 'https://op.gg/diablo4/boss-loot-tables';
const dataFile = (name) =>
  new URL('../data/' + name + '.json', import.meta.url);
const data = (name) => JSON.parse(readFileSync(dataFile(name), 'utf8'));
async function read(url, file) {
  if (values.from) return readFileSync(resolve(values.from, file), 'utf8');
  const response = await fetch(url, { signal: AbortSignal.timeout(25000) });
  if (!response.ok) throw Error(url + ' HTTP ' + response.status);
  return response.text();
}

assert.equal(
  data('current-season').build,
  '3.3.1.74542',
  'Review new game build first',
);
const { document } = parseHTML(await read(op, 'op.html'));
assert.equal(
  document.querySelector('h1')?.textContent,
  'Season 16 Boss Loot Tables',
);
const clock = JSON.parse(
  await read('https://d4clock.com/bosses.json', 'd4clock.json'),
).b;
const uniques = [
  ...data('game').uniques,
  ...data('current-uniques'),
  ...data('seasonal-uniques'),
];
const native = data('native-items');
const named = new Map(uniques.map((u) => [u.internalName, u]));
const used = new Set();
const clean = (s) => s.replaceAll('\u00a0', ' ');

function match(anchor, key, kind) {
  const group = document.getElementById(anchor);
  assert.ok(group, anchor);
  const row = clock[key];
  const names = [...row.gen, ...Object.values(row.cls || {}).flat()]
    .filter((i) => i.t === (kind === 'mythic' ? 'Mythic Unique' : 'Unique'))
    .map((i) => clean(i.n));
  const items = [];
  const found = [];
  for (const el of group.querySelectorAll('a[data-loot-item-id]')) {
    const id = el.getAttribute('data-loot-item-id');
    const item = named.get(id);
    assert.ok(item, id);
    const sno = Number(item.snoId);
    assert.ok(native[sno], id);
    assert.equal(item.isMythic, kind === 'mythic', id);
    const name = clean(item.displayName);
    assert.equal(clean(el.querySelector('strong').textContent), name, id);
    // OP lists eleven direct targets in its general pool as well.
    if (kind === 'pool' && used.has(sno)) continue;
    assert.ok(!used.has(sno), 'Duplicate source for ' + id);
    used.add(sno);
    items.push(sno);
    found.push(name);
  }
  assert.ok(items.length, key);
  assert.equal(names.length, found.length, key + ' item count differs');
  assert.deepEqual(new Set(found), new Set(names), key + ' item lists differ');
  return { kind, url: op + '#' + anchor, items: items.sort((a, b) => a - b) };
}

function boss(key, id = key) {
  const anchor = 'boss-' + id;
  const matchData = match(anchor, key, 'boss');
  const summary = document.getElementById(anchor).querySelector('summary');
  const name = summary.querySelector('h3').textContent.split(',')[0];
  const location = summary.querySelector('p').textContent.split(' - ')[0];
  const row = clock[key];
  assert.ok(row.loc.includes(location), key + ' location');
  assert.equal(row.cost.length, 1);
  const [{ n, q }] = row.cost;
  assert.equal(q, '1');
  assert.ok(summary.textContent.endsWith(n + ' x' + q), key + ' cost');
  let cost = q + ' ' + n;
  if (key === 'bartuc') {
    assert.ok(row.note.includes('666 Burning Aether'));
    assert.ok(summary.parentElement.textContent.includes('666 Burning Aether'));
    assert.equal(n, 'Infernal Hordes Compass');
    cost = '1 Compass · 666 Burning Aether';
  }
  return { id, name, location, cost, ...matchData };
}

const sources = [
  boss('varshan'),
  boss('grigoire'),
  boss('beast', 'beast-in-ice'),
  boss('zir', 'lord-zir'),
  boss('urivar'),
  boss('duriel'),
  boss('andariel'),
  boss('harbinger', 'harbinger-of-hatred'),
  boss('butcher'),
  boss('astaroth'),
  boss('bartuc'),
  {
    id: 'lair-bosses',
    name: 'Lair bosses',
    ...match('loot-pool-unique', 'nonboss', 'pool'),
  },
  {
    id: 'shared-mythics',
    name: 'Lair bosses',
    ...match('loot-pool-mythic', 'mythics', 'mythic'),
  },
];
assert.equal(used.size, 278);
const next = { season: 16, sources };
if (values.write) {
  const result = await format('farm-sources.json', JSON.stringify(next), {
    printWidth: 80,
  });
  assert.deepEqual(result.errors, []);
  writeFileSync(dataFile('farm-sources'), result.code);
} else {
  assert.deepEqual(data('farm-sources'), next);
}
console.log(
  'Verified',
  used.size,
  'item IDs across',
  sources.length,
  'sources.',
);

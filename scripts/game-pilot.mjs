import { build } from 'esbuild';
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { buildInfo } from './build-info.mjs';

if (!process.argv[2])
  throw Error('Usage: node scripts/game-pilot.mjs <output-directory>');
const root = resolve(import.meta.dirname, '..');
const destination = resolve(process.argv[2]);
const { source } = buildInfo(root, 'build', 'Portable');
const { version } = JSON.parse(
  readFileSync(join(root, 'package.json'), 'utf8'),
);
const bundle = await build({
  stdin: {
    resolveDir: root,
    contents: `
      export { affixes, applyStage, newBuild, version as catalog } from './data/index';
      export { compile, condition } from './filter/compiler';
      export { partialHighlights } from './filter/partial';
      export { validatedCode, decode } from './filter/codec';
      export { previewDrop } from './filter/preview';
      export { manualRules } from './filter/manual';
    `,
  },
  platform: 'node',
  format: 'esm',
  bundle: true,
  write: false,
});
const {
  affixes,
  applyStage,
  newBuild,
  catalog,
  compile,
  condition,
  partialHighlights,
  validatedCode,
  decode,
  previewDrop,
  manualRules,
} = await import(
  'data:text/javascript;base64,' +
    Buffer.from(
      bundle.outputFiles[0].text + '\n//# sourceURL=pilot-bundle.mjs',
    ).toString('base64')
);

const base = newBuild('Necromancer');
const slot = (b, name) => b.equipment.find((s) => s.slot === name);
const type = (name) => slot(base, name).typeIds[0];
const ring = 'Ring 1';
const life = affixes.find((a) => a.name === 'Maximum Life').id;
const compileChecked = (b) => {
  const result = compile(b);
  assert.deepEqual(result.errors, []);
  return result.filter;
};

const control = {
  name: 'LF 0 Ring control',
  rules: [
    {
      name: 'Legendary rings',
      enabled: true,
      visibility: 2,
      color: 0xff78c4ed,
      conditions: [condition(5, [type(ring)]), condition(1, [], 8)],
    },
  ],
  unknown1: 3,
  unknown2: 3,
};
base.name = 'LF A Standard';
slot(base, 'Boots').baseSelected = true;
const standard = applyStage(base, 'starter', 'show');
const custom = structuredClone(standard);
custom.name = 'LF B Ring';
slot(custom, ring).affixes = [{ id: life, greater: false }];
slot(custom, ring).minimum = 1;
slot(custom, ring).behavior = 'highlight';
const incomplete = structuredClone(custom);
incomplete.name = 'LF C Boots skipped';
slot(incomplete, 'Boots').unresolved = ['Pilot unknown affix'];
const partial = partialHighlights(incomplete);
assert.deepEqual(partial?.skipped, ['Boots']);

// Exercise the real stage transition, then constrain the disposable code to two
// Rare item types. Never hand out a global Hide fallback for a live pilot.
const changed = applyStage(custom, 'gaps', 'hide');
changed.name = 'LF D Rare helm test';
const scoped = compileChecked(changed);
const hide = scoped.rules.filter((r) => r.visibility === 3);
assert.equal(hide.length, 1);
hide[0].name = 'Rare helm or ring';
hide[0].conditions = [
  condition(5, [type('Helm'), type(ring)]),
  condition(1, [], 4),
];

const drop = (name, overrides = {}) => ({
  typeId: type(name),
  rarity: 8,
  affixes: [],
  greater: [],
  ancestral: false,
  power: 800,
  codex: false,
  ...overrides,
});
const boots = ['Legendary boots', drop('Boots')];
const hit = [
  'Legendary ring with Maximum Life',
  drop(ring, { affixes: [life] }),
];
const miss = ['Legendary ring without Maximum Life', drop(ring)];
const rareRing = ['Rare ring', drop(ring, { rarity: 4 })];
const rareHelm = ['Rare helm', drop('Helm', { rarity: 4 })];
const protectedSamples = [
  [
    'Legendary gloves with a Greater Affix',
    drop('Gloves', { ancestral: true, affixes: [life], greater: [life] }),
  ],
  ['Legendary gloves with a Codex upgrade', drop('Gloves', { codex: true })],
  ['Unique gloves', drop('Gloves', { rarity: 16 })],
];
const escape = (s) =>
  s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
function card(id, title, filter, samples, highlights, skipped = []) {
  const code = validatedCode(filter);
  const { name, rules } = decode(code);
  assert.equal(
    rules.filter((r) => r.visibility === 3).length,
    id === 'D' ? 1 : 0,
  );
  const rows = samples
    .map(([label, sample]) => {
      const result = previewDrop(rules, sample);
      const expected =
        id === 'D' && label === rareHelm[0]
          ? 'Hidden'
          : highlights.includes(label)
            ? 'Highlighted'
            : 'Visible';
      const actual = ['Shown', 'Show normally'].includes(result.appearance)
        ? 'Visible'
        : result.appearance;
      assert.equal(actual, expected, id + ' / ' + label);
      const color =
        actual === 'Highlighted'
          ? ' #' + (result.rule.color & 0xffffff).toString(16).padStart(6, '0')
          : '';
      const rule = result.index < 0 ? 'default' : 'rule ' + (result.index + 1);
      return `<tr><td>${label}</td><td>${actual}${color} · ${rule}</td><td>${pick(id + ' ' + label)}</td></tr>`;
    })
    .join('');
  return `<section><h2>${id} · ${title}</h2>
    <p>${escape(name)} · ${rules.length} ${rules.length === 1 ? 'rule' : 'rules'} · ${id === 'D' ? '1 Hide rule' : 'No Hide rules'}</p>
    <button data-copy="code${id}">Copy ${id} code</button> ${pick(id + ' import', 'Import')}
    <textarea aria-label="Code ${id}" id="code${id}" readonly rows="2">${code}</textarea>
    <table><thead><tr><th>Drop</th><th>Predicted</th><th>Observed</th></tr></thead><tbody>${rows}</tbody></table>
    <details><summary>Ordered rules for inspection or manual entry</summary><pre>${escape(manualRules(name, rules, skipped))}</pre></details>
    </section>`;
}
function pick(name, label = '') {
  return `<label>${label} <select aria-label="${name}" data-item="${name}"><option value="Pending" selected>Pending</option><option value="Pass">Pass</option><option value="Fail">Fail</option></select></label>`;
}
const cards = [
  card('0', 'One-rule control', control, [hit, miss, boots], [hit[0], miss[0]]),
  card(
    'A',
    'Standard Show',
    compileChecked(standard),
    [boots, miss, ...protectedSamples],
    [boots[0]],
  ),
  card(
    'B',
    'Show with ring exception',
    compileChecked(custom),
    [boots, hit, miss, rareRing, rareHelm, ...protectedSamples],
    [boots[0], hit[0]],
  ),
  card(
    'C',
    'Partial Show, boots omitted',
    partial.filter,
    [boots, hit, miss, ...protectedSamples],
    [hit[0]],
    partial.skipped,
  ),
].join('');
const optional = card(
  'D',
  'Restricted Hide',
  scoped,
  [rareRing, rareHelm, hit, miss, boots],
  [hit[0], boots[0]],
);
const buildLabel = `Loot Forge ${version} · ${source} · Catalog ${catalog}`;
const html = `<!doctype html>
<html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Loot Forge game pilot</title>
<style>
body{max-width:48rem;margin:2rem auto;padding:0 1rem;background:#131919;color:#f4f1e7;font:16px/1.5 system-ui}
h1,h2,summary{color:#f1cb89}section{border-top:1px solid #586564;margin-top:1.5rem}
select,input,textarea,button{font:inherit;color:inherit;background:#24312f;padding:.4rem;border:1px solid #79928b;border-radius:.3rem}
button,summary,select{cursor:pointer}button{background:#b8ebd6;color:#13211a;font-weight:650}
textarea{display:block;width:100%;box-sizing:border-box;margin:.7rem 0;font:14px monospace}
pre{white-space:pre-wrap}table{width:100%;text-align:left;border-collapse:collapse}td,th{padding:.4rem .1rem;border-bottom:1px solid #314240}
details{margin:1rem 0}#optional{padding:.8rem;border:1px solid #d5935c}#optional summary{font-weight:bold}
@media(max-width:32rem){body{font-size:14px;padding:0 .4rem}select{padding:.2rem}}
</style>
<h1>Diablo IV filter check</h1><p>${escape(buildLabel)}</p>
<p id="practice">For release evidence, prepare both forms with scripts/evidence.mjs before observing drops.</p>
<p>Use a separate test filter. Keep your usual filter and record its name. Nothing here is sent or saved. Copy the report before closing.</p>
<p><a style="color:#b8ebd6" href="#report-heading">Skip to your report</a></p>
<label>Game patch and platform <input id="patch" placeholder="Build number, PC"></label>
<ol>
<li>In the game’s Loot Filter menu, make a new filter with one rule to highlight Legendary rings. Export its code and import that unchanged code into a separate new filter. ${pick('Game self-import', 'Self-import')}</li>
<li>If that fails, stop and report the exact error. If it works, try code 0 below in a new filter. If rejected, stop and report it. If accepted, try A, B and C separately. Stop at the first failure or mismatch. Reuse only disposable test slots.</li>
<li>For each accepted filter, activate only that test filter and compare fresh ground labels. Mark Pass only when observed. Leave unseen drops pending. Visible means no special highlight from this filter. Report mismatches and restore your usual filter.</li>
</ol>
<p>Short on time? Report self-import and code 0 first. The samples below are predictions from decoded codes. These are small test builds independent of your class or guide. Manual entry can help diagnose a mismatch but never counts as an import pass.</p>
${cards}
<details id="optional"><summary>Optional D · Controlled Hide check only</summary>
<p>Only proceed if all previous imports passed and no mismatch appeared. Do this only while stationary with disposable Rare ring and helm drops already visible under B. Never drop valuables. Do not farm with D active.</p>
<p>D narrows the final Hide rule to Rare rings and helms. The earlier ring exception should keep the ring visible. Switch to D briefly, compare the labels, then immediately switch back to B and confirm both return. If existing labels do not refresh, leave D pending. Restore your original filter.</p>
${optional}</details>
<h2 id="report-heading">Return this report</h2>
<label>Observed differences or exact error<textarea id="notes" rows="3" placeholder="Code, item, expected and actual label, or import error"></textarea></label>
<button data-copy="report">Copy report</button> <span role="status" id="status"></span>
<textarea id="report" rows="9" aria-label="Report" readonly></textarea>
<script>
const byId = id => document.getElementById(id);
function update() {
  const lines = [${JSON.stringify(buildLabel)}, 'Game ' + byId('patch').value];
  for (const s of document.querySelectorAll('select')) lines.push(s.dataset.item + ' ' + s.value);
  byId('report').value = [...lines, byId('notes').value].join('\\n');
}
update();
document.addEventListener('input',update);
for(const b of document.querySelectorAll('button')) b.onclick = async () => {
  update();
  const field = byId(b.dataset.copy);
  try { await navigator.clipboard.writeText(field.value); b.textContent = 'Copied · ' + b.dataset.copy; }
  catch { field.focus(); field.select(); b.textContent = 'Selected · press Ctrl+C'; }
  byId('status').textContent = b.textContent;
};
</script></html>`;
mkdirSync(destination, { recursive: true });
writeFileSync(join(destination, 'Game pilot.html'), html);
console.log(buildLabel, '· Checked 5 codes and 27 predicted outcomes');

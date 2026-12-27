import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { buildInfo } from './build-info.mjs';

if (!process.argv[2])
  throw Error('Usage: node scripts/usability.mjs <output directory>');
const root = resolve(import.meta.dirname, '..');
const { version } = JSON.parse(
  readFileSync(join(root, 'package.json'), 'utf8'),
);
const { source } = buildInfo(root, 'build', 'Portable');
const candidate = 'Loot Forge ' + version + ' · ' + source;
const outcomes = ['Pending', 'Independent', 'Helped', 'Failed', 'Not reached'];
const criteria = {
  participant: [
    'Unassigned',
    'First-time guide follower',
    'Practice or simulation',
  ],
  setup: outcomes,
  export: outcomes,
  update: outcomes,
  safety: [
    'Pending',
    'No unintended hides observed',
    'Unexpected hide',
    'No export to assess',
  ],
  blocker: [
    'Pending',
    'None',
    'Download or extraction',
    'Windows launch',
    'Browser setup',
    'Guide unavailable',
    'Wrong variant',
    'Unclear controls',
    'Export or clipboard',
    'Rule limit',
    'Lost preference',
    'Other',
  ],
  client: [
    'Pending',
    'Native control blocked',
    'Game import rejected',
    'Imported, drops pending',
    'Imported and observed',
    'Unexpected hide',
  ],
};
const labels = {
  participant: 'Session type',
  setup: '1. Get the package and open the editor',
  export: '2. Import the correct guide variant and copy the first code',
  update: '3. Tighten the stage, keep ordinary rings and copy again',
  safety: 'Inspect the decoded previews',
  blocker: 'Main obstacle',
  client: 'Separate game check',
};
const players = Array.from({ length: 5 }, (_, i) => {
  const id = 'P' + (i + 1);
  const fields = Object.entries(criteria)
    .map(([key, options]) => {
      const field = id + '-' + key;
      const values = options
        .map(
          (v, i) =>
            '<option value="' +
            v +
            '"' +
            (i ? '' : ' selected') +
            '>' +
            v +
            '</option>',
        )
        .join('');
      const time =
        options === outcomes
          ? `
      <label class="time">Seconds <input id="${field}-seconds" type="number" min="0" max="86400" step="1" aria-label="${id} ${key} seconds"></label>
      <button type="button" data-timer="${field}" aria-label="Time ${id} ${key}">Start</button>`
          : '';
      return `<div class="field"><label for="${field}">${labels[key]}</label><select id="${field}">${values}</select>${time}</div>`;
    })
    .join('');
  return `<details ${i ? '' : 'open'}><summary>Player ${i + 1} <span id="${id}-result"></span></summary>${fields}</details>`;
}).join('');

// This function is embedded in the offline moderator sheet without external dependencies.
function runStudy() {
  const byId = (id) => document.getElementById(id);
  const candidate = byId('candidate').textContent;
  const key = 'loot-forge-study-v1:' + candidate;
  const fields = Array.from(document.querySelectorAll('select,input'));
  let timer;
  let started;
  let interval;
  function elapsed() {
    const seconds = Math.round((performance.now() - started) / 1000);
    byId(timer.dataset.timer + '-seconds').value = String(
      Math.min(seconds, 86400),
    );
    timer.textContent = 'Stop · ' + seconds + 's';
  }
  function stop() {
    if (!timer) return;
    clearInterval(interval);
    elapsed();
    timer.textContent = 'Start';
    timer = null;
  }
  function refresh() {
    const records = [];
    for (let i = 1; i <= 5; i++) {
      const id = 'P' + i;
      const get = (k) => byId(id + '-' + k).value;
      const tasks = ['setup', 'export', 'update'];
      const real = get('participant') === 'First-time guide follower';
      const unsafe = [get('safety'), get('client')].includes('Unexpected hide');
      const complete =
        tasks.every((t) => get(t) !== 'Pending') &&
        !['Pending', 'Not reached'].includes(get('setup')) &&
        get('blocker') !== 'Pending' &&
        get('safety') !== 'Pending' &&
        (get('safety') !== 'No export to assess' ||
          tasks
            .slice(1)
            .every((t) => ['Failed', 'Not reached'].includes(get(t)))) &&
        (!tasks.some((t) => get(t) === 'Not reached') ||
          (get('setup') === 'Failed' &&
            get('export') === 'Not reached' &&
            get('update') === 'Not reached') ||
          (get('export') === 'Failed' && get('update') === 'Not reached'));
      const independent =
        complete &&
        tasks.every((t) => get(t) === 'Independent') &&
        get('safety') === 'No unintended hides observed' &&
        !unsafe;
      byId(id + '-result').textContent = !real
        ? 'Excluded'
        : unsafe
          ? 'Stop · unexpected hide'
          : !complete
            ? 'Incomplete'
            : independent
              ? 'Independent'
              : 'Not independent';
      if (!real) continue;
      const seconds = {};
      for (const t of tasks) {
        const raw = get(t + '-seconds');
        const n = Number(raw);
        seconds[t] =
          raw && Number.isInteger(n) && n >= 0 && n <= 86400 ? n : null;
      }
      records.push({
        id,
        complete,
        independent,
        unsafe,
        setup: get('setup'),
        firstExport: get('export'),
        update: get('update'),
        safety: get('safety'),
        blocker: get('blocker'),
        client: get('client'),
        seconds,
      });
    }
    const completed = records.filter((r) => r.complete).length;
    const count = records.filter((r) => r.independent).length;
    const incidents = records.filter((r) => r.unsafe).length;
    const observed = records.filter(
      (r) => r.client === 'Imported and observed',
    ).length;
    const verdict = incidents
      ? 'Stop · investigate unintended hiding'
      : completed < 5
        ? 'Waiting for five completed sessions'
        : count >= 4
          ? 'Editor target met'
          : 'Editor target missed';
    byId('summary').textContent = verdict;
    byId('summary').className = incidents ? 'stop' : '';
    byId('counts').textContent =
      completed +
      '/5 completed · ' +
      count +
      '/5 independent · ' +
      incidents +
      ' hide incidents · ' +
      observed +
      '/5 observed in game';
    byId('report').value = JSON.stringify(
      {
        candidate,
        verdict,
        completed,
        independent: count,
        incidents,
        observedInGame: observed,
        records,
      },
      null,
      2,
    );
  }
  function save() {
    refresh();
    try {
      localStorage.setItem(
        key,
        JSON.stringify(Object.fromEntries(fields.map((f) => [f.id, f.value]))),
      );
      byId('storage').textContent =
        'Saved in this browser. Export before closing or moving the file.';
    } catch {
      byId('storage').textContent =
        'Local storage unavailable. Download your report before closing.';
    }
  }
  try {
    const data = JSON.parse(localStorage.getItem(key) || '{}');
    for (const f of fields) {
      const value = data[f.id];
      if (f.tagName === 'SELECT') {
        const option = Array.from(f.options).find((o) => o.value === value);
        if (option) option.selected = true;
      } else if (/^\d{1,5}$/.test(value) && Number(value) <= 86400)
        f.value = value;
    }
  } catch {
    byId('storage').textContent =
      'No local record restored. Export before closing.';
  }
  document.addEventListener('input', save);
  document.addEventListener('change', save);
  for (const button of document.querySelectorAll('[data-timer]'))
    button.onclick = () => {
      const same = timer === button;
      stop();
      if (!same) {
        const field = byId(button.dataset.timer + '-seconds');
        if (field.value && !confirm('Replace the recorded time for this task?'))
          return save();
        timer = button;
        started = performance.now();
        elapsed();
        interval = setInterval(elapsed, 1000);
      }
      save();
    };
  byId('copy').onclick = async () => {
    refresh();
    const report = byId('report');
    try {
      await navigator.clipboard.writeText(report.value);
      byId('status').textContent = 'Report copied.';
    } catch {
      report.focus();
      report.select();
      byId('status').textContent = 'Report selected. Press Ctrl+C.';
    }
  };
  byId('download').onclick = () => {
    refresh();
    const link = document.createElement('a');
    link.href = URL.createObjectURL(
      new Blob([byId('report').value], { type: 'application/json' }),
    );
    link.download = 'loot-forge-study.json';
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  };
  byId('reset').onclick = () => {
    if (
      !confirm(
        'Clear all five study records for this candidate? Export first to keep a copy.',
      )
    )
      return;
    stop();
    for (const f of fields) {
      if (f.tagName === 'SELECT') f.options[0].selected = true;
      else f.value = '';
    }
    refresh();
    try {
      localStorage.removeItem(key);
      byId('storage').textContent = 'Study cleared.';
    } catch {
      byId('storage').textContent =
        'Form cleared. Browser storage unavailable.';
    }
    byId('status').textContent = '';
  };
  refresh();
}

const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
<title>Loot Forge · First-run study</title>
<style>
*{box-sizing:border-box}body{max-width:52rem;margin:2rem auto;padding:0 1rem;background:#151717;color:#f2eee6;font:16px/1.55 system-ui}
h1,h2,p{margin:.55rem 0}h1,h2,summary{color:#ecd4a3}h2{font-size:1.2rem}small,summary span{color:#b9c4c3;font-size:.9rem}
#summary{font-weight:700;color:#b8e6d5}#summary.stop{color:#ffada2}
section,details{margin:.8rem 0;border:1px solid #494a45;border-radius:.5rem;padding:1rem;background:#1e2121}
summary{font-weight:600;cursor:pointer}summary span{float:right}summary:after{content:"";display:block;clear:both}
.field{display:flex;align-items:center;gap:.6rem;flex-wrap:wrap;margin-top:.8rem}
.field>label:first-child{flex:1 1 14rem}input,button,select,textarea{font:inherit;background:#2d3232;color:inherit;padding:.45rem;border:1px solid #717b7b;border-radius:.35rem;max-width:100%}
button{cursor:pointer;background:#b8e6d5;color:#152421;font-weight:600}button:hover{background:white}
input{width:5.5rem}textarea{width:100%;font:14px/1.4 monospace;display:block;margin:.6rem 0}
#reset{background:transparent;color:#ffbfaa}.actions{display:flex;gap:.6rem;flex-wrap:wrap}
@media(max-width:38rem){.field>label:first-child,select{flex-basis:100%}summary span{float:none;display:block}}
</style></head><body><main>
<small id="candidate">${candidate}</small><h1>First-run study</h1>
<p>Moderator sheet · Use one record per distinct first-time player who follows a build guide. Keep this sheet on your machine. No names, links or codes are collected. Nothing is sent.</p>
<section><h2>Read this task aloud</h2>
<p>“Get Loot Forge running. Use the public guide I supplied, choose the requested variant and copy a filter with other gear visible. Now imagine you still need a ring. Make the filter stricter for other equipment while keeping ordinary rings visible. Show me what will happen to a ring with none of your preferred stats. Copy your updated filter.”</p>
</section>
<details><summary>How to score the session</summary>
<p>Use the same package and a known working public guide and variant with a ring target for everyone. Start before download. Time each task separately and stop its timer when the player finishes or gives up. Manual times are optional.</p>
<p>Stay silent during attempts. Mark Helped for any hint. Mark Failed for a blocked attempt and Not reached for tasks skipped after failure. Practice sessions are excluded.</p>
<p>Verify the variant, both exports, a stricter build stage and an explicit keep-visible ring choice. Inspect the exact preview of an ordinary ring without matching stats. A player who cannot demonstrate this did not finish task 3. Use No export to assess only when neither export was produced.</p>
<p>Stop on any unintended hide. Four of five independent editor completions and zero incidents meet the editor target. Missing observations stay pending. Game acceptance is separate. While native imports are blocked, leave the game check pending unless that participant attempted the control. Never require live Hide testing.</p>
</details>
<section aria-live="polite"><h2 id="summary"></h2><p id="counts"></p></section>
${players}
<section><h2>Anonymous report</h2><p id="storage">Changes are saved locally when available. Download before closing.</p>
<div class="actions"><button id="copy">Copy report</button><button id="download">Download JSON</button><button id="reset">Reset study</button></div>
<p id="status" role="status"></p><textarea id="report" aria-label="Study report" rows="8" readonly></textarea></section>
</main><script>(${runStudy.toString()})();</script></body></html>`;
const out = resolve(process.argv[2]);
mkdirSync(out, { recursive: true });
writeFileSync(join(out, 'Usability study.html'), html);

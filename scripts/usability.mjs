import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { buildInfo } from './build-info.mjs';
import {
  studyZip,
  protocol,
  ringVerified,
  moderator,
  scoring,
  task,
  probe,
} from './rc3-study.mjs';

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
  returnVisit: 'After the first session',
  repeatExport: 'New filter for changed gear',
  repeatSafety: 'Updated preview',
  repeatClient: 'Updated filter in game',
  ring: 'Ring 1 after the change',
  found: 'Saved the rule list',
  order: 'Explained first match',
  omission: 'Identified the skipped slot',
};
const understanding = [
  'Pending',
  'Correct',
  'Incorrect or unsure',
  'Not asked',
];
const manual = {
  found: ['Pending', 'Independent', 'Helped', 'Failed', 'Not attempted'],
  order: understanding,
  omission: understanding,
};
const later = {
  returnVisit: [
    'Pending',
    'No response',
    'No gear change yet',
    'Gear changed, did not return',
    'Returned on own after gear change',
    'Returned after a reminder or request',
  ],
  repeatExport: [
    'Pending',
    'Observed without help',
    'Observed with help',
    'Reported only',
    'No new export',
  ],
  repeatSafety: criteria.safety,
  repeatClient: criteria.client,
};
function players(fixed) {
  return Array.from({ length: 5 }, (_, i) => {
    const id = 'P' + (i + 1);
    const fields = (group) =>
      Object.entries(group)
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
    return `<details ${i ? '' : 'open'}><summary>Player ${i + 1} <span id="${id}-result"></span></summary>${fields(criteria)}
  ${fixed ? fields({ ring: ['Pending', ringVerified, 'Preview only', 'Not demonstrated'] }) + '<details><summary>Manual fallback · after scoring</summary>' + probe + fields(manual) + '</details>' : ''}
  <details><summary>Later use <span id="${id}-later"></span></summary>
  <p>Record one separate visit after a real gear change. A reminder to use Loot Forge counts as a prompt. Do not repeat the first exercise.</p>
  <div class="field"><label for="${id}-days">Whole days since first session</label><input id="${id}-days" type="number" min="0" max="86400" step="1"></div>
  ${fields(later)}
  </details></details>`;
  }).join('');
}

// This function is embedded in the offline moderator sheet without external dependencies.
function runStudy(protocol, ringVerified) {
  const byId = (id) => document.getElementById(id);
  const candidate = byId('candidate').textContent;
  const sha256 = byId('archive')?.textContent;
  const key = protocol
    ? 'loot-forge-study:' + protocol + ':' + sha256
    : sha256
      ? 'loot-forge-study-v2:' + sha256
      : 'loot-forge-study-v1:' + candidate;
  const fields = Array.from(document.querySelectorAll('select,input')).filter(
    (f) => f.id !== 'zip',
  );
  const zip = byId('zip');
  if (zip)
    zip.onchange = async () => {
      const file = zip.files[0];
      const status = byId('match');
      byId('sessions').disabled = true;
      if (timer) {
        stop();
        save();
      }
      status.className = 'stop';
      status.textContent = file ? 'Checking…' : 'Waiting for a file';
      if (!file) return;
      try {
        const digest = await crypto.subtle.digest(
          'SHA-256',
          await file.arrayBuffer(),
        );
        if (file !== zip.files[0]) return;
        const hash = Array.from(new Uint8Array(digest), (b) =>
          b.toString(16).padStart(2, '0'),
        ).join('');
        if (hash !== sha256) {
          status.textContent =
            'Stop · wrong ZIP. Use the original study download.';
          return;
        }
        status.className = 'ok';
        byId('sessions').disabled = false;
        status.textContent = 'Verified · exact RC3 study ZIP';
      } catch {
        if (file === zip.files[0])
          status.textContent =
            'Stop · open this sheet in Edge and select the original ZIP again.';
      }
    };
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
      const ring = protocol ? get('ring') : undefined;
      const unsafe = [get('safety'), get('client')].includes('Unexpected hide');
      const complete =
        (!protocol ||
          ['Failed', 'Not reached'].includes(get('update')) ||
          ring === ringVerified) &&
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
      const eligible =
        real && complete && ['Independent', 'Helped'].includes(get('export'));
      const visit = get('returnVisit');
      const days = Number(get('days'));
      const elapsedDays =
        get('days') !== '' &&
        Number.isInteger(days) &&
        days >= 0 &&
        days <= 86400
          ? days
          : null;
      const returning = [
        'Returned on own after gear change',
        'Returned after a reminder or request',
      ].includes(visit);
      const stale =
        !returning &&
        ['repeatExport', 'repeatSafety', 'repeatClient'].some(
          (k) => get(k) !== 'Pending',
        );
      const incomplete = visit === 'Pending' || elapsedDays === null || stale;
      const returned = eligible && returning && !incomplete;
      const selfInitiated =
        returned && visit === 'Returned on own after gear change';
      const repeatExport = get('repeatExport');
      const exported =
        returned &&
        ['Observed without help', 'Observed with help'].includes(repeatExport);
      const independently =
        selfInitiated && repeatExport === 'Observed without help';
      const incident = [get('repeatSafety'), get('repeatClient')].includes(
        'Unexpected hide',
      );
      byId(id + '-later').textContent =
        real && incident
          ? 'Stop · unexpected hide'
          : !eligible
            ? 'Needs a completed first session and export'
            : stale
              ? 'Check conflicting fields'
              : incomplete
                ? 'Pending visit or days'
                : !returned
                  ? visit
                  : independently
                    ? 'Independent repeat export'
                    : repeatExport === 'Pending'
                      ? 'Export pending'
                      : repeatExport;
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
        ring,
        manual: protocol
          ? {
              found: get('found'),
              order: get('order'),
              omission: get('omission'),
            }
          : undefined,
        followUp: {
          eligible,
          elapsedDays,
          visit,
          incomplete,
          returned,
          selfInitiated,
          repeatExport,
          exported,
          independently,
          incident,
          safety: get('repeatSafety'),
          client: get('repeatClient'),
        },
      });
    }
    const visits = records.map((r) => r.followUp);
    const ready = visits.filter((v) => v.eligible);
    const visitCount = (outcome) =>
      ready.filter((v) => !v.incomplete && v.visit === outcome).length;
    const followUp = {
      eligible: ready.length,
      pending: ready.filter((v) => v.incomplete).length,
      noResponse: visitCount('No response'),
      noGearChange: visitCount('No gear change yet'),
      noReturn: visitCount('Gear changed, did not return'),
      returned: ready.filter((v) => v.returned).length,
      selfInitiated: ready.filter((v) => v.selfInitiated).length,
      prompted: visitCount('Returned after a reminder or request'),
      repeatExports: ready.filter((v) => v.exported).length,
      independentRepeatExports: ready.filter((v) => v.independently).length,
      assistedRepeatExports: ready.filter(
        (v) => v.exported && v.repeatExport === 'Observed with help',
      ).length,
      reportedOnly: ready.filter(
        (v) => v.returned && v.repeatExport === 'Reported only',
      ).length,
      noNewExport: ready.filter(
        (v) => v.returned && v.repeatExport === 'No new export',
      ).length,
      pendingExports: ready.filter(
        (v) => v.returned && v.repeatExport === 'Pending',
      ).length,
      observedInGame: ready.filter(
        (v) => v.exported && v.client === 'Imported and observed',
      ).length,
      incidents: visits.filter((v) => v.incident).length,
    };
    const stopMessage = byId('later-stop');
    stopMessage.textContent = followUp.incidents
      ? 'Stop · investigate unintended hiding on a later visit'
      : '';
    byId('visits').textContent =
      followUp.eligible +
      ' eligible · ' +
      followUp.pending +
      ' pending · ' +
      followUp.noResponse +
      ' no response · ' +
      followUp.noGearChange +
      ' no gear change · ' +
      followUp.noReturn +
      ' did not return after a change';
    byId('returns').textContent =
      followUp.returned +
      ' returned (' +
      followUp.selfInitiated +
      ' on their own, ' +
      followUp.prompted +
      ' prompted) · ' +
      followUp.repeatExports +
      ' observed repeat exports · ' +
      followUp.independentRepeatExports +
      ' unprompted and unaided · ' +
      followUp.assistedRepeatExports +
      ' with help · ' +
      followUp.reportedOnly +
      ' reported only · ' +
      followUp.noNewExport +
      ' without an export · ' +
      followUp.pendingExports +
      ' exports pending · ' +
      followUp.observedInGame +
      ' observed in game';
    const completed = records.filter((r) => r.complete).length;
    const count = records.filter((r) => r.independent).length;
    const incidents = records.filter((r) => r.unsafe).length;
    const observed = records.filter(
      (r) => r.client === 'Imported and observed',
    ).length;
    const verdict =
      incidents || followUp.incidents
        ? 'Stop · investigate unintended hiding'
        : completed < 5
          ? 'Waiting for five completed sessions'
          : count >= 4
            ? 'Editor target met'
            : 'Editor target missed';
    byId('summary').textContent = verdict;
    byId('summary').className = incidents || followUp.incidents ? 'stop' : '';
    let manual;
    if (protocol) {
      const tries = records.filter(
        (r) =>
          r.complete &&
          !r.unsafe &&
          ['Independent', 'Helped', 'Failed'].includes(r.manual.found),
      );
      const count = (key, answer) =>
        tries.filter((r) => r.manual[key] === answer).length;
      manual = {
        attempted: tries.length,
        unaided: count('found', 'Independent'),
        order: count('order', 'Correct'),
        omission: count('omission', 'Correct'),
      };
      byId('manual').textContent =
        'Manual fallback · ' +
        manual.attempted +
        ' attempted · ' +
        manual.unaided +
        ' unaided downloads · ' +
        manual.order +
        ' understood order · ' +
        manual.omission +
        ' spotted the omission';
    }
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
        sha256,
        protocol,
        manual,
        verdict,
        completed,
        independent: count,
        incidents,
        observedInGame: observed,
        followUp,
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
  function clear(group) {
    for (const f of group) {
      if (f.tagName === 'SELECT') f.options[0].selected = true;
      else f.value = '';
    }
  }
  const sessions = fields.filter((f) => f.id.endsWith('-participant'));
  const types = new Map(sessions.map((f) => [f, f.value]));
  function record({ target }) {
    if (target === zip) return;
    if (types.has(target) && types.get(target) !== target.value) {
      const prefix = target.id.split('-')[0] + '-';
      const group = fields.filter(
        (f) => f !== target && f.id.startsWith(prefix),
      );
      const changed = group.some((f) =>
        f.tagName === 'SELECT'
          ? f.value !== f.options[0].value
          : f.value !== '',
      );
      if (
        changed &&
        !confirm(
          'Changing the session type clears this player’s results and times. Export first to keep a copy. Continue?',
        )
      ) {
        Array.from(target.options).find(
          (o) => o.value === types.get(target),
        ).selected = true;
        return;
      }
      if (timer?.dataset.timer.startsWith(prefix)) stop();
      clear(group);
      types.set(target, target.value);
    }
    save();
  }
  document.addEventListener('input', record);
  document.addEventListener('change', record);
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
    link.download = protocol ? 'study.json' : 'loot-forge-study.json';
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
    clear(fields);
    for (const f of sessions) types.set(f, f.value);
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

export function studyHtml({ version, source, channel }, sha256) {
  if (
    channel !== 'Portable' ||
    typeof source !== 'string' ||
    !/^[0-9a-f]{12}$/.test(source) ||
    typeof version !== 'string' ||
    !/^\d+\.\d+\.\d+(?:-[a-zA-Z0-9.-]+)?$/.test(version)
  )
    throw Error(
      'Expected a portable release.json with a valid version and source fingerprint.',
    );
  const candidate = 'Loot Forge ' + version + ' · ' + source;
  const fixed = sha256 === studyZip;
  if (fixed && (version !== '0.9.0-rc.3' || source !== 'fbae4b7f23a8'))
    throw Error('RC3 archive mismatch');
  if (sha256 !== undefined && !/^[a-f0-9]{64}$/.test(sha256))
    throw Error('Invalid ZIP identity');
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
<title>Loot Forge · First use and return visits</title>
<style>
*{box-sizing:border-box}body{max-width:52rem;margin:2rem auto;padding:0 1rem;background:#151717;color:#f2eee6;font:16px/1.55 system-ui}
h1,h2,p{margin:.55rem 0}h1,h2,summary{color:#ecd4a3}h2{font-size:1.2rem}small,summary span{color:#b9c4c3;font-size:.9rem}
#summary,.ok{font-weight:700;color:#b8e6d5}#summary.stop,#later-stop,.stop{color:#ffada2}
.preflight{border-top:3px solid #b8e6d5}.preflight>small{letter-spacing:.12em;color:#b8e6d5}.url{overflow-wrap:anywhere}#zip{width:22rem}fieldset{border:0;margin:0;padding:0;min-width:0}fieldset:disabled{opacity:.68}
section,details{margin:.8rem 0;border:1px solid #494a45;border-radius:.5rem;padding:1rem;background:#1e2121}
summary{font-weight:600;cursor:pointer}summary span{float:right}summary:after{content:"";display:block;clear:both}
.field{display:flex;align-items:center;gap:.6rem;flex-wrap:wrap;margin-top:.8rem}
.field>label:first-child{flex:1 1 14rem}input,button,select,textarea{font:inherit;background:#2d3232;color:inherit;padding:.45rem;border:1px solid #717b7b;border-radius:.35rem;max-width:100%}
button{cursor:pointer;background:#b8e6d5;color:#152421;font-weight:600}button:hover{background:white}
input{width:5.5rem}textarea{width:100%;font:14px/1.4 monospace;display:block;margin:.6rem 0}
#reset{background:transparent;color:#ffbfaa}.actions{display:flex;gap:.6rem;flex-wrap:wrap}
@media(max-width:38rem){.field>label:first-child,select{flex-basis:100%}summary span{float:none;display:block}}
</style></head><body><main>
<small id="candidate">${candidate}</small><h1>First use and return visits</h1>
${sha256 ? '<small style="overflow-wrap:anywhere">ZIP SHA-256 <span id="archive">' + sha256 + '</span></small>' : '<small>Practice sheet. For release evidence, prepare both forms with scripts/evidence.mjs before observing players.</small>'}
<p>Use one record per distinct first-time guide follower. Keep this sheet private. No names, links or codes are collected. Nothing is sent.</p>
${fixed ? moderator : ''}
<section><h2>Read this task aloud</h2>
<p>“${fixed ? task : 'Get Loot Forge running. Use the public guide I supplied, choose the requested variant and copy a filter with other gear visible. Now imagine you still need a ring. Make the filter stricter for other equipment while keeping ordinary rings visible. Show me what will happen to a ring with none of your preferred stats. Copy your updated filter.'}”</p>
</section>
<details><summary>How to score the session</summary>
${fixed ? scoring : ''}
<p>Use the same package and a known working public guide and variant with a ring target for everyone. Start before download. Time each task separately and stop its timer when the player finishes or gives up. Manual times are optional.</p>
<p>Stay silent during attempts. Mark Helped for any hint. Mark Failed for a blocked attempt and Not reached for tasks skipped after failure. Practice sessions are excluded.</p>
<p>Verify the variant, both exports, a stricter build stage and an explicit keep-visible ring choice. Inspect the exact preview of an ordinary ring without matching stats. A player who cannot demonstrate this did not finish task 3. Use No export to assess only when neither export was produced.</p>
<p>Stop on any unintended hide. Four of five independent editor completions and zero incidents meet the editor target. Missing observations stay pending. Game acceptance is separate. While native imports are blocked, leave the game check pending unless that participant attempted the control. Never require live Hide testing.</p>
</details>
<section aria-live="polite"><h2 id="summary"></h2><p id="counts"></p>${fixed ? '<p id="manual"></p>' : ''}</section>
<section aria-live="polite"><h2>Later use after a gear change</h2>
<p id="later-stop" role="alert"></p><p id="visits"></p><p id="returns"></p>
<details><summary>How to record a return</summary>
<p>Use the same player number. Only completed first sessions with an initial export qualify. Enter days until the later visit, or until the check-in for a player who has not returned. Zero means a separate session on the same day. Leave unknown timing blank.</p>
<p>Ask what the player did after their gear changed before offering help. A planned demonstration is prompted. Record an observed new export only if you saw the revised code copied or saved. An unverified report stays separate. Game acceptance is a different check.</p>
<p>For players who did not return, leave all three later results pending. Missing data and practice runs cannot establish repeat use. Stop on any unexpected hide.</p></details></section>
${fixed ? '<fieldset id="sessions" disabled><legend>Select the session type before timing each player.</legend>' : ''}${players(fixed)}${fixed ? '</fieldset>' : ''}
<section><h2>Anonymous report</h2><p id="storage">Changes are saved locally when available. Download before closing.</p>
<div class="actions"><button id="copy">Copy report</button><button id="download">Download JSON</button><button id="reset">Reset study</button></div>
<p id="status" role="status"></p><textarea id="report" aria-label="Study report" rows="8" readonly></textarea></section>
</main><script>(${runStudy.toString()})(${JSON.stringify(fixed ? protocol : null)},${JSON.stringify(ringVerified)});</script></body></html>`;
}

if (import.meta.main) {
  if (!process.argv[2])
    throw Error(
      'Usage: node scripts/usability.mjs <output directory> [release.json]',
    );
  const root = resolve(import.meta.dirname, '..');
  const release = process.argv[3]
    ? JSON.parse(readFileSync(resolve(process.argv[3]), 'utf8'))
    : {
        ...buildInfo(root, 'build', 'Portable'),
        version: JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'))
          .version,
      };
  const out = resolve(process.argv[2]);
  mkdirSync(out, { recursive: true });
  writeFileSync(join(out, 'Usability study.html'), studyHtml(release));
}

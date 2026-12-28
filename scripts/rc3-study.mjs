export const studyZip =
  'ca54f5fd2dc02715f56098c7698f7f1756b712edfe9861cc7ea3039f2c3a8552';
export const protocol = 'rc3-endgame-v1';
export const ringVerified = 'Choice and preview verified';
const guide =
  'https://maxroll.gg/d4/build-guides/shield-of-retribution-paladin-guide';
export const task =
  'Get Loot Forge running. Use the supplied guide and Endgame variant. Copy a filter that leaves other gear visible. Now imagine you still need an ordinary ring for Ring 1. Make a specific exception for that slot and tighten the filter for your other gear. Show me what happens to an ordinary ring with none of your preferred stats. Copy the updated filter.';

export const brief = `Loot Forge  |  First use on Windows  |  RC3

We are testing the editor. You can stop at any point. Please tell the
moderator where you get stuck. We will record times and task outcomes
under a player number. Please keep personal details and codes private.

You need Windows x64, an internet connection and the supplied
LootForge-0.9.0-rc.3-Windows-x64.zip. Wait for the moderator to start
the clock before you download it. This is an unsigned preview. If Windows
blocks it or you are unsure, stop. Leave security settings alone.

Use only the public guide below. Stay in the editor. Leave other gear
visible and do not paste anything into Diablo IV. No login is needed.

Shield of Retribution Paladin  |  Endgame
${guide}

${task}

When you are finished, tell the moderator. Thank you.
`;

export const sample = `Manual fallback check | Season 16 | Partial highlights

Skipped slots · Helm

Keep your original filter. Create a new filter and enter each rule in order with all its conditions. First match wins.

No Hide rules. Keep unmatched items visible.

1. 2 affixes - Ring 1 | Highlight #f5ff8a
  Rarity: Legendary
  Equipment type: Ring
  Match at least 2 of: Intelligence, Maximum Life
`;

export const moderator = `
<section class="preflight">
<small>RC3 · MODERATOR ONLY</small>
<h2>Before each session</h2>
<p>Verify the supplied Windows ZIP to unlock the five records. Recheck it each time you open this sheet. The file stays on this computer.</p>
<label for="zip">Windows ZIP</label> <input id="zip" type="file" accept=".zip">
<p id="match" role="status">Waiting for a file</p>
<details><summary>Check the exercise privately</summary>
<p>Use a separate clean profile. Open the public <strong>Shield of Retribution Paladin</strong> guide. Confirm Season 16, Endgame and an ordinary Legendary Ring 1 with five resolved stats. If the guide or baseline changes, pause the study. Never substitute another guide or ZIP mid-study.</p>
<p class="url">${guide}</p>
<p>Start on Season start with Show. Expect a full 22-rule export. After the explicit Ring 1 choice and Fill gaps, expect 23 rules with Show. Check this baseline yourself before the session. Let the player find their own way.</p>
</details>
<p>Ask for consent to time and record anonymous results. Give each new player the brief and verified ZIP only. Start timing before download. Stop on an unsafe prompt, an unexpected hide or a request to stop. Leave game checks pending.</p>
</section>`;

export const scoring = `
<p><strong>Observer key.</strong> Check Endgame and two distinct full copies. Ring 1 may appear as Crushing Aspect. Look for <strong>Keep visible · Ring 1</strong> under Gear stage or <strong>Highlight &amp; keep others</strong> in Advanced item rules. A stricter stage must preserve that choice. The custom stage count can stay zero.</p>
<p>Confirm a Legendary ring with no listed stats shows normally. Check an unrelated Helm miss too. Show by itself produces the same preview. Record Preview only if the explicit choice is missing. Score that update Failed. Record Not demonstrated if the preview is missing.</p>`;

export const probe = `
<p>Score the editor first. Then ask “Imagine the game rejected your code. What could you take away from here? Show me how you would use it.” Stay in the editor. Ask what happens when two rules match. Show only <strong>Example after scoring.txt</strong> and ask “What, if anything, did this leave out?”</p>
<details><summary>Observer key</summary><p>Look for Save rule list and an actual download. The first matching rule wins. The separate example omits Helm. Do not give hints or enter rules in the game. Leave unobserved answers pending.</p></details>`;

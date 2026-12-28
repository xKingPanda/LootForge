# Season 16 Windows preview checks

## 0.9.0-rc.22

Local Windows tests increased from 442 to 457. The RC21 archive replay below produced identical stage and legacy code hashes. Separately, 314 archived files including the historical control re-encoded byte for byte. This establishes compatibility with the sampled bytes only.

Run `pnpm test`. The [wire fixtures](../tests/native-wire.test.ts) compare three generated codes with hand-specified protobuf bytes across all ten condition kinds, including UTF-8, paired IDs and rule order. The [historical control](https://github.com/ThunderEagle/D4LootBench/blob/73d95ec0ed9419c3ed46ef77f13cf1fa2c95dba3/docs/reference-codes/crit-filter.txt) ends in 4/4 where the generator writes 3/3. The meaning of these fields is unknown. Preserve the observed values without inferring acceptance.

[Boundary tests](../tests/native-limits.test.ts) exercise exact-cap and over-cap merges, eleven ordinary counterpart IDs and empty output. [Codec tests](../tests/native-codec.test.ts) exercise malformed and mixed wire data. [Native checks](game-pilot.md) remain pending after the failed self-import on 3.3.1.74542.

## 0.9.0-rc.21

Run `pnpm test`. The bundled planner matrix exercises 33 profiles across six stages and three stored visibility choices. It checks all 594 decoded exports and 2,142 ordinary counterpart samples. The generator tests inject an unsafe encoded result after a successful copy and require a blocked export followed by a working retry.

The offline Windows baseline at `842d6db` passed 426 tests. RC21 passed 442. The focused Maxroll case uses the recorded Shield Charge Endgame glove row. The Mobalytics case uses the saved Lazy Shadow Reapers page. Neither test establishes live client behavior.

A separate offline replay of 91 captured files covered 74 builds and 154 profiles. One empty profile offered no filter. Across 153 usable profiles, all 2,754 stage exports and 882 generated legacy exports had zero Hide rules. The remaining 36 legacy attempts stopped at Best-in-Slot Charm validation. All 918 stage exports with saved Hide matched Show byte for byte. Raw captures stay outside Git.

For the [client check](game-pilot.md), only use the matching ZIP and its own forms. Earlier results below describe older candidates.

## 0.9.0-rc.19

Open the offline Paladin guide. Check that Enigma remains in the editor and is absent from the copied code, manual setup and farm plan. Check Penitent Greaves still highlights. Pair Spirit with Azurewrath and verify only Azurewrath survives in the named item condition. Repeat with Show, Dim and Hide. Compare a previous copy, update a slot, reload and undo.

## 0.9.0-rc.18

In **Where to farm**, check the requirements before setting difficulty. Change keys, confirm the top run changes, then try Pre-Torment and Reset. Check the linked profile, reload and refresh. Verify the copied code stays the same. Mark a Charm and a Seal **Found**, check the next run, then undo. A Unique must leave a linked Mythic run available.

## 0.9.0-rc.17

Mark a named item found in Starter. Reload, switch to Endgame and copy the filter. Check that better rolls still light up. Return to Starter, undo the find and verify the original targets in both profiles. Check that a single ring counts once and an independent build stays unchanged.

## 0.9.0-rc.16

Open the same fresh guide in two clean sessions. Choose **Starting fresh** in one and the compatible Starter profile in the other. Compare the copied codes and check both early gear and linked items. Repeat through the editor after visiting Midgame.

## 0.9.0-rc.15

1. [Check the bundled sources](farm-sources.md). Test gear and Charms with the same name, disabled runewords, unresolved IDs and shared drops.
2. Open **Where to farm** from Quick view, the editor and the copy screen. Check keyboard navigation, small screens and return focus. Preview the linked profile before switching.
3. Update a slot, reload and check its new target. Undo and compare the original code. Refresh a guide and test both cancel and apply. Keep client observations separate.

## 0.9.0-rc.14

1. Begin from empty browser storage. Test the build field, a malformed link, an offline example and a fresh public guide. Reload before and after a starting choice. Review suggested slots and back out without applying.
2. Switch the simulated slot. Confirm the examples follow the first matching rule and leave the filter unchanged. Check Copy, manual fallback, change detection, restored drafts and Undo. Check keyboard control and narrow widths.
3. Repeat the RC13 live sweep, keeping clipboard reads separate. Compare the original and personalized bytes for each matching profile and choice. Treat native game acceptance separately.

## 0.9.0-rc.13

1. Repeat the RC12 clipboard and progression checks. Match builds by input, profile and targets. Decode the actual copied text and test named IDs, stat pairs, unrelated Greater Affixes, required stats and shared item types against the first matching rule.
2. Compare archived profiles across all stages with Show, Dim and Hide. Check protections and look for lost targets. Exercise crowded profiles with a pinned slot, a named watch and a preferred Greater Affix.
3. Compare the Quick view key and sample labels against exported colors. Switch to a custom palette, reload, restore pickup colors and copy again. Check desktop and narrow screens.
4. Keep Diablo IV import and rendering as separate native checks.

## 0.9.0-rc.12

1. Import public guides into isolated sessions. Check every selectable profile. Compare the ordinary code and a personalized copy with the displayed text and Windows clipboard, then undo. Decode both versions. Check one actual changed match, a surviving target and other slots.
2. Follow a linked dual-rarity goal on Starter. Report the Unique, require a second Greater Affix, then report the Mythic. Check ordinary and better copies of each rarity at every step.
3. Mix a pause with Final rolls. Close, reload, resume and apply once. Reopen the profile and undo. Try a Charm and a Seal, including a shared requirement and an empty slot. Check Show, Dim, Hide review and a guide refresh.
4. Keep the native pilot separate from clipboard and simulated-drop evidence.

## 0.9.0-rc.11

1. Use fresh public guide links. Copy both the linked and starting profiles. Decode the clipboard and simulate each eligible Starter target without a Greater Affix. Check each named goal separately with no matching stats.
2. Compare weak and strong rolls against the preview. Change Boots to **Good for now**, then **Only chasing** the named goal. Check other slots, reload and undo. Check Dim and verify the named goal survives.
3. Review a guide without a Starter. Choose a suggested base, verify the original profile is still selectable and confirm the saved choice on reload. Verify guide refresh preserves a valid pairing and blocks an incompatible change.
4. Repeat the previous checks on the packaged desktop app. Record game-client acceptance and observed loot separately from simulation.

## 0.9.0-rc.10

1. Save a Starter Paladin and duplicate it. Upgrade Helm and copy the filter. Load the duplicate and reload. Return to the original. Check the upgraded code, the previous snapshot as a copy and Undo. Repeat with a full storage quota and separate saved profiles.
2. Select Hide in Starter and open an untouched Endgame profile. Expect Show and no Hide rules. Return to Starter, cancel once, then confirm. Check the original code and the separate review before copying.
3. In the Starter Paladin, try Legendary gloves with Life On Hit alone, an unrelated Greater Affix, and a starred Greater Strength. Only the last should trigger the preferred Greater Affix color. Check mixed requirements and Final rolls separately.
4. Import fresh links in isolated browser sessions. Select every available profile. Compare the actual clipboard with the displayed code and decoded rules. Log blocked sources and empty profiles separately. A successful copy does not verify the game client.

## 0.9.0-rc.9

1. Copy a Show filter and reload. Select Helm, Gloves and Boots. Close without applying. Check that the gear and clipboard are unchanged. Reload, resume, then clear the selection. Switch profiles and check draft isolation.
2. Select Helm, Boots and a ring with a manually required stat. Check that the ring is named as unchanged. Copy the two ready changes and decode the result. Confirm the other targets, required stat and skipped slots survived. Check a shared ring rule, a rule budget conflict and a Hide refusal.
3. Reload and choose **Undo upgrades**. Cancel once, then restore. Verify the original code and unchanged clipboard. Changing the targets before restoring should invalidate the saved action.
4. Finish a full checklist for the offline Paladin. Upgrade Helm, Boots and Ring 1 and confirm the prior list. Verify unchanged positions, replacements and the appended rule. Interrupt before appending, reload and compare the intermediate filter before resuming. Restore the old targets and repeat in reverse, removing only the last rule.
5. Keep native acceptance, real drops and independent player evidence separate from browser and archive simulations.

## 0.9.0-rc.8

1. In an empty browser profile, paste two links together. Confirm no request is sent. Paste a message containing only one Maxroll planner link ending in `#2.`. Confirm that only the cleaned URL is submitted, the second profile opens and the clipboard is untouched.
2. Change the strictness and reload. Check the profile, stage and simulated hit and near miss against the decoded code. Reject clipboard permission and verify the visible code and successful retry. Confirm that skipped slots require approval before copying. Cancel a build switch and check the original is still active.
3. Compare **Fewer rules**, **All rules** and **One item** with their downloaded lists. Mark the first short rule, close and reload. Confirm that **Resume setup** opens rule two. Finish the checklist. Use **Found an upgrade?** and confirm eligible replacements in place. Changing scope or losing a target must invalidate stale progress.
4. Check narrow and desktop layouts. Treat browser and simulated results separately from Diablo IV. A match here does not establish native import acceptance or actual drop behavior.
5. Require a custom stat, Ancestral and one Greater Affix on a ring. Switch from Broad to Fill gaps. Verify the warning names the ring and requirements. Cancel, compare the original, then apply and verify other pinned slots are unchanged. In two tabs, update a checklist in the second tab and verify the first tab cannot overwrite it with **Mark entered** or **Undo last**.

## 0.9.0-rc.7

1. Paste a guide link, pin an item and copy the filter. Paste the same link under **Import another build**. Verify that continuing needs no guide request and restores the same code. Add a second saved version. Pressing Enter should focus the choices without opening either. Check that **Start fresh from site** keeps the old build in Saved builds.
2. Select two slots under **Found an upgrade?**. Expand each and verify the sample outcomes against the original and final decoded filters. Remove one, cancel and check that nothing changed. Apply both and copy. Undo and redo should each take one action. Check the 25-rule cap, Hide refusal, a partial result and the exact skipped slots.
3. Try two rings with overlapping targets. If a second target is named, verify the proposed first matching rule. Removing the named target should stop the example from highlighting in the simulation. Include both in the preview and check each item independently.
4. Complete a full manual checklist. Make an upgrade that keeps the same rule count. Confirm the expected previous filter, then replace only differing positions. Interrupt and resume after a reload. Verify a stale checklist cannot mark a replacement, a different rule count requires a fresh list and an unchanged approved refresh preserves progress.

Use an isolated browser and a clipboard substitute for automation. Keep game and player evidence separate.

## 0.9.0-rc.6

1. Copy the offline Paladin Endgame example with Show active. Choose **Found an upgrade?** and select Ring 1. Expect one of six listed stats to become two. Inspect the near miss and a qualifying example. Cancel and confirm the original build stays intact.
2. Choose **Apply only**. Check **Changes since copy**, undo, redo and reload. Deny clipboard access during a copy. Confirm the earlier copy remains available for comparison. Retry successfully and check that the exported text matches the displayed code.
3. Upgrade Ring 1 again using **Apply & copy**. Decode the code and verify the Ancestral gate. Change the build stage and confirm the ring remains pinned. Check Hide refusal, a partial export with an unresolved Helm and a second ring that still matches the first ring's misses.
4. Import a fresh linked guide. Repeat the copy and upgrade on each variant. Refresh, approve the update and switch through all variants again. Compare each code with its own earlier copy.

These checks cover simulated drops. Keep [client validation](game-pilot.md) and the [frozen RC3 study](usability.md#frozen-rc3-study) separate.

## 0.9.0-rc.5

This local candidate tests manual setup. Keep its results separate from the [RC3 study](usability.md#frozen-rc3-study) and the [game pilot](game-pilot.md).

1. In a fresh browser profile, open the offline Paladin example. Choose **Set up by hand** without copying a code. Choose **Ring 1**. Check the name, color, stat count, and specific item against **Save rule list**. Mark the rule entered and reopen the editor. The checklist should resume.
2. Move the build from Season start to Fill gaps. Reopen setup. Check that the new list starts at zero. A simulated one-stat ring should lose its highlight and remain visible. Return to the previous stage without marking a new rule to recover the old checklist.
3. Try **All rules**. Confirm the order, actions, and conditions against the decoded export. Mark a rule, reload, undo it, and press Escape. Check that focus returns to the setup button. Repeat at 375 pixels.
4. In the editor only, select Hide. Confirm the checklist blocks **All rules**. A single target must have no Hide rules and leave the editor unchanged. Restore Show. With an unresolved Helm, check the skipped slot in both the partial checklist and its text file.

Run `pnpm test` to exercise the archived profiles. The single-item regression covers 3,210 targets across 33 profiles and six stages. It checks decoded highlights and the absence of Hide. Extra simulated Greater Affixes can satisfy an overall minimum without increasing the listed stat count. These examples do not establish that a roll exists in the game.

## 0.9.0-rc.4

This test build is separate from the [RC3 player study](usability.md#frozen-rc3-study). Compare the imported Amulet with a replacement and with a note. Changing the selection must leave the saved build untouched. After confirmation, inspect the copied code for the expected one or two matching stats. Verify that another unresolved requirement still blocks full copy. Check a pinned item stage independently of the build stage.

Repeat with the keyboard at 1360 and 375 pixels. From **Review issues**, choose a replacement, tab to **Use on drops** or **Keep as note** and confirm. Check the extra-stat controls as well. Confirm that the slot, guide text and simulated result fit the screen. The [offline importer checks](development.md#check-saved-planner-pages) run separately.

## 0.9.0-rc.3

### Study rehearsal on 27 December 2026

The [frozen study ZIP](usability.md#frozen-rc3-study) matched all 20 extracted files. A fresh Maxroll import in isolated Edge exposed four Season 16 profiles. The Endgame baseline used Show and Season start. A Ring 1 exception carried into Fill gaps. The two full exports had 22 and 23 rules. Both simulated clipboard copies matched the generated codes. Both saved lists matched the decoded order, conditions and colors. None of 118 first and 128 updated example drops hid or dimmed. A Legendary ring with no listed stats stayed visible **before and after** the choice. Verify the explicit exception separately.

With network requests blocked, the moderator sheet rejected the wrong file and unlocked for the original ZIP. At 1280 and 375 pixels, synthetic records exercised keyboard navigation, practice isolation, assisted completions, return visits, safety stops, download, reload and reset. Strict readiness returned HOLD (exit 2). No player or game observations were collected.

### Upgrade and catalog checks

In a temporary Edge profile, open the public RC1, the frozen RC3 and RC1 again from separate extractions. With the launcher in smoke mode, two synthetic builds, reset states, a pinned stage, a ring exception and exact codes survived the round trip. Restoring the RC3 backup in an empty RC1 profile reproduced the JSON and code. Both builds use the same catalog. This leaves clean-machine startup, tray behavior and migrations across catalogs untested.

A fresh run of `node scripts/season-audit.mjs` matched the pinned reports across 193 native definitions, 30 Charm variants and 13 set items. The check does not resolve the Horadric mapping or verify game behavior.

### Archive and filter checks

The [release checklist](release.md#check-a-candidate) verifies the entire extraction before preparing the two observation forms. The regression suite packages identical files twice with different compression. It checks separate browser records, unchanged pilot codes and a strict hold when the archive and review change without matching observations. All test records are synthetic.

For [Horadric equipment](season-update.md#horadric-gear-and-seals), compare the otherwise identical Legendary samples. Both use the same rules because the seasonal property has no verified native mapping. Check the warning on the confirmation and in the saved list. A Rare-only Hide rule should leave that warning out.

For [manual entry](https://github.com/xKingPanda/LootForge/issues/15), compare the saved rule list with the decoded export. Confirm the actions, colors, thresholds and rule order. With a valid ring target and an unresolved Helm, require the full export to stop. Choose the partial export and check that the text names Helm, the ring matches only at the required threshold and no rule hides gear.

## 0.9.0-rc.2

[Phase 4](https://github.com/xKingPanda/LootForge/issues/13) checks the [catalog](season-update.md) against the extracted package and reports missing [release evidence](release.md) in the Windows job. Automated tests use synthetic reports to check mismatched candidates, duplicate players, assisted returns and unexpected hides. See the [compatibility matrix](compatibility.md) for the limits of provider coverage. The public rc.1 ZIP remains separate from this candidate.

## 0.9.0-rc.1

[Phase 3](https://github.com/xKingPanda/LootForge/issues/10) tests helper readiness, startup failure and cancellation, existing-save behavior and the first-filter preview. The Windows job exercises the GUI executable in smoke mode, checks repeat launches and shutdown, tests missing files and a conflicting server and checks the extracted moderator sheet. Smoke mode suppresses actual browser opening and tray interaction. A separate runner checks the downloaded archive hash and source commit. [Human evaluation](usability.md) and game acceptance are separate.

## 0.8.0-rc.1

[Phase 2](https://github.com/xKingPanda/LootForge/issues/8) adds independent item stages, [guide refresh and change review](progression.md). The automated suite exercises the 36 combinations of item and global stages, both directions of the starred Greater Affix rule, configuration restore, target replacement and variants. It compares decoded samples for threshold and affix changes and treats missing evidence as unavailable. The refresh regression compares exact codes after save and reload across the 33 archived profiles at all six stages and all three unmatched gear settings (594 comparisons).

## 0.7.0-rc.1

[Phase 1](https://github.com/xKingPanda/LootForge/issues/6) adds a decoded regression for all 30 directed gear stage changes with an explicit shared-ring exception, an unrelated miss, reset, save and reload, and variant isolation. The exact-code suite checks changed rules, hidden examples, invalid codes and partial exclusions. The Windows job builds five [game pilot](game-pilot.md) codes, checks 27 predictions and tests the extracted ZIP. Results are simulations until the relevant drops are observed in the game.

## 0.6.1 · Live Mobalytics imports in Brave

On Windows x64, Start with Mobalytics.cmd opened a dedicated Brave profile. Each pasted public link returned equipment and variants to the editor. Copy filter confirmed a clipboard export for each guide's initial selection. No site verification appeared during this run.

| Guide | Source season | Variants | Filters passed | Target samples | Protection checks |
| --- | ---: | ---: | ---: | ---: | ---: |
| [Werenado](https://mobalytics.gg/diablo-4/builds/tornado-druid-endgame-build-guide) | 15 | 3 | 54/54 | 918 | 3,672 |
| [Zealspin](https://mobalytics.gg/diablo-4/builds/zealspin-paladin-aoelena) | 15 | 3 | 54/54 | 864 | 3,456 |
| [Blazing Scream](https://mobalytics.gg/diablo-4/builds/blazing-scream-warlock-endgame-build) | 16 | 3 | 54/54 | 918 | 3,672 |
| [Firewall](https://mobalytics.gg/diablo-4/builds/sorcerer-firewall-endgame-tower-build-guide) | 16 | 2 | 36/36 | 612 | 2,448 |
| [Storm Stinger](https://mobalytics.gg/diablo-4/builds/spiritborn-storm-stinger-endgame) | 16 | 5 | 90/90 | 1,422 | 5,688 |
| Total | | 16 | 288/288 | 4,734 | 18,936 |

Check all variants compiled and decoded filters for six stages and three visibility settings. For each target it also tested whether a simulated Unique, Mythic, Codex upgrade or Greater Affix drop would be hidden under the first matching rule. This samples filter behavior. Game acceptance and real drops still need testing.

Reimport older Werenado drafts to apply the Druid Storm rank and Seal mappings. Check Hellfire Torch set bonuses manually for Blazing Scream and Firewall. After the live run, duplicate notices for identical Torch bonuses were consolidated and covered by a regression test. All 16 files in the extracted ZIP matched the package and the extracted launcher passed a local startup and shutdown check.

## 0.6.0 · Earlier companion checks

A disposable Chromium-based browser with the packaged companion imported all 16 archived variants from five simulated guide pages and rejected a mismatched guide. Two full saved HTML responses also transferred through the companion. These tests exercised the extension independently of the Brave launcher. The in-game checks below remain open.

## 0.5.0

The progression suite imports nine archived planner snapshots and switches through 33 variants. All 594 combinations of six stages and three visibility settings produced complete filters within 25 rules, with no partial exports. Tests decode the generated code before evaluating drops.

| Simulated checks | Passed |
| --- | ---: |
| Expected target highlights | 9,378 |
| Visible Seals without a highlight requirement | 324 |
| Unique, Mythic, Greater Affix and Codex protections | 38,808 |

These are synthetic samples. They cannot establish that every combination can roll or that the game accepts every code. Unknown stats, incompatible equipment and excess requirements still block full export. Missing stat preferences leave a broader target. Crafted and seasonal properties may be notes only. See [metadata scope](../data/current-season.md).

## Live links and offline use

The four public Maxroll guides for Blazing Scream, Blood Wave, Shield of Retribution and Trampleslide returned 15 Season 16 profiles in total. Each profile passed generation and round-trip validation at all six stages. The current guides differ from the 17 archived Maxroll profiles.

All five Mobalytics requests returned HTTP 403. The 16 archived variants worked offline. When a known guide fails, the editor offers its archived example explicitly. To use current data, save an HTML page containing the planner state and open it in the editor. Coverage for arbitrary links, D4Builds, Icy Veins and InfinityBuilds remains unconfirmed.

Edge checks on Windows x64 covered all 33 examples, variant switching, code comparison with a simulated clipboard, clipboard rejection, rule list download, Hide cancellation, reload, saving and loading, a live Maxroll guide and layouts at 1350 × 860 and 375 × 780. The portable smoke test checks local assets, examples, item data, version, cross-origin rejection, request limits and shutdown.

## Performance

On Node 24.22.3 the median import time for the nine saved builds was 58.4 ms over seven warm trials, ranging from 52.3 to 62.7 ms. Run `node tests/import-benchmark.mjs` from the repository. Earlier measurements were 60.8 ms in 0.4.0 and 959.0 ms at f0a8b6b. The Season 16 importer produces different results, so use these as historical context. These timings exclude network, rendering, compilation and clipboard operations.

## In-game validation

[Season 16 import failures have been reported](https://d4guides.gg/en/tools/loot-filter). Keep Show enabled and use a separate filter. If needed, choose **Save rule list**. Compare real drops in Diablo IV before relying on Hide. Track results in [issue 1](https://github.com/xKingPanda/LootForge/issues/1).

# Season 16 Windows preview checks

## 0.6.0 · Mobalytics

The browser companion opened the live Blazing Scream guide and returned three Season 16 variants. Its Hellfire Torch contributes to Flesh of Abaddon. The editor highlights the item and flags the bonus for manual inspection. After the mapping update, all 54 combinations of those captured variants, stages and visibility settings passed code round-trip validation.

The five public pages were readable in an embedded browser. Blazing Scream, Firewall and Storm Stinger showed Season 16. Werenado and Zealspin showed Season 15. The embedded browser could not load the companion. Separate browser verification interrupted live transfer testing. End-to-end live success for all five remains unconfirmed.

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

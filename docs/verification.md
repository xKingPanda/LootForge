# Windows preview checks

## 0.4.0

The local check used Node.js 24.22.3 and Edge on Windows x64. The TypeScript check, 142 tests, production build and portable smoke test passed. The portable editor uses native lazy-loaded item and aspect images with fallback icons. The Next.js image lint rule flags both elements. The production build also reports a large bundle that includes the local catalog.

- Imported the public [Shield Charge planner](https://maxroll.gg/d4/planner/i339l008#3). Confirmed the Endgame variant, 17 target slots, six stage selections, saved stage on reload, Hide cancellation, copy and code selection after clipboard denial. Checked 1350 × 860 and 375 × 780 layouts.
- Tested a failed URL followed by a valid import. [Cataclysm Starter](https://maxroll.gg/d4/planner/ydgfxw0h#1) blocked export on unresolved stats. Review focused the first issue. Keyboard activation of Crafted removed one unresolved entry.
- Tested six stages with Show, Dim and Hide using encoded and decoded rules. Checked stat thresholds, near misses, protected drops, stale safety settings and the rule budget.
- The packaged server test covers assets, item data, version, cross-origin rejection, request limits and shutdown.

## Coverage of saved planner builds

The progression suite checks 33 variants across six stages and three visibility settings. Of 594 combinations, 90 produced full filters, 486 required an explicit partial filter and 18 stayed blocked. These fixtures include difficult imports and do not estimate success rates across planner sites.

Full export remains unavailable while a target has unresolved requirements. Partial filters omit those slots and force Show. Each exported code was decoded and tested against synthetic Unique, Mythic, Greater Affix and Codex drops. The Blazing Scream Warlock Starter fixture has an incompatible off-hand and stays blocked.

## Import benchmark

Run `node tests/import-benchmark.mjs ../baseline` from this checkout with revision `f0a8b6b` checked out at `../baseline`. The script compares normalized builds before timing. It ignores generated UUIDs. It parses the same nine saved builds in memory, warms each version once and alternates run order over seven trials.

| Revision | Median for nine builds | Range |
| --- | ---: | ---: |
| f0a8b6b | 959.0 ms | 934.0–1162.3 ms |
| 0.4.0 preview | 60.8 ms | 54.4–72.3 ms |

The ratio of medians was 15.8× on this machine. Timings exclude network requests, browser rendering, compilation and clipboard access.

## Open checks

The live Mobalytics and Icy Veins examples blocked automatic retrieval. The D4Builds example returned a page without embedded gear. InfinityBuilds still needs live verification. The Season 14 catalog has partial coverage of later content. Compare representative drops in Diablo IV before relying on Hide. Track results in [issue 1](https://github.com/xKingPanda/LootForge/issues/1).

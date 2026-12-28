# Updating a season or patch

Run commands from the repository root with Node 24. Keep the previous candidate and saved configurations for comparison. A matching game build number alone cannot certify import support.

## Check the current candidate offline

```sh
node scripts/catalog-check.mjs
node --test tests/catalog-check.test.mjs
node scripts/catalog-check.mjs "../Test package/release.json"
```

Use the extracted package path in the last command. The first check reads the pinned build and two source commits in `scripts/season-audit.mjs`. It compares both season reports, [data notes](../data/current-season.md), coverage counts from source tables and known mappings including Charm aliases, Druid Seal effects, Annihilus and Focus eligibility. The package check also compares the catalog build, revision and line-ending-normalized SHA-256 of `data/current-season.json`. This digest covers that file only. Verify the ZIP checksum separately.

## Horadric gear and Seals

[Blizzard's Season 16 patch notes](https://news.blizzard.com/en-us/article/24316980/diablo-iv-patch-notes) describe a Horadric property on Legendary gear. In the pinned data, [ItemQuality](https://github.com/DiabloTools/d4data/blob/889e094f956f30355951c9250c7e079a336f62f2/json/enUS_Text/meta/StringList/ItemQuality.stl.json) names that quality “Horadric” under “Ullo Sar”. [LootFilter](https://github.com/DiabloTools/d4data/blob/889e094f956f30355951c9250c7e079a336f62f2/json/enUS_Text/meta/StringList/LootFilter.stl.json) calls the quality modifier check “Item Properties”. The [Horadric Seal](https://github.com/DiabloTools/d4data/blob/889e094f956f30355951c9250c7e079a336f62f2/json/base/meta/ItemType/HoradricSeal.itt.json) has item type 2326144 and body slot 23. Its type ID cannot identify the property on a helm.

The [JSON rebuild commit](https://github.com/DiabloTools/d4data/commit/889e094f956f30355951c9250c7e079a336f62f2) names 3.3.1.74542. Its [buildVersion.txt](https://github.com/DiabloTools/d4data/blob/889e094f956f30355951c9250c7e079a336f62f2/buildVersion.txt) still says 3.3.0.74415. These labels do not establish the native code for Horadric gear.

Run `pnpm test` for the paired Horadric and ordinary gear simulations. The compiler warns if a Hide rule can target Legendary equipment, including a slot set to **Keep matches only**. The simulator ignores the seasonal property when matching. Preserve the existing rules until [the game check](game-pilot.md#check-horadric-gear-separately) supplies evidence. Before adding a condition, compare game exports differing only in the property, verify the encoded value and test actual drops. Track the investigation in [issue 16](https://github.com/xKingPanda/LootForge/issues/16).

## Review a new snapshot

1. Open a tracking issue and work on a branch. Record the client build, platform, patch notes and the full current and previous [DiabloTools metadata commits](https://github.com/DiabloTools/d4data). Use the last reviewed revision as the comparison point. Check that the chosen metadata actually corresponds to the client build. Leave uncertain entries unresolved.
2. Update the literal `build`, `revision` and `previousRevision` pins in `scripts/season-audit.mjs`. Run `node scripts/season-audit.mjs` without write mode first. It fetches two CoreTOC indexes and selected native records. Expect a difference from the checked-in reports after a revision change. Resolve download failures or assertion failures before regeneration. The optional `--cached` flag reuses temporary files and still downloads missing ones.
3. In the isolated branch, run `node scripts/season-audit.mjs --write` to regenerate only `data/current-season.json` and `data/current-season-coverage.json`. Inspect both diffs against the new definitions. Review missing or renamed IDs, changed effects with unchanged IDs, class and rarity restrictions, set references, aliases, seasonal powers and crafted items. The audit targets selected definitions and does not rebuild all base tables. Reconcile those tables and provider mappings separately. Explain count or mapping changes with source evidence and a regression case before changing a guard.
4. Update [the notes](../data/current-season.md), the editor and manual rule season labels, and the saved-build catalog version and migrations. Reopen old builds and require review where a prior target has changed meaning. Verify unrelated profiles retain their settings. Check visible release and pilot labels for stale season or patch text.
5. Repeat the network audit without `--write`, then run the offline checks, `pnpm typecheck`, `pnpm test` and `pnpm build`. Check real guide links and archived profiles separately. Compare decoded hits, near misses, protected drops and custom item stages. Record blocked or unavailable providers.
6. [Build and extract the Windows package](portable.md), run its tests and verify the extracted manifest with the command above. Record commit, source fingerprint, catalog revision, checksum and test evidence in the PR. Any unexplained mismatch blocks promotion.
7. Repeat [game acceptance](game-pilot.md) for the new client patch. Start with the game’s own export. Stop if that control fails. Keep manual entry available and report unobserved samples as pending. Catalog checks and synthetic drops cannot replace these observations.

If results regress, keep the last reviewed package available and document the affected patch, provider or targets. Revert the affected changes through review and rerun verification before distributing a replacement. Never treat an older package as proof of compatibility with a new game patch.

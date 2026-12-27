# Updating a season or patch

Run commands from the repository root with Node 24. Keep the previous candidate and saved configurations for comparison. A matching game build number alone cannot certify import support.

## Check the current candidate offline

```sh
node scripts/catalog-check.mjs
node --test tests/catalog-check.test.mjs
node scripts/catalog-check.mjs "../Test package/release.json"
```

Use the extracted package path in the last command. The first check reads the pinned build and two source commits in `scripts/season-audit.mjs`. It compares both season reports, [data notes](../data/current-season.md), coverage counts from source tables and known mappings including Charm aliases, Druid Seal effects, Annihilus and Focus eligibility. The package check also compares the catalog build, revision and line-ending-normalized SHA-256 of `data/current-season.json`. This digest covers that file only. Verify the ZIP checksum separately.

## Review a new snapshot

1. Open a tracking issue and work on a branch. Record the client build, platform, patch notes and the full current and previous [DiabloTools metadata commits](https://github.com/DiabloTools/d4data). Use the last reviewed revision as the comparison point. Check that the chosen metadata actually corresponds to the client build. Leave uncertain entries unresolved.
2. Update the literal `build`, `revision` and `previousRevision` pins in `scripts/season-audit.mjs`. Run `node scripts/season-audit.mjs` without write mode first. It fetches two CoreTOC indexes and selected native records. Expect a difference from the checked-in reports after a revision change. Resolve download failures or assertion failures before regeneration. The optional `--cached` flag reuses temporary files and still downloads missing ones.
3. In the isolated branch, run `node scripts/season-audit.mjs --write` to regenerate only `data/current-season.json` and `data/current-season-coverage.json`. Inspect both diffs against the new definitions. Review missing or renamed IDs, changed effects with unchanged IDs, class and rarity restrictions, set references, aliases, seasonal powers and crafted items. The audit targets selected definitions and does not rebuild all base tables. Reconcile those tables and provider mappings separately. Explain count or mapping changes with source evidence and a regression case before changing a guard.
4. Update [the notes](../data/current-season.md), the editor and manual rule season labels, and the saved-build catalog version and migrations. Reopen old builds and require review where a prior target has changed meaning. Verify unrelated profiles retain their settings. Check visible release and pilot labels for stale season or patch text.
5. Repeat the network audit without `--write`, then run the offline checks, `pnpm typecheck`, `pnpm test` and `pnpm build`. Check real guide links and archived profiles separately. Compare decoded hits, near misses, protected drops and custom item stages. Record blocked or unavailable providers.
6. [Build and extract the Windows package](portable.md), run its tests and verify the extracted manifest with the command above. Record commit, source fingerprint, catalog revision, checksum and test evidence in the PR. Any unexplained mismatch blocks promotion.
7. Repeat [game acceptance](game-pilot.md) for the new client patch. Start with the game’s own export. Stop if that control fails. Keep manual entry available and report unobserved samples as pending. Catalog checks and synthetic drops cannot replace these observations.

If results regress, keep the last reviewed package available and document the affected patch, provider or targets. Revert the affected changes through review and rerun verification before distributing a replacement. Never treat an older package as proof of compatibility with a new game patch.

# In-game acceptance for Windows candidates

The game rejected its own export on Windows build 3.3.1.74542 in the [previous control](https://github.com/xKingPanda/LootForge/issues/1#issuecomment-8113706838). Repeat that control after a client update before trying generated codes.

For release evidence, [prepare the two forms](release.md#check-a-candidate) before testing. Open **Game pilot.html** in the moderator folder and verify the ZIP checksum at the top. Use the copy inside the Windows package only for practice or diagnosis. No app server is needed. All codes are synthetic fixtures generated with the candidate codec. The report stays on this page until you copy it. Record the game build in the form.

1. Note your active filter. Keep it intact. In a new filter create one rule highlighting Legendary rings. Export it, then import that unchanged code into another test filter. If the game rejects its own code, record the exact error and stop. This does not establish a generator failure.
2. Try **0**, the equivalent one-rule Loot Forge code. If rejected, record the error and stop. If accepted, compare Legendary rings against Legendary boots. Rings should highlight.
3. Use one disposable filter at a time. **A** highlights Legendary boots. **B** adds Legendary rings with Maximum Life. **C** is a partial export with the boots skipped. Compare the same criteria to fresh ground labels. Leave unseen cases pending. Stop on the first mismatch. Manual entry is diagnostic only.
4. **D is optional during individual sessions.** After A through C pass, check the saved Hide preference after a stage change. Both a Rare ring and a Rare helm should stay visible. Use naturally occurring drops. Leave unseen items pending.
5. Restore your original filter and copy the report before closing. Include exact errors or mismatches. Do not include account data. Report in [issue 1](https://github.com/xKingPanda/LootForge/issues/1).

## Measure editor limits separately

After the native self-import and pilot control 0 pass, use disposable filters. For each row below use one highlight, one condition and a one-match threshold where applicable. Start below the proposed limit. Change only the list count. Use available items in the client and keep the same selections when adding one more.

| Condition | Counts to try |
| --- | --- |
| Required affixes | 14, 15, 16 |
| Optional affixes | 14, 15, 16 |
| Specific Uniques | 9, 10, 11 |
| Talisman sets | 4, 5, 6 |

Record build, platform, class, catalog, ZIP checksum, attempted count, selectable count, saved count and reimported count in [#39](https://github.com/xKingPanda/LootForge/issues/39). Keep exported codes with private evidence. An editor refusal, a smaller available catalog and a failed import are different observations. Never bypass a UI limit. Stop on rejection or changed selections. Compare a generated two-group ring filter with the native rule order and saved IDs. Record actual drop observations separately in [#1](https://github.com/xKingPanda/LootForge/issues/1). Restore the original filter.

## Check Horadric gear separately

Season 16 equipment can have a Horadric property. A Horadric Seal occupies a separate slot. The export preview shows a simulated Horadric Legendary beside an otherwise identical ordinary Legendary. Loot Forge evaluates both using the same rules. An ordinary match can highlight either item. RC21 emits no Hide actions.

After the native control and Show cases pass, use a separate filter with no Hide rules. If the game offers **Item Properties** → **Horadric**, create a single highlight with just that property. Record the patch and compare naturally occurring Horadric and ordinary Legendary equipment of the same type. Look for non-Ancestral examples without a Greater Affix or Codex upgrade. Record each outcome separately in [issue 1](https://github.com/xKingPanda/LootForge/issues/1). Never drop valuable items to create the pair. Leave missing observations pending.

Keep the original filter intact. Stop and restore it on any mismatch. The [season audit](season-update.md#horadric-gear-and-seals) explains what remains unverified. The Rare items in D cannot establish Horadric protection.

## What a pass means

Each observed row applies only to the stated patch and candidate. All five codes have zero Hide rules. The pilot checks 27 simulated outcomes across five codes before packaging. Require the three Show imports A, B and C plus a hit, a miss, Greater Affix, Codex upgrade and Unique observations for each before calling the Show pilot complete. Keep missing evidence open. D tests visibility after a saved preference is suppressed. Separate protected-drop checks including Mythics and real guide exports remain necessary for wider claims.

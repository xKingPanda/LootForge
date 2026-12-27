# In-game acceptance for Windows candidates

The game rejected its own export on Windows build 3.3.1.74542 in the [previous control](https://github.com/xKingPanda/LootForge/issues/1#issuecomment-8113706838). Repeat that control after a client update before trying generated codes.

For release evidence, [prepare the two forms](release.md#check-a-candidate) before testing. Open **Game pilot.html** in the moderator folder and verify the ZIP checksum at the top. Use the copy inside the Windows package only for practice or diagnosis. No app server is needed. All codes are synthetic fixtures generated with the candidate codec. The report stays on this page until you copy it. Record the game build in the form.

1. Note your active filter. Keep it intact. In a new filter create one rule highlighting Legendary rings. Export it, then import that unchanged code into another test filter. If the game rejects its own code, record the exact error and stop. This does not establish a generator failure.
2. Try **0**, the equivalent one-rule Loot Forge code. If rejected, record the error and stop. If accepted, compare Legendary rings against Legendary boots. Rings should highlight.
3. Use one disposable filter at a time. **A** highlights Legendary boots. **B** adds Legendary rings with Maximum Life. **C** is a partial export with the boots skipped. Compare the same criteria to fresh ground labels. Leave unseen cases pending. Stop on the first mismatch. Manual entry is diagnostic only.
4. **D is optional.** Only after the other imports pass, use a disposable Rare ring and Rare helm both already visible under B. Stay stationary. D restricts the final Hide rule to those two Rare types after a stage change. The ring should remain visible and the helm should disappear. Return to B immediately. If labels do not refresh, leave the result pending. Never play with D active.
5. Restore your original filter and copy the report before closing. Include exact errors or mismatches. Do not include account data. Report in [issue 1](https://github.com/xKingPanda/LootForge/issues/1).

## Check Horadric gear separately

Season 16 equipment can have a Horadric property. A Horadric Seal occupies a separate slot. The export preview shows a simulated Horadric Legendary beside an otherwise identical ordinary Legendary. Loot Forge evaluates both using the same rules. A matching item can highlight, but the property alone gives no protection against Hide. Keep **Other gear** on **Show** and disable **Keep matches only** for gear.

After the native control and Show cases pass, use a separate filter with no Hide rules. If the game offers **Item Properties** → **Horadric**, create a single highlight with just that property. Record the patch and compare naturally occurring Horadric and ordinary Legendary equipment of the same type. Look for non-Ancestral examples without a Greater Affix or Codex upgrade. Record each outcome separately in [issue 1](https://github.com/xKingPanda/LootForge/issues/1). Never drop valuable items to create the pair. Leave missing observations pending.

Keep the original filter intact. Stop and restore it on any mismatch. The [season audit](season-update.md#horadric-gear-and-seals) explains what remains unverified. The Rare items in D cannot establish Horadric protection.

## What a pass means

Each observed row applies only to the stated patch and candidate. The first four codes have zero Hide rules. The pilot checks 27 simulated outcomes across five codes before packaging. Require the three Show imports A, B and C plus a hit, a miss, Greater Affix, Codex upgrade and Unique observations for each before calling the Show pilot complete. Keep missing evidence open. D tests a deliberately narrowed rule. It cannot clear general Hide for normal play. Separate protected-drop checks including Mythics and real guide exports remain necessary for wider claims.

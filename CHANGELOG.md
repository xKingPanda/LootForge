# Changelog

## Unreleased

- Restore **Generate filter** and **Have gear already?** after character creation. Hide variant names on character rows and the Classic editor button. Highlight numbers in gear descriptions and stats in blue (#44).

- Add a local character and build library with a returning-player equipment view. Record matched items, aspects, stats, Greater Affixes and item quality per build. Keep the existing editor and its saves accessible.
- Adapt highlights to the recorded gear in each slot. Prioritize first copies, missing Greater Affixes, and Codex upgrades. Check the final filter against the active targets before copying.
- Correct ring and shield stat IDs across providers. Keep a Show rule on one ring from masking an equal-priority highlight on the other.
- Accept set-only Charms, reject empty variants, and combine compatible Greater Affix alternatives within the rule limit.

## 0.9.0-rc.22 (unpublished)

- Keep separate rules when combining them would exceed provisional editor limits. Retain one Show rule for visibility-only filters.
- Check optimized conditions, manual lists and decoded output. Reject malformed fields and oversized identifiers.
- Add independent byte fixtures. Native import remains unverified and stable release stays on hold.

## 0.9.0-rc.21 (unpublished)

- Pause Hide and Keep matches only across new exports. Missed targets, unlisted slots and Horadric equipment stay visible.
- Highlight verified ordinary versions of active Mythic equipment goals. Preserve the preferred quality and individual gear settings.
- Restore unknown presets with Show. Block unsafe copy and manual output. Regenerate older filters to apply these changes.

## 0.9.0-rc.20 (unpublished)

- Paste a guide, select a variant and choose **Generate filter**. The button confirms the copy in place. If the browser blocks copying, the code appears below the button.
- Open the sliders for gear settings and previews. Use the three dots below the link for local imports, saved HTML and offline examples.

## 0.9.0-rc.19 (unpublished)

- New filters, item searches and farm plans skip disabled runewords. Live items sharing a rule or gear slot keep their highlights.
- The editor keeps the original guide. **Changes since copy** compares against the last copied code.

## 0.9.0-rc.18 (unpublished)

- **Where to farm** recommends one run for your difficulty and keys. Items you also need in the next profile take priority.
- Mark Charms and Seals **Found** without changing their highlights.

## 0.9.0-rc.17 (unpublished)

- Confirmed Unique and Mythic finds carry across profiles in the same build. Each profile keeps its own stat and Greater Affix targets.

## 0.9.0-rc.16 (unpublished)

- Selecting a compatible Starter profile now keeps the same linked goals as **Starting fresh**. The Copy button names the active profile.

## 0.9.0-rc.15 (unpublished)

- Open **Where to farm** from a build or copied filter. See boss locations, costs and the targets they share.
- Choose an item to update that slot. Compare your next profile and review a guide refresh from Quick view.
- Separate disabled Season 15 runewords from farmable items. Existing filters and saves keep their rules.

## 0.9.0-rc.14 (unpublished)

- Start with a link or an offline example. Compare the guide's early targets with the linked setup. An unfinished choice survives a restart, and reviewing temporary gear keeps Copy out of the way until you confirm or go back.
- Compare examples by slot in Quick view. A stronger two-stat roll appears only when the filter actually distinguishes it. The copy screen includes the color key for the exported rules.
- See the last changes, unfinished upgrades and whether the current filter matches the last copy. Continue on this device, review differences or undo the last batch.
- Include the armory artwork and etched slot illustrations in the offline package.

## 0.9.0-rc.13 (unpublished)

- Read the new Drop colors key in Quick view. Named targets stay gold across both rarities. Preferred Greater Affixes, stronger rolls and other matches have separate cues.
- Fit extra colors around the targets and protections in the filter. Check which slots can distinguish a second matching stat under the 25-rule limit.
- Keep existing custom colors and stat levels. Use the editor to choose between pickup colors and the classic controls. Copy again to update an existing in-game filter.

## 0.9.0-rc.12 (unpublished)

- Personalize an imported profile before the first copy. Keep one slot broad while moving another straight to Final rolls.
- Report a named find to look for better copies. A linked Unique can still lead to its Mythic version. Choose Found Mythic to focus on stronger Mythic rolls.
- Pause finished gear, Charms or a Seal and resume the same targets later. Preview the changed drops before applying a batch.
- Keep mixed selections, Undo and personalized targets through reloads and matching guide refreshes.

## 0.9.0-rc.11 (unpublished)

- Start with a guide’s early gear and keep looking for its named endgame drops. If the guide lacks a clear starting setup, review suggestions separately.
- Tighten one slot at a time as you find upgrades. Preview the change, copy it and undo it if needed.
- See the colors from the exported rules on example drops. Use spare rules for stronger matches and choose **Dim for salvage** in Quick view.
- Keep the starting setup and named goals together across a compatible guide refresh. Copy a supported talisman-only setup directly from Quick view.

## 0.9.0-rc.10 (unpublished)

- Resume your latest gear choices after switching saved builds or guide profiles. Open the last explicit save as a separate copy when you need it.
- A new guide profile starts with Show when you leave Hide. Returning to a profile that hides drops asks for confirmation before switching.
- The preferred Greater Affix color now requires a starred guide stat to roll Greater, even on long lists of alternatives. Ordinary matches keep their normal highlight.

## 0.9.0-rc.9 (unpublished)

- Select upgraded gear together, resume an unfinished selection and see which targets can advance in one filter. A blocked item can stay unchanged while others advance.
- Restore the last batch after reopening the same profile. Quick view prioritizes simulated drops for recently upgraded items.
- Reuse unchanged manual rules when a checklist grows or shrinks. Confirm the expected list before replacing rules in place or adding and removing rules at the end.

## 0.9.0-rc.8 (unpublished)

- Paste one public link directly from a shared message. Quick view opens the selected profile with a broad filter and shows two simulated drops when a verified pair is available.
- Copy from Quick view or switch to the full editor. Check skipped gear before approving partial highlights. Existing builds and local copies still ask which version to open.
- Enter fewer rules by omitting bonus color tiers from eligible manual checklists. Resume by profile and review upgrades even if you have never copied a code.
- Review the settings a stage change would replace on customized items. Pinned items keep their own requirements.

## 0.9.0-rc.7 (unpublished)

- Continue a saved build by pasting its guide link. Choose between matching versions or start fresh from the site.
- Preview several upgrades in a single filter. Apply them together, copy once and undo the whole edit in one step.
- See which other item and first matching rule still highlight a simulated drop. Add that item to the preview if you want to tighten both.
- Update only changed rules on a compatible completed checklist. Check the previous filter before confirming, resume interrupted replacements and keep matching progress through guide refreshes.

## 0.9.0-rc.6 (unpublished)

- [Update one item](docs/progression.md#update-one-item) when you find an upgrade. Preview a simulated drop that loses its highlight and one that still qualifies. Apply the change alone or copy the updated filter in the same step.
- Compare against the last successful copy for this build and variant, even after a reload or a matching guide refresh. A failed clipboard write keeps the earlier comparison.
- Preserve a pinned item's custom stat and Greater Affix requirements when you change the build stage.

## 0.9.0-rc.5 (unpublished)

- [Set up a filter by hand](docs/portable.md#enter-rules-manually) without copying a code. Start with a single item or follow the ordered rules for a full or partial filter. The checklist excludes Hide and leaves your build intact.
- Resume the last checklist for a build variant. When the rules change, the checklist starts over and shows a simulated change when it can find one.
- Fix misleading target examples when a stage requires more Greater Affixes than the guide lists. Extra rolls count toward the overall minimum only. The game export stays the same.

## 0.9.0-rc.4 (unpublished)

- [Preview a guide stat](docs/progression.md#review-imported-stats) before applying a replacement. Compare the simulated drop against keeping a crafting note. Resolving an affix now respects the item’s pinned stage. [#3](https://github.com/xKingPanda/LootForge/issues/3)

- Check saved guides from all five supported providers in CI. The [saved-page guide](docs/development.md#check-saved-planner-pages) describes the equipment data each file needs. [#2](https://github.com/xKingPanda/LootForge/issues/2)

- Prepare the [five-player RC3 study](docs/usability.md#frozen-rc3-study) against one verified ZIP. Separate practice, explicit ring choices and the manual fallback exercise. The frozen app stays unchanged. [#12](https://github.com/xKingPanda/LootForge/issues/12)

## 0.9.0-rc.3 (unpublished)

- Prepare offline game and player forms for one exact Windows ZIP. Release review checks the extracted files, ZIP checksum and both reports. Keep earlier reports for reference. [#17](https://github.com/xKingPanda/LootForge/issues/17)
- Compare ordinary and Horadric Legendary gear in the exact preview. Look for a warning before copying or manually entering a filter that can hide Legendary equipment. The seasonal property has no verified filter mapping yet. [#16](https://github.com/xKingPanda/LootForge/issues/16)
- Use **Save rule list** beside the copy button when Diablo IV rejects a code. Partial downloads name the slots they skipped. The file explains rule order and flags experimental Hide rules. [#15](https://github.com/xKingPanda/LootForge/issues/15)

## 0.9.0-rc.2 (unpublished)

- Check catalog structure and package metadata in CI. Document supported guides, season changes and rollback.
- Verify public Windows downloads and report missing game, player and release evidence before stable review.
- Track follow-up exports after gear changes on the local moderator sheet.
- Allow the browser helper to read supported www.infinitybuilds.gg links.

## 0.9.0-rc.1

- Launch the local Windows editor from Loot Forge.exe without an open terminal. Reopen or exit from the notification area. The launcher checks the runtime and avoids starting duplicate servers.
- Try an offline example and preview drops with first filter help. Existing saved builds skip the introduction.
- Check browser support on guide links. Missing or disconnected helpers fall back to a direct request when possible.
- Package an offline moderator sheet for five first-time players. Human usability and native game acceptance remain open.
- Test the extracted ZIP and verify its download before distributing the unsigned Windows preview.

## 0.8.0-rc.1

- Set stages per equipment slot and keep choices across changes to the build stage, saves and reloads. Gear plan lists independent stages and missing targets.
- Compare target changes and the first matching rule for the same simulated drops before and after a change.
- Refresh linked guides with a review step, compatible preferences, conservative visibility defaults and a separate recovery copy. Undo and redo restore the associated guide baseline.
- Keep the existing game pilot for client retesting. Native self-import failed on the previously tested Windows build 3.3.1.74542. [Client checks](https://github.com/xKingPanda/LootForge/issues/1) remain open.

## 0.7.0-rc.1

- Keep explicit “Highlight & keep others” choices across gear stages within a variant. Review newly hidden sample drops before changing to stricter settings. Reset exceptions separately.
- Decode the actual export for the editor, partial filters, Hide confirmation and result page. Preset simulations are labeled separately.
- Include a standalone game pilot and release metadata in the Windows package. Test the extracted archive in CI.
- Integrate the pending catalog, guide import, companion and equipment editor updates with the 0.6.1 verification branch.

This candidate is awaiting Diablo IV client checks. Existing saved filters cannot recover choices that an earlier version already removed. Reapply missing exceptions before copying.

## 0.6.1

Verified imports from five live Mobalytics guides in Brave and checked the Windows package. See [verification history](docs/verification.md).

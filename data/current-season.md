# Season 16 catalog checks

The [live patch notes](https://news.blizzard.com/en-gb/article/24316980/diablo-iv-patch-notes) identify build 3.3.1.74542. The audit uses the [December 15 native metadata snapshot](https://github.com/DiabloTools/d4data/commit/889e094f956f30355951c9250c7e079a336f62f2) and compares it with [the earlier snapshot](https://github.com/DiabloTools/d4data/commit/33e0bfbb5f717d3e560d14a7fb27d5a7f17fd2c0). The [LootBench export](https://github.com/ThunderEagle/D4LootBench/blob/main/src/D4LootBench.Core/Data/d4-data.json) still identifies itself as 3.1.0.72698. The application retains that base catalog and adds verified changes separately.

## Full catalog review

The separate full review compared 6,392 group 104 affix definitions with the lookup tables. Of these, 1,216 retired entries now grant a flat 100 All Stats. These stay in item notes. The editor offers 709 distinct targets. Internal effects, fixed powers, and unverified rolls do not automatically become selectable targets.

All 607 native aspect definitions were joined to their affix records and localized names. The 363 active IDs matched the [Duskforge Codex](https://db.duskforge.gg/d4/aspects/). The editor uses native item labels and class masks. It preserves 27 verified reference aliases. Historical entries without a verified replacement remain outside the selector.

The review checked 239 charm item records and 45 set conditions. Item set references and seal conditions take precedence over file-name numbering. In particular, the Necromancer_01 seal condition requires set 2297198, and the Waking Touch items reference this set. The same review corrected four Druid families. Older saves with ambiguous links or changed seal effects request review.

The 74-build regression used live Maxroll URLs and saved live planner captures for the other sites. Of 154 variants, 153 had equipment. The empty Maxroll profile produced no filter. Reimport older guides to pick up the corrected item links. No checks used the game client.

## Reproduce the season delta check

Run `node scripts/season-audit.mjs` from the repository root. This downloads the two public CoreTOC indexes and the targeted native definitions, checks their IDs and compares the computed output with both checked-in JSON files. Use `--cached` to reuse previously downloaded files in the system temporary directory. Use `--write` to regenerate the two files after reviewing changes. Neither mode changes game.json.

The coverage report counts catalog rows by category. Categories overlap. All 890 existing item IDs remain in item group 73. The 865 Unique records, 146 Charm identifiers, 45 sets, 213 linked set items and 27 original item types retain their IDs and internal names. All 1,715 audited native affix IDs remain in group 104. Two Druid Seal IDs changed meaning. For Nafain's Bestiary, 2581780 now controls Raven attack timing and 2581784 now grants damage reduction per companion. Older saved requirements for Ravens or Poison Creeper ranks require review.

The comparison found 63 added affix IDs. The 45 new Hellfire Torch records carry Set_Item_Count and contribute to sets. The other 18 stay in the audit report because native metadata alone does not establish an ordinary selectable roll. The newer index adds no set IDs or item entries named Unique. Seventeen added items lack an internal name. The audit does not infer a Unique identity for them.

## Item and affix decisions

- [Focus](https://github.com/DiabloTools/d4data/blob/889e094f956f30355951c9250c7e079a336f62f2/json/base/meta/ItemType/Focus.itt.json) and [Book Focus](https://github.com/DiabloTools/d4data/blob/889e094f956f30355951c9250c7e079a336f62f2/json/base/meta/ItemType/FocusBookOffHand.itt.json) both occupy slot 9. Normal and Legendary Focus items 1324666 and 2324771 use type 446826 and allow Warlock, Sorcerer and Necromancer. Type 1041238 excludes Warlock. Three individual crafted runewords allow Warlock on that type. These exceptions do not establish a natural drop for a finished runeword. Use ordinary Focus when looking for a Warlock Focus drop.
- Charm type 2288901 uses label 71 and slots 24 through 29. Horadric Seal 2326144 uses label 70 and slot 23. Annihilus uses the Seal type despite its internal name. The 13 pre-Torment Charm aliases use each item's actual set reference. Generic04 maps to Generic06 and Generic05 maps to Generic09.
- The 30 Magic Charm variant pairs share attribute names, parameters, formula references and class flags. Each regular counterpart also needs a positive weight, Charm label and active primary or secondary family. The ordinary Basic Skills record 2545684 lacks the family and label, so no pair was added. A shared effect does not make the two native IDs interchangeable for every rarity.
- [Magic Charm](https://github.com/DiabloTools/d4data/blob/889e094f956f30355951c9250c7e079a336f62f2/json/base/meta/Item/Talisman_Charm_Magic.itm.json) and Rare Charm both specify a forced maximum of one affix. Vulnerable Damage 2588262 and Paladin Aura ranks 2589252 both have quality mask 127, item label 71 and positive weights. The source does not enumerate every legal combination. Treat the two as alternatives on those bases.

An ID/name match checks identity. It cannot confirm unchanged effect values, all possible drops, a provider's current mapping or the behavior of an imported filter in the game. The older item descriptions and artwork remain separate reference data.

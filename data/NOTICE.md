## Planner exceptions in build 3.3.1.74542

- [Ring](https://github.com/DiabloTools/d4data/blob/889e094f956f30355951c9250c7e079a336f62f2/json/base/meta/ItemType/Ring.itt.json) carries label 19. In the [bundled affix records](native-affixes.json), only the jewelry forms of Critical Strike Chance (1829584) and Lucky Hit Chance (1829675) have that label. The corresponding general forms (1829582 and 1829596) have no matching ring labels. Both ring positions use the jewelry forms when resolving those guide stats.
- [Shield](https://github.com/DiabloTools/d4data/blob/889e094f956f30355951c9250c7e079a336f62f2/json/base/meta/ItemType/Shield.itt.json) carries label 15. Its Thorns affix (1829668) and the armor version (1829666) both grant Thorns_Flat. Only 1829668 has a matching shield label. These mappings cover the standard rolls in the pinned catalog. They do not establish special item rolls or client acceptance.
- [Barbarian seal affix 2568397](https://github.com/DiabloTools/d4data/blob/889e094f956f30355951c9250c7e079a336f62f2/json/base/meta/Affix/Talisman_SealAffix_Set_Barbarian_02_BerserkDamage.aff.json) still has BerserkDamage in its file name. Its effect is multiplicative damage against elites for Berserker's Crucible.
- [Shared Misery](https://github.com/DiabloTools/d4data/blob/889e094f956f30355951c9250c7e079a336f62f2/json/enUS_Text/meta/StringList/Affix_legendary_generic_102.stl.json) has [no eligible classes](https://github.com/DiabloTools/d4data/blob/889e094f956f30355951c9250c7e079a336f62f2/json/base/meta/Affix/legendary_generic_102.aff.json).
- [Blizzard retired passive ranks](https://news.blizzard.com/en-us/article/24267729/prepare-for-the-reckoning-lord-of-hatred-draws-near). [Oppressive 2041556](https://github.com/DiabloTools/d4data/blob/889e094f956f30355951c9250c7e079a336f62f2/json/base/meta/Affix/X1_PassiveRankBonus_Spiritborn_Talent_Generic_2_Oppressive.aff.json) now grants All Stats. Mobalytics imports keep both retired entries in notes.

# Credits and attribution

## Barbarian charm ranks

[Skill tags](https://github.com/DiabloTools/d4data/blob/889e094f956f30355951c9250c7e079a336f62f2/json/base/meta/GameBalance/SkillTags.gam.json) identify tag 116596264 as Martial. [Charm 2619776](https://github.com/DiabloTools/d4data/blob/889e094f956f30355951c9250c7e079a336f62f2/json/base/meta/Affix/Talisman_Charm_SkillRankBonus_Barb_Category_DualWield.aff.json) uses that tag. Its internal name remains DualWield.

## Maxroll item powers

The 86 entries in verified-item-powers.json pair forced item affixes with [DiabloTools definitions](https://github.com/DiabloTools/d4data/tree/889e094f956f30355951c9250c7e079a336f62f2/json/base/meta/Affix) containing eMagicType 2 and an Affix_Value attribute. Only a matching item and power pair becomes an item note. Unrecognized IDs remain reviewable.

## Season 16

See [catalog checks](current-season.md) for the pinned DiabloTools metadata, source coverage and limitations. The example library uses the archived Maxroll and Mobalytics planner data described below.

## Razorplate charm

The [Razorplate charm](https://github.com/DiabloTools/d4data/blob/33e0bfbb5f717d3e560d14a7fb27d5a7f17fd2c0/json/base/meta/Item/Talisman_Charm_Unique_Chest_Unique_Generic_100.itm.json) has a forced affix with ID 1215063. Its [native definition](https://github.com/DiabloTools/d4data/blob/33e0bfbb5f717d3e560d14a7fb27d5a7f17fd2c0/json/base/meta/Affix/Chest_Unique_Generic_100.aff.json) specifies eMagicType 2, Affix_Value_1 with parameter -1 and passive power 1215067. Imports retain it as an item power in notes and exclude it from the count of required base stats.

## October 11 requested-build audit

Ten additional Unique power records were verified against DiabloTools revision 33e0bfbb5f717d3e560d14a7fb27d5a7f17fd2c0 using native eMagicType 2 and Affix_Value attributes. Direct effects within those power definitions remain part of the power, not separately imported base stats. Hellfire Torch Set_Item_Count contributions are classified as notes. Native All Stats 2604528 and Haste 2404654 were checked against their existing audited records; ordinary Attack Speed 583206 shares the canonical 1829556 attribute signature. The supplemental records do not certify all current-client roll combinations.

This tool stands on community reverse engineering of Diablo 4's loot filter
format and datamined game data. Thanks to:

- **ThunderEagle / D4LootBench** (MIT License): the `data/*.json` files (affixes,
  uniques, talisman sets, item types) are derived from their `d4-data.json`
  (CASC-extracted affix/item/set SNO ids).
  https://github.com/ThunderEagle/D4LootBench
- **fnuecke / diablo4-loot-filter-viewer**: the protobuf schema
  (`diablo4-loot-filter.proto`) and a second independent affix id table used to
  cross-check ids. https://github.com/fnuecke/diablo4-loot-filter-viewer
- **Upsilon72 / d4-filter-generator**: original reverse engineering of the base64
  protobuf import code format and the first affix id tables.
  https://github.com/Upsilon72/d4-filter-generator
- **d4lfteam / d4lf**: reference for build site extraction and affix name
  matching. https://github.com/d4lfteam/d4lf
- **DiabloTools / d4data**: the CoreTOC SNO tables underlying the datamined ids.
  https://github.com/DiabloTools/d4data

Affix ids are datamined game data (identifiers, not creative content). Diablo 4
is a trademark of Blizzard Entertainment; this tool is unofficial and not
affiliated with Blizzard.

The `data/` JSON files incorporate data from D4LootBench, used under the MIT
License (Copyright (c) 2026 Scott Williams, ThunderEagle/D4LootBench; full text:
https://github.com/ThunderEagle/D4LootBench/blob/main/LICENSE).

## Item reference enrichment

Item names, class labels, artwork URLs and source links indexed from the 7 linked pages of https://d4guides.gg/en/database/items on 2026-09-06 (Season 14). 302 reference entries; 238 public item tooltips successfully retrieved with the site's own tooltip API and normalized to text. Missing tooltips remain explicitly unavailable. Native SNO identifiers still come exclusively from the original pinned catalog.

Artwork and game item text belong to their respective owners (Blizzard Entertainment); D4Guides is the reference source. Artwork is loaded from its original public URL, with equipment-symbol fallback. These reference descriptions are not advertised as Blizzard-verified.

## September 2026 aspect references
497 aspect index records from https://d4guides.gg/en/database/aspects (Season 14 / reference page reports patch 3.1.3, September 5, 2026). Effect excerpts are reference text, not native conditions. Complete descriptions remain source-linked. Aspect icon URLs follow the observed Mobalytics assets/diablo-4/icons/aspects paths; unavailable artwork falls back. Game artwork belongs to Blizzard and respective owners. No artwork ownership is claimed.


## Release-candidate talisman and weapon correction

Native source: DiabloTools/d4data, revision `8997ccd89f696b7c3d37105741d9fa25ff0c8965`, inspected September 6, 2026.
https://github.com/DiabloTools/d4data/tree/8997ccd89f696b7c3d37105741d9fa25ff0c8965/json

- `talisman-affixes.json`: 77 Charm and 17 Seal affixes with active native `Talisman_Charm_PrimaryAffixes`, `Talisman_Charm_SecondaryAffixes`, or `Talisman_Seal_Normal` families. IDs, class restrictions and category are checked against individual `json/base/meta/Affix/*.aff.json` records. Old family-less prototypes and Unique powers are not advertised as randomly selectable normal affixes. Labels are normalized from native names; Shadow/Darkness is a provider terminology alias.
- `unique-charms.json`: 122 item records from `json/base/meta/Item/Talisman_Charm_Unique_*.itm.json`. Names are joined to the base catalog using the item's explicit equipment-collision references, never a same-name weapon ID. Class restrictions come from each native item record.
- Flail 2312856, Glaive 1462897 and Quarterstaff 1495597 are checked against native ItemType records, not inferred weapon IDs.
- The equipment affix catalog also includes two skill rank entries previously omitted from the base affix list.

This supplements the older pinned base catalog; it does not establish exhaustive live-client legality for every item/roll combination. Future patches require another data audit. No in-game QA is claimed.

The upstream equipment lists contain two Grenade Skills rank SNOs with the same visible name and skill-tag attribute (0x002782B1 and 0x00280BA3). Name-only imports remain explicitly unresolved rather than choosing an arbitrary ID. Exact native identifiers remain selectable; current-patch drop verification is required to retire or combine the variants.


## September 8 importer and visibility hardening

The same pinned DiabloTools revision above supplies `native-items.json` (771 item type/class records), `native-affixes.json` (native attribute/parameter signatures and classification metadata), `affix-variants.json` (six enhanced-stat equivalents with matching native attribute/parameter and family), `charm-identifiers.json`, and `seal-bonuses.json` (254 Seal legendary-family stat records). Seal bonus names include their set identity to avoid ambiguous name-only matching. Native passive powers are retained as import notes, not desired base affixes.

`unique-roll-affixes.json` adds the verified Resource Generation and Unique Charm Maximum Resolve records. Their lack of normal-roll families means they are offered only with a Unique item selected. This is a conservative restriction, not evidence of complete per-Unique roll eligibility. Native slot legality and obsolete seasonal variants still require a complete live-client audit; the pinned catalog is not a guarantee that every record currently drops.

Real regression fixtures were retrieved September 8 from the user-supplied Mobalytics Lightning God and Maxroll Cataclysm builds. The D4Builds fixture is the returned page shell, with styles removed. Icy Veins table fixtures test the supported parser contract; live retrieval returned HTTP 403 and is not certified.

## September 9 passive-name compatibility audit

Inspected these records at the existing pinned revision; none was added as a skill-rank mapping because its attribute is Plus_All_Stats, not the requested passive rank. All three have nWeight 0 and nItemPowerMin/Max 1. This does not establish a current replacement identifier.

- [Envenom](https://raw.githubusercontent.com/DiabloTools/d4data/8997ccd89f696b7c3d37105741d9fa25ff0c8965/json/base/meta/Affix/PassiveRankBonus_Druid_15_Envenom.aff.json), SNO 1323738.
- [Quickshift](https://raw.githubusercontent.com/DiabloTools/d4data/8997ccd89f696b7c3d37105741d9fa25ff0c8965/json/base/meta/Affix/PassiveRankBonus_Druid_Shapeshifting_T4_N1_Quickshift.aff.json), SNO 1092186.
- [Resonance](https://raw.githubusercontent.com/DiabloTools/d4data/8997ccd89f696b7c3d37105741d9fa25ff0c8965/json/base/meta/Affix/PassiveRankBonus_Druid_NatureMagic_T3_N2_Resonance.aff.json), SNO 1092184.

## September 16 Maxroll Shield Charge audit

Source planner discovered in the supplied guide: https://planners.maxroll.gg/profiles/load/d4/su4bft0q. Fixture maxroll-shield-charge.json retains the source profile names, class, active profile, item assignments and item metadata; unrelated skill/paragon content is omitted.

Audited all 18 X2_*_Greater affixes in the same pinned DiabloTools revision 8997ccd89f696b7c3d37105741d9fa25ff0c8965. Canonical IDs were matched by exact native attribute/parameter signature to one bundled base affix; non-null family names were also compared with individual base records. Expanded affix-variants.json across all four core stats, damage types/multipliers, life, armor and life-on-hit. No additive/multiplicative conflation or value-based GA guessing.

Added native power metadata for 2476979 (1HSword_Unique_Paladin_002, Legendary family, Affix_Value_1/2). This is retained as a Unique Charm power note, not a desired base affix.

Added S04_Thorns_Shields 1829668 as the distinct selectable Thorns (Shield) affix, restricted to Off-hand. Its Thorns_Flat attribute and GearAffix_Thorns_Shields formula were verified in the pinned native record. It is not relabeled as a Greater Affix or replaced with ordinary armor Thorns.

## v0.3.1 refinement audit

Native supplement checked against DiabloTools revision 33e0bfbb5f717d3e560d14a7fb27d5a7f17fd2c0 (September 16, 2026). The original base catalog remains unchanged for saved-build compatibility. D4LootBench's current base records matched the bundled base. Reference catalogs were read from D4Guides; image URLs were individually checked rather than constructed at render time.

Added 31 normal-family affix entries, 9 named Unique equipment records and 24 named Unique Charm records. Magic-only Charm IDs are exposed only for Magic Charms. Percentage and flat resource-restoration IDs are distinct. x% markers require native multiplicative attributes. Runeword, inherent and explicitly seasonal metadata is retained as notes rather than desired base affixes.

All 497 reference aspects have image-manifest entries: 363 image URLs, 134 category fallbacks. Of these aspect catalog IDs, 441 appear in the pinned native affix table; 56 reference IDs are not certified native IDs. Aspect IDs are display/import metadata, not emitted as native filter conditions. Name resolution prefers a single verified native candidate; genuinely ambiguous matches are flagged rather than guessed.

The audit is not exhaustive current-drop certification. Public reference indexes contain legacy and prototype data. See PROGRESS-CHECKPOINT.md for unresolved counts and excluded seasonal records. Native tables do not prove every class/slot/item-specific roll is legal.

## v0.3.2 continuation

Consolidated 23 reference-site aspect IDs only where name, source URL, class and category match one verified native counterpart. The shared catalog now serves search, name import and old-ID artwork; saved IDs remain compatible. Thirty-three canonical reference aspect records still have IDs absent from the pinned native Affix table; they remain reference metadata, never emitted as native conditions.

Read all 43 forced-affix references from the newly audited item definitions at the same pinned revision. Added native affixes 2667030 (Proc_Flat_Element_Damage_On_Hit, fire parameter 1) restricted to The Furnace item 223465, and 2666102 (Gold_Find) restricted to Squirt's Blouse item 2647150. No generic gear or unrelated Unique item may select these records. Updated classification metadata for referenced powers.

Shared Lucky Hit wording normalization removes only recognized proc percentages/duration prose and preserves effect, element and resource-unit distinctions. It does not fuzzy-map unidentified effects or merge multiplicative and additive stats. Twenty formerly unmatched reference labels now resolve; 128 remain unreconciled. Native presence and reference-site labels do not establish drop legality. The Abyss Damage reference, for example, calls it non-tempered while the native name table exposes tempered and Seal-set counterparts; this is retained as a source conflict rather than inventing a base affix ID.

## v0.3.3 native item reconciliation

At the same pinned DiabloTools revision, matched 85 additional reference item entries to native Name labels and Unique quality metadata (20 distinct names). Seasonal records preserve native IDs and classes, including Book Focus 1041238, Phase Blade 2676430 and Berserker Axe 2686551. This is identity coverage, not certification that crafted Runewords drop naturally. Seven unmatched references remain excluded.

The complete native Tempered_ name table supplies 2,144 classification IDs. Referenced Unique properties were expanded to 152 checked records; secondary stats remain notes. Grenade Skills records 2589361 and 2624419 have different minimum powers and formula variants, so a shared display name cannot justify merging them.

## v0.3.4 identifier handling

No new game records added. Existing 18 verified Greater aliases now resolve consistently from decimal, hexadecimal, internal names and wrapped Affix_...aff names, preserving native identity and Greater state. Unrecognized identifiers remain unresolved.

## D4LootBench license

MIT License

Copyright (c) 2026 Scott Williams

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.

# Filtering specification

## Equipment workspace

The workspace builds a temporary plan from the selected variant and its saved gear. It counts each active stat once. A different named item or aspect in the same slot has a separate record. The classic editor keeps its explicit settings.

| Situation | What gets highlighted |
| --- | --- |
| Untracked Legendary slot | Two listed stats, or one if the guide lists just one. A leveling variant also accepts a Rare or Legendary with one listed stat until you record stats or Ancestral gear. |
| Recorded stats | Aim for one more listed stat, up to four or the guide's available count. Once you mark Ancestral, the replacement must also be Ancestral. |
| Wanted Greater Affix | Prefer a guide star you lack. If those are covered, prioritize missing stats, then listed stats you have yet to star. A wanted star can qualify with the current match count. An unrelated star cannot satisfy this rule. |
| Missing aspect | A Codex upgrade on a compatible requested base gets a lower priority than a stat match. The game condition cannot identify the exact aspect. Checking the aspect removes that extra lead. A base with no listed stats or power target uses Codex upgrades only. |
| First copy of a named item | Match by exact ID without a stat requirement. Include Mythic versions and verified ordinary counterparts. Checked stats alone never prove ownership. |
| Named item in hand | Look for Ancestral or Mythic copies. After an Ancestral find, look for a closer stat match or a Mythic. After a Mythic find, highlight further Mythic rolls of that item. |
| Charm or Seal | Match named items by identity. A set alone can identify a Charm. Where a set and stats are both specified, require that set and a listed stat. |

Gold marks named targets, mint marks preferred Greater Affixes, blue marks strong matches, and teal marks possibilities. A highlight invites inspection. The game cannot compare every roll or power with your equipped item.

The compiler groups exact IDs with matching quality requirements. It reserves room for wanted Greater Affixes and Codex upgrades before extra color distinctions. Close to 25 rules, a wanted Greater Affix can qualify on its own. The generator never drops a base target to fit a bonus. Before copying, it decodes the actual output and tests a candidate for every active target. Empty variants, unresolved requirements, and missing target highlights block copying.

Ring Critical Strike Chance and Lucky Hit Chance use the jewelry IDs. Shield Thorns uses its shield ID. Older workspace records use these mappings during generation without rewriting the save. See [catalog notes](../data/NOTICE.md).

## Shared safety rules

The compiler emits Show and Highlight actions only. Dim is a gray highlight. A drop without a matching rule stays visible in the model. These guarantees apply to new Loot Forge outputs, including manual plans. They cannot change a filter already in Diablo IV.

| Input | Result |
| --- | --- |
| Any Unique or Mythic, including an unrelated item or a missed affix threshold | Visible. A failed highlight never triggers Hide. |
| Active Mythic gear goal or linked watch with an ordinary record for the same native ID | Try the preferred quality first. Highlight the ordinary Unique by identity even with zero Greater Affixes. Never infer siblings from similar names. |
| Ordinary or either-quality target | Honor the selected threshold. A near miss stays visible. Explicit Show, paused targets and confirmed finds retain their customization. |
| Greater Affix or Codex upgrade | Visible. Preferred stars and stage thresholds influence emphasis. A Greater Affix alone does not prove an upgrade. |
| Unknown affix, missing slot or incomplete variant | Block unresolved full output. Offer a reviewed partial list only when ready targets can stand alone. Keep skipped requirements editable. Never invent gear for an empty profile. |
| Disabled seasonal ID | Omit it before budgeting rules. Retain live IDs and the editable source. An empty list of retired IDs must never turn into a whole-type match. |
| Horadric property | Match supported gear conditions only. Unmatched equipment stays visible, including Horadric Legendaries. A Horadric Seal is a separate item type. |
| Legacy Hide, category Hide or low-rarity Hide | Pause hiding without changing the stored preference. Apply Show for that fallback. Explicit Dim remains available. |
| Keep matches only | Highlight matching items and leave the rest visible. The paused setting adds no starred requirement. |
| Unknown legacy preset | Recover as Loose with Show, or retain a valid saved stage with Show. Preserve original labels and visibility in `restoredFrom`. Malformed or incompatible configurations can still require manual review. |

## Order and checks

The first matching rule determines simulated appearance. Specific Mythic Seal highlights precede the Seal guard. Linked goals and stronger target highlights take priority. Insert the ordinary counterpart fallback before any Show or Dim rule that could intercept a matching roll. Both ring positions share one native type. Either target can match a ring. Keep-visible exceptions precede general Dim. Optional color levels can give way to the 25-rule budget. Block over-budget exports rather than dropping requirements.

The standard stage matrix is diagnostic. For the actual selection, inspect the effective build including slot overrides and any reviewed partial selection. Reject unsafe visibility before and after optimization. Encode and decode the final rules, require ordered equality and reject any Hide or unknown action. Check ordered identity, rarity and type conditions for an unconditional ordinary counterpart highlight. Even a conditional Show can block a stronger roll. A failure blocks copy or download and must explain recovery. Test rule structure independently of simulated outcomes.

**Examples.** Ordinary Fists of Fate can highlight for a Mythic goal even with three desired stats and one Greater Affix. An Ancestral Deathgrip missing a starred roll stays visible in Best-in-Slot. The filter cannot judge a superior Unique power roll.

## Export limits

| Check | Bound | Evidence |
| --- | --- | --- |
| Rules | 1 to 25 | [Blizzard filter guide](https://news.blizzard.com/en-us/article/24267729/prepare-for-the-reckoning-lord-of-hatred-draws-near) |
| Greater Affix count | 1 to 4 when present | [Editor reference](https://d4guides.gg/en/tools/loot-filter) |
| Required and optional affixes | 15 IDs per group | Provisional |
| Specific Uniques | 10 IDs | Provisional |
| Talisman sets | 5 IDs | Provisional |

The [editor reference](https://d4guides.gg/en/tools/loot-filter) and [D4LootBench](https://github.com/ThunderEagle/D4LootBench/commit/d1acb9b2863a2afc3d833646b10d9dbf1aee5919) inform the list bounds. Client measurements remain [open](https://github.com/xKingPanda/LootForge/issues/39). Item types have no established list bound here.

Keep separate rules when a union would exceed a bound. Two one-of-eight affix groups can remain two rules. Splitting one two-of-sixteen condition would change matching across groups, so block that export. Group ordinary Unique fallbacks in batches of ten before the rule budget is applied. If optimization removes every redundant Show rule, retain the Unique and Mythic guard.

Reject duplicate condition types, invalid IDs, incompatible parameters and impossible thresholds. Apply the same checks to final rules, decoded output and manual lists. A failed check must preserve the editable build. The supported decoder rejects unknown fields and unsupported set/item pairs instead of discarding them. It accepts both packed and unpacked ID lists.

## Evidence and limits

[Blizzard describes Horadric effects on Legendary gear](https://news.blizzard.com/en-gb/article/24316979/advance-the-war-against-death-in-season-of-tyraels-gambit). The [pinned catalog](../data/current-season.md) supplies item data. Neither establishes a verified wire value for the Horadric property. No speculative condition is emitted. The [pilot](game-pilot.md) separates client observations from automated checks.

Phase 2 still needs versioned client results for list limits, optional-affix semantics and import acceptance. Phase 3 covers unresolved provider and equipment eligibility discrepancies. One default policy is planned for Phase 4. The current implementation retains legacy presets and optional stages.

# Filtering specification

## RC21 behavior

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

## Evidence and limits

[Blizzard describes Horadric effects on Legendary gear](https://news.blizzard.com/en-gb/article/24316979/advance-the-war-against-death-in-season-of-tyraels-gambit). The [pinned catalog](../data/current-season.md) supplies item data. Neither establishes a verified wire value for the Horadric property. No speculative condition is emitted. The [pilot](game-pilot.md) separates client observations from automated checks.

Phase 2 covers condition-list limits and native compatibility. Phase 3 covers unresolved provider and equipment eligibility discrepancies. One default policy is planned for Phase 4. The current implementation retains legacy presets and optional stages.

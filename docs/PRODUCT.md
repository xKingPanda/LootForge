# Product specification

Loot Forge helps Diablo IV players turn a supported public build guide into a reliable loot filter with as little setup as possible. It serves players starting a build and players refining individual targets.

## Primary experience

On the equipment branch, create a character with a name and a supported guide link. After creation, select a variant and choose **Generate filter** or **Have gear already?** to record equipment first. Returning characters open directly on their gear. Character rows show the active build without a separate variant label. Numerical values in aspect effects and stats appear in blue. The logo returns to Characters. Switch build opens that character's saved plans. Use the three-dot menus to rename or delete. The classic editor button is hidden. Its separate saves remain intact.

The equipment workspace remembers the last active character and plan in this browser. A green check marks the requested aspect or named item. Matched stats alone light up the slot. Stars show Greater Affixes. The two optional tier controls indicate Ancestral and Mythic quality. Selecting a higher tier for a named Unique also marks that Unique owned. Switching guide variants restores entries for the same target and keeps replacements separate.

**Generate filter** uses the active variant and the gear recorded for that plan. It adapts each slot independently. Clearing a slot restores its guide defaults. Generation leaves the imported guide and all saved gear intact. The [matching policy](FILTERING.md) explains how to interpret the highlights.

Paste a build URL. Confirm a variant when needed. Generate the filter, copy the code and return to Diablo IV. A successful clipboard write can combine generation and copying. Show actionable exceptions before export. Preserve a manual route when the clipboard or game import fails.

## Product principles

- Treat the guide as a goal. Highlight candidates for inspection. Only the player can decide whether a drop improves their equipment.
- Keep all Uniques and Mythics visible. Highlight verified ordinary versions of desired Mythic items. Greater Affixes are signals of interest. Missing or ambiguous information calls for more visibility.
- Preserve saved builds, individual edits and intentional exceptions. Keep unresolved guide requirements available for review. Never discard them silently to make a filter fit.
- Check the actual output. Label simulations and distinguish them from observations on a specific game build. See the [filtering specification](FILTERING.md).
- Automate routine choices. Keep the editor, comparisons, personalization and manual setup optional. Consolidate existing capabilities before adding another path. Preserve working behavior unless a documented reason warrants a change.

## Boundaries and priorities

The primary flow requires no equipment tracking, screenshots, progression selection or detailed configuration. Automated upgrade verdicts, mandatory gear inventories, screenshot analysis and exhaustive tuning are outside its scope. The native rules cannot compare a drop with a player's worn gear or reliably express every guide note. Import acceptance depends on the client.

Evaluate proposals against these principles and the [roadmap](../ROADMAP.md). Prioritize preventing hidden loot and data loss, then correct matching and export reliability, then fewer steps. Document consequential tradeoffs in the [decision records](decisions/001-loot-safety.md).

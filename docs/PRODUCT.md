# Product specification

Loot Forge helps Diablo IV players turn a supported public build guide into a reliable loot filter with as little setup as possible. It serves players starting a build and players refining individual targets.

## Primary experience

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

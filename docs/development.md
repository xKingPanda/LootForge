# Developing Loot Forge

The React editor and the importer adapters produce the same TypeScript build model. This lets a manually selected item and an imported item follow the same rules through export.

Review the [contributor guide](../AGENTS.md) before changing behavior.

## From a build to a code

1. `app/api/import/` checks planner hosts and redirects. `importers/` extracts equipment and variants, then resolves names against the catalog in `data/`.
2. `components/forge/` lets players adjust slot targets and resolve ambiguous stats. `storage/` keeps editable builds in browser storage.
3. `filter/compiler.ts` creates an ordered rule list. `filter/optimizer.ts` combines compatible rules. Order matters because the first matching rule determines a drop's appearance.
4. `filter/preview.ts` evaluates sample drops. `validatedExport` in `filter/export-check.ts` checks the actual selection against the output of `filter/codec.ts`. Keep preset simulations separate.

## Check a change

After [installing dependencies](../README.md#run-from-source), run

```sh
pnpm lint
pnpm typecheck
pnpm test
pnpm build
pnpm start
```

TypeScript should exit without diagnostics. The tests cover the native reference export, planner parsing, rule behavior, saved configurations and editor interactions. The production server should open the build editor at the printed address.

For a rule change, add a regression test with a matching item and a near miss. Check both outcomes in the simulator. For a catalog change, record the source revision in [the data notes](../data/NOTICE.md) and leave unknown IDs unresolved.

## Check saved planner pages

When a link fails, select one public setup and wait for its gear to load. Save the rendered page as a single `.html` or `.htm` file up to 5,000,000 bytes. In Loot Forge, choose **Open saved HTML**. Check the selected variant and each equipment slot before copying. A page that contains only a link or loading screen cannot supply the missing gear.

| Provider | What the file needs |
| --- | --- |
| Maxroll | One embedded planner with its profiles and item records |
| Mobalytics | The public build URL and its embedded equipment data |
| D4Builds | Rendered stats for one selected loadout per file |
| Icy Veins | Gear tables with slot and affix headings |
| InfinityBuilds | A supported build URL and embedded gear variants |

If a stat remains unresolved, review it before generating a full filter. If a page lacks the required data, use a direct planner link or enter the equipment manually. See [supported links and recovery options](compatibility.md#if-the-link-fails).

The [synthetic HTML fixtures](../tests/fixtures/planners/) exercise all five providers offline. Run `pnpm test` to check names, slot assignments, unresolved stats and missing data. The Mobalytics checks compare each saved page with the equipment data the helper would transfer. Two additional comparisons run when local historical captures are available. Keep those raw files outside Git. Report live guide checks separately.

## Reporting import problems

Include the app version, planner, build variant, expected item and observed result. Use a public example or a minimal fixture. Remove account details, private links and session data before attaching files.

## In-game validation

Follow the [native control](game-pilot.md) first. Stop on rejection. Import into a separate filter. Record the game patch and compare the simulator with a target item, an unrelated drop, a Greater Affix and a Codex upgrade. Keep the original filter until the results agree.

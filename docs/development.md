# Developing Loot Forge

The React editor and the importer adapters produce the same TypeScript build model. This lets a manually selected item and an imported item follow the same rules through export.

## From a build to a code

1. `app/api/import/` checks planner hosts and redirects. `importers/` extracts equipment and variants, then resolves names against the catalog in `data/`.
2. `components/forge/` lets players adjust slot targets and resolve ambiguous stats. `storage/` keeps editable builds in browser storage.
3. `filter/compiler.ts` creates an ordered rule list. `filter/optimizer.ts` combines compatible rules. Order matters because the first matching rule determines a drop's appearance.
4. `filter/preview.ts` evaluates sample drops. `filter/codec.ts` encodes and decodes the native filter format.

## Check a change

After [installing dependencies](../README.md#run-locally), run

```sh
pnpm typecheck
pnpm test
pnpm build
pnpm start
```

TypeScript should exit without diagnostics. The tests cover the native reference export, planner parsing, rule behavior, saved configurations and editor interactions. The production server should open the build editor at the printed address.

For a rule change, add a regression test with a matching item and a near miss. Check both outcomes in the simulator. For a catalog change, record the source revision in [the data notes](../data/NOTICE.md) and leave unknown IDs unresolved.

## Reporting import problems

Include the app version, planner, build variant, expected item and observed result. Use a public example or a minimal fixture. Remove account details, private links and session data before attaching files.

## In-game validation

Import into a separate filter. Record the game patch and compare the simulator with a target item, an unrelated drop, a Greater Affix and a Codex upgrade. Keep the original filter until the results agree.

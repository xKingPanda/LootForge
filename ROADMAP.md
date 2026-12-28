# Loot Forge roadmap

The [product specification](docs/PRODUCT.md) sets priorities. Track implementation in [issues](https://github.com/xKingPanda/LootForge/issues) and the [Phase 2 milestone](https://github.com/xKingPanda/LootForge/milestone/2). Stable release remains [on hold](docs/release.md).

| Phase | Objective | Depends on | Complete when |
| --- | --- | --- | --- |
| 1. Filter safety and regression prevention | Protect loot and existing builds | RC20 reproduction cases | Actual exports pass the [safety guarantees](docs/FILTERING.md), regressions, package checks and integration review. |
| 2. Export verification and native compatibility | Establish what the game accepts | Safe generated output | Final condition limits and encoding have independent checks and a recorded client compatibility result. |
| 3. Import accuracy and equipment identification | Preserve guide meaning | Validated representation | Provider fixtures verify variants, slot eligibility, IDs and unresolved requirements. |
| 4. Filtering engine consolidation | Use one default matching policy | Verified imports and exports | All entry points agree on the same targets and retain intentional customization. |
| 5. Interface simplification | Reduce required decisions | Consistent policy | Players can generate and copy directly, recover from errors and reach optional controls when needed. |
| 6. Release validation | Establish readiness on the exact candidate | Previous phases | Package, native and player evidence meet the [release checklist](docs/release.md) and a maintainer approves release. |

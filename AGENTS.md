# Contributor guide

1. Read [Product](docs/PRODUCT.md), the [roadmap](ROADMAP.md), the [active milestone](https://github.com/xKingPanda/LootForge/milestones) and related issues before changing behavior.
2. For matching or exports, read [Filtering](docs/FILTERING.md). Review the [visibility](docs/decisions/001-loot-safety.md) and [default policy](docs/decisions/002-default-policy.md) decisions.
3. Trace existing paths first. Extend the shared implementation and avoid conflicting controls or policies. Preserve user data and keep changes within the active scope.
4. Reproduce defects with deterministic regression tests. Check actual user output, including decoded rules, independently of standard simulations. Follow [development checks](docs/development.md) and review the complete diff.
5. Update the authoritative document when behavior changes. Report limitations and separate automated evidence from in-game observations. Respect the [release hold](docs/release.md).

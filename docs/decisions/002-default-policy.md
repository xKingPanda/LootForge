# 002. One default policy and optional controls

**Status** Accepted direction. Consolidation is planned for Phase 4.

**Context** Legacy presets, progression stages and slot controls can produce different answers for the same guide. Requiring players to reconcile them delays the first usable filter.

**Decision** Move toward one default policy shared by all generation paths. Keep advanced controls optional. Reuse existing matching and export components and preserve old saves during migration.

**Reasoning** A shared default reduces contradictory results and makes regression coverage easier to understand. Players can still adjust individual goals when needed.

**Tradeoff** Migration requires comparison fixtures and careful handling of exceptions. The safety change alone does not remove the old engines.

**Reconsideration** Consider a separate workflow only if observed player needs cannot be met by the shared policy and optional settings, and both paths can meet identical safety checks.

# 001. Visibility before strictness

**Status** Accepted for RC21. Applies to saved and newly generated filters.

**Context** A guide describes intended gear. The generator lacks the player's equipped rolls and cannot evaluate every Unique power. A strict miss can still be valuable. Legacy broad rules hid such drops in simulation.

**Decision** Keep valuable drops visible and restrict destructive output. Use highlights to express interest. An ordinary version of a sought Mythic can be useful before the preferred quality drops. Use verified item identity for that fallback and preserve the preferred rarity on stronger matches.

**Reasoning** A player can inspect an extra label. A suppressed candidate can pass unnoticed. Uncertain seasonal semantics make broad hiding particularly risky.

**Tradeoff** Extra labels and an occasional additional rule consume screen space and rule budget. Retain dormant preferences so the player can recover them.

**Reconsideration** Review destructive behavior only with reliable native conditions, observed protected and unmatched drops, explicit user intent and regressions across every export path. Revisit upgrade claims only with trustworthy evidence of the player's actual gear and relevant roll comparisons.

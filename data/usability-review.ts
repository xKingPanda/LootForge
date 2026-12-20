export const usabilityReview = [
  {
    done: true,
    title: 'Sample-drop simulator',
    why: 'Try a target, junk item, unrelated Greater Affix, Codex upgrade or Mythic before copying a code.',
  },
  {
    done: true,
    title: 'First-match trace',
    why: 'The simulator names the exact rule responsible for a drop’s appearance, making rule priority understandable.',
  },
  {
    done: true,
    title: 'Safety rules after target highlights',
    why: 'A catch-all keep rule cannot swallow the special appearance of a desired Greater Affix item.',
  },
  {
    done: true,
    title: 'Cross-tab overwrite protection',
    why: 'Autosave pauses when another tab changes the workspace, so two sessions cannot silently overwrite each other.',
  },
  {
    done: true,
    title: 'Isolated saved-build recovery',
    why: 'One unreadable saved build does not reset the active build or prevent other valid builds from loading.',
  },
  {
    done: true,
    title: 'Downloadable recovery copies',
    why: 'Original unreadable storage is retained for recovery rather than lost during automatic repair.',
  },
  {
    done: true,
    title: 'Pinned tooltip snapshots',
    why: '238 bundled tooltips remain usable even if the reference database is offline or blocks requests.',
  },
  {
    done: true,
    title: 'Per-item provenance',
    why: 'Every available item reference links to its source and names its season, making stale data easier to spot.',
  },
  {
    done: true,
    title: 'Reference-only stat labels',
    why: 'An effect with no verified native affix identifier is distinguished from an enforceable Greater Affix condition.',
  },
  {
    done: true,
    title: 'Minimum item-power targets',
    why: 'A player can look for higher-power bases without inventing a full affix wish list.',
  },
  {
    done: false,
    title: 'Patch-to-patch data comparison',
    why: 'Show added, removed and changed native identifiers before migrating a saved build; this needs a second verified catalog.',
  },
  {
    done: false,
    title: 'Native-code inspection mode',
    why: 'Inspect an existing in-game code without trying to force every native rule into an equipment target.',
  },
  {
    done: false,
    title: 'Per-target rule-cost attribution',
    why: 'Show precisely which Greater Affix pool consumes the rule budget, beyond the total count already displayed.',
  },
  {
    done: false,
    title: 'Saved drop regression packs',
    why: 'Keep a player’s representative real drops and check them against every future filter change.',
  },
  {
    done: false,
    title: 'Provider drift fixtures',
    why: 'Track changes in each planner’s published data structure so an upstream format change is caught before users encounter it.',
  },
];

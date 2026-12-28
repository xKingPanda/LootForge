# Season 16 farming routes

Checked December 27, 2026 against build 3.3.1.74542.

[OP.GG](https://op.gg/diablo4/boss-loot-tables) supplies native item names and individual source links. [D4Clock](https://d4clock.com/bosses.html) corroborates each boss list, location and cost. Keys open hoards. Astaroth and Bartuc use activity entry items. Bartuc also requires 666 Burning Aether.

| Route                                   | Item IDs |
| --------------------------------------- | -------: |
| 11 specific bosses                      |      247 |
| Shared Uniques without a dedicated boss |       18 |
| Shared Iconic Mythics                   |       13 |

OP.GG lists 11 direct targets in its shared pool too. Each keeps its specific route. Shared drops have no assigned individual boss. These tables describe opportunities, with no odds or guarantees. A matching name on a different item type, including a Charm, does not qualify.

## Verify

Run `node scripts/farm-sources.mjs` after installing project dependencies. It checks both live sources against the local catalog and compares the result with [farm-sources.json](../data/farm-sources.json). The app reads the bundled result offline.

For a repeatable check, save the [OP.GG HTML](https://op.gg/diablo4/boss-loot-tables) as `op.html` and the [D4Clock data](https://d4clock.com/bosses.json) as `d4clock.json` in one directory. Add `--from <directory>` to read those files. Add `--write` to regenerate after reviewing any changes. The checker rejects conflicting IDs, names, locations and costs. Recheck the season and game build before updating the pinned values.

## How to read the list

The first bosses cover the most pending named targets. Ties favor items needed for the linked profile. The list uses your recorded upgrades. It cannot see your inventory or predict which run will drop an item. A paused goal is still missing if the linked setup requires it and you have not recorded a suitable drop.

**Now** follows the active profile. Select a row with an arrow to review an upgrade. The linked profile shows missing named items at the quality it asks for. Switching profiles uses the existing saved settings and Hide review. Refresh only runs on request.

## Other sources

- [Mythic Seals](https://infinitybuilds.gg/en/news/diablo-4-seal-of-the-diamond-mind-drop-rate-season-16-blizzard-response) have a chance in Mephisto’s Hoard. Torment XII is a farming recommendation.
- [Hellfire Torch](https://d4guides.gg/en/guides/endgame/uber-tristram-in-season-16-how-to-farm-the-prime-evil-council) comes from the Prime Evil Council. [Annihilus](https://d4guides.gg/en/news/diablo-4-annihilus-drops-from-uber-diablo-after-world-bosses) uses the Echo of Uber Diablo encounter.
- [Charms and seals](https://www.duskforge.gg/d4/guides/farming/charm-seal-farming) can drop in the Pit. For an eligible Unique Charm, check the [Cube recipe](https://d4guides.gg/en/guides/crafting-items/horadric-cube-recipes-in-season-16-every-cost-and-what-s-new) before spending materials. The recipe cannot make a Mythic Charm.
- [Legacy Uniques](https://d4guides.gg/en/loot-table) have no dedicated boss in this list. [Blizzard disabled Season 15 runewords](https://us.forums.blizzard.com/en/d4/t/hotfix-1-december-16-2026-331/274527). Existing filters keep their original rules.

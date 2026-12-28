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

Choose **Difficulty** and check what you have under **Keys & access**. **Next run** favors bosses with the most missing items needed in both profiles, then the most missing items overall. The Pit can fill in when no boss qualifies. Unknown access leaves the requirements visible. Shared pools and random encounters stay in the list. Reset clears your selections.

Access stays on this device across profiles of the same build. The app cannot read your inventory. Mark a Charm or Seal **Found** to track it without changing the filter. Matching named finds carry across profiles at the same rarity. Set and stat targets count per slot.

[Lair boss requirements](https://d4guides.gg/en/guides/endgame/lair-bosses-keys-hoards-and-boss-order) start at Torment I. [Urivar and the Harbinger](https://www.icy-veins.com/d4/guides/lair-boss-system-guide/) require Vessel of Hatred. Mephisto requires Lord of Hatred and Torment X. The [Council](https://d4guides.gg/en/guides/endgame/uber-tristram-in-season-16-how-to-farm-the-prime-evil-council) also starts at Torment X.

[Astaroth](https://d4guides.gg/en/guides/endgame/nightmare-dungeons-how-to-get-sigils-and-escalate-to-astaroth) and [Bartuc](https://d4guides.gg/en/guides/endgame/infernal-hordes-compass-aether-bartuc-which-spoils-pay-off) require Torment I. Earn Bartuc’s Aether during the run. [The Pit](https://d4guides.gg/en/guides/endgame/the-pit-in-diablo-4-unlock-torment-tiers-and-rewards) costs three Artificer’s Stones. Loot Forge suggests it from Torment I for [Charms and Seals](https://www.duskforge.gg/d4/guides/farming/charm-seal-farming).

**Now** follows the active profile. Select a row with an arrow to review an upgrade. The linked profile shows missing named items at the quality it asks for. Switching profiles uses the existing saved settings and Hide review. Refresh only runs on request.

## Other sources

- [Mythic Seals](https://infinitybuilds.gg/en/news/diablo-4-seal-of-the-diamond-mind-drop-rate-season-16-blizzard-response) have a chance in Mephisto’s Hoard. Torment XII is a farming recommendation.
- [Hellfire Torch](https://d4guides.gg/en/guides/endgame/uber-tristram-in-season-16-how-to-farm-the-prime-evil-council) comes from the Prime Evil Council. [Annihilus](https://d4guides.gg/en/news/diablo-4-annihilus-drops-from-uber-diablo-after-world-bosses) uses the Echo of Uber Diablo encounter.
- [Charms and seals](https://www.duskforge.gg/d4/guides/farming/charm-seal-farming) can drop in the Pit. For an eligible Unique Charm, check the [Cube recipe](https://d4guides.gg/en/guides/crafting-items/horadric-cube-recipes-in-season-16-every-cost-and-what-s-new) before spending materials. The recipe cannot make a Mythic Charm.
- [Legacy Uniques](https://d4guides.gg/en/loot-table) have no dedicated boss in this list. [Blizzard disabled Season 15 runewords](https://us.forums.blizzard.com/en/d4/t/hotfix-1-december-16-2026-331/274527). Original guides keep them. New filters and farm plans skip them. Copy and import again to update an existing in-game filter.

# Sanctum Loot Forge

Turn a public Diablo IV build link into a loot filter. Choose how far your gear has progressed, preview drops and copy the code into the game.

[Windows setup](docs/portable.md) · [Development](docs/development.md) · [Test results](docs/verification.md) · [Report a problem](https://github.com/xKingPanda/LootForge/issues)

![The link importer with options for saved HTML and manual builds](docs/import.png)

## Windows preview · 0.4.0

Download **LootForge-Windows-x64** from the artifacts of a successful [Checks run](https://github.com/xKingPanda/LootForge/actions/workflows/checks.yml). Sign in to GitHub to download artifacts. Extract the whole ZIP and double-click **Start Loot Forge.cmd**. Keep the terminal open while you play. Press Enter there to stop the app.

The editor runs in your browser on this PC. Links and artwork require internet access. The item catalog uses Season 14 references. Newer builds can contain missing or changed items. [In-game verification is open](https://github.com/xKingPanda/LootForge/issues/1).

## Create your first filter

<img align="right" width="242" src="docs/stages.png" alt="A Paladin build with six stages and separate visibility controls">

1. Paste a link and press Enter. Try the [Shield Charge planner](https://maxroll.gg/d4/planner/i339l008#3) or choose **Build manually**.
2. Check the variant. The variant chooses the gear. Your stage sets how closely a drop should match it.
3. Start with **Show**. A highlight flags a possible upgrade. Check **Review issues** for missing stats.
4. Choose **Copy filter**. Import the code into a separate Diablo IV filter. Keep your previous filter until you compare real drops with the preview.

| Stage | Ordinary gear to highlight |
| --- | --- |
| Leveling | Rare or Legendary with one matching stat |
| Season start | Legendary with one match |
| Fill gaps | Legendary with two matches |
| Ancestral | Ancestral Legendary with two matches |
| Greater affixes | Ancestral with three matches and at least one Greater Affix |
| Final rolls | Ancestral with four matches and at least two Greater Affixes, including starred stats |

<br clear="right">

Short lists use the available stat count. Charms and Seals skip the stage's Ancestral and Greater Affix requirements. Stages cannot inspect your inventory or check individual roll values.

Still missing a ring? Pick the ring and choose **Highlight & keep others** under Loot behavior. This keeps other rings visible because the game uses the same item type for both ring slots. Adjust individual slots after choosing a stage. Changing stage resets slot rules.

**Show** leaves other drops visible. **Dim** uses a gray label. **Hide** requires confirmation. All six stages keep Uniques, Mythics, Greater Affixes and Codex upgrades visible. Older saved presets retain their original behavior until you select a stage.

## Import and save builds

Maxroll guides and planner links can select specific profiles. Mobalytics, D4Builds, Icy Veins and InfinityBuilds also have import adapters. Some sites block requests or load gear only after the page opens. Try **Open saved HTML** if the saved page contains equipment data.

Use **Crafted** to keep a stat as a note. **Use on drops** adds it to the match list. **Discard** removes the unresolved entry. Review each decision before copying.

If some slots need review, **Use ready slots only** lists the skipped slots before you copy. This partial filter leaves every drop visible. It keeps the full build and all unresolved stats in the editor. Incompatible gear can still block the partial filter.

**Saved builds → Export build configuration** creates an editable backup. Browser profiles and local addresses have separate storage. A game code contains only the compiled rules.

## Run from source

Use Node.js 24 and pnpm 10 in the repository folder.

```sh
pnpm install --frozen-lockfile
pnpm dev
```

See the [catalog credits](data/NOTICE.md). Diablo IV is a trademark of Blizzard Entertainment. This community project is independent of Blizzard Entertainment.

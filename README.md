# Loot Forge

Turn a public Diablo IV build link into a loot filter. Choose a variant and select **Generate filter** to copy its code.

[Windows setup](docs/portable.md) · [Development](docs/development.md) · [Test results](docs/verification.md) · [Report a problem](https://github.com/xKingPanda/LootForge/issues)

[Supported guides and limitations](docs/compatibility.md) · [Stable release checklist](docs/release.md) · [Season updates](docs/season-update.md)

[Product](docs/PRODUCT.md) · [Filtering guarantees](docs/FILTERING.md) · [Roadmap](ROADMAP.md)

This branch builds an unpublished 0.9.0-rc.22. [Export checks](docs/FILTERING.md#export-limits) keep oversized groups separate. In-game import remains unverified. New filters leave every drop visible. If you previously used Hide, regenerate the filter. An existing in-game filter does not change automatically. Use the sliders beside **Generate filter** for gear stages, drop previews and [manual setup](docs/portable.md#enter-rules-manually).

[Where to farm](docs/farm-sources.md) suggests a run for your difficulty, keys and missing gear. Select a drop to record a find.

Open [Drop colors](docs/progression.md#read-the-drop-colors) to see which rolls stand out for this profile. Gold marks named items, mint calls out preferred Greater Affixes, blue marks stronger matches and teal means the item meets a target. Compare rolls before swapping gear.

Use **Personalize gear** before copying to set targets for individual slots. After a farming run, choose **Found an upgrade?** and [select everything you improved](docs/progression.md#update-several-items). Loot Forge checks which targets it can tighten together. Close to finish later, or approve the changes and copy one updated filter. You can [continue a saved build](docs/progression.md#return-to-a-guide) by pasting its guide link again.

The [five-player study](docs/usability.md#frozen-rc3-study) uses the frozen rc.3 ZIP. The public download remains rc.1. Native game import and player testing are still pending.

Diablo IV for PC [rejected its own export](https://github.com/xKingPanda/LootForge/issues/1#issuecomment-8113706838) on build 3.3.1.74542. Keep **Show** selected and use [Save rule list](docs/portable.md#enter-rules-manually) for manual entry. In the public preview, check skipped slots in the editor. The rc.3 text file includes them too.

## Windows x64 preview · 0.9.0-rc.1

[Download the Windows ZIP](https://github.com/xKingPanda/LootForge/releases/download/v0.9.0-rc.1/LootForge-0.9.0-rc.1-Windows-x64.zip) · [Release notes and checksum](https://github.com/xKingPanda/LootForge/releases/tag/v0.9.0-rc.1)

1. Extract the entire ZIP into a new folder and open **Loot Forge.exe**. The launcher is unsigned. Check the release checksum before running.
2. Choose **Try an offline example**, then **Preview drops**. To use a guide, paste its public URL instead.
3. Use the shield in the Windows notification area to reopen or exit Loot Forge. Closing a browser tab leaves the editor running.

![First launch with a guide link and an offline Paladin example](docs/first-launch.png)

The editor runs in your browser on this PC. Links and artwork require internet access. The [Season 16 update](data/current-season.md) uses patch 3.3.1 metadata. Older tooltips and artwork remain for reference. [In-game verification is open](https://github.com/xKingPanda/LootForge/issues/1).

## Browser imports

Paste a public Mobalytics, D4Builds, Icy Veins or InfinityBuilds guide in the local editor. The Windows preview can open a dedicated Brave helper. See [browser setup and privacy](docs/portable.md). For local examples you only need the regular launcher.

Check the source season. A live link can still point to last season’s gear. The importer checks the guide, season tags and variant selection. It never applies the author’s existing Hide rules.

## First-time player study

Follow the [moderator guide](docs/usability.md) to prepare offline forms for the exact ZIP before observing players. The bundled forms are for practice. No results are uploaded automatically.

## Test this candidate

To try progression, open an example and choose **Gear plan**. After a client update or credible recovery, use **Game pilot.html** in the [moderator folder](docs/release.md#check-a-candidate). Follow the [client test plan](docs/game-pilot.md) and record the game patch. Hide is paused for this candidate. [Changes](CHANGELOG.md)

## Create your first filter

<img align="right" width="242" src="docs/stages.png" alt="A Paladin build with six stages and separate visibility controls">

1. Paste a public build link, such as [Shield of Retribution](https://maxroll.gg/d4/build-guides/shield-of-retribution-paladin-guide). The three dots below the field open offline examples and saved HTML files.
2. Select a variant. Loot Forge preselects the linked variant. Check any skipped items before you continue.
3. Choose **Generate filter**. When you see **Copied**, paste the code into a new Diablo IV filter. Keep your original filter. If Diablo IV rejects the code, use the checklist icon for manual setup.

## Optional gear settings

Open the sliders to preview drops or adjust the gear stage. Choose **Generator** to return with your edits.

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

Still missing a ring? Pick the ring and choose **Highlight & keep others** under **Advanced item rules**. This keeps other rings visible because the game uses the same item type for both ring slots. Adjust individual slots after choosing a stage. Changing stage reapplies match requirements and retains explicit **Highlight & keep others** choices in this variant. Use **Reset exceptions** under Gear stage to remove these choices.

**Show** leaves other drops visible. **Dim** uses a gray label. Saved **Hide** and **Keep matches only** settings remain recoverable but cannot hide drops. Ordinary versions of active Mythic gear targets can highlight when the catalog confirms their identity.

## Progress one item at a time

Open **Gear plan** and pick a slot. If it has no target, choose an item or stat first. Set **Item stage** to keep that slot independent. For example, keep boots at Season start while changing your build to Final rolls. Choose **Follow build** to remove the override. Charms and Seals keep their existing rules.

**Compare last change** shows target edits and examples evaluated against both exports. A partial filter names skipped slots. A blocked export cannot predict drop behavior. These simulations do not inspect your inventory.

On a linked build, choose **Refresh guide** to bypass the local copy. Review the changes and any settings that need attention. Cancel leaves the current build intact. **Apply update** saves a separate copy of the previous build in **Saved builds**. See [character progression](docs/progression.md).

## Reading a planner

Long stat lists are alternatives. Magic and Rare Charms match one stat, Set Charms up to two and other items up to four. When a planner stars more stats than an item can hold, Final rolls counts a starred gear stat only if it rolls Greater. An overall Greater Affix threshold can also apply. Review crafted equipment, seasonal powers and Horadric notes separately. A listed crafted item may never drop in its finished form.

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

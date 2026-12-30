# Loot Forge for Windows x64

1. Extract the whole ZIP into a fresh folder. Open **Loot Forge.exe**. No separate Node installation, administrator rights or GitHub account are needed. The launcher is unsigned. Windows may warn before opening it.
2. Choose **New character**, enter a name, paste a public build link, and select **Import build**. If you already have a character, open a saved build.
3. Select a variant. Choose **Generate filter** to copy immediately, or **Have gear already?** to record equipment first and then generate. Wait for **Copied**. Paste the code into a separate filter in Diablo IV. Keep your original filter. In-game import remains unverified.
4. Double-click the shield in the Windows notification area to reopen the editor. Right-click it and choose **Exit Loot Forge** to stop the server. Closing the tab leaves it running.

If you get a version conflict, exit the older copy first. If files are missing, extract the entire ZIP again. The diagnostic launcher **Start Loot Forge.cmd** shows server messages. Press Enter in its terminal to stop it. The local editor address is http://127.0.0.1:41739/.

## After you find gear

Returning characters open on the equipment board. Blue numbers highlight values in aspect descriptions and stats. Open the slot and check the item or aspect you have. Mark your stats and any Greater Affixes. Select the tier if applicable. Generate again to copy a filter that looks for the next useful drops. Clearing your entries restores the original targets. The guide stays intact.

Gold marks named items. Look for mint on wanted Greater Affixes and blue on strong stat matches. Teal marks possibilities, including Codex upgrades on relevant gear. Check the actual aspect and roll before replacing an item. Unmatched gear stays visible.

## Classic editor settings

The Classic editor button is hidden. To open these controls, append `?editor` to the local editor address. This editor keeps separate saves. Its manual checklist reflects the classic configuration.

Since RC21, saved Hide settings remain in your editable backup. New filters use Show for those settings. Keep matches only is paused. Regenerate an older filter to apply the [current protections](FILTERING.md). For optional gear updates, replace a saved global Hide preference with Show or Dim.

Open the sliders beside **Generate filter** to review gear settings. A linked profile such as Maxroll planner `#2` selects its own gear. **Broad** is the editor's Season start stage. It starts with one matching stat on ordinary Legendary gear. Changing the strictness updates the simulated drops before you copy. Unmatched items stay visible. Check **Filter details** for the slots, first matching rule and guide notes.

When data is missing, review the named slots before copying partial highlights. Opening the editor preserves your work. Choose **Generator** to return. If clipboard access fails, copy the selected code or choose **Retry copy**.

## After finding an upgrade

1. Choose **Found an upgrade?** and select one or more slots. Expand a row to compare simulated drops. If a target stays unchanged, check why before approving the other upgrades. Close to save your selection on this device. Choose **Resume upgrades** to continue.
2. Choose **Apply only** to keep editing or to follow **Set up by hand**. Choose **Apply & copy** to copy the full updated code. For a partial filter, review the skipped slots first.
3. Check **Changes since copy** when you come back. This browser remembers the last successful clipboard write for each build variant. It cannot detect your equipped gear or which code you pasted into Diablo IV. Each new code requires another import.

Paste the same guide link to continue an existing build on this device. If you have several versions, choose the one you want. **Start fresh from site** imports the original guide again. **Refresh guide** in the editor checks for changes to a linked build and saves a backup before applying them.

Use **Undo upgrades** to review and restore the last batch while your gear settings still match. Your clipboard and in-game rules stay as they were. Use **Gear plan** for manual item stages. Choose **Follow build** to link an item back to the build stage.

The previously tested Diablo IV build 3.3.1.74542 rejected its own exported code. Keep your usual filter. After a game update, repeat the native control in **Game pilot.html** before trying generated codes. The pilot runs offline. For release observations, use the forms prepared for your exact ZIP. The bundled copies are for practice.

The server accepts connections only on this PC. Planner imports and remote artwork need internet access. If a planner blocks requests, try importing a saved page.

Your builds stay in the browser profile at the address above. Export a configuration before switching browsers, clearing site data or moving to another PC. A filter code alone cannot restore your editable build.

## Enter rules manually

1. Choose **Set up by hand**. Keep your original Diablo IV filter. Create a separate filter with unmatched items visible. Quick view starts with **Fewer rules** when available. This shorter checklist keeps the targets and drops the bonus color tiers. Your normal import code stays unchanged.
2. Choose **One item** and pick a target. For example, **Ring 1** uses that slot's requirements for any ring that drops. This separate plan keeps the item stage and required stats. It uses default colors without bonus tiers. Some targets need several rules. Your build stays unchanged.
3. To recreate the current export instead, choose **All rules**. If a guide needs review, **Ready rules** lists the skipped slots. Resolve those slots first if you need them. The checklist requires a validated filter with no Hide rules.
4. Enter each rule with its action, color, and conditions. The first matching rule wins. A drop must meet every condition in a rule. For a list of item types or rarities, any listed value can match. Keep separate stat groups and their individual minimums.
5. Choose **Mark entered** after each rule. **Undo last** steps back one rule. **Save rule list** downloads the selected plan as text. Use **Compare simulated drops** to check a hit and a near miss. If the game differs, restore your original filter.

The browser saves your last checklist per build and variant. Reopen **Resume setup** to continue. **Found an upgrade?** also works after marking manual rules without copying a code. The shorter checklist and exact export have separate rule positions. Changing the plan may require a fresh list. Loot Forge cannot see your in-game filter or confirm a drop.

### Change an existing checklist

A completed checklist can qualify for edits when the filter name, target scope and skipped slots stay the same. Only identical rules in the same position carry over. If the count changes and no rule can be kept, start fresh.

1. Choose **Apply & review edits** in the upgrade preview or open **Set up by hand** after editing.
2. Expand **Check expected rules**. Choose **Confirm same filter** only if the separate test filter matches the entire list in order. When in doubt, choose **Start fresh**.
3. Keep the test filter inactive during edits. Replace each numbered rule in place. If the list changes length, follow the instructions to add or remove rules at the end. Mark each step after making the edit. If interrupted, reopen the same build and verify the expected list again. A different target plan during an unfinished update may require a fresh checklist.

In older previews, choose **Copy filter** with Show active, then **Save rule list**. In the public rc.1 preview, check skipped slots in the editor before downloading.

## Browser import for Mobalytics, D4Builds, InfinityBuilds and Icy Veins

Paste the public guide link in the regular editor. The editor checks for Brave and the companion without reporting installation paths. If unavailable it tries the public page directly. With both present on Windows, Loot Forge starts a separate minimized Brave helper for supported guides. If a verification prompt persists, the guide comes forward. Complete it in Brave. If a prompt is missed, open the minimized Brave window from the taskbar.

To run the editor inside Brave instead, choose **Start with browser.cmd**. It opens a dedicated Loot Forge profile with the bundled extension. Builds saved there are separate from builds in your regular browser. Keep the whole folder together.

Paste the public Diablo IV guide link and press Enter. A guide tab opens. Complete any verification there. After import, check the source season and variant. If verification continues, the import times out after 4 minutes for InfinityBuilds or 90 seconds for the other supported sites. Reopen the guide or import its saved HTML. The app never silently substitutes an example.

If your browser does not load the extension automatically, you can load the **Mobalytics** folder manually through Manage extensions → Developer mode → Load unpacked, then reload the local editor. Only do this with a trusted copy. Embedded browsers without extension support can use saved HTML and offline examples.

The extension pairs the editor at http://127.0.0.1:41739/ with the guide tab it opens. It returns selected build fields locally. It requests no cookies, history or clipboard permissions. Close the guide tab or choose Cancel to stop a pending transfer.

## Build the package

Install the project dependencies as described in the README. Download the [official Node.js Windows x64 archive](https://nodejs.org/dist/v24.22.3/node-v24.22.3-win-x64.zip). Verify the archive SHA-256 against [SHASUMS256.txt](https://nodejs.org/dist/v24.22.3/SHASUMS256.txt). Extract node.exe and LICENSE into `../node-v24.22.3-win-x64/` beside the repository.

Build on Windows x64 with the .NET Framework 4.x C# compiler. Run the following from the repository in PowerShell. Use fresh folders and stop any copy using port 41739 before testing.

```powershell
node scripts/portable.mjs ../Portable
Compress-Archive -Path ../Portable/* -DestinationPath ../LootForge.zip
Expand-Archive -LiteralPath ../LootForge.zip -DestinationPath ../Extracted
node scripts/portable-test.mjs ../Extracted
node scripts/launcher/test.mjs ../Extracted
node scripts/usability-test.mjs ../Extracted
Get-FileHash ../LootForge.zip
```

Record the hash and release.json metadata together. The Windows job builds and smoke-tests the extracted package. A second runner checks that the download matches the ZIP and commit. Only the dedicated v0.9.0-rc.1 tag in the original repository can publish this prerelease after the checks pass.

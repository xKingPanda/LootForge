# Loot Forge for Windows x64

1. Extract the whole ZIP into a fresh folder. Open **Loot Forge.exe**. No separate Node installation, administrator rights or GitHub account are needed. The launcher is unsigned. Windows may warn before opening it.
2. Choose **Try an offline example** or paste a public build link. Check the variant, leave Other gear on Show and choose **Preview drops**. First filter help can be reopened from About.
3. Choose **Copy filter** to export. If Diablo IV rejects the code, choose **Save rule list** for [manual entry](#enter-rules-manually).
4. Double-click the shield in the Windows notification area to reopen the editor. Right-click it and choose **Exit Loot Forge** to stop the server. Closing the tab leaves it running.

If you get a version conflict, exit the older copy first. If files are missing, extract the entire ZIP again. The diagnostic launcher **Start Loot Forge.cmd** shows server messages. Press Enter in its terminal to stop it. The local editor address is http://127.0.0.1:41739/.

Open **Gear plan** to choose a slot and set its **Item stage**. Use **Refresh guide** on a linked build to review changes. Applying an update saves a separate copy in Saved builds. Choose **Compare last change** to inspect the simulated effects.

The previously tested Diablo IV build 3.3.1.74542 rejected its own exported code. Keep your usual filter. After a game update, repeat the native control in **Game pilot.html** before trying generated codes. The pilot runs offline. For release observations, use the forms prepared for your exact ZIP. The bundled copies are for practice.

The server accepts connections only on this PC. Planner imports and remote artwork need internet access. If a planner blocks requests, try importing a saved page.

Your builds stay in the browser profile at the address above. Export a configuration before switching browsers, clearing site data or moving to another PC. A filter code alone cannot restore your editable build.

## Enter rules manually

1. Leave **Other gear** on **Show**. Choose **Copy filter** or, for a partial export, **Use ready slots only** and confirm.
2. Choose **Save rule list**. For **Partial highlights**, review **Skipped slots** before continuing. Older previews show these slots only in the editor. Resolve those targets first if you need them.
3. Keep your original Diablo IV filter. Create a new filter and enter the numbered rules in order. Include all conditions, thresholds and highlight colors. The first matching rule wins.
4. Compare a matching item and a near miss with **Preview exact export** or **Preview exact partial export**. Stop on any mismatch. Leave experimental Hide rules disabled during play.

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

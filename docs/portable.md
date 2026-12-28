# Loot Forge for Windows x64

Open **Gear plan** to choose a slot and set its **Item stage**. Use **Refresh guide** on a linked build to review changes. Applying an update saves a separate copy in Saved builds. Choose **Compare last change** to inspect the simulated effects.

The previously tested Diablo IV build 3.3.1.74542 rejected its own exported code. Keep your usual filter. After a game update, repeat the native control in **Game pilot.html** before trying generated codes. The pilot runs offline.

1. Extract the entire ZIP to a folder. Leave the runtime folder beside Start Loot Forge.cmd.
2. Double-click Start Loot Forge.cmd. If the browser stays closed, open http://127.0.0.1:41739 in your browser.
3. Paste a public planner link, check the build variant and choose your gear stage. Fix any flagged slots before copying the code.
4. In Diablo IV, import into a new loot filter. Keep your old filter until you have compared real drops against the preview. Season 16 rules use patch 3.3.1 metadata. The offline examples come from older guides. If import fails, use **Save rule list** to set up the rules manually.
5. To exit, return to the Loot Forge terminal and press Enter. Closing the tab alone leaves the local server running.

The server accepts connections only on this PC. No administrator rights, separate Node installation or account are required. Planner imports and remote artwork need internet access. If a planner blocks requests, try importing a saved page.

Your builds stay in the browser profile at the address above. Export a configuration before switching browsers, clearing site data or moving to another PC. A filter code alone cannot restore your editable build.

## Browser import for Mobalytics, D4Builds, InfinityBuilds and Icy Veins

Paste the public guide link in the regular editor. On Windows, Loot Forge starts a separate minimized Brave helper for supported guides. If a verification prompt persists, the guide comes forward. Complete it in Brave. If a prompt is missed, open the minimized Brave window from the taskbar.

To run the editor inside Brave instead, choose **Start with browser.cmd**. It opens a dedicated Loot Forge profile with the bundled extension. Builds saved there are separate from builds in your regular browser. Keep the whole folder together.

Paste the public Diablo IV guide link and press Enter. A guide tab opens. Complete any verification there. After import, check the source season and variant. If verification continues, the import times out after 90 seconds. Reopen the guide or import its saved HTML. The app never silently substitutes an example.

If your browser does not load the extension automatically, you can load the **Mobalytics** folder manually through Manage extensions → Developer mode → Load unpacked, then reload the local editor. Only do this with a trusted copy. Embedded browsers without extension support can use saved HTML and offline examples.

The extension pairs the editor at http://127.0.0.1:41739/ with the guide tab it opens. It returns selected build fields locally. It requests no cookies, history or clipboard permissions. Close the guide tab or choose Cancel to stop a pending transfer.

## Build the package

Install the project dependencies as described in the README. Download the [official Node.js Windows x64 archive](https://nodejs.org/dist/v24.22.3/node-v24.22.3-win-x64.zip). Verify the archive SHA-256 against [SHASUMS256.txt](https://nodejs.org/dist/v24.22.3/SHASUMS256.txt). Extract node.exe and LICENSE into `../node-v24.22.3-win-x64/` beside the repository.

Run `node scripts/portable.mjs` from the repository root. The script checks both runtime files, bundles the React editor and local routes, then writes the package to `../Portable/`. Use a dedicated output folder. Rebuilding replaces generated files there. Use a fresh destination, optionally passed as the first argument. Zip the entire contents including both launchers, Game pilot.html, release.json, Read me.txt, Mobalytics and runtime. Extract to a clean directory and run `node scripts/portable-test.mjs <extracted-directory>`. Record the archive SHA-256 and the commit from release.json.

Stop any running copy. Run `node scripts/portable-test.mjs` to test the packaged editor assets, API routes, request limits and shutdown. Run `../Portable/runtime/node.exe ../Portable/runtime/server.mjs --no-open` for headless browser testing. Restart the process after rebuilding.

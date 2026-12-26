# Loot Forge for Windows x64

1. Extract the entire ZIP to a folder. Leave the runtime folder beside Start Loot Forge.cmd.
2. Double-click Start Loot Forge.cmd. If the browser stays closed, open http://127.0.0.1:41739 in your browser.
3. Paste a public planner link, check the build variant and choose your gear stage. Fix any flagged slots before copying the code.
4. In Diablo IV, import into a new loot filter. Keep your old filter until you have compared real drops against the preview. Season 16 rules use patch 3.3.1 metadata. The offline examples come from older guides. If import fails, use **Save rule list** to set up the rules manually.
5. To exit, return to the Loot Forge terminal and press Enter. Closing the tab alone leaves the local server running.

The server accepts connections only on this PC. No administrator rights, separate Node installation or account are required. Planner imports and remote artwork need internet access. If a planner blocks requests, try importing a saved page.

Your builds stay in the browser profile at the address above. Export a configuration before switching browsers, clearing site data or moving to another PC. A filter code alone cannot restore your editable build.

## Build the package

Install the project dependencies as described in the README. Download the [official Node.js Windows x64 archive](https://nodejs.org/dist/v24.22.3/node-v24.22.3-win-x64.zip). Verify the archive SHA-256 against [SHASUMS256.txt](https://nodejs.org/dist/v24.22.3/SHASUMS256.txt). Extract node.exe and LICENSE into `../node-v24.22.3-win-x64/` beside the repository.

Run `node scripts/portable.mjs` from the repository root. The script checks both runtime files, bundles the React editor and local routes, then writes the package to `../Portable/`. Use a dedicated output folder. Rebuilding replaces generated files there. Zip the launcher, Read me.txt and the runtime folder together.

Stop any running copy. Run `node scripts/portable-test.mjs` to test the packaged editor assets, API routes, request limits and shutdown. Run `../Portable/runtime/node.exe ../Portable/runtime/server.mjs --no-open` for headless browser testing. Restart the process after rebuilding.

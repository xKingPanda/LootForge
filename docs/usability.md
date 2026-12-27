# Five-player study of first use and return visits

Open **Usability study.html** from the [prepared moderator folder](release.md#check-a-candidate) on the moderator’s PC. Check the full ZIP checksum before recording. Keep the same candidate and a known working public guide with a ring target for each participant. Recruit five distinct first-time players who follow build guides. Do not collect names, credentials or private planner links.

Read the supplied task aloud. Observe the download, setup, export and stage change without directing the player. Mark assistance and blockers honestly. Compare the ordinary ring and an unrelated miss using the decoded preview. Stop on unintended hiding and document the reproduction. Keep gameplay on Show while client compatibility is open.

The product target is four of five independent completions and zero unintended hides. Simulations and moderator practice cannot satisfy that criterion. Record real Diablo IV acceptance separately under [issue 1](https://github.com/xKingPanda/LootForge/issues/1). Export the anonymous report before changing computers or resetting the sheet. The sheet does not transmit results.

## Follow up after equipment changes

Use the same player number and candidate. Keep names, contact details, links and codes out of the report. Only completed first sessions with an initial export qualify for return counts. A first export made with help still establishes a baseline. A practice run never qualifies.

1. Before giving a reminder, ask what the player did after changing equipment. Do not count the simulated stage change from the original exercise as a return. Enter whole days from first use to the later session or check-in. Zero means a separate session on the same day. Leave unknown timing blank.
2. Choose **No response**, **No gear change yet** or **Gear changed, did not return** when appropriate. Leave the other later results pending. These outcomes are distinct. Do not treat a missing reply as a decision to stop using the app.
3. For a later visit after a real change, distinguish a player who came back independently from someone asked to reopen the editor. Record assistance with the export separately. Mark **Observed without help** or **Observed with help** only after witnessing a changed filter copied or saved. **Reported only** preserves a claim without crediting an observed export.
4. Inspect the updated preview and record game observations separately. Stop on any unexpected hide. Copy or download the report before closing. The later results never change the original first-run score.

The JSON report retains the original fields. Each record includes `followUp` with eligibility, elapsed days, visit, export status, preview safety and game status. The aggregate `followUp` counts eligible players, pending visits, nonresponses, players without gear changes, confirmed nonreturns, returns, observed exports and incidents. A pending visit can mean a missing day count or conflicting responses. An independent repeat export requires an unprompted return and an observed unaided export. That count alone does not confirm preview safety or game acceptance. Report the raw counts and missing observations. Five players cannot establish a general retention rate.

## Use the public RC1 archive

With Node 24 and the dependencies installed, run these commands from the checkout. Use a fresh moderator folder and the original public ZIP.

```powershell
node scripts/evidence.mjs ../Published-0.9.0-rc.1/Windows ../Published-0.9.0-rc.1/LootForge-0.9.0-rc.1-Windows-x64.zip ../Moderator
node scripts/usability-test.mjs ../Moderator
```

The [published RC1](https://github.com/xKingPanda/LootForge/releases/tag/v0.9.0-rc.1) has ZIP SHA-256 `b115d94eea988b5a1a9b3a56a8c1c21fc512a2b7dde31359a7f4673848f60136`. A local build can share its source fingerprint and still be a different archive. Each prepared sheet keeps separate browser storage for its ZIP. Export the report before moving the file or changing browsers.

Keep legacy records for reference. The bundled sheet and sheets generated from release metadata alone are for practice. They cannot supply ZIP-specific evidence. Use [issue 12](https://github.com/xKingPanda/LootForge/issues/12) for anonymous findings. Keep raw records private.

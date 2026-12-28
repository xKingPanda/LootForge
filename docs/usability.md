# Five-player study of first use and return visits

Open **Usability study.html** from the extracted ZIP on the moderator’s PC. Keep the same candidate and a known working public guide with a ring target for each participant. Recruit five distinct first-time players who follow build guides. Do not collect names, credentials or private planner links.

Read the supplied task aloud. Observe the download, setup, export and stage change without directing the player. Mark assistance and blockers honestly. Compare the ordinary ring and an unrelated miss using the decoded preview. Stop on unintended hiding and document the reproduction. Keep gameplay on Show while client compatibility is open.

The product target is four of five independent completions and zero unintended hides. Simulations and moderator practice cannot satisfy that criterion. Record real Diablo IV acceptance separately under [issue 1](https://github.com/xKingPanda/LootForge/issues/1). Export the anonymous report before changing computers or resetting the sheet. The sheet does not transmit results.

## Follow up after equipment changes

Use the same player number and candidate. Keep names, contact details, links and codes out of the report. Only completed first sessions with an initial export qualify for return counts. A first export made with help still establishes a baseline. A practice run never qualifies.

1. Before giving a reminder, ask what the player did after changing equipment. Do not count the simulated stage change from the original exercise as a return. Enter whole days from first use to the later session or check-in. Zero means a separate session on the same day. Leave unknown timing blank.
2. Choose **No response**, **No gear change yet** or **Gear changed, did not return** when appropriate. Leave the other later results pending. These outcomes are distinct. Do not treat a missing reply as a decision to stop using the app.
3. For a later visit after a real change, distinguish a player who came back independently from someone asked to reopen the editor. Record assistance with the export separately. Mark **Observed without help** or **Observed with help** only after witnessing a changed filter copied or saved. **Reported only** preserves a claim without crediting an observed export.
4. Inspect the updated preview and record game observations separately. Stop on any unexpected hide. Copy or download the report before closing. The later results never change the original first-run score.

The JSON report retains the original fields. Each record includes `followUp` with eligibility, elapsed days, visit, export status, preview safety and game status. The aggregate `followUp` counts eligible players, pending visits, nonresponses, players without gear changes, confirmed nonreturns, returns, observed exports and incidents. A pending visit can mean a missing day count or conflicting responses. An independent repeat export requires an unprompted return and an observed unaided export. That count alone does not confirm preview safety or game acceptance. Report the raw counts and missing observations. Five players cannot establish a general retention rate.

## Use the current sheet with an earlier package

Run from the repository with Node 24. Use a dedicated output folder and the **actual tested package’s** release metadata. A newer checkout can generate a sheet for the existing prerelease.

```powershell
node scripts/usability.mjs ../Moderator ../Published-0.9.0-rc.1/Windows/release.json
node scripts/usability-test.mjs ../Moderator
```

Check the header before recording. The published 0.9.0-rc.1 package has source fingerprint `51d4f127a834`. Without the final argument the generator uses the current checkout. The supplied metadata labels the study and does not verify a package’s integrity.

Export the previous report before changing files. Within the same browser storage and candidate, existing first-run fields restore and new fields start pending. A different file location or browser may provide separate storage. If the old fields are missing, use the exported report to re-enter those anonymous observations for the same candidate and player numbers. Keep different builds in separate reports.

No participant results are included with the candidate. Use [issue 12](https://github.com/xKingPanda/LootForge/issues/12) for anonymous observations and follow-up fixes.

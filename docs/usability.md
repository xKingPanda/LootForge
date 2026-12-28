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

## Frozen RC3 study

[Issue 12](https://github.com/xKingPanda/LootForge/issues/12) uses one private Windows x64 archive from [7afcc4e](https://github.com/xKingPanda/LootForge/commit/7afcc4ef33e9c00848ee431116549d77af01cc29). Its source fingerprint is `fbae4b7f23a8` and its ZIP SHA-256 is `ca54f5fd2dc02715f56098c7698f7f1756b712edfe9861cc7ea3039f2c3a8552`. A rebuild, a CI download and a repack are separate candidates. Use the updated preparation scripts below with the original archive. Keep game testing separate.

```powershell
node scripts/evidence.mjs ../Extracted ../LootForge-0.9.0-rc.3-Windows-x64.zip ../Study
node scripts/usability-test.mjs ../Study
```

1. On the moderator’s computer, open **Usability study.html** in Edge from a fixed, extracted folder. Select the original Windows ZIP to unlock the records. Check that **RC3 · MODERATOR ONLY** appears. Only this ZIP generates the two text files for the exercise. Older sheets and the copy inside the app are unsuitable for this study.
2. Privately rehearse the [Shield of Retribution Paladin guide](https://maxroll.gg/d4/build-guides/shield-of-retribution-paladin-guide) on a clean profile before each session. Confirm Season 16, Endgame, five resolved Legendary Ring 1 stats and the baseline in the observer key. Pause if the guide changes. Keep each participant’s existing work intact.
3. Obtain consent to record anonymous observations. Choose the session type **before** timing. Give the participant **Player brief.txt** and access to the unchanged ZIP. Time download to editor, guide to first copy, then the change to second copy. Let them stop. Never coach through a security warning. Record setup failures and mark subsequent tasks Not reached.
4. Score the first exercise before discussing alternatives. Verify a distinct second full export, a stricter stage and an explicit Ring 1 exception carried through the change. Show alone leaves a miss visible. Confirm the choice in Gear stage or Advanced item rules and inspect the decoded preview. Without both, mark the update Failed. Count every hint as help. Keep separate game fields pending.
5. Ask the fallback question on the sheet, then show **Example after scoring.txt** separately. Count actual unaided rule-list downloads, explanations of first-match priority and recognition of the omitted Helm. Report attempts and missing observations. This exercise never changes the editor score.
6. Download **study.json** after each participant. Keep dated private backups. A later safety incident also stops the study. Report only aggregate counts, observed obstacles, severity and proposed fixes in issue 12. Avoid raw reports, codes, recordings and personal information.

The sheet uses a separate browser record for `rc3-endgame-v1`. Changing a session type clears that player’s observations after confirmation. Records from generic sheets cannot clear this ZIP’s readiness check. Missing sessions, a different guide or an altered archive require a new review.

## Historical public RC1 archive

With Node 24 and the dependencies installed, run these commands from the checkout. Use a fresh moderator folder and the original public ZIP.

```powershell
node scripts/evidence.mjs ../Published-0.9.0-rc.1/Windows ../Published-0.9.0-rc.1/LootForge-0.9.0-rc.1-Windows-x64.zip ../Moderator
node scripts/usability-test.mjs ../Moderator
```

The [published RC1](https://github.com/xKingPanda/LootForge/releases/tag/v0.9.0-rc.1) has ZIP SHA-256 `b115d94eea988b5a1a9b3a56a8c1c21fc512a2b7dde31359a7f4673848f60136`. A local build can share its source fingerprint and still be a different archive. Each prepared sheet keeps separate browser storage for its ZIP. Export the report before moving the file or changing browsers.

Keep legacy records for reference. The bundled sheet and sheets generated from release metadata alone are for practice. They cannot supply ZIP-specific evidence. Use [issue 12](https://github.com/xKingPanda/LootForge/issues/12) for anonymous findings. Keep raw records private.

# Stable release checklist

**Current decision: HOLD.** The [public preview](https://github.com/xKingPanda/LootForge/releases/tag/v0.9.0-rc.1) remains available. [Client acceptance](https://github.com/xKingPanda/LootForge/issues/1) and [player sessions](https://github.com/xKingPanda/LootForge/issues/12) are outstanding. [Release work](https://github.com/xKingPanda/LootForge/issues/13) does not authorize a stable tag.

## Check a candidate

Use Node 24 from the checkout. Keep the extracted ZIP, original ZIP and private evidence directory outside the repository. Run the following for a downloaded preview. Substitute actual paths.

```powershell
node scripts/verify-download.mjs ../Extracted
node scripts/catalog-check.mjs ../Extracted/release.json
node scripts/evidence.mjs ../Extracted ../LootForge.zip ../Moderator
node scripts/usability-test.mjs ../Moderator
node scripts/readiness.mjs ../Extracted ../Evidence ../LootForge.zip
node scripts/readiness.mjs ../Extracted ../Evidence ../LootForge.zip --strict
```

The public check streams the GitHub asset anonymously and compares the tag commit, release state, size and SHA-256 against both GitHub's digest and the checksum file. It requires a published tag. Use the [Windows packaging checks](portable.md) for an unpublished candidate and independently check the Actions artifact before distribution. Never transfer a passing report to a different version, source fingerprint, game build or archive.

For a published candidate, run the first four commands above with the trusted ZIP, a clean extraction and a new moderator folder outside the extraction. For the unpublished [frozen RC3 study](usability.md#frozen-rc3-study), skip the public download command and use the designated archive. The preparation step compares every extracted file against the ZIP, then writes two offline forms. It preserves the candidate's five pilot codes and adds the ZIP checksum to both reports. Compare the displayed SHA-256 with the expected digest. Keep the original ZIP unchanged.

Run the final two commands after collecting evidence. The reports must contain the same full SHA-256 as the ZIP and the review. A rebuild or repack needs new observations even if the version and source match. Keep unbound reports for reference. Never add a checksum to old observations.

The default report prints missing evidence and succeeds on a correctly evaluated hold. Strict mode returns 2 for a hold. Invalid package metadata or unreadable inputs return a processing error. A passing report means ready for human review. The tool checks link format, record consistency and candidate identity. It cannot authenticate observations, interpret free-text notes or inspect the linked comments. Inspect those before deciding.

## Collect the evidence

- **game.txt** contains the unedited Copy report output from the moderator folder's Game pilot.html. Enter the complete numeric build followed by a comma and PC. Repeat the game's own export and reimport first. Stop on failure. Record unseen drops as Pending. The current strict report requires the full [pilot](game-pilot.md), including D. D is optional during individual sessions. Leave unseen rows pending. RC21 D checks that a paused preference leaves both drops visible. Earlier D observations are inapplicable.
- **study.json** is the exported [moderator sheet](usability.md) from the command above. Keep the same candidate for five distinct, real participants. Require at least four independent completions and zero unexpected hides. For evidence that people return, require at least one observed, unprompted and unaided later export after a gear change with its safety check. This is a proposed minimum signal, not a retention estimate. Report the actual counts, including nonresponses.
- **review.json** links observations on the exact build. Copy the template below, use the full commit from release.json and the SHA-256 of the ZIP. Each reference must be a permalink to a comment on a LootForge issue or PR. Keep raw participant data, private links and account details out of GitHub.

```json
{
  "commit": "",
  "source": "",
  "build": "",
  "sha256": "",
  "distribution": "",
  "guide": "",
  "protection": "",
  "season": "",
  "players": ""
}
```

| Record | Required review |
| --- | --- |
| distribution | Verified download, extraction on a clean Windows machine, browser opening, tray exit, launch after an upgrade and saved-build recovery |
| guide | One reproducible current public guide, selected profile, expected gear and observed in-game outcomes including an ordinary near miss |
| protection | Observed Greater Affix, Codex upgrade, Unique and Mythic outcomes and retained ring exception. Stop and restore Show at any mismatch. Never drop valuable items to manufacture evidence. |
| season | [Season audit](season-update.md), supported patch and [compatibility matrix](compatibility.md) checked against the candidate |
| players | Anonymous study totals, repeat use and any issues resolved or still outstanding |

## Publish and recover

1. Review open issues, user reports, source licenses, credits and the unsigned executable warning. Recheck the linked PRs in dependency order. Resolve failures before merging. Never use a green CI job alone as a release decision.
2. Freeze the intended build. Run the full suite, extracted-package checks and strict report. Compare the candidate with the build users will actually receive. A new version or rebuilt ZIP needs its own evidence.
3. Get an explicit release decision before creating a stable tag. The existing workflow only publishes the named RC1 preview. Prepare release notes with supported patch, provider limits, upgrade steps and a checksum. Verify the anonymous download again after publication.
4. If a regression appears, stop recommending the affected build, flag the release and link the incident. Preserve artifacts, logs and saves. Exit the tray instance, extract the previous reviewed ZIP into a separate folder and use the same browser profile. Export the editable configuration before switching. Keep Show active until the older package is checked against the current patch. Ship repairs through a new commit, tag and checksum. Do not move a published tag.

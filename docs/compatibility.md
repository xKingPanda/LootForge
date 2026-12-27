# Loot Forge compatibility

This matrix covers the [0.9.0-rc.1 Windows x64 preview](https://github.com/xKingPanda/LootForge/releases/tag/v0.9.0-rc.1). It distinguishes the links the importer recognizes from what a player has successfully tested in Diablo IV.

**Game imports are still unverified.** On Windows build 3.3.1.74542, Diablo IV [rejected its own one-rule export](https://github.com/xKingPanda/LootForge/issues/1#issuecomment-8113706838). The tester stopped before trying generated codes. The catalog targets that build. Compatibility with other patches is unknown. Start in **Show**, keep your existing filter and use **Save rule list** for ordered manual entry. Hide remains experimental. [Client retest instructions](game-pilot.md)

## Which link should I paste?

Use a public HTTPS URL. Replace the words in braces with the guide's actual identifiers. Check the source season and selected variant before trusting any targets. For the last four sites, Loot Forge can use its Brave helper to read a loaded guide. A missing helper can trigger a direct request, which may return an empty or blocked page.

| Provider | Link to use | What to check |
| --- | --- | --- |
| Maxroll | `maxroll.gg/d4/planner/{id}` or a guide linking one planner setup | A planner suffix such as `#2` selects the second profile. Paste the specific planner URL if the guide links several setups. No Brave helper required. |
| Mobalytics | `mobalytics.gg/diablo-4/builds/{slug}` | Keep the original variant query or equipment fragment. If verification appears, complete it in Brave. An archived option can contain older gear. |
| D4Builds | `d4builds.gg/builds/{id}/?var=1` | Use one numeric `var` value, or omit it for the default. Import each selected loadout separately. Wait until the gear and stats are visible. |
| Icy Veins | `icy-veins.com/d4/guides/{slug}/` | Choose one equipment table. A table combining alternative ring choices may need manual setup. |
| InfinityBuilds | `infinitybuilds.gg/builds/{id}` or `infinitybuilds.gg/en/builds/{id}` | Use the bare domain for this preview. Keep the optional `?v={variant}` when targeting a specific setup. Browser verification can take up to four minutes. |

These are the intended [guide routes](https://github.com/xKingPanda/LootForge/blob/v0.9.0-rc.1/importers/guide-link.ts) and [direct import paths](https://github.com/xKingPanda/LootForge/blob/v0.9.0-rc.1/app/api/import/route.ts). Unsupported pages, login-only guides, site changes and browser challenges can prevent import. A browser readiness message only checks local prerequisites.

## If the link fails

1. Open the guide, select one setup and wait for the equipment to load. Save its loaded page as a single `.html` or `.htm` file up to 5,000,000 bytes. Choose **Open saved HTML** or drop the file on the import panel.
2. Check that the saved page includes the gear itself. Maxroll needs embedded planner data. Mobalytics and InfinityBuilds need embedded build data. D4Builds needs rendered stats, and Icy Veins needs the gear table. A link, screenshot or empty page shell cannot supply missing equipment.
3. If the guide still fails, choose **Build manually** or try an explicitly labeled offline example. The nine bundled examples are historical snapshots. If some slots need review, **Use ready slots only** is available when the remaining targets form a valid partial export. Check skipped slots and the exact preview.

For a previously imported guide, **Open local copy** reads cached data. Use **Refresh guide** on a linked build for a fresh review. A saved page without an identifiable source URL may need a new import. Builds stay in the browser profile at the local editor address. Export your editable configuration before changing profiles. [Windows and Brave setup](portable.md) · [Progression and refresh](progression.md)

## Evidence for this preview

| Check | Observed result |
| --- | --- |
| Windows ZIP | [Build and download checks passed](https://github.com/xKingPanda/LootForge/actions/runs/52070158133). The [public download matched its checksum](https://github.com/xKingPanda/LootForge/pull/11#issuecomment-8114101167). The launcher ran in smoke mode. The visible tray and automatic browser opening still need human checks. The executable is unsigned. |
| Live guides | [Maxroll Shield of Retribution](https://github.com/xKingPanda/LootForge/pull/11#issuecomment-8114045294) returned four profiles and refreshed. [Mobalytics Firewall](https://github.com/xKingPanda/LootForge/pull/11#issuecomment-8114101167) reached verification in headless Brave, returned no gear and offered the archive. Live imports from the other three providers remain unconfirmed for this build. |
| Offline coverage | Four Maxroll snapshots supply 17 profiles and five Mobalytics snapshots supply 16. The [refresh regression](https://github.com/xKingPanda/LootForge/blob/v0.9.0-rc.1/tests/refresh.test.ts) checks those 33 profiles at six stages and three visibility settings. D4Builds, Icy Veins and InfinityBuilds have separate parser cases outside that 594-case comparison. |
| Player evidence | [First-run study](https://github.com/xKingPanda/LootForge/issues/12) and [client checks](https://github.com/xKingPanda/LootForge/issues/1) track human results separately. A successful simulation cannot establish actual drops, import acceptance or repeat use. |

See [historical checks by version](verification.md). When [reporting an issue](https://github.com/xKingPanda/LootForge/issues/new), include app version, game patch, provider, public guide, variant and exact error. Remove personal details, private links and session data.

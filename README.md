<h1 align="center">
  <img src="public/favicon.svg" width="68" alt=""><br>
  Sanctum Loot Forge
</h1>

<p align="center">
  Turn a Diablo IV build into a loot filter.<br>
  Choose the gear you want, test sample drops, and copy the filter code into the game.
</p>

<p align="center">
  <a href="#run-locally">Quick start</a> ·
  <a href="#create-your-first-filter">First filter</a> ·
  <a href="docs/development.md">Development</a> ·
  <a href="https://github.com/xKingPanda/LootForge/issues">Issues</a>
</p>

> **Preview · v0.3.8**  
> The bundled catalog targets Season 14. The encoder passes automated round-trip tests. In-game compatibility still needs verification. Review the imported rules before enabling a filter.

## Run locally

Install Node.js 22.13 or newer and pnpm 10. From a terminal, run

```sh
git clone https://github.com/xKingPanda/LootForge.git
cd LootForge
pnpm install --frozen-lockfile
pnpm dev
```

Open the local address printed by the server. Saved builds stay in that browser at that address.

## Create your first filter

1. In **Build editor**, pick a class and an equipment slot. Choose an item or add the affixes you want. You can also start from a planner link.
2. Resolve any unrecognized stats, then select **Generate filter**. Compare a matching drop with an unrelated one in the simulator. It shows which rule matched first.
3. Select **Copy import code**. In Diablo IV, open **Loot Filter → New Filter → Import** and review the rules.

### What should the filter keep?

| Question | Try this in the editor |
| --- | --- |
| Would these gloves be an upgrade? | Set the required affixes and minimum item power, then preview a matching pair. |
| What happens to a Greater Affix on another item? | Preview **Unrelated Greater Affix** and inspect the first matching rule. |
| Could I miss an Aspect upgrade? | Check the Codex setting and preview **Codex upgrade**. |

## Import and save builds

The editor includes importers for Maxroll, Mobalytics, D4Builds, Icy Veins and InfinityBuilds. Planner layouts and access restrictions can change. If a link fails, try importing saved HTML that contains the build data.

Use **Saved builds → Export build configuration** to keep an editable backup or move to another browser. The game import code contains the compiled rules. Keep the configuration if you plan to change your targets later.

## Roadmap

- Verify exported codes against actual drops in the game client.
- Expand coverage for planner variants and new item identifiers.
- Make unresolved stats easier to review before export.

See [development and testing](docs/development.md) for the compiler pipeline and [data credits](data/NOTICE.md) for catalog sources.

Unofficial community project. Diablo IV is a trademark of Blizzard Entertainment. Loot Forge is independent of Blizzard Entertainment.

# Storage & Backpack Tier Progression

This document covers the **Sophisticated Storage** (chests, barrels, limited barrels I–IV, shulker boxes) and **Sophisticated Backpacks** integration on the `dev` branch, aligned with the 5-stage progression system (`primitive -> stone_age -> bronze_age -> iron_age -> wip_age`).

## Installed Mods (Minecraft `1.20.1` / Forge `47.4.32`)

| Mod | Modrinth Slug | Version |
|---|---|---|
| Sophisticated Core | `sophisticated-core` | `1.5.52.2559` |
| Sophisticated Storage | `sophisticated-storage` | `1.5.33.2294` |
| Sophisticated Backpacks | `sophisticated-backpacks` | `3.26.28.2311` |

## 5-Stage Tier Mapping

Managed in [00_stage_definitions.js](file:///Users/nztrv/Documents/GitHub/T-Tech-Modpack/kubejs/server_scripts/stages/00_stage_definitions.js) using disjoint `restrictItemList` buckets (never `addRestrictionForArmor`, so locked items stay hidden in JEI). `sophisticatedcore` is intentionally left outside `EARLY_MOD_NAMESPACES` so its items remain in `wip_age`.

| Stage | Sophisticated Storage | Sophisticated Backpacks | Tier Upgrade Items |
|---|---|---|---|
| `stone_age` | Basic & Copper Chests, Barrels, Limited Barrels I–IV | Leather (`backpack`), Copper (`copper_backpack`) | `basic_tier_upgrade`, `basic_to_copper_tier_upgrade` |
| `iron_age` | Iron Chest, Iron Barrel, Limited Iron Barrels I–IV | Iron (`iron_backpack`) | `copper_to_iron_tier_upgrade` |
| `wip_age` | Gold, Diamond, Netherite Chests/Barrels/Limited Barrels I–IV; ALL Shulker Boxes (`shulker_box` + metal variants); all disabled add-ons below | Gold, Diamond, Netherite Backpacks; all disabled upgrades below | `iron_to_gold_tier_upgrade`, `gold_to_diamond_tier_upgrade`, `diamond_to_netherite_tier_upgrade` |
| `disabled_items` | Permanently retired skip-tier upgrades (10 items, hidden in creative tab, JEI, and EMI) | — | All 10 skip-tier upgrades |

## Recipe Adjustments & Linear Progression

Managed in [storage_tier_progression.js](file:///Users/nztrv/Documents/GitHub/T-Tech-Modpack/kubejs/server_scripts/progression/storage_tier_progression.js) with shared retired IDs in [storage_progression_items.js](file:///Users/nztrv/Documents/GitHub/T-Tech-Modpack/kubejs/startup_scripts/storage_progression_items.js).

### `minecraft:lever` Replacements (Sophisticated Storage `1.5.33`)
Sophisticated Storage `1.5.33` uses `minecraft:lever` (which is gated to `wip_age`) rather than `minecraft:redstone_torch` as its basic crafting catalyst:
- **Basic containers (`chest`, `barrel`, `limited_barrel_1..4`) & `basic_tier_upgrade`:** `minecraft:lever` is replaced with `#forge:ingots/copper` across all wood-variant recipes, vanilla chest/barrel conversion recipes, and all 6 `sophisticatedstorage:generic_*` custom recipes (rebuilt with `event.custom(...)` to preserve the `sophisticatedstorage:generic_wood_storage` serializer).
- **`basic_to_copper_tier_upgrade`:** Rewritten to `['CCC', 'CTC', 'CCC']` (`C = #forge:ingots/copper`, `T = sophisticatedstorage:basic_tier_upgrade`) so it stays craftable in `stone_age` without colliding with `minecraft:copper_block`.
- **`copper_to_iron_tier_upgrade`:** Rewritten to `[' I ', 'ITI', ' I ']` (`I = #forge:ingots/iron`, `T = sophisticatedstorage:basic_tier_upgrade`) so it stays craftable in `iron_age` without colliding with `minecraft:compass`.

### Strictly Linear Upgrade Chain
All containers and backpacks upgrade strictly one tier at a time:
`Basic / Leather -> Copper -> Iron -> Gold -> Diamond -> Netherite`

- **Removed skip-tier upgrade items (`disabled_items`):** `basic_to_iron`, `basic_to_gold`, `basic_to_diamond`, `basic_to_netherite`, `copper_to_gold`, `copper_to_diamond`, `copper_to_netherite`, `iron_to_diamond`, `iron_to_netherite`, `gold_to_netherite`. Hidden from `sophisticatedstorage:main`, JEI ([hide_removed_progression_items.js](file:///Users/nztrv/Documents/GitHub/T-Tech-Modpack/kubejs/client_scripts/hide_removed_progression_items.js)), and EMI ([hidden_progression_items.json](file:///Users/nztrv/Documents/GitHub/T-Tech-Modpack/kubejs/assets/emi/index/stacks/hidden_progression_items.json)).
- **Removed skip-tier crafting recipes:** `sophisticatedbackpacks:iron_backpack`, `sophisticatedstorage:iron_chest`, `sophisticatedstorage:double_iron_chest`, `sophisticatedstorage:iron_barrel`, `sophisticatedstorage:iron_shulker_box`, and `sophisticatedstorage:limited_iron_barrel_1..4`. All linear `*_from_copper*` / `*_from_limited_copper_barrel_*` recipes are preserved untouched so their custom NBT-transferring serializers retain container contents, wood types, and backpack inventories.
- **Preserved dynamic recipes:** `storage_dye`, `backpack_dye`, `flat_top_barrel_toggle`, and `barrel_material` remain intact.

## Disabled Add-ons (Future Balancing)

Crafting recipes are removed for **every** non-allowlisted item in `sophisticatedstorage` and `sophisticatedbackpacks`:
- All functional upgrades (`upgrade_base`, stack upgrades/downgrades/conversions, chipped upgrades, cross-mod storage/backpack upgrade conversions, pickup, magnet, feeding, crafting, smelting, void, hopper, pump, compacting, compression, alchemy, jukebox, etc.).
- All tanks (`tank`, `copper_tank`, `iron_tank`, `gold_tank`, `diamond_tank`, `netherite_tank`).
- All storage network and utility blocks/items (`controller`, `storage_link`, `storage_io`, `storage_input`, `storage_output`, `*_storage_connector`, `storage_tool`, `packing_tape`, `super_packing_tape`, `paintbrush`, `decoration_table`, `debug_tool`).

These items are **not** disabled via Sophisticated's `enabledItems`/`disabledItems` configs and are **not** listed in `hide_removed_progression_items.js` or `hidden_progression_items.json`. Instead, they are staged to `wip_age` so they stay hidden in early stages and remain visible in JEI during `wip_age` for balancing and testing.

### How to Re-enable and Balance an Add-on Later
1. Add its item path to `CRAFTABLE_SOPHISTICATED_STORAGE_ITEMS` or `CRAFTABLE_SOPHISTICATED_BACKPACK_ITEMS` in [storage_tier_progression.js](file:///Users/nztrv/Documents/GitHub/T-Tech-Modpack/kubejs/server_scripts/progression/storage_tier_progression.js) (and optionally add custom balanced recipes).
2. If it belongs earlier than `wip_age`, add its item path to the target stage allowlist (`STONE_AGE_*` or `IRON_AGE_*`, or a new Bronze bucket) in [00_stage_definitions.js](file:///Users/nztrv/Documents/GitHub/T-Tech-Modpack/kubejs/server_scripts/stages/00_stage_definitions.js).
3. Run `packwiz refresh` and test in-game.

## Loot-Leak Prevention

- [sophisticatedbackpacks-common.toml](file:///Users/nztrv/Documents/GitHub/T-Tech-Modpack/config/sophisticatedbackpacks-common.toml): `[common] chestLootEnabled = false` prevents backpacks/upgrades from generating in vanilla structure chests.
- [sophisticatedbackpacks-server.toml](file:///Users/nztrv/Documents/GitHub/T-Tech-Modpack/defaultconfigs/sophisticatedbackpacks-server.toml): `[server.entityBackpackAdditions] chance = 0.0` prevents mobs from spawning wearing tiered backpacks.
- Verified from JAR inspection: Sophisticated Storage `1.5.33` has no chest or entity loot settings (`[common] dropPacked` only).

# Cataclysm (Abydos Cursed Pyramid) Balance & Integration Notes

Target encounter tier: **End of Copper Age (`stone_age`)**, accessed via the Old World Milky Way Stargate to `sgjourney:abydos`.

---

## 1. Audited Player Stats at End of Copper Age (`stone_age`)

All values verified directly from installed JARs (`ytech-1.20.1-0.10.13-all.jar`, `SpartanWeaponry-1.20.1-forge-3.2.1-all.jar`, `colorfulhearts-forge-1.20.1-4.3.16.jar`) and `kubejs/server_scripts/stages/00_stage_definitions.js`:

| Stat | Value | Source / Notes |
|---|---|---|
| **Max HP** | `20.0` (10 hearts) | Vanilla base (`colorfulhearts` is visual-only; no reachable heart containers in `stone_age`). |
| **Best Armor Set** | `ytech:copper_*` | Boots `1`, Leggings `2`, Chestplate `4`, Helmet `1` -> **8 Armor, 0 Toughness**. |
| **Armor DR Formula** | `min(20, max(1.6, 8 - dmg/2)) / 25` | `25%` DR at `3.5` raw dmg; `20%` DR at `6.0` raw dmg; `14%` DR at `9.0` raw dmg. |
| **Shield / Enchants / Potions** | **Unavailable** | `minecraft:shield` is gated to `iron_age`; brewing/anvil/enchanting are hidden in `stone_age`. |
| **Available Sustain** | Cooked meats, bread, campfire regen, Farmer's Delight meals | Basic `stone_age` foods (no cooking pot/skillet/stove — those unlock in `iron_age`). |

### Copper-Age Weapon DPS (Base Player ATK = `1.0`)

`YTechTier.COPPER`: `+0.5` ATK bonus, `64` durability.  
`WeaponMaterial.COPPER`: `+1.5` ATK bonus, `200` durability, `8` enchantability.

| Weapon | Hit Damage | Attack Speed | Raw DPS | Realistic DPS (50% uptime) |
|---|---:|---:|---:|---:|
| `ytech:copper_sword` | `4.50` | `1.6` | `7.20` | `3.60` |
| `spartanweaponry:copper_dagger` | `5.00` | `2.5` | `12.50` | `6.25` |
| `spartanweaponry:copper_longsword` | `7.75` | `1.4` | `10.85` | `5.43` |
| `spartanweaponry:copper_halberd` | `8.25` | `1.2` | `9.90` | `4.95` |
| `spartanweaponry:copper_battle_hammer` | `9.00` | `0.8` | `7.20` | `3.60` |

---

## 2. Cursed Pyramid Mob Scaling (`config/cataclysm-common.toml` + KubeJS)

Baseline attributes verified via `javap` from `L_Enders_Cataclysm-3.31.jar`. KubeJS attribute overrides live in [cataclysm_copper_scaling.js](file:///Users/nztrv/Documents/GitHub/T-Tech-Modpack/kubejs/server_scripts/balance/cataclysm_copper_scaling.js) (guarded by `entity.persistentData.getBoolean('pack_scaled')`).

| Mob | Base HP → Scaled HP | Base ATK → Scaled ATK | Armor (Base → Scaled) | Net Dmg vs Copper Armor (% of 20 HP) | Other Overrides |
|---|---|---|---|---|---|
| `cataclysm:ancient_remnant` | `450` → **`20.0`** (KJS; TOML `health_multiplier = 1.0`) | `25.0` → **`6.0`** (`×0.24`) | **Native `12.0 / 4.0T` (unmodified)** | Normal `4.8` (`24%`), Heavy `6.2–7.7` (`31–39%`, ~3 hits) | Resistances removed: `knockback_resistance = 0.0` (KJS), `nature_heal = 0.0`, `damage_cap = 1000000.0`, `dps_cap = 1000000.0`, `range_cap = 1000000.0`, `earthquake = 5.5`, `stele = 5.5`, `charge_hp = 0.04`, `hp = 0.02`, `stomp_hp = 0.02` |
| `cataclysm:kobolediator` | `180` → **`75.6`** (`×0.42`) | `14.0` → **`6.3`** (`×0.45`) | `10.0` → **`4.0`** | `5.08` (`25.4%`) | `ignore_mobgriefing = false` |
| `cataclysm:wadjet` | `150` → **`72.0`** (`×0.48`) | `11.0` → **`5.5`** (`×0.50`) | `5.0` (unchanged) | `4.35` (`21.7%`) | `sandstorm = 3.5`, `stele = 5.0` |
| `cataclysm:koboleton` | `25` → **`20.0`** (KJS) | `3.0` → **`3.5`** (KJS) | `0.0` (unchanged) | `2.63` (`13.1%`) | 3–4 Copper hits to kill; natural world spawn weight `0` |

### Ancient Remnant Fight Notes
- Retains full native `12.0` Armor and `4.0` Armor Toughness, with `20.0` Max Health and no resistances/caps/passive healing (`knockback_resistance = 0.0`, `nature_heal = 0.0`, `damage_cap = dps_cap = range_cap = 1000000.0`).
- `health_multiplier` is kept neutral (`1.0`) in `config/cataclysm-common.toml` because ForgeConfigSpec enforces a `0.1` minimum (`45 HP`); KubeJS clears `MAX_HEALTH` modifiers and sets the base value directly to `20.0`.

---

## 3. Worldgen Isolation & Zero-Overlap Guarantee (`kubejs/data/cataclysm/`)

- **Disabled structures (10 sets):** `abandoned_structures`, `acropolis`, `amethyst_nest`, `ancient_factory`, `burning_arena`, `desert_structures` (`desert_site`, `desert_occupied_village`), `frosted_prison`, `ruined_citadel`, `soul_black_smith`, `sunken_city`. Biome tags cleared (`replace: true, values: []`), hardcoded structure `biomes` emptied (`amethyst_nest`, `desert_site`, `desert_occupied_village`), and `structure_set`s emptied with valid 32-bit salts.
- **Disabled natural spawns:** All 9 spawn weights set to `0` in `config/cataclysm-common.toml`; biome tags `amethyst_crab_spawn` and `deeplings_spawn` and structure tag `berserker_spawn` emptied; `koboleton_spawn` restricted to `sgjourney:abydos_desert`.
- **Relocated `cataclysm:cursed_pyramid`:** Biome tag restricted exclusively to `["sgjourney:abydos_desert"]` (excludes Overworld, `old_world:old_world`, `sgjourney:abydos_spires`, and `sgjourney:abydos_oasis`).
  - Surface Y check: Abydos `noise_settings` places desert surface near `Y ≈ 74` (`min_y = 0`, bedrock `0..5`). `Cursed_Pyramid_Structure` projects to `WORLD_SURFACE_WG` with `start_height: -3` and lower chambers at `surfaceY - 39` (`≈ Y 35`), safely clear of bedrock.
  - Zero-overlap placement: `cataclysm:cataclysm_random_spread` (`spacing: 56`, `separation: 28`, `salt: 916723458`) with `super_exclusion_zone` (`chunk_count: 12` = **192 blocks** >= 160-block minimum) referencing `#cataclysm:cursed_pyramid_avoid` covering ALL 5 Abydos sets:
    1. `sgjourney:stargate_temple`
    2. `sgjourney:cartouche`
    3. `sgjourney:city`
    4. `sgjourney:goauld_temple`
    5. `minecraft:villages`

---

## 4. Exclusive Gate Drop & Loot Audit (`kubejs/server_scripts/loot/cataclysm_boss_drops.js`)

- **Gate Item:** `kubejs:remnant_sigil` (`Ancient Remnant Sigil`, epic rarity, glowing, stack 16, texture `kubejs/assets/kubejs/textures/item/remnant_sigil.png`).
- **Source:** Guaranteed **1×** drop from `cataclysm:ancient_remnant` (`killedByPlayer()`), unaffected by Looting; zero crafting, chest, or trade sources.
- **Boss Drops Kept:** `cataclysm:sandstorm_in_a_bottle`, `cataclysm:remnant_skull`, `cataclysm:music_disc_ancient_remnant`. `cataclysm:ancient_metal_block` replaced with `3× cataclysm:ancient_metal_ingot` to avoid skipping early metal progression.
- **Archaeology / Chest Audit (`cataclysm:archaeology/cursed_pyramid`, `cataclysm:chests/desert_treasure`):**
  - Removed progression-breaking high-tier items: `minecraft:diamond`, `minecraft:emerald`, `minecraft:gold_ingot`, `minecraft:golden_apple`, `minecraft:enchanted_golden_apple`, `minecraft:golden_horse_armor`, `minecraft:diamond_horse_armor`, `minecraft:iron_horse_armor`, `minecraft:iron_ingot`, `minecraft:book` (randomly enchanted), `minecraft:dune_armor_trim_smithing_template`.
  - Preserved: `cataclysm:necklace_of_the_desert` (required to awaken Ancient Remnant!), pottery sherds, `minecraft:tnt`, `minecraft:gunpowder`, `cataclysm:ancient_metal_ingot`, `cataclysm:unbreakable_skull`, `cataclysm:vitality_ankh`.
- **Eye Cleanup:** All 7 unobtainable Eyes (`flame_eye`, `void_eye`, `monstrous_eye`, `mech_eye`, `abyss_eye`, `cursed_eye`, `storm_eye`) are 5-layer erased (recipes, creative tabs, AStages `disabled_items`, JEI, EMI). `cataclysm:desert_eye` is rewritten (`ttech:cataclysm_desert_eye`) to use Copper-Age + desert ingredients and points to `cataclysm:cursed_pyramid` in Abydos.

---

## 5. Collapsible Groups & Botany Pots Catalyst Cleanup Mode

- **Mod Installed:** `Collapsible Groups (JEI/EMI)` (`collapsible_groups-forge-1.20.1-2.1.1.jar`, client-side; compatible with Forge `47.4.32`, JEI `15.75.0.244`, KubeJS `2001.6.5-build.26`).
- **Botany Pots / Botany Pots Tiers Catalyst Mode:** **Hidden cosmetic variants (canonical catalysts kept).**
  - Kept visible (8 catalysts total across all 4 tiers):
    - `botanypots:terracotta_botany_pot`, `botanypots:terracotta_hopper_botany_pot`
    - `botanypotstiers:elite_terracotta_botany_pot`, `botanypotstiers:elite_terracotta_hopper_botany_pot`
    - `botanypotstiers:ultra_terracotta_botany_pot`, `botanypotstiers:ultra_terracotta_hopper_botany_pot`
    - `botanypotstiers:creative_terracotta_botany_pot`, `botanypotstiers:creative_terracotta_hopper_botany_pot`
  - All 96 cosmetic color/concrete/glazed-terracotta `botanypots:*` pots and 288 cosmetic `botanypotstiers:*` pots are hidden in JEI ([hide_removed_progression_items.js](file:///Users/nztrv/Documents/GitHub/T-Tech-Modpack/kubejs/client_scripts/hide_removed_progression_items.js)) and EMI ([hidden_progression_items.json](file:///Users/nztrv/Documents/GitHub/T-Tech-Modpack/kubejs/assets/emi/index/stacks/hidden_progression_items.json)) to strip duplicate catalyst spam while preserving all crafting/dyeing recipes in-game.

# Cataclysm (Abydos Cursed Pyramid) Balance & Integration Notes

Target encounter tier: **Bronze Age (`bronze_age`)**, accessed via the Old World Milky Way Stargate to `sgjourney:abydos`. Beating the Ancient Remnant drops the exclusive gate token (`kubejs:remnant_sigil`) for progression into `iron_age`.

---

## 1. Audited Player Stats at Bronze Age (`bronze_age`)

All values verified directly from installed JARs (`ytech-1.20.1-0.10.13-all.jar`, `SpartanWeaponry-1.20.1-forge-3.2.1-all.jar`, `colorfulhearts-forge-1.20.1-4.3.16.jar`) and `kubejs/server_scripts/stages/00_stage_definitions.js`:

| Stat | Value | Source / Notes |
|---|---|---|
| **Max HP** | `20.0` (10 hearts) | Vanilla base (`colorfulhearts` is visual-only; no reachable heart containers in `bronze_age`). |
| **Best Armor Set** | `ytech:bronze_*` | Boots `2`, Leggings `3`, Chestplate `5`, Helmet `2` -> **12 Armor, 0 Toughness**. |
| **Armor DR Formula** | `min(20, max(2.4, 12 - dmg/2)) / 25` | `36%` DR at `6.0` raw dmg; `33%` DR at `7.5` raw dmg; `28%` DR at `10.0` raw dmg. |
| **Shield / Enchants / Potions** | **Unavailable** | `minecraft:shield` is gated to `iron_age`; brewing/anvil/enchanting are hidden pre-`iron_age`. |
| **Available Sustain** | Cooked meats, bread, campfire regen, Farmer's Delight meals | Basic early foods (no cooking pot/skillet/stove — those unlock in `iron_age`). |

### Bronze-Age Weapon DPS (Base Player ATK = `1.0`)

`YTechTier.BRONZE`: `+1.5` ATK bonus, `384` durability.  
`WeaponMaterial.BRONZE`: `+2.0` ATK bonus, `320` durability, `12` enchantability.

| Weapon | Hit Damage | Attack Speed | Raw DPS | Realistic DPS (50% uptime) |
|---|---:|---:|---:|---:|
| `ytech:bronze_sword` | `5.50` | `1.6` | `8.80` | `4.40` |
| `spartanweaponry:bronze_dagger` | `5.50` | `2.5` | `13.75` | `6.88` |
| `spartanweaponry:bronze_longsword` | `8.50` | `1.4` | `11.90` | `5.95` |
| `spartanweaponry:bronze_halberd` | `9.00` | `1.2` | `10.80` | `5.40` |
| `spartanweaponry:bronze_battle_hammer` | `9.50` | `0.8` | `7.60` | `3.80` |

---

## 2. Cursed Pyramid Mob Scaling (`config/cataclysm-common.toml` + KubeJS)

Baseline attributes verified from `L_Enders_Cataclysm-3.31.jar`. KubeJS attribute overrides live in [cataclysm_bronze_scaling.js](file:///Users/nztrv/Documents/GitHub/T-Tech-Modpack/kubejs/server_scripts/balance/cataclysm_bronze_scaling.js) (guarded by `entity.persistentData.getBoolean('pack_scaled_v3')`; strips legacy `pack_scaled` and `pack_scaled_v2` flags) and Forge event hooks live in [cataclysm_combat_hooks.js](file:///Users/nztrv/Documents/GitHub/T-Tech-Modpack/kubejs/startup_scripts/cataclysm_combat_hooks.js).

| Mob | Base HP → Scaled HP | Base ATK → Scaled ATK | Armor / Toughness / KB (Base → Scaled) | Net Dmg vs Bronze Armor (12A) | Other Overrides |
|---|---|---|---|---:|---|
| `cataclysm:ancient_remnant` | `450` → **`90.0`** (`×0.20`) | `25.0` → **`3.75`** (`×0.15`) | `12A / 4T / 1.0KB` → **`1.0A / 0.0T / 0.0KB`** | **`2.23`** (~1.1 hearts; ~9 hits) | `nature_heal = 0.0`, `damage_cap = dps_cap = range_cap = 1000000.0`, `charge_hp = hp = stomp_hp = 0.0`, `earthquake = 3.0`, `stele = 3.0`, `ignore_mobgriefing = false` |
| `cataclysm:kobolediator` | `180` → **`36.0`** (`×0.20`) | `14.0` → **`3.15`** (`×0.225`) | `10A / 0T / 1.0KB` → **`1.0A / 0.0T / 0.0KB`** | **`1.84`** (~0.9 hearts) | `ignore_mobgriefing = false` |
| `cataclysm:wadjet` | `150` → **`30.0`** (`×0.20`) | `11.0` → **`2.75`** (`×0.25`) | `5A / 0T / 0.7KB` → **`0.5A / 0.0T / 0.0KB`** | **`1.58`** (~0.8 hearts) | `sandstorm = 1.75`, `stele = 2.25` |
| `cataclysm:koboleton` | `25` → **`8.0`** (KJS) | `3.0` → **`1.75`** (KJS) | `0A / 0T / 0.25KB` → **`0.0A / 0.0T / 0.0KB`** | **`0.97`** (~0.5 hearts) | Disarm completely blocked (`drop_hand = 0.0`, `#cataclysm:sticky_item` = `/.*/`, `setCanPickUpLoot(false)`); 1–2 Bronze hits to kill; natural world spawn weight `0` |

### Stripped Resistances, Immunities, Disarm & Status Effects
- **Weapon Disarm / Stealing Completely Disabled:** `Koboleton_Entity` checks `#cataclysm:sticky_item` and rolls `random * 100 <= drop_hand`. Because `0.0 <= 0.0` can still pass when `random == 0.0`, disarming is blocked at all three layers: `drop_hand = 0.0` in TOML, all items added to `#cataclysm:sticky_item` (`/.*/`) in `cataclysm_bronze_scaling.js`, and `entity.setCanPickUpLoot(false)` on Koboletons.
- **Boss Debuffs Blocked (`MobEffectEvent$Applicable`):** `cataclysm:stun` and `cataclysm:curse_of_desert` are denied on players so fights rely on positioning and health management rather than stun-locks or scrambled controls.
- **Arrow Immunity & Deflection Bypassed (`ProjectileImpactEvent`):** Bows/longbows hit awake `ancient_remnant`, `kobolediator`, and `wadjet` normally using `playerAttack(owner)` (respecting dormant/invulnerable states and preserving `killedByPlayer()` loot for `kubejs:remnant_sigil`).
- **Caps, Healing & %HP Shred Disabled:** `damage_cap`, `dps_cap`, `range_cap` set to `1000000.0`; `nature_heal`, `charge_hp_damage`, `hp_damage`, `stomp_hp_damage` set to `0.0`.

---

## 3. Worldgen Isolation, Density (~1,000 Blocks) & Zero-Overlap

- **Disabled structures (10 sets):** `abandoned_structures`, `acropolis`, `amethyst_nest`, `ancient_factory`, `burning_arena`, `desert_structures` (`desert_site`, `desert_occupied_village`), `frosted_prison`, `ruined_citadel`, `soul_black_smith`, `sunken_city`.
- **Disabled natural spawns:** All 9 spawn weights set to `0` in `config/cataclysm-common.toml`; biome tags `amethyst_crab_spawn` and `deeplings_spawn` and structure tag `berserker_spawn` emptied; `koboleton_spawn` restricted to `sgjourney:abydos_desert`.
- **Relocated `cataclysm:cursed_pyramid`:** Restricted exclusively to `["sgjourney:abydos_desert"]`.
  - **Placement (`kubejs/data/cataclysm/worldgen/structure_set/cursed_pyramid.json`):** `cataclysm:cataclysm_random_spread` with `spacing: 36` (576 blocks), `separation: 18` (288 blocks min), `salt: 916723458`, and `super_exclusion_zone.chunk_count: 7` (112 blocks center-to-center clearance).
  - **Avoid Tag (`kubejs/data/cataclysm/tags/worldgen/structure_set/cursed_pyramid_avoid.json`):** Removed ghost `minecraft:villages` grid check; keeps the 4 real Abydos sets (`sgjourney:stargate_temple`, `sgjourney:cartouche`, `sgjourney:city`, `sgjourney:goauld_temple`). Effective spacing is approximately **1 pyramid every ~1,000 blocks**.

---

## 4. Solid Gold Stairs Capstone & Lossy Gold Breakdown

- **Structure Overrides (`kubejs/data/cataclysm/structures/cursed_pyramid_upper{1..4}.nbt`):** Replaces only the golden apex (`Y = 33..39`) — **168 × `solid_gold_stairs:gold_stairs`** (`Y = 33..38`) and **1 × `solid_gold_stairs:gold_slab`** (`Y = 39`), preserving the 2 interior `minecraft:bamboo_mosaic_stairs` at `Y = 5` in `upper2.nbt`.
- **Harvest Tier (`ore_harvest_tags.js`):** Both capstone blocks are added to `#ttech:needs_bronze_tool` (and removed from `#minecraft:needs_iron_tool`) so `ytech:bronze_pickaxe` harvests them cleanly.
- **Lossy Breakdown Recipes (`cataclysm_bronze_scaling.js`):**
  - `1× solid_gold_stairs:gold_stairs` → **`9× minecraft:gold_ingot`** (`ttech:gold_stairs_to_ingots`; lossy vs 13.5 ingots native).
  - `1× solid_gold_stairs:gold_slab` → **`4× minecraft:gold_ingot`** (`ttech:gold_slab_to_ingots`; lossy vs 4.5 ingots native).
- **Early Gold Gating (`00_stage_definitions.js`):** Only `minecraft:raw_gold`, `minecraft:gold_ingot`, `minecraft:gold_nugget`, `solid_gold_stairs:gold_stairs`, and `solid_gold_stairs:gold_slab` are unlocked in `bronze_age`. `minecraft:gold_ore`, `minecraft:deepslate_gold_ore`, and `minecraft:raw_gold_block` remain in `iron_age`; `minecraft:gold_block` and all `golden_*` tools/armor/weapons remain in `wip_age`.

---

## 5. Exclusive Gate Drop & Loot Audit (`kubejs/server_scripts/loot/cataclysm_boss_drops.js`)

- **Gate Item:** `kubejs:remnant_sigil` (`Ancient Remnant Sigil`, epic rarity, glowing, stack 16, texture `kubejs/assets/kubejs/textures/item/remnant_sigil.png`).
- **Source:** Guaranteed **1×** drop from `cataclysm:ancient_remnant` (`killedByPlayer()`), unaffected by Looting; zero crafting, chest, or trade sources.
- **Boss Drops Kept:** `cataclysm:sandstorm_in_a_bottle`, `cataclysm:remnant_skull`, `cataclysm:music_disc_ancient_remnant`. `cataclysm:ancient_metal_block` replaced with `3× cataclysm:ancient_metal_ingot`.
- **Archaeology / Chest Audit (`cataclysm:archaeology/cursed_pyramid`, `cataclysm:chests/desert_treasure`):**
  - Removed progression-breaking high-tier items: `minecraft:diamond`, `minecraft:emerald`, `minecraft:golden_apple`, `minecraft:enchanted_golden_apple`, `minecraft:golden_horse_armor`, `minecraft:diamond_horse_armor`, `minecraft:iron_horse_armor`, `minecraft:iron_ingot`, `minecraft:book`, `minecraft:dune_armor_trim_smithing_template`.
  - Preserved: `cataclysm:necklace_of_the_desert` (summons Ancient Remnant), pottery sherds, `minecraft:tnt`, `minecraft:gunpowder`, `cataclysm:ancient_metal_ingot`, `cataclysm:unbreakable_skull`, `cataclysm:vitality_ankh`.
- **Eye Cleanup:** All 7 unobtainable Eyes (`flame_eye`, `void_eye`, `monstrous_eye`, `mech_eye`, `abyss_eye`, `cursed_eye`, `storm_eye`) are 5-layer erased. `cataclysm:desert_eye` (`ttech:cataclysm_desert_eye`) uses `#forge:ingots/bronze` + desert ingredients and points to `cataclysm:cursed_pyramid` in Abydos.

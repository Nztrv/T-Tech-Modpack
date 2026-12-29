# Tool & Weapon Linear Material-Tier Progression

This document is the master roadmap for the **Primitive Wooden Tools & Linear Material-Tier Progression** system implemented in [tool_weapon_tier_progression.js](file:///Users/nztrv/Documents/GitHub/T-Tech-Modpack/kubejs/server_scripts/progression/tool_weapon_tier_progression.js).

## Early-Game Changes
- **Retired:** `ytech:antler_pickaxe` (recipe removed, hidden in JEI/EMI) and `minecraft:wooden_sword` (Stone Sword starts the sword line to match Spartan Weaponry).
- **Removed:** All `spartanweaponry:wooden_*` weapons (including `spartanweaponry:wooden_club`), hidden in JEI ([hide_removed_progression_items.js](file:///Users/nztrv/Documents/GitHub/T-Tech-Modpack/kubejs/client_scripts/hide_removed_progression_items.js)) and EMI ([hidden_progression_items.json](file:///Users/nztrv/Documents/GitHub/T-Tech-Modpack/kubejs/assets/emi/index/stacks/hidden_progression_items.json)). Handles, poles, arrows, and bolts are untouched.
- **Reinstated Vanilla Wooden Tools** (`L` = `#minecraft:logs`, `T` = `ytech:grass_twine`, `S` = `#forge:rods/wooden`):
  - **Wooden Pickaxe:** `LLL` / `TST` / ` S `
  - **Wooden Hoe:** `LL ` / `TS ` / `TS `
  - **Wooden Axe:** `LLT` / `LST` / ` S `
  - **Wooden Shovel:** `TLT` / ` S ` / ` S `

## Master Material Tier Order

| Order | Tier | Standard Tool Chain | Spartan Melee/Thrown | Spartan Ranged | Status |
|---:|---|---|---|---|---|
| 1 | `wooden` | `minecraft:wooden_*` (base, no sword) | *Removed* | *Removed* | **[ACTIVE]** |
| 2 | `stone` / `leather` | `minecraft:stone_*` | `spartanweaponry:stone_*` (base) | `spartanweaponry:leather_*` (base) | **[ACTIVE]** |
| 3 | `copper` | `ytech:copper_*` | `spartanweaponry:copper_*` | `spartanweaponry:copper_*` | **[ACTIVE]** |
| 4 | `tin` | `ytech:tin_pickaxe` (Copper-equivalent); non-pickaxe `ytech:tin_*` erased | `spartanweaponry:tin_*` (`stone_age`) | `spartanweaponry:tin_*` (`stone_age`) | **`tin_pickaxe` & Spartan [ACTIVE] / other `ytech:tin_*` [REMOVED / 5-LAYER ERASED]** |
| 5 | `bronze` | `ytech:bronze_*` | `spartanweaponry:bronze_*` | `spartanweaponry:bronze_*` | **[ACTIVE]** |
| 6 | `iron` | `minecraft:iron_*` | `spartanweaponry:iron_*` | `spartanweaponry:iron_*` | **[ACTIVE]** |
| 7 | `lead` | *Removed (`ytech:lead_*` 5-layer erased)* | `spartanweaponry:lead_*` (`wip_age`) | `spartanweaponry:lead_*` (`wip_age`) | **Spartan [ACTIVE / WIP_AGE] / `ytech:lead_*` [REMOVED]** |
| 8 | `silver` | — | `spartanweaponry:silver_*` (`wip_age`) | `spartanweaponry:silver_*` (`wip_age`) | **[ACTIVE / WIP_AGE]** |
| 9 | `golden` | `minecraft:golden_*` | `spartanweaponry:golden_*` | `spartanweaponry:golden_*` | **[ACTIVE]** |
| 10 | `nickel` | — | `spartanweaponry:nickel_*` (`wip_age`) | `spartanweaponry:nickel_*` (`wip_age`) | **[ACTIVE / WIP_AGE]** |
| 11 | `constantan` | — | `spartanweaponry:constantan_*` | `spartanweaponry:constantan_*` | **[NOT YET IMPLEMENTED]** |
| 12 | `invar` | — | `spartanweaponry:invar_*` (`wip_age`) | `spartanweaponry:invar_*` (`wip_age`) | **[ACTIVE / WIP_AGE]** |
| 13 | `electrum` | — | `spartanweaponry:electrum_*` (`wip_age`) | `spartanweaponry:electrum_*` (`wip_age`) | **[ACTIVE / WIP_AGE]** |
| 14 | `steel` | — | `spartanweaponry:steel_*` (`wip_age`) | `spartanweaponry:steel_*` (`wip_age`) | **[ACTIVE / WIP_AGE]** |
| 15 | `aluminum` | — | `spartanweaponry:aluminum_*` (`wip_age`, `#forge:ingots/aluminium`) | `spartanweaponry:aluminum_*` (`wip_age`, `#forge:ingots/aluminium`) | **[ACTIVE / WIP_AGE]** |
| 16 | `diamond` | `minecraft:diamond_*` | `spartanweaponry:diamond_*` | `spartanweaponry:diamond_*` | **[ACTIVE]** |
| 17 | `platinum` | — | `spartanweaponry:platinum_*` (`wip_age`) | `spartanweaponry:platinum_*` (`wip_age`) | **[ACTIVE / WIP_AGE]** |
| 18 | `netherite` | `minecraft:netherite_*` (smithing from `diamond`) | `spartanweaponry:netherite_*` (smithing from `platinum`) | `spartanweaponry:netherite_*` (smithing from `platinum`) | **[ACTIVE]** |

## Pickaxe Harvest Tier Hierarchy
Registered for pickaxes only (preserving all original pickaxe stats) in [pickaxe_harvest_tiers.js](file:///Users/nztrv/Documents/GitHub/T-Tech-Modpack/kubejs/startup_scripts/pickaxe_harvest_tiers.js), with block and item tags managed in [ore_harvest_tags.js](file:///Users/nztrv/Documents/GitHub/T-Tech-Modpack/kubejs/server_scripts/progression/ore_harvest_tags.js).

`Wood < Stone < Copper / Tin < Bronze < Iron < Gold < Diamond < Netherite`

| Tier | Pickaxe(s) | Block Tag | Target Ores |
|---|---|---|---|
| Stone | `minecraft:stone_pickaxe` | `#minecraft:needs_stone_tool` | Copper (`minecraft:copper_ore`, `minecraft:deepslate_copper_ore`, `ytech:nether_copper_ore`), Cassiterite/Tin (`ytech:cassiterite_ore`, `ytech:deepslate_cassiterite_ore`, `ytech:nether_cassiterite_ore`) |
| Copper / Tin | `ytech:copper_pickaxe`, `ytech:tin_pickaxe` | `#ttech:needs_copper_tool` (`#ttech:needs_tin_tool` kept empty) | *(Reserved for future Copper/Tin-tier ores)* |
| Bronze | `ytech:bronze_pickaxe` | `#ttech:needs_bronze_tool` | Iron (`minecraft:iron_ore`, `minecraft:deepslate_iron_ore`, `ytech:nether_iron_ore`) |
| Iron | `minecraft:iron_pickaxe` | `#minecraft:needs_iron_tool` | Gold (`minecraft:gold_ore`, `minecraft:deepslate_gold_ore`, `minecraft:nether_gold_ore`) |
| Gold | `minecraft:golden_pickaxe` | `#ttech:needs_gold_tool` | *(Reserved for future Gold-tier ores)* |

- **Recursive Bronze Pickaxe Base Tag:** `ytech:bronze_pickaxe` requires `#ttech:bronze_pickaxe_bases` (`ytech:copper_pickaxe` or `ytech:tin_pickaxe`), accepting damaged inputs and preserving enchantments/coatings/name. `ytech:tin_pickaxe` is gated to `stone_age` (alongside Copper tools/armor and Stone tools) and upgrades from `minecraft:stone_pickaxe`.

## Upgrade Recipe Invariants
- **Standard 2-Stick Tools (Pickaxe, Axe, Hoe, Shovel):** Full vanilla material counts with the middle stick replaced by the previous tier's tool (1 stick remaining).
- **Standard Sword:** Kept as `[' M ', ' P ', ' S ']` (1 material + previous sword + 1 stick).
- **Spartan Weaponry:** Keeps the full native recipe and places the previous tier's weapon in an empty crafting-grid slot, except multi-stick/pole or stick+handle weapons (`battleaxe`, `flanged_mace`, `longbow`, `pike`), which replace one stick/pole with the previous weapon.
- **Smithing Transform:** `netherite` retains `minecraft:smithing_transform` — standard tools upgrade from `diamond`, and all 24 Spartan Weaponry items upgrade from `platinum`.
- **Durability & NBT Carryover:** Crafting-table upgrades ignore input durability (producing a fresh, full-durability tool/weapon with throwing `AmmoUsed`/`Original` cleared) while preserving enchantments, oil/potion coatings, custom name, and other non-durability NBT via `.modifyResult(...)`.

## Automatic Reminder System
On `ServerEvents.loaded`, `tool_weapon_tier_progression.js` checks `#forge:ingots/<mat>` for every material in `PLANNED_UNIMPLEMENTED_TIERS`. When a new mod introduces one of those ingots, a `[PROGRESSION REMINDER]` warning is logged to the server console.

## Armor Progression
Managed in [armor_tier_progression.js](file:///Users/nztrv/Documents/GitHub/T-Tech-Modpack/kubejs/server_scripts/progression/armor_tier_progression.js) using the same material tier order and Rhino conventions as tools and weapons.

| Order | Tier | Armor Set | Status |
|---:|---|---|---|
| 1 | `leather` | `minecraft:leather_*` (YTech recipes with leather, leather strips, and a bone needle) | **[ACTIVE / BASE]** |
| 2 | `copper` | `ytech:copper_*` | **[ACTIVE]** |
| 3 | `bronze` | `ytech:bronze_*` | **[ACTIVE]** |
| 4 | `iron` | `minecraft:iron_*` | **[ACTIVE]** |
| 5 | `golden` | `minecraft:golden_*` | **[ACTIVE]** |
| 6 | `diamond` | `minecraft:diamond_*` | **[ACTIVE]** |
| 7 | `netherite` | `minecraft:netherite_*` (native smithing) | **[ACTIVE / SMITHING]** |
| — | `silver`, `nickel`, `constantan`, `invar`, `electrum`, `steel`, `platinum`, `aluminum` | — | **[NOT YET IMPLEMENTED]** |

- **Excluded:** `minecraft:chainmail_*` (uncraftable in vanilla/pack), `minecraft:turtle_helmet`, and `minecraft:elytra`. YTech does not add `tin` or `lead` armor sets.
- **Plate production:** Hammer copper, bronze, iron, gold, tin, and lead ingots using YTech's hammering recipes (outputs unified to canonical `gtceu:*_plate` via Almost Unified & `early_material_and_tool_unification.js`, and armor recipes consume `#forge:plates/<mat>`). Chop a wooden slab with an axe on the chopping block for a wooden plate. The crafting grid has no plate recipes.
- **Upgrade Layouts** (`M` = `#forge:plates/<mat>` for copper, bronze, iron, or gold, or a diamond for diamond armor. `P` = previous tier's matching piece.)
  - **Helmet:** `MMM` / `MPM` (5 `M` + 1 `P`)
  - **Chestplate:** `MPM` / `MMM` / `MMM` (8 `M` + 1 `P`)
  - **Leggings:** `MMM` / `MPM` / `M M` (7 `M` + 1 `P`)
  - **Boots:** `M M` / `MPM` (4 `M` + 1 `P`)
- **Durability & NBT Carryover:** Armor upgrades ignore input durability (stripping `Damage` to produce a fresh piece) while preserving enchantments, custom names, armor trims, and other non-durability NBT via `.modifyResult(...)`.

## How to Activate a New Material Tier (3 Steps)
1. **Remove** the material name from `PLANNED_UNIMPLEMENTED_TIERS` in `kubejs/server_scripts/progression/tool_weapon_tier_progression.js`.
2. **Insert** `{ name: '<mat>', material: '#forge:ingots/<mat>' }` into `ACTIVE_SPARTAN_MELEE_TIERS`, `ACTIVE_SPARTAN_RANGED_TIERS` (and `ACTIVE_TOOL_TIERS` if a matching standard tool set exists) at its exact position from the Master Table above. *(If inserting between `diamond` and `netherite`, also update Netherite's smithing base item.)*
3. **Update** the status column in this document from `[NOT YET IMPLEMENTED]` to `[ACTIVE]`, run `packwiz refresh`, and commit on `dev`.

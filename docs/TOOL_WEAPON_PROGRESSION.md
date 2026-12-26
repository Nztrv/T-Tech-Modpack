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
| 4 | `tin` | `ytech:tin_*` | `spartanweaponry:tin_*` | `spartanweaponry:tin_*` | **[DEFERRED / LATE_AGES]** |
| 5 | `bronze` | `ytech:bronze_*` | `spartanweaponry:bronze_*` | `spartanweaponry:bronze_*` | **[ACTIVE]** |
| 6 | `iron` | `minecraft:iron_*` | `spartanweaponry:iron_*` | `spartanweaponry:iron_*` | **[ACTIVE]** |
| 7 | `lead` | `ytech:lead_*` | `spartanweaponry:lead_*` | `spartanweaponry:lead_*` | **[DEFERRED / LATE_AGES]** |
| 8 | `silver` | — | `spartanweaponry:silver_*` | `spartanweaponry:silver_*` | **[NOT YET IMPLEMENTED]** |
| 9 | `golden` | `minecraft:golden_*` | `spartanweaponry:golden_*` | `spartanweaponry:golden_*` | **[ACTIVE]** |
| 10 | `nickel` | — | `spartanweaponry:nickel_*` | `spartanweaponry:nickel_*` | **[NOT YET IMPLEMENTED]** |
| 11 | `constantan` | — | `spartanweaponry:constantan_*` | `spartanweaponry:constantan_*` | **[NOT YET IMPLEMENTED]** |
| 12 | `invar` | — | `spartanweaponry:invar_*` | `spartanweaponry:invar_*` | **[NOT YET IMPLEMENTED]** |
| 13 | `electrum` | — | `spartanweaponry:electrum_*` | `spartanweaponry:electrum_*` | **[NOT YET IMPLEMENTED]** |
| 14 | `steel` | — | `spartanweaponry:steel_*` | `spartanweaponry:steel_*` | **[NOT YET IMPLEMENTED]** |
| 15 | `diamond` | `minecraft:diamond_*` | `spartanweaponry:diamond_*` | `spartanweaponry:diamond_*` | **[ACTIVE]** |
| 16 | `platinum` | — | `spartanweaponry:platinum_*` | `spartanweaponry:platinum_*` | **[NOT YET IMPLEMENTED]** |
| 17 | `netherite` | `minecraft:netherite_*` (smithing) | `spartanweaponry:netherite_*` (smithing) | `spartanweaponry:netherite_*` (smithing) | **[ACTIVE]** |

## Upgrade Recipe Invariants
- **Rule A (Multi-Material Shaped):** Replaces one material slot (top-center preferred, else top-left/primary) with the previous tier's matching item.
- **Rule B (Single-Material Shaped — Shovel, Dagger, Spear, Pike, Javelin, Throwing Knife, Boomerang):** Preserves the new tier's material slot AND inserts the previous tier's matching item so no upgrade ever costs zero of the new material.
- **Rule C (Smithing Transform):** `netherite` retains its native `minecraft:smithing_transform` recipe from `diamond`.

## Automatic Reminder System
On `ServerEvents.loaded`, `tool_weapon_tier_progression.js` checks `#forge:ingots/<mat>` for every material in `PLANNED_UNIMPLEMENTED_TIERS`. When a new mod introduces one of those ingots, a `[PROGRESSION REMINDER]` warning is logged to the server console.

## How to Activate a New Material Tier (3 Steps)
1. **Remove** the material name from `PLANNED_UNIMPLEMENTED_TIERS` in `kubejs/server_scripts/progression/tool_weapon_tier_progression.js`.
2. **Insert** `{ name: '<mat>', material: '#forge:ingots/<mat>' }` into `ACTIVE_SPARTAN_MELEE_TIERS`, `ACTIVE_SPARTAN_RANGED_TIERS` (and `ACTIVE_TOOL_TIERS` if a matching standard tool set exists) at its exact position from the Master Table above. *(If inserting between `diamond` and `netherite`, also update Netherite's smithing base item.)*
3. **Update** the status column in this document from `[NOT YET IMPLEMENTED]` to `[ACTIVE]`, run `packwiz refresh`, and commit on `dev`.

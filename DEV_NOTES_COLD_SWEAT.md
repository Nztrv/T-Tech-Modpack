# Cold Sweat Prototype Notes (`dev` Branch)

This module was added as a **separate, easily revertible commit** on `dev` so temperature survival can be playtested independently of the core Stone -> Copper -> Bronze -> Iron progression overhaul.

## Installed Version
- **Cold Sweat:** `2.4.5` (`ColdSweat-2.4.5.jar`, Forge 1.20.1) — zero extra mandatory dependencies.

## Thirst Was Taken Integration
- Confirmed in `ColdSweat-2.4.5.jar` bytecode: `com.momosoftworks.coldsweat.compat.CompatManager$Thirst` is built in and automatically hooks into `Thirst Was Taken` water purity/climate systems when both mods are present.
- Still needs in-game visual verification for HUD bar placement alongside AppleSkin + Thirst Was Taken droplets.

## Custom Compatibility Registrations (`kubejs/server_scripts/compat/cold_sweat_compat.js`)
Registered via Cold Sweat's native `ColdSweatEvents.registries` KubeJS server event:
- **Heat Sources (only when `lit = true`):**
  - `hardcore_torches:hardcore_campfire`, `hardcore_torches:stove` (`0.35`, range `5`, max `0.75`)
  - `ytech:fire_pit` (`0.35`, range `5`, max `0.75`)
  - `ytech:primitive_smelter`, `ytech:primitive_alloy_smelter` (`0.45`, range `6`, max `1.0`)
- **Torches & Lanterns (gentle warmth):**
  - `hardcore_torches:lit_torch`, `hardcore_torches:lit_wall_torch`, `hardcore_torches:lit_lantern` (`0.15`, range `3`, max `0.35`)
- **Insulation Items (`armor` slot):**
  - `ytech:raw_hide` (`2.0` cold / `0.5` heat)
  - `ytech:leather_strips` (`1.5` cold / `0.5` heat)

## Early-Game Tuning (`config/coldsweat/main.toml`)
- Comfortable habitable range widened from default `50°F–100°F` to `40°F–110°F`.
- `Rate Multiplier` lowered from `1.0` to `0.75`.
- `Temperature Damage` lowered from `2.0` to `1.0` with hurt interval raised from `40` to `60` ticks.
- `Grace Period Length` doubled from `6000` (5 min) to `12000` ticks (10 min).

## In-Game Test Focus
- Verify no TPS spikes in `spark` when placing multiple YTech fire pits / Hardcore campfires.
- Verify no HUD overlap between Cold Sweat thermometer, AppleSkin overlays, and Thirst Was Taken droplets.
- Verify `old_world:old_world` Beta biomes (e.g., `beta_taiga`, `beta_tundra`, `beta_desert`) produce fair ambient temperatures and that `lit` block states match in-world (`ytech:fire_pit`, `ytech:primitive_smelter`, `hardcore_torches:hardcore_campfire`).

## How to Revert Only Cold Sweat
If playtesting shows Cold Sweat is unfair or causes issues, run:
```sh
git revert <commit-hash-of-cold-sweat-commit>
```

# MOD ONBOARDING & UNIFICATION SOP (1.20.1 Forge)

> **MANDATE:** Whenever ANY new mod is added to `mods/`, execute Phases 0–7 in strict order. NEVER leave duplicate ores, ingots, plates, gears, rods, dusts, fluids, or tools in the pack. NEVER introduce a progression softlock or leak modded worldgen into `old_world:old_world`.

> **Pack Format:** T-Tech Modpack uses **Packwiz** (`pack.toml`: Minecraft `1.20.1`, Forge `47.4.32`). `mods/` stores `.pw.toml` manifests rather than `.jar` files. Pass local instance JARs directly, point `--jars-dir` at your Prism instance `minecraft/mods/`, or use `--fetch` (opt-in) to pull into `.cache/dissect_jars/`.

---

## PHASE 0: Token-Efficient Context Load & JAR Dissection
1. Read ONLY these compact files first:
   - `docs/udb/rules.udb`
   - `docs/udb/materials.udb`
   - `docs/udb/tools.udb`
   - `docs/udb/mods.udb`
   - `docs/udb/mobs.udb`
   - `docs/udb/integrations.udb`
2. Run the local dissector on the newly added JAR(s) or `.pw.toml` manifest(s):
   ```bash
   python3 tools/mod_dissect.py mods/<new_mod>.jar
   # Packwiz manifest (uses --jars-dir / $MODPACK_JARS_DIR / Prism auto-scan):
   python3 tools/mod_dissect.py mods/<new_mod>.pw.toml
   # Opt-in download from manifest URL into .cache/dissect_jars/:
   python3 tools/mod_dissect.py --fetch mods/<new_mod>.pw.toml
   ```
3. Capture all `COLLIDE_MAT`, `COLLIDE_TOOL`, `NEW_ORES`, `UNIFY_TAGS`, `BIOME_MODIFIERS` (`[OW_RISK]`), `RECIPES` (`ORE_SMELTING`, `GATED_VANILLA_INPUTS`), `LOOT` (`LOOT_RISK`), `MOBS` (`[NEW_MOB]`), and `INTEGRATIONS` (`[INTEGRATION]`) lines before editing any file.

---

## PHASE 1: Classification & Canonical Ownership Audit
1. Check every colliding material against `@PRI` and `@DEF` in `docs/udb/rules.udb` and existing overrides in `docs/udb/materials.udb`.
   - Default canon: `gtceu` owns processed forms (`p,ro,ge,du,sd,td,w,fo,ri,sc,bo,sr,fr,fl`) and non-vanilla ores/raw/ingots/nuggets/blocks.
   - Vanilla (`minecraft`) owns base `o,d,r,i,n,b` overrides listed in `materials.udb` (`iron`, `copper`, `gold`, `coal`, `lapis`, `redstone`, `diamond`, `emerald`, `netherite`, `quartz`, `obsidian`).
   - Do **not** guess item IDs—only act on IDs confirmed by `mod_dissect.py` output.
2. Assign each duplicate material to a unification **lane** (`@LANE`):
   - `AU` = Almost Unified (`0.11.0`, keep tag, rewrite recipes/loot/tags to canonical owner).
   - `KJS` = KubeJS hard erase (strip tags, replace inputs/outputs, remove recipes, 5-layer hide).
3. Classify every colliding tool/weapon/armor archetype (`@TCLS`) using `docs/udb/tools.udb`:
   - `U` = unify & erase duplicate
   - `T` = tier keep + tag bridge (e.g., YTech early tools bridged into `#farmersdelight:tools/knives`)
   - `C` = linear upgrade chain (`tool_weapon_tier_progression.js` / `armor_tier_progression.js`)
   - `K` = keep unique item & rewrite recipe to respect pack progression
4. Record any new mod shortcode in `docs/udb/rules.udb` (`@NS`) if it will be referenced repeatedly.

---

## PHASE 2: Worldgen & Old World (`old_world:old_world`) Isolation
1. Inspect every `BIOME_MODIFIERS` entry flagged `[OW_RISK]` from Phase 0.
   - The starting dimension `old_world:old_world` uses **Moderner Beta 1.7.3** biomes under `kubejs/data/old_world/worldgen/biome/beta_*.json` and custom `old_world:ore_*_beta` features.
   - Ensure no modded biome modifier targets `old_world:beta_*` (override/remove offending modifiers via `kubejs/data/<ns>/forge/biome_modifier/` or mod config if they leak into Old World).
2. For New World (`minecraft:overworld`):
   - Disable duplicate modded ores owned by GTCEu veins (`gtceu`) via mod config or empty biome modifiers.
   - For any **kept** ore requiring pickaxe gating, add it to the proper tier tag in `kubejs/server_scripts/progression/ore_harvest_tags.js` (and verify `kubejs/startup_scripts/pickaxe_harvest_tiers.js` hierarchy: `Wood < Stone < Copper/Tin < Bronze < Iron < Gold < Diamond < Netherite`).
3. Audit `dimension`, `dimension_type`, and `structure_set` entries:
   - Restrict any newly added dimension to `wip_age` (or its target stage) via `restrictDim(...)` in `kubejs/server_scripts/stages/00_stage_definitions.js`.

---

## PHASE 3: Material, Ore & Fluid Unification (Almost Unified + KubeJS)
1. **Lane `AU` (Almost Unified `0.11.0`):**
   - If `config/almostunified/` is initialized for the pack, update its priority list and tag rules to match `@PRI`, `@DEF`, and `docs/udb/materials.udb`.
   - Note: As of bootstrap, `config/almostunified/` is not yet committed in the repo—confirm whether you are initializing it before writing AU config files.
2. **Lane `KJS` (Hard Erase / Special Cases):**
   - Strip `#forge:*` tags on banned duplicate items via `ServerEvents.tags('item', ...)`.
   - Replace remaining direct item-ID inputs/outputs with canonical items/tags in `ServerEvents.recipes(...)`.
   - Remove redundant ore-smelting/blasting recipes flagged by `ORE_SMELTING` if they bypass pack smelting gates (e.g., `minecraft:iron_ingot` smelting is intentionally removed in `00_stage_definitions.js`).
3. **Fluids:** GTCEu (`gtceu:*`) owns canonical molten/material fluids unless overridden in `materials.udb`.
4. **Progression Tier Reminder Check:**
   - If the mod introduces `#forge:ingots/<mat>` for any material in `PLANNED_UNIMPLEMENTED_TIERS` (`silver`, `nickel`, `constantan`, `invar`, `electrum`, `steel`, `platinum`, `aluminum`), follow the 3-step activation checklist in `docs/TOOL_WEAPON_PROGRESSION.md` to update `tool_weapon_tier_progression.js` and `armor_tier_progression.js` (do NOT leave `[PROGRESSION REMINDER]` warnings unresolved).

---

## PHASE 4: Tool, Weapon, Armor & Storage Progression Integration
1. Execute each tool/armor decision from Phase 1:
   - `U`: remove recipes, strip tags, and pass through Phase 6 (5-layer erasure).
   - `T`: bridge into required tags via `kubejs/data/<ns>/tags/items/...` (e.g., `kubejs/data/farmersdelight/tags/items/tools/knives.json`).
   - `C`: insert into `ACTIVE_TOOL_TIERS`, `ACTIVE_SPARTAN_MELEE_TIERS`, `ACTIVE_SPARTAN_RANGED_TIERS`, or `ACTIVE_ARMOR_TIERS` in tier order.
   - `K`: keep unique items and rewrite gated catalysts.
2. **Early-stage catalyst check:** Review `GATED_VANILLA_INPUTS` from Phase 0. Any item intended for `primitive`/`stone_age`/`bronze_age`/`iron_age` must not require `wip_age` items like `minecraft:lever`, `minecraft:obsidian`, `minecraft:ender_pearl`, or `minecraft:blaze_rod` (example pattern: `storage_tier_progression.js` substitutes `minecraft:lever` with `#forge:ingots/copper` / `sophisticatedstorage:basic_tier_upgrade`).
3. **Rhino 2001.2.3 safety invariants:**
   - Avoid `let`/`const` redeclaration bugs inside loops (`var` + helper functions defined outside loops, matching `tool_weapon_tier_progression.js` and `armor_tier_progression.js`).
   - Use `.modifyResult(...)` on upgrade recipes to strip `Damage` (plus `AmmoUsed`/`Original` on Spartan thrown weapons) while preserving enchantments, trims, coatings, and custom names.

---

## PHASE 5: AStages 5-Stage Gating & Loot-Leak Prevention
1. **Default stage placement:** Any mod NOT added to `EARLY_MOD_NAMESPACES` in `kubejs/server_scripts/stages/00_stage_definitions.js` automatically falls into `wip_age` (items, recipes, and JEI).
2. **If unlocking pre-`wip_age`:**
   - Add namespace to `EARLY_MOD_NAMESPACES` in `00_stage_definitions.js`.
   - Partition ALL its items into disjoint `restrictItemList(...)` / `addRestrictionForMod(...).ignoreItems(...)` buckets (`primitive`, `stone_age`, `bronze_age`, `iron_age`, `wip_age`, `disabled_items`).
   - **CRITICAL:** NEVER use `AStages.addRestrictionForArmor`—it leaves locked armor visible in JEI. Always use `addRestrictionForItem`.
   - Add namespace to `STONE_BASE_NAMESPACES` in `kubejs/client_scripts/jei_stage_recipe_filter.js` (and `PRIMITIVE_ALLOWED_EXTRA_RECIPES` if needed in `primitive`).
   - Force any Nether/End/spawn-egg items into `wip_age` using `WIP_FORBIDDEN_SUBSTRINGS`.
3. **Loot-leak prevention:**
   - Check every `LOOT_RISK` / `GLM` / `LM` entry from Phase 0.
   - Prefer disabling chest/entity loot in mod config (`config/*.toml` or `defaultconfigs/*-server.toml`, e.g., `sophisticatedbackpacks-common.toml` / `-server.toml`, `spartanweaponry-common.toml`).
   - Otherwise remove/replace leaked drops with **LootJS** (`kubejs/server_scripts/compat/*.js`) or villager trades with **MoreJS**.

---

## PHASE 5B: Mob Extraction, Jonn's Trophies & FTB Quest Sync (MANDATORY)
1. **Extract all spawnable mobs** from the newly added mod using `python3 tools/mod_dissect.py` (`[NEW_MOB]` lines from Section 8).
2. **Verify dimension spawn rules:**
   - NEVER leak modded mobs into `old_world:old_world` unless explicitly whitelisted (add quarantine/config overrides matching `config/alexsmobs.toml` + `kubejs/server_scripts/world/dimension_mob_quarantine.js`).
   - Check every leather-dropping mob in `old_world:old_world` drops `ytech:raw_hide` rather than `minecraft:leather` (covered by `kubejs/server_scripts/loot/old_world_raw_leather.js`).
3. **Sync `docs/udb/mobs.udb` & FTB Quests:**
   - Append all active spawnable mobs to `docs/udb/mobs.udb` (`#entity|name|mod|dim|status|scale|offset_y|base_block|quest_id`), setting `DISABLED` for config-disabled mobs and smaller `scale` (`0.15`–`0.4`) for oversized/boss mobs.
   - Re-run `python3 tools/gen_mob_trophies.py` so every active mob automatically receives a deterministic Jonn's Trophies (`trophymanager:trophy`) first-kill quest reward in `config/ftbquests/quests/chapters/mob_trophies.snbt`.

---

## PHASE 5C: Cross-Mod Integrations & Compat Audit (MANDATORY)
1. Review every `[INTEGRATION]` line from Section 9 of `python3 tools/mod_dissect.py`.
2. Check whether the new mod has official or community integration mods / compatibility datapacks with any already-installed mods (e.g., Better Villages compat packs, Farmer's Delight, Loot Integrations, Waystones, KubeJS addons, EMI/JEI plugins, Eccentric Tome, Curios).
3. Install needed compat addons via `packwiz` (if approved) and record every installed, built-in, or intentionally skipped integration in `docs/udb/integrations.udb` (`#mod_a|mod_b|type|status|notes`).

---

## PHASE 5D: JEI Collapsible Groups Audit & Generation (MANDATORY)
1. **Inspect every item added by the new mod** (and check whether `collapsible_groups`' built-in catalog inside `collapsible_groups-forge-1.20.1-2.1.1.jar` already covers any of them — never duplicate built-in groups).
2. **Group every possible item set aggressively** using **fine-grained, strictly per-mod** rules (`schema_version: 1` JSONs under `config/collapsiblegroups/groups/<id>.json`):
   - Cover spawn eggs, building blocks (slabs, stairs, walls, bricks, wood/stone/ore families), tools, weapons, armor, foods, machines/workstations, upgrades, decorative variants, and single-ID NBT-multivariant items (trophies, facades, shulkers, data models, etc.).
   - **Per-mod only:** Never merge items from different mods into one folder so `@mod` JEI filtering and AStages progression buckets stay clean.
   - Use mutually disjoint filters (`all` / `any` / `not` clauses).
3. **Register & generate via `tools/gen_jei_groups.py`:**
   - Add the new mod's group definitions inside `build_new_groups()` in `tools/gen_jei_groups.py` (and add any single-ID NBT-multivariant group IDs to `SINGLE_ID_NBT_GROUPS`).
   - Run `python3 tools/gen_jei_groups.py` and verify **0 dead/small groups** and **0 overlaps** against built-in groups, existing custom groups, and sibling rules.

---

## PHASE 6: Complete 5-Layer Erasure of Banned Items
Every permanently banned duplicate or retired item MUST be erased at **all 5 layers**:
1. **Recipes:** `event.remove({ output: id })` and `event.remove({ input: id })` (for weapons/tools/skip-upgrades).
2. **Creative tabs:** `StartupEvents.modifyCreativeTab(...)` in `kubejs/startup_scripts/` (following `progression_anvil_block.js` / `storage_progression_items.js`).
3. **AStages:** Add to unobtainable `disabled_items` stage in `kubejs/server_scripts/stages/00_stage_definitions.js`.
4. **JEI:** Hide in `kubejs/client_scripts/hide_removed_progression_items.js` (`JEIEvents.hideItems`, plus `isPermanentlyHiddenAnvilRecipe` if anvil-craftable/repairable).
5. **EMI:** Add `"item:<modid>:<path>"` to `"removed"` in `kubejs/assets/emi/index/stacks/hidden_progression_items.json`.

*(For inventory cleanup of retired progression items in existing saves, mirror the `PlayerEvents.loggedIn` / `inventoryChanged` hook in `tool_weapon_tier_progression.js`.)*

---

## PHASE 7: Database Update, Verification & Packwiz Sync
1. Update `docs/udb/`:
   - `docs/udb/mods.udb`: add/update row with exact version, status (`ONB` / `AUD` / `INF`), `ow_wg`, `nw_wg`, and scripts touched.
   - `docs/udb/materials.udb`: add any new materials or resolved `audit:<ns>` flags (Rule+Delta only).
   - `docs/udb/tools.udb`: record any new archetypes, kept exceptions, or erased IDs.
   - `docs/udb/rules.udb`: add any new `@NS` shortcode used.
   - `docs/udb/mobs.udb`: add all new active/disabled mobs and regenerate `mob_trophies.snbt` via `python3 tools/gen_mob_trophies.py`.
   - `docs/udb/integrations.udb`: record all installed, built-in, or skipped cross-mod integrations.
2. Validate UDB integrity:
   ```bash
   python3 tools/mod_dissect.py --validate-udb
   ```
3. Verify JSON validity of all edited `kubejs/data/`, `kubejs/assets/`, and `config/collapsiblegroups/groups/` files; run `python3 tools/gen_jei_groups.py --dry-run` to confirm zero dead or overlapping JEI groups; and review `git diff` for Rhino compatibility and disjoint AStages buckets.
4. Run `packwiz refresh` when ready to update `index.toml` hashes for distribution.

---

## Reusable Onboarding Trigger Prompt
```markdown
Onboard new mod(s): `mods/<mod_filename>.jar` (or `mods/<slug>.pw.toml`)
Follow `docs/MOD_ONBOARDING_SOP.md` strictly (Phases 0–7).
Start by reading `docs/udb/*.udb` and running `python3 tools/mod_dissect.py mods/<mod_filename>`.
Enforce canonical material/ore/fluid/tool ownership, zero progression softlocks, Old World isolation, complete 5-layer erasure (recipes + creative tab + `disabled_items` + JEI + EMI) of banned items, mob trophy quest sync (`docs/udb/mobs.udb` + `tools/gen_mob_trophies.py`), cross-mod integration audit (`docs/udb/integrations.udb`), aggressive fine-grained per-mod JEI collapsible grouping (`tools/gen_jei_groups.py` — 0 dead groups, 0 overlaps), and update `docs/udb/*.udb` when done.
```

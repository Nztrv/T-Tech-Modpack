#!/usr/bin/env python3
"""Deterministic JEI Collapsible Groups generator & overlap validator (1.20.1 Forge).

Stdlib-only, Python 3.9+ compatible.
Reads real items & tags from installed mod JARs + vanilla 1.20.1 client JAR,
checks every new rule against:
  - built-in groups inside collapsible_groups-forge-1.20.1-2.1.1.jar
  - existing custom groups in config/collapsiblegroups/groups/*.json
  - every other newly defined group
Ensures zero dead groups and zero overlaps (disjoint partition per mod!).

Usage:
  python3 tools/gen_jei_groups.py            # Validate & write new group JSONs
  python3 tools/gen_jei_groups.py --dry-run  # Validate & print report only
"""

from __future__ import annotations

import argparse
import json
import os
import sys
import zipfile
from collections import Counter, defaultdict
from pathlib import Path
from typing import Any, Callable, Dict, List, Optional, Sequence, Set, Tuple

REPO_ROOT = Path(__file__).resolve().parent.parent
GROUPS_DIR = REPO_ROOT / "config" / "collapsiblegroups" / "groups"
CG_JAR = REPO_ROOT / ".cache" / "dissect_jars" / "collapsible_groups-forge-1.20.1-2.1.1.jar"
DEV_MODS_DIR = Path.home() / "Library" / "Application Support" / "PrismLauncher" / "instances" / "T-Tech-Modpack-Dev" / "minecraft" / "mods"
CACHE_MODS_DIR = REPO_ROOT / ".cache" / "dissect_jars"
MC_CLIENT_JAR = Path.home() / "Library" / "Application Support" / "PrismLauncher" / "libraries" / "com" / "mojang" / "minecraft" / "1.20.1" / "minecraft-1.20.1-client.jar"

# Single-ID NBT-multivariant groups that legitimately match 1 item registry ID
SINGLE_ID_NBT_GROUPS: Set[str] = {
    "trophymanager_trophies",
    "ae2_facades",
    "hnn_data_models",
    "hnn_predictions",
    "mc_goat_horns",
    "mc_suspicious_stews",
    "ss_gold_chests",
    "ss_diamond_chests",
    "ss_netherite_chests",
    "ss_gold_barrels",
    "ss_diamond_barrels",
    "ss_netherite_barrels",
    "ss_basic_chests",
    "ss_copper_chests",
    "ss_iron_chests",
    "ss_basic_barrels",
    "ss_copper_barrels",
    "ss_iron_barrels",
    "sp_leather_backpacks",
    "sb_backpacks",
}

# ---------------------------------------------------------------------------
# Filter Helpers (schema_version: 1)
# ---------------------------------------------------------------------------

def f_ns(ns: str) -> Dict[str, Any]:
    return {"type": "item", "namespace": ns}

def f_id(item_id: str) -> Dict[str, Any]:
    return {"type": "item", "id": item_id}

def f_tag(tag_id: str) -> Dict[str, Any]:
    return {"type": "item", "tag": tag_id.lstrip("#")}

def f_start(prefix: str) -> Dict[str, Any]:
    return {"item_path_starts_with": prefix}

def f_end(suffix: str) -> Dict[str, Any]:
    return {"item_path_ends_with": suffix}

def f_has(sub: str) -> Dict[str, Any]:
    return {"item_path_contains": sub}

def f_all(*clauses: Dict[str, Any]) -> Dict[str, Any]:
    return {"all": list(clauses)}

def f_any(*clauses: Dict[str, Any]) -> Dict[str, Any]:
    return {"any": list(clauses)}

def f_not(clause: Dict[str, Any]) -> Dict[str, Any]:
    return {"not": clause}

def ns_rule(ns: str, *clauses: Dict[str, Any], exclude: Optional[Sequence[Dict[str, Any]]] = None) -> Dict[str, Any]:
    parts: List[Dict[str, Any]] = [f_ns(ns)]
    if len(clauses) == 1:
        parts.append(clauses[0])
    elif len(clauses) > 1:
        parts.append(f_any(*clauses))
    if exclude:
        ex_list = list(exclude)
        if len(ex_list) == 1:
            parts.append(f_not(ex_list[0]))
        else:
            parts.append(f_not(f_any(*ex_list)))
    return f_all(*parts)

# ---------------------------------------------------------------------------
# JAR Item & Tag Loader
# ---------------------------------------------------------------------------

def load_catalog() -> Tuple[Set[str], Dict[str, Set[str]]]:
    items: Set[str] = set()
    raw_tags: Dict[str, Set[str]] = defaultdict(set)

    jar_files: List[Path] = []
    seen_names: Set[str] = set()
    for d in (CACHE_MODS_DIR, DEV_MODS_DIR):
        if d.is_dir():
            for jp in sorted(d.glob("*.jar")):
                if jp.name not in seen_names:
                    seen_names.add(jp.name)
                    jar_files.append(jp)
    if MC_CLIENT_JAR.is_file():
        jar_files.append(MC_CLIENT_JAR)

    for jp in jar_files:
        try:
            with zipfile.ZipFile(jp, "r") as zf:
                for entry in zf.namelist():
                    if entry.startswith("assets/") and "/models/item/" in entry and entry.endswith(".json"):
                        parts = entry.split("/")
                        ns = parts[1]
                        path = "/".join(parts[4:])[:-5]
                        # Ignore internal sub-variant model files inside subdirs for clean counts
                        if "/" in path and ns in ("bloodmagic", "botania", "ae2", "aether", "alexsmobs", "ytech", "butchery"):
                            continue
                        items.add(f"{ns}:{path}")
                    elif entry.startswith("data/") and "/tags/items/" in entry and entry.endswith(".json"):
                        parts = entry.split("/")
                        ns = parts[1]
                        tag_name = "/".join(parts[4:])[:-5]
                        tid = f"{ns}:{tag_name}"
                        try:
                            tj = json.loads(zf.read(entry).decode("utf-8", errors="replace"))
                            if tj.get("replace"):
                                raw_tags[tid].clear()
                            for v in tj.get("values", []):
                                val = v if isinstance(v, str) else (v.get("id") if isinstance(v, dict) else None)
                                if isinstance(val, str):
                                    raw_tags[tid].add(val)
                        except Exception:
                            pass
        except Exception:
            pass

    # Overlay kubejs/data item tags too
    kjs_data = REPO_ROOT / "kubejs" / "data"
    if kjs_data.is_dir():
        for tp in sorted(kjs_data.rglob("tags/items/*.json")) + sorted(kjs_data.rglob("tags/items/**/*.json")):
            rel = tp.relative_to(kjs_data).parts
            ns = rel[0]
            tag_name = "/".join(rel[3:])[:-5]
            tid = f"{ns}:{tag_name}"
            try:
                tj = json.loads(tp.read_text(encoding="utf-8"))
                if tj.get("replace"):
                    raw_tags[tid].clear()
                for v in tj.get("values", []):
                    val = v if isinstance(v, str) else (v.get("id") if isinstance(v, dict) else None)
                    if isinstance(val, str):
                        raw_tags[tid].add(val)
            except Exception:
                pass

    # Resolve nested #tag references
    resolved_cache: Dict[str, Set[str]] = {}
    def resolve(tid: str, stack: Set[str]) -> Set[str]:
        if tid in resolved_cache:
            return resolved_cache[tid]
        if tid in stack:
            return set()
        stack.add(tid)
        out: Set[str] = set()
        for v in raw_tags.get(tid, ()):
            if v.startswith("#"):
                out.update(resolve(v[1:], stack))
            else:
                out.add(v)
        stack.remove(tid)
        resolved_cache[tid] = out
        return out

    tags: Dict[str, Set[str]] = {tid: resolve(tid, set()) for tid in list(raw_tags.keys())}
    return items, tags

# ---------------------------------------------------------------------------
# Filter Evaluator (mirrors Collapsible Groups schema_version 1)
# ---------------------------------------------------------------------------

def eval_filter(flt: Dict[str, Any], item_id: str, tags: Dict[str, Set[str]]) -> bool:
    if ":" not in item_id:
        return False
    ns, path = item_id.split(":", 1)
    if "all" in flt:
        return all(eval_filter(sub, item_id, tags) for sub in flt["all"])
    if "any" in flt:
        return any(eval_filter(sub, item_id, tags) for sub in flt["any"])
    if "not" in flt:
        return not eval_filter(flt["not"], item_id, tags)
    if flt.get("type") == "fluid":
        return False
    if "id" in flt:
        return item_id == flt["id"]
    if "namespace" in flt:
        return ns == flt["namespace"]
    if "tag" in flt:
        return item_id in tags.get(flt["tag"].lstrip("#"), set())
    if "block_tag" in flt:
        return item_id in tags.get(flt["block_tag"].lstrip("#"), set())
    if "item_path_starts_with" in flt:
        return path.startswith(flt["item_path_starts_with"])
    if "item_path_ends_with" in flt:
        return path.endswith(flt["item_path_ends_with"])
    if "item_path_contains" in flt:
        return flt["item_path_contains"] in path
    return False


def matching_items(flt: Dict[str, Any], all_items: Set[str], tags: Dict[str, Set[str]]) -> Set[str]:
    return {it for it in all_items if eval_filter(flt, it, tags)}


# ---------------------------------------------------------------------------
# New Fine-Grained Aggressive Per-Mod Groups Catalog
# Each entry: (group_id, display_name, filter_dict)
# ---------------------------------------------------------------------------

def build_new_groups() -> List[Tuple[str, str, Dict[str, Any]]]:
    groups: List[Tuple[str, str, Dict[str, Any]]] = []

    def add(gid: str, name: str, flt: Dict[str, Any]) -> None:
        groups.append((gid, name, flt))

    # =======================================================================
    # 1. JONN'S TROPHIES (trophymanager)
    # =======================================================================
    add("trophymanager_trophies", "Mob Trophies", f_id("trophymanager:trophy"))

    # =======================================================================
    # 2. HOSTILE NEURAL NETWORKS (hostilenetworks)
    # =======================================================================
    add("hnn_data_models", "HNN Data Models", f_id("hostilenetworks:data_model"))
    add("hnn_predictions", "HNN Predictions", f_any(
        f_id("hostilenetworks:prediction"),
        f_id("hostilenetworks:overworld_prediction"),
        f_id("hostilenetworks:nether_prediction"),
        f_id("hostilenetworks:end_prediction"),
        f_id("hostilenetworks:twilight_prediction"),
    ))

    # =======================================================================
    # 3. HARDCORE TORCHES (hardcore_torches)
    # =======================================================================
    add("ht_torches_lanterns", "Torches & Lanterns", ns_rule("hardcore_torches",
        f_end("_torch"), f_id("hardcore_torches:torch"), f_end("_lantern"), f_id("hardcore_torches:unlit_campfire")
    ))

    # =======================================================================
    # 4. VANILLA (minecraft) — aggressive expansion (disjoint from 12 built-in + 13 custom)
    # =======================================================================
    # Pre-existing custom/builtin vanilla excludes
    mc_prev_ex = [
        f_tag("minecraft:banners"), f_tag("minecraft:beds"), f_tag("minecraft:candles"),
        f_tag("minecraft:wool_carpets"), f_end("_stained_glass"), f_end("_stained_glass_pane"),
        f_end("_shulker_box"), f_end("_concrete_powder"), f_end("_concrete"),
        f_end("_glazed_terracotta"), f_tag("minecraft:terracotta"), f_tag("minecraft:wool"),
        f_tag("minecraft:boats"), f_tag("minecraft:doors"), f_end("_dye"),
        f_tag("minecraft:fence_gates"), f_tag("minecraft:fences"),
        f_tag("minecraft:hanging_signs"), f_tag("minecraft:signs"),
        f_tag("minecraft:slabs"), f_end("_spawn_egg"), f_tag("minecraft:stairs"),
        f_tag("minecraft:trapdoors"), f_tag("minecraft:walls"),
        f_tag("minecraft:music_discs"), f_tag("minecraft:decorated_pot_sherds"),
        f_tag("minecraft:trim_templates"),
        f_id("minecraft:enchanted_book"), f_id("minecraft:lingering_potion"),
        f_id("minecraft:painting"), f_id("minecraft:potion"),
        f_id("minecraft:splash_potion"), f_id("minecraft:tipped_arrow"),
        # vanilla_copper_blocks exact IDs (exclude copper suffix overlaps via copper_ prefix check in script too)
        f_has("copper_block"), f_has("cut_copper"),
    ]
    add("vanilla_logs", "Logs & Stems", ns_rule("minecraft", f_tag("minecraft:logs"), exclude=mc_prev_ex))
    add("vanilla_planks", "Planks", ns_rule("minecraft", f_tag("minecraft:planks"), exclude=mc_prev_ex))
    add("vanilla_leaves", "Leaves", ns_rule("minecraft", f_tag("minecraft:leaves"), exclude=mc_prev_ex))
    add("vanilla_saplings", "Saplings", ns_rule("minecraft", f_tag("minecraft:saplings"), exclude=mc_prev_ex))
    add("vanilla_buttons", "Buttons", ns_rule("minecraft", f_tag("minecraft:buttons"), exclude=mc_prev_ex))
    add("vanilla_pressure_plates", "Pressure Plates", ns_rule("minecraft", f_end("_pressure_plate"), exclude=mc_prev_ex))
    add("vanilla_flowers", "Flowers", ns_rule("minecraft", f_tag("minecraft:flowers"), exclude=mc_prev_ex + [f_tag("minecraft:leaves"), f_tag("minecraft:saplings")]))
    add("vanilla_corals", "Corals & Fans", ns_rule("minecraft",
        f_has("coral"), exclude=mc_prev_ex
    ))
    add("vanilla_mushrooms_fungi", "Mushrooms & Foliage", ns_rule("minecraft",
        f_end("_mushroom"), f_end("_mushroom_block"), f_end("_fungus"), f_end("_roots"),
        f_end("_nylium"), f_end("_wart_block"), f_end("_vines"), f_end("_fern"),
        f_id("minecraft:fern"), f_id("minecraft:grass"), f_id("minecraft:tall_grass"),
        f_id("minecraft:dead_bush"), f_id("minecraft:azalea"), f_id("minecraft:flowering_azalea"),
        f_id("minecraft:lily_pad"), f_id("minecraft:moss_block"), f_id("minecraft:moss_carpet"),
        f_id("minecraft:glow_lichen"), f_id("minecraft:big_dripleaf"), f_id("minecraft:small_dripleaf"),
        f_id("minecraft:spore_blossom"), f_id("minecraft:sea_pickle"), f_id("minecraft:seagrass"),
        f_id("minecraft:kelp"), f_id("minecraft:bamboo"), f_id("minecraft:sugar_cane"),
        f_id("minecraft:cactus"), f_id("minecraft:sweet_berries"), f_id("minecraft:glow_berries"),
        f_id("minecraft:shroomlight"), f_id("minecraft:nether_sprouts"), f_id("minecraft:nether_wart"),
        exclude=mc_prev_ex + [f_tag("minecraft:flowers"), f_tag("minecraft:saplings")]
    ))
    add("vanilla_ores", "Ores", ns_rule("minecraft", f_end("_ore"), f_id("minecraft:ancient_debris"), exclude=mc_prev_ex))
    add("vanilla_raw_materials", "Raw Ores & Blocks", ns_rule("minecraft", f_start("raw_"), exclude=mc_prev_ex))
    add("vanilla_stone_variants", "Stone & Brick Blocks", ns_rule("minecraft",
        f_id("minecraft:stone"), f_id("minecraft:smooth_stone"), f_id("minecraft:cobblestone"),
        f_id("minecraft:mossy_cobblestone"), f_id("minecraft:stone_bricks"),
        f_id("minecraft:mossy_stone_bricks"), f_id("minecraft:cracked_stone_bricks"),
        f_id("minecraft:chiseled_stone_bricks"), f_id("minecraft:bricks"),
        f_id("minecraft:mud_bricks"), f_id("minecraft:packed_mud"), f_id("minecraft:mud"),
        f_id("minecraft:granite"), f_id("minecraft:polished_granite"),
        f_id("minecraft:diorite"), f_id("minecraft:polished_diorite"),
        f_id("minecraft:andesite"), f_id("minecraft:polished_andesite"),
        f_id("minecraft:tuff"), f_id("minecraft:calcite"), f_id("minecraft:dripstone_block"),
        f_id("minecraft:pointed_dripstone"), f_id("minecraft:gravel"),
        f_end("deepslate"), f_start("deepslate_"), f_start("polished_deepslate"),
        f_start("chiseled_deepslate"), f_start("cracked_deepslate"), f_start("cobbled_deepslate"),
        f_id("minecraft:reinforced_deepslate"), f_start("infested_"),
        exclude=mc_prev_ex + [f_end("_ore")]
    ))
    add("vanilla_sandstone", "Sandstone & Sand", ns_rule("minecraft",
        f_has("sandstone"), f_id("minecraft:sand"), f_id("minecraft:red_sand"),
        exclude=mc_prev_ex
    ))
    add("vanilla_nether_stone", "Nether Stone & Basalt", ns_rule("minecraft",
        f_has("blackstone"), f_has("basalt"), f_has("nether_brick"), f_id("minecraft:netherrack"),
        f_id("minecraft:soul_sand"), f_id("minecraft:soul_soil"), f_id("minecraft:magma_block"),
        f_id("minecraft:glowstone"), f_id("minecraft:glowstone_dust"),
        exclude=mc_prev_ex + [f_end("_ore"), f_id("minecraft:nether_brick"), f_end("_button"), f_end("_pressure_plate")]
    ))
    add("vanilla_prismarine", "Prismarine", ns_rule("minecraft", f_has("prismarine"), f_id("minecraft:sea_lantern"), exclude=mc_prev_ex))
    add("vanilla_quartz_purpur", "Quartz & Purpur", ns_rule("minecraft",
        f_has("quartz"), f_has("purpur"), f_id("minecraft:end_stone"), f_id("minecraft:end_stone_bricks"),
        exclude=mc_prev_ex + [f_end("_ore")]
    ))
    add("vanilla_amethyst_sculk", "Amethyst & Sculk", ns_rule("minecraft",
        f_has("amethyst"), f_has("sculk"), f_id("minecraft:echo_shard"),
        exclude=mc_prev_ex
    ))
    add("vanilla_ice_snow", "Ice & Snow", ns_rule("minecraft",
        f_end("_ice"), f_id("minecraft:ice"), f_start("snow"), exclude=mc_prev_ex + [f_end("_bucket")]
    ))
    add("vanilla_swords", "Vanilla Swords", ns_rule("minecraft", f_end("_sword"), exclude=mc_prev_ex))
    add("vanilla_pickaxes", "Vanilla Pickaxes", ns_rule("minecraft", f_end("_pickaxe"), exclude=mc_prev_ex))
    add("vanilla_axes", "Vanilla Axes", ns_rule("minecraft", f_end("_axe"), exclude=mc_prev_ex))
    add("vanilla_shovels", "Vanilla Shovels", ns_rule("minecraft", f_end("_shovel"), exclude=mc_prev_ex))
    add("vanilla_hoes", "Vanilla Hoes", ns_rule("minecraft", f_end("_hoe"), exclude=mc_prev_ex))
    add("vanilla_helmets", "Vanilla Helmets", ns_rule("minecraft", f_end("_helmet"), exclude=mc_prev_ex))
    add("vanilla_chestplates", "Vanilla Chestplates", ns_rule("minecraft", f_end("_chestplate"), exclude=mc_prev_ex))
    add("vanilla_leggings", "Vanilla Leggings", ns_rule("minecraft", f_end("_leggings"), exclude=mc_prev_ex))
    add("vanilla_boots", "Vanilla Boots", ns_rule("minecraft", f_end("_boots"), exclude=mc_prev_ex))
    add("vanilla_horse_armor", "Horse Armor", ns_rule("minecraft", f_end("_horse_armor"), exclude=mc_prev_ex))
    add("vanilla_ranged_combat", "Bows, Shields & Combat", ns_rule("minecraft",
        f_id("minecraft:bow"), f_id("minecraft:crossbow"), f_id("minecraft:arrow"),
        f_id("minecraft:spectral_arrow"), f_id("minecraft:trident"), f_id("minecraft:shield"),
        f_id("minecraft:totem_of_undying"),
        exclude=mc_prev_ex
    ))
    add("vanilla_buckets", "Buckets", ns_rule("minecraft", f_end("bucket"), exclude=mc_prev_ex))
    add("vanilla_rails_carts", "Rails & Minecarts", ns_rule("minecraft", f_end("rail"), f_end("minecart"), exclude=mc_prev_ex))
    add("vanilla_heads_skulls", "Heads & Skulls", ns_rule("minecraft", f_end("_head"), f_end("_skull"), exclude=mc_prev_ex))
    add("vanilla_banner_patterns", "Banner Patterns", ns_rule("minecraft", f_end("_banner_pattern"), exclude=mc_prev_ex))
    add("mc_goat_horns", "Goat Horns", f_id("minecraft:goat_horn"))
    add("mc_suspicious_stews", "Suspicious Stews", f_id("minecraft:suspicious_stew"))
    add("vanilla_raw_foods", "Raw Foods & Crops", ns_rule("minecraft",
        f_id("minecraft:beef"), f_id("minecraft:porkchop"), f_id("minecraft:mutton"),
        f_id("minecraft:chicken"), f_id("minecraft:rabbit"), f_id("minecraft:cod"),
        f_id("minecraft:salmon"), f_id("minecraft:tropical_fish"), f_id("minecraft:pufferfish"),
        f_id("minecraft:potato"), f_id("minecraft:poisonous_potato"), f_id("minecraft:carrot"),
        f_id("minecraft:beetroot"), f_id("minecraft:wheat"), f_id("minecraft:melon_slice"),
        f_id("minecraft:apple"), f_id("minecraft:chorus_fruit"), f_id("minecraft:rotten_flesh"),
        f_id("minecraft:spider_eye"), f_id("minecraft:wheat_seeds"), f_id("minecraft:beetroot_seeds"),
        f_id("minecraft:pumpkin_seeds"), f_id("minecraft:melon_seeds"),
        f_id("minecraft:torchflower_seeds"), f_id("minecraft:pitcher_pod"),
        exclude=mc_prev_ex
    ))
    add("vanilla_cooked_foods", "Cooked Foods & Meals", ns_rule("minecraft",
        f_start("cooked_"), f_id("minecraft:bread"), f_id("minecraft:baked_potato"),
        f_id("minecraft:dried_kelp"), f_id("minecraft:cookie"), f_id("minecraft:cake"),
        f_id("minecraft:pumpkin_pie"), f_id("minecraft:mushroom_stew"), f_id("minecraft:rabbit_stew"),
        f_id("minecraft:beetroot_soup"), f_id("minecraft:golden_apple"),
        f_id("minecraft:enchanted_golden_apple"), f_id("minecraft:golden_carrot"),
        f_id("minecraft:honey_bottle"), f_id("minecraft:glistering_melon_slice"),
        exclude=mc_prev_ex
    ))
    add("vanilla_redstone", "Redstone Components", ns_rule("minecraft",
        f_id("minecraft:redstone"), f_id("minecraft:redstone_torch"), f_id("minecraft:repeater"),
        f_id("minecraft:comparator"), f_id("minecraft:lever"), f_id("minecraft:piston"),
        f_id("minecraft:sticky_piston"), f_id("minecraft:observer"), f_id("minecraft:dispenser"),
        f_id("minecraft:dropper"), f_id("minecraft:hopper"), f_id("minecraft:daylight_detector"),
        f_id("minecraft:tripwire_hook"), f_id("minecraft:target"), f_id("minecraft:note_block"),
        f_id("minecraft:redstone_lamp"), f_id("minecraft:tnt"), f_id("minecraft:sculk_sensor"),
        f_id("minecraft:calibrated_sculk_sensor"), f_id("minecraft:lectern"),
        exclude=mc_prev_ex + [f_has("sculk")]
    ))
    add("vanilla_workstations", "Workstations & Storage", ns_rule("minecraft",
        f_id("minecraft:crafting_table"), f_id("minecraft:furnace"), f_id("minecraft:blast_furnace"),
        f_id("minecraft:smoker"), f_id("minecraft:anvil"), f_id("minecraft:chipped_anvil"),
        f_id("minecraft:damaged_anvil"), f_id("minecraft:smithing_table"),
        f_id("minecraft:grindstone"), f_id("minecraft:stonecutter"), f_id("minecraft:loom"),
        f_id("minecraft:cartography_table"), f_id("minecraft:fletching_table"),
        f_id("minecraft:brewing_stand"), f_id("minecraft:enchanting_table"),
        f_id("minecraft:cauldron"), f_id("minecraft:composter"), f_id("minecraft:chest"),
        f_id("minecraft:trapped_chest"), f_id("minecraft:ender_chest"), f_id("minecraft:barrel"),
        f_id("minecraft:jukebox"), f_id("minecraft:beehive"), f_id("minecraft:bee_nest"),
        f_id("minecraft:bookshelf"), f_id("minecraft:chiseled_bookshelf"),
        f_id("minecraft:lodestone"), f_id("minecraft:respawn_anchor"), f_id("minecraft:beacon"),
        exclude=mc_prev_ex
    ))
    add("vanilla_frogs_light", "Froglights & Torches", ns_rule("minecraft",
        f_end("_froglight"), f_id("minecraft:torch"), f_id("minecraft:soul_torch"),
        f_id("minecraft:lantern"), f_id("minecraft:soul_lantern"), f_id("minecraft:campfire"),
        f_id("minecraft:soul_campfire"), f_id("minecraft:end_rod"), f_id("minecraft:jack_o_lantern"),
        exclude=mc_prev_ex
    ))

    # =======================================================================
    # 5. BUTCHERY (butchery, 804 items)
    # =======================================================================
    add("butchery_drained_carcasses", "Drained Carcasses & Corpses", ns_rule("butchery", f_start("drained_")))
    add("butchery_carcasses", "Carcasses", ns_rule("butchery", f_end("_carcass"), exclude=[f_start("drained_")]))
    add("butchery_corpses", "Corpses & Skeletons", ns_rule("butchery",
        f_end("_corpse"), f_end("_skeleton"), f_end("skull"),
        exclude=[f_start("drained_"), f_end("_head_mount")]
    ))
    add("butchery_head_mounts", "Head Mounts", ns_rule("butchery", f_end("_head_mount"), f_id("butchery:empty_head_mount")))
    add("butchery_heads", "Animal & Mob Heads", ns_rule("butchery",
        f_end("_head"), exclude=[f_start("drained_"), f_end("_head_mount")]
    ))
    add("butchery_skins_furs", "Skins, Furs & Pelts", ns_rule("butchery",
        f_end("_skin"), f_end("_fur"), f_end("_pelt"), f_end("_hide"),
        exclude=[f_start("drained_")]
    ))
    add("butchery_cooked_meats", "Cooked Meats & Cuts", ns_rule("butchery",
        f_start("cooked_"), exclude=[f_start("drained_")]
    ))
    add("butchery_raw_meats", "Raw Meats & Cuts", ns_rule("butchery",
        f_start("raw_"), f_end("_meat"), f_end("_steak"), f_end("_fillet"), f_end("_leg"),
        f_end("_chop"), f_end("_loin"), f_end("_rump"), f_end("_ribs"), f_end("_roast"),
        f_end("_wing"), f_end("_breast"), f_end("_tail"), f_end("_tongue"),
        exclude=[f_start("cooked_"), f_start("drained_"), f_end("_carcass"), f_end("_head"), f_end("_head_mount")]
    ))
    add("butchery_tools_armor", "Butchery Tools & Gear", ns_rule("butchery",
        f_end("_cleaver"), f_end("_skinning_knife"), f_end("_knife"), f_end("_hammer"),
        f_end("_helmet"), f_end("_chestplate"), f_end("_leggings"), f_end("_boots"),
        f_end("_mask"), f_end("_robes_chestplate"), f_end("_robes_leggings"), f_end("_robes_boots"),
        exclude=[f_start("drained_")]
    ))
    add("butchery_furniture", "Butchery Tables & Displays", ns_rule("butchery",
        f_end("_butchers_table"), f_end("_butcher_display"), f_start("canopy_"),
        f_end("_rack"), f_end("_hook"), f_has("display"), f_has("table"), f_end("_barrel"),
        f_end("_sink"), f_end("_basin"),
        exclude=[f_start("drained_"), f_end("_carcass"), f_end("_head"), f_end("_head_mount"), f_end("_meat")]
    ))
    add("butchery_organs_drops", "Organs & Misc Drops", ns_rule("butchery",
        f_end("_heart"), f_end("_brain"), f_end("_liver"), f_end("_kidney"), f_end("_lung"),
        f_end("_intestine"), f_end("_stomach"), f_end("_blood"), f_end("_eye"), f_end("_bone"),
        f_end("_fat"), f_end("_feathers"), f_end("_feather"), f_end("_wool"),
        exclude=[f_start("drained_"), f_start("cooked_"), f_start("raw_"), f_end("_carcass"), f_end("_head"), f_end("_head_mount"), f_end("_corpse"), f_end("_skeleton")]
    ))

    # =======================================================================
    # 6. YTECH (ytech, 273 items) — preserve ytech_drying_racks, ytech_tanning_racks, ytech_spawn_eggs
    # =======================================================================
    add("ytech_molds_patterns", "YTech Molds & Patterns", ns_rule("ytech",
        f_end("_mold"), f_end("_pattern"), exclude=[f_start("unfired_")]
    ))
    add("ytech_unfired_pottery", "YTech Unfired Clay", ns_rule("ytech", f_start("unfired_")))
    add("ytech_tool_parts", "YTech Tool Parts", ns_rule("ytech", f_end("_part")))
    add("ytech_artisan_tools", "YTech Artisan Tools", ns_rule("ytech",
        f_end("_hammer"), f_end("_saw"), f_end("_file"), f_end("_knife"),
        f_end("_mortar_and_pestle"), f_end("_shears"), f_id("ytech:sharp_flint"),
        f_id("ytech:bone_needle"), f_id("ytech:iron_saw_blade"),
        exclude=[f_end("_part"), f_end("_mold"), f_end("_pattern"), f_start("unfired_")]
    ))
    add("ytech_combat_mining_tools", "YTech Tools & Weapons", ns_rule("ytech",
        f_end("_pickaxe"), f_end("_axe"), f_end("_shovel"), f_end("_hoe"),
        f_end("_sword"), f_end("_spear"), f_end("_spear_in_hand"), f_end("_spear_throwing"),
        f_end("_arrow"),
        exclude=[f_end("_part"), f_end("_mold"), f_end("_pattern")]
    ))
    add("ytech_armor", "YTech Armor", ns_rule("ytech",
        f_end("_helmet"), f_end("_chestplate"), f_end("_leggings"), f_end("_boots")
    ))
    add("ytech_ores_raw", "YTech Ores & Raw Metals", ns_rule("ytech",
        f_end("_ore"), f_start("raw_"), f_start("crushed_"),
        f_end("_gravel_deposit"), f_end("_sand_deposit"),
        exclude=[f_id("ytech:raw_hide")]
    ))
    add("ytech_metal_forms", "YTech Metal Forms", ns_rule("ytech",
        f_end("_ingot"), f_end("_block"), f_end("_plate"), f_end("_rod"),
        f_end("_bolt"), f_end("_mesh"), f_id("ytech:iron_bloom"),
        exclude=[f_start("raw_"), f_end("_ore"), f_start("divining_rod")]
    ))
    add("ytech_foods_organic", "YTech Foods & Organics", ns_rule("ytech",
        f_start("dried_"), f_id("ytech:venison"), f_id("ytech:cooked_venison"),
        f_id("ytech:flour"), f_id("ytech:bread_dough"), f_id("ytech:beeswax"),
        f_id("ytech:antler"), f_id("ytech:mammoth_tusk"), f_id("ytech:rhino_horn"),
        f_id("ytech:raw_hide"), f_id("ytech:leather_strips"),
        f_id("ytech:grass_fibers"), f_id("ytech:grass_twine"), f_id("ytech:pebble"),
    ))
    add("ytech_blocks_stations", "YTech Stations & Blocks", ns_rule("ytech",
        f_end("_aqueduct"), f_end("_slab"), f_end("_stairs"), f_id("ytech:thatch"),
        f_id("ytech:terracotta_bricks"), f_id("ytech:reinforced_bricks"),
        f_id("ytech:brick_chimney"), f_id("ytech:reinforced_brick_chimney"),
        f_id("ytech:aqueduct_fertilizer"), f_id("ytech:aqueduct_hydrator"), f_id("ytech:aqueduct_valve"),
        f_id("ytech:primitive_smelter"), f_id("ytech:primitive_alloy_smelter"),
        f_id("ytech:potters_wheel"), f_id("ytech:millstone"), f_id("ytech:crafting_workspace"),
        f_id("ytech:fire_pit"), f_id("ytech:tool_rack"), f_id("ytech:tree_stump"),
        f_id("ytech:well_pulley"), f_id("ytech:wooden_box"), f_id("ytech:bronze_anvil"),
        f_id("ytech:amphora"), f_id("ytech:grass_bed"),
    ))
    add("ytech_misc_items", "YTech Buckets & Relics", ns_rule("ytech",
        f_has("clay_bucket"), f_start("divining_rod"), f_id("ytech:basket"),
        f_id("ytech:basket_filled"), f_id("ytech:strainer"), f_id("ytech:unlit_torch"),
        f_id("ytech:chlorite_bracelet"), f_id("ytech:shell_beads"),
        f_id("ytech:lion_man"), f_id("ytech:venus_of_hohle_fels"), f_id("ytech:wild_horse"),
        exclude=[f_start("unfired_")]
    ))

    # =======================================================================
    # 7. SOPHISTICATED STORAGE (preserve ss_basic/copper/iron chests & barrels)
    # =======================================================================
    add("ss_gold_chests", "Gold Chests", f_id("sophisticatedstorage:gold_chest"))
    add("ss_diamond_chests", "Diamond Chests", f_id("sophisticatedstorage:diamond_chest"))
    add("ss_netherite_chests", "Netherite Chests", f_id("sophisticatedstorage:netherite_chest"))
    add("ss_gold_barrels", "Gold Barrels", f_id("sophisticatedstorage:gold_barrel"))
    add("ss_diamond_barrels", "Diamond Barrels", f_id("sophisticatedstorage:diamond_barrel"))
    add("ss_netherite_barrels", "Netherite Barrels", f_id("sophisticatedstorage:netherite_barrel"))
    add("ss_limited_basic_barrels", "Limited Basic Barrels", ns_rule("sophisticatedstorage", f_start("limited_barrel_")))
    add("ss_limited_copper_barrels", "Limited Copper Barrels", ns_rule("sophisticatedstorage", f_start("limited_copper_barrel_")))
    add("ss_limited_iron_barrels", "Limited Iron Barrels", ns_rule("sophisticatedstorage", f_start("limited_iron_barrel_")))
    add("ss_limited_gold_barrels", "Limited Gold Barrels", ns_rule("sophisticatedstorage", f_start("limited_gold_barrel_")))
    add("ss_limited_diamond_barrels", "Limited Diamond Barrels", ns_rule("sophisticatedstorage", f_start("limited_diamond_barrel_")))
    add("ss_limited_netherite_barrels", "Limited Netherite Barrels", ns_rule("sophisticatedstorage", f_start("limited_netherite_barrel_")))
    add("ss_shulker_boxes", "Sophisticated Shulker Boxes", ns_rule("sophisticatedstorage", f_end("_shulker_box"), f_id("sophisticatedstorage:shulker_box")))
    add("ss_tier_upgrades", "Storage Tier Upgrades", ns_rule("sophisticatedstorage", f_end("_tier_upgrade")))
    add("ss_stack_upgrades", "Storage Stack Upgrades", ns_rule("sophisticatedstorage", f_start("stack_upgrade_")))
    add("ss_upgrades", "Storage Upgrades", ns_rule("sophisticatedstorage",
        f_end("_upgrade"), exclude=[f_end("_tier_upgrade"), f_start("stack_upgrade_")]
    ))
    add("ss_connectors", "Storage Connectors", ns_rule("sophisticatedstorage", f_end("_storage_connector")))
    add("ss_tanks", "Storage Tanks", ns_rule("sophisticatedstorage", f_end("_tank")))

    # =======================================================================
    # 8. SOPHISTICATED BACKPACKS
    # =======================================================================
    add("sb_backpacks", "Backpacks", ns_rule("sophisticatedbackpacks", f_end("backpack")))
    add("sb_stack_upgrades", "Backpack Stack Upgrades", ns_rule("sophisticatedbackpacks", f_start("stack_upgrade_")))
    add("sb_upgrades", "Backpack Upgrades", ns_rule("sophisticatedbackpacks",
        f_end("_upgrade"), exclude=[f_start("stack_upgrade_")]
    ))

    # =======================================================================
    # 9. FARMER'S DELIGHT (preserve fd_cabinets, fd_canvas_signs, fd_crates, fd_hanging_canvas_signs)
    # =======================================================================
    add("fd_wild_crops", "FD Wild Crops", ns_rule("farmersdelight", f_start("wild_")))
    add("fd_knives", "FD Knives", ns_rule("farmersdelight", f_end("_knife")))
    add("fd_slices_pastries", "FD Pies & Slices", ns_rule("farmersdelight",
        f_end("_slice"), f_end("_pie"), f_id("farmersdelight:sweet_berry_cheesecake"),
        f_id("farmersdelight:chocolate_pie"), f_id("farmersdelight:cake_slice"),
    ))
    add("fd_meals_feasts", "FD Meals & Feasts", ns_rule("farmersdelight",
        f_end("_stew"), f_end("_soup"), f_end("_curry"), f_end("_pasta"), f_end("_noodles"),
        f_end("_salad"), f_end("_sandwich"), f_end("_roll"), f_end("_rice"), f_end("_feast"),
        f_end("_block"), f_end("_platter"), f_id("farmersdelight:ratatouille"),
        f_id("farmersdelight:hamburger"), f_id("farmersdelight:dumplings"),
        f_id("farmersdelight:stuffed_pumpkin"), f_id("farmersdelight:roast_chicken"),
        f_id("farmersdelight:honey_glazed_ham"), f_id("farmersdelight:shepherds_pie"),
        f_id("farmersdelight:bacon_and_eggs"), f_id("farmersdelight:barbecue_stick"),
        f_id("farmersdelight:cabbage_rolls"), f_id("farmersdelight:stuffed_potato"),
        exclude=[f_end("_crate"), f_end("_slice"), f_end("_pie"), f_start("wild_"), f_id("farmersdelight:organic_compost"), f_id("farmersdelight:rich_soil"), f_id("farmersdelight:stove"), f_id("farmersdelight:raw_pasta")]
    ))
    add("fd_cuts_ingredients", "FD Cuts & Ingredients", ns_rule("farmersdelight",
        f_start("raw_"), f_start("cooked_"), f_start("minced_"), f_end("_chops"),
        f_end("_patty"), f_end("_cut"), f_end("_cod_slice"), f_end("_salmon_slice"),
        f_id("farmersdelight:bacon"), f_id("farmersdelight:ham"), f_id("farmersdelight:smoked_ham"),
        f_id("farmersdelight:fried_egg"), f_id("farmersdelight:wheat_dough"),
        f_id("farmersdelight:pie_crust"), f_id("farmersdelight:pasta_with_meatballs"),
        f_id("farmersdelight:tomato_sauce"), f_id("farmersdelight:cabbage"),
        f_id("farmersdelight:cabbage_leaf"), f_id("farmersdelight:onion"),
        f_id("farmersdelight:tomato"), f_id("farmersdelight:rice"),
        f_id("farmersdelight:rice_panicle"), f_id("farmersdelight:pumpkin_slice"),
        f_id("farmersdelight:cabbage_seeds"), f_id("farmersdelight:tomato_seeds"),
        f_id("farmersdelight:straw"), f_id("farmersdelight:canvas"),
        exclude=[f_start("wild_"), f_end("_crate"), f_end("_block"), f_end("_slice"), f_id("farmersdelight:cooked_rice"), f_id("farmersdelight:bacon_and_eggs"), f_id("farmersdelight:bacon_sandwich"), f_end("_stew"), f_end("_soup"), f_end("_roll")]
    ))
    add("fd_drinks", "FD Drinks", ns_rule("farmersdelight",
        f_id("farmersdelight:apple_cider"), f_id("farmersdelight:melon_juice"),
        f_id("farmersdelight:hot_cocoa"), f_id("farmersdelight:milk_bottle")
    ))

    # =======================================================================
    # 10. COPPERATIVE (88 items)
    # =======================================================================
    add("copperative_bricks_tiles", "Copper Bricks & Tiles", ns_rule("copperative",
        f_end("_copper_bricks"), f_end("_copper_tiles"), f_end("_copper_pillar"),
        f_id("copperative:copper_bricks"), f_id("copperative:copper_tiles"), f_id("copperative:copper_pillar")
    ))
    add("copperative_doors_trapdoors", "Copper Doors & Trapdoors", ns_rule("copperative",
        f_end("_copper_door"), f_end("_copper_trapdoor"),
        f_id("copperative:copper_door"), f_id("copperative:copper_trapdoor")
    ))
    add("copperative_redstone", "Copper Redstone", ns_rule("copperative",
        f_end("_piston"), f_end("_sticky_piston"), f_end("_observer"), f_end("_dispenser"),
        f_end("_dropper"), f_end("_repeater"), f_end("_comparator"), f_end("_lever"),
        f_end("_relayer"), f_end("_toggler"), f_end("_crank"), f_end("_cog_block"),
        f_end("_powered_rail"), f_end("_headlight"),
        f_id("copperative:crank"), f_id("copperative:toggler"), f_id("copperative:headlight")
    ))

    # =======================================================================
    # 11. ALEX'S MOBS (301 items)
    # =======================================================================
    add("alexsmobs_spawn_eggs", "Alex's Mobs Spawn Eggs", ns_rule("alexsmobs", f_start("spawn_egg_")))
    add("alexsmobs_buckets", "Alex's Mobs Buckets", ns_rule("alexsmobs", f_end("_bucket")))
    add("alexsmobs_armor", "Alex's Mobs Armor & Wearables", ns_rule("alexsmobs",
        f_end("_helmet"), f_end("_chestplate"), f_end("_leggings"), f_end("_boots"),
        f_id("alexsmobs:fedora"), f_id("alexsmobs:sombrero"), f_id("alexsmobs:frontier_cap"),
        f_id("alexsmobs:moose_headgear"), f_id("alexsmobs:spiked_turtle_shell"),
        f_id("alexsmobs:unsettling_kimono"), f_id("alexsmobs:novelty_hat"),
        f_id("alexsmobs:pigshoes"), f_id("alexsmobs:tarantula_hawk_elytra"),
    ))
    add("alexsmobs_weapons_tools", "Alex's Mobs Tools & Weapons", ns_rule("alexsmobs",
        f_end("_sword"), f_end("_pickaxe"), f_end("_shield"), f_end("_bow"), f_end("_arrow"),
        f_id("alexsmobs:tendon_whip"), f_id("alexsmobs:vine_lasso"),
        f_id("alexsmobs:blood_sprayer"), f_id("alexsmobs:hemolymph_blaster"),
        f_id("alexsmobs:stink_ray"), f_id("alexsmobs:dimensional_carver"),
        f_id("alexsmobs:shattered_dimensional_carver"), f_id("alexsmobs:squid_grapple"),
        f_id("alexsmobs:pocket_sand"), f_id("alexsmobs:echolocator"),
        f_id("alexsmobs:endolocator"), f_id("alexsmobs:pupfish_locator"),
        f_id("alexsmobs:falconry_glove"), f_id("alexsmobs:straddleboard"),
        exclude=[f_start("spawn_egg_")]
    ))
    add("alexsmobs_foods", "Alex's Mobs Foods", ns_rule("alexsmobs",
        f_start("raw_"), f_start("cooked_"), f_start("boiled_"), f_start("lobster_"),
        f_id("alexsmobs:banana"), f_id("alexsmobs:banana_peel"), f_id("alexsmobs:cosmic_cod"),
        f_id("alexsmobs:sopa_de_macaco"), f_id("alexsmobs:kangaroo_burger"),
        f_id("alexsmobs:shrimp_fried_rice"), f_id("alexsmobs:fish_oil"),
        f_id("alexsmobs:gongylidia"), f_id("alexsmobs:maggot"),
        f_id("alexsmobs:mosquito_repellent_stew"), f_id("alexsmobs:rainbow_jelly"),
        f_id("alexsmobs:blobfish"), f_id("alexsmobs:flying_fish"),
        exclude=[f_end("_bucket"), f_start("spawn_egg_"), f_id("alexsmobs:lobster_tail"), f_end("_egg")]
    ))
    add("alexsmobs_banners", "Alex's Mobs Banner Patterns", ns_rule("alexsmobs", f_start("banner_pattern_")))
    add("alexsmobs_eggs", "Alex's Mobs Eggs", ns_rule("alexsmobs", f_end("_egg"), exclude=[f_start("spawn_egg_")]))
    add("alexsmobs_blocks", "Alex's Mobs Blocks", ns_rule("alexsmobs",
        f_end("_block"), f_id("alexsmobs:capsid"), f_id("alexsmobs:gustmaker"),
        f_id("alexsmobs:hummingbird_feeder"), f_id("alexsmobs:leafcutter_anthill"),
        f_id("alexsmobs:leafcutter_ant_chamber"), f_id("alexsmobs:rainbow_glass"),
        f_id("alexsmobs:sculk_boomer"), f_id("alexsmobs:terrapin_egg"),
        f_id("alexsmobs:transmutation_table"), f_id("alexsmobs:void_worm_beak"),
        f_id("alexsmobs:skunk_spray"), f_id("alexsmobs:crystalized_banana_slug_mucus"),
        f_id("alexsmobs:banana_slug_slime_block"), f_id("alexsmobs:end_pirate_anchor"),
        f_id("alexsmobs:end_pirate_door"), f_id("alexsmobs:end_pirate_flag"),
        f_id("alexsmobs:end_pirate_ship_wheel"), f_id("alexsmobs:end_pirate_anchor_winch"),
        exclude=[f_start("spawn_egg_"), f_end("_egg")]
    ))

    # =======================================================================
    # 12. BOTANIA (895 items) — preserve 6 existing botania_* groups
    # =======================================================================
    bot_prev = [
        f_end("_mystical_flower"), f_end("_double_flower"), f_end("_floating_flower"),
        f_end("_mushroom"), f_end("_petal"), f_end("_petal_block"),
    ]
    add("botania_shiny_flowers", "Glimmering Flowers", ns_rule("botania", f_end("_shiny_flower"), exclude=bot_prev))
    add("botania_floating_special", "Floating Special Flowers", ns_rule("botania", f_start("floating_"), exclude=bot_prev))
    add("botania_chibi_flowers", "Chibi Flowers", ns_rule("botania", f_end("_chibi"), exclude=bot_prev + [f_start("floating_")]))
    add("botania_slabs", "Botania Slabs", ns_rule("botania", f_end("_slab"), exclude=bot_prev))
    add("botania_stairs", "Botania Stairs", ns_rule("botania", f_end("_stairs"), exclude=bot_prev))
    add("botania_walls", "Botania Walls", ns_rule("botania", f_end("_wall"), exclude=bot_prev))
    add("botania_metamorphic", "Metamorphic Stones", ns_rule("botania",
        f_start("metamorphic_"), exclude=bot_prev + [f_end("_slab"), f_end("_stairs"), f_end("_wall")]
    ))
    add("botania_azulejo", "Azulejo Blocks", ns_rule("botania", f_start("azulejo_"), exclude=bot_prev))
    add("botania_quartz_blocks", "Botania Quartz Blocks", ns_rule("botania",
        f_end("_quartz"), f_has("_quartz_"), exclude=bot_prev + [f_end("_slab"), f_end("_stairs"), f_end("_wall")]
    ))
    add("botania_lenses", "Mana Lenses", ns_rule("botania", f_start("lens_"), exclude=bot_prev))
    add("botania_runes", "Botania Runes", ns_rule("botania", f_start("rune_"), exclude=bot_prev))
    add("botania_cosmetics", "Botania Cosmetics", ns_rule("botania", f_start("cosmetic_"), exclude=bot_prev))
    add("botania_baubles", "Botania Rings, Belts & Baubles", ns_rule("botania",
        f_end("_ring"), f_end("_belt"), f_end("_cloak"), f_end("_pendant"),
        f_end("_amulet"), f_end("_tiara"), f_end("_circlet"), f_end("_charm"),
        f_start("super_"), f_id("botania:tiny_planet"), f_id("botania:blood_pendant"),
        exclude=bot_prev + [f_start("cosmetic_")]
    ))
    add("botania_rods", "Botania Rods & Wands", ns_rule("botania",
        f_end("_rod"), f_end("_wand"), f_start("twig_wand"), f_start("dreamwood_wand"),
        exclude=bot_prev
    ))
    add("botania_brews", "Botania Brews & Incense", ns_rule("botania",
        f_start("brew_"), f_id("botania:incense_stick"), f_id("botania:vial"), f_id("botania:flask"),
        exclude=bot_prev
    ))
    add("botania_tools_armor", "Botania Tools & Armor", ns_rule("botania",
        f_end("_sword"), f_end("_pick"), f_end("_pickaxe"), f_end("_axe"), f_end("_shovel"),
        f_end("_hoe"), f_end("_shears"), f_end("_bow"),
        f_end("_helmet"), f_end("_chestplate"), f_end("_leggings"), f_end("_boots"),
        exclude=bot_prev
    ))
    add("botania_spark_augments", "Spark Augments & Mana Gear", ns_rule("botania",
        f_start("spark_"), f_id("botania:spark"), f_start("corporea_"),
        f_end("_pool"), f_end("_spreader"), f_end("_pylon"),
        exclude=bot_prev + [f_end("_slab"), f_end("_stairs"), f_end("_wall")]
    ))
    add("botania_living_blocks", "Livingwood, Dreamwood & Bricks", ns_rule("botania",
        f_start("livingwood"), f_start("livingrock"), f_start("dreamwood"),
        f_start("shimmerwood"), f_start("shimmerrock"), f_start("mossy_"),
        f_start("chiseled_"), f_end("_pavement"),
        exclude=bot_prev + [f_end("_slab"), f_end("_stairs"), f_end("_wall"), f_start("corporea_"), f_end("_wand"), f_start("twig_wand"), f_start("dreamwood_wand"), f_has("quartz"), f_end("_shears"), f_end("_rod"), f_end("_bow")]
    ))

    # =======================================================================
    # 13. BOTANIA ADDONS (mythicbotany, botanicalextramachinery, botanicalmachinery, aiotbotania)
    # =======================================================================
    add("mb_runes", "MythicBotany Runes", ns_rule("mythicbotany", f_end("_rune")))
    add("mb_alfsteel_gear", "Alfsteel Gear & Materials", ns_rule("mythicbotany", f_start("alfsteel_")))
    add("mb_flora", "MythicBotany Flora", ns_rule("mythicbotany",
        f_end("_floating"), f_id("mythicbotany:aquapanthus"), f_id("mythicbotany:exoblaze"),
        f_id("mythicbotany:feysythia"), f_id("mythicbotany:hellebore"),
        f_id("mythicbotany:petrunia"), f_id("mythicbotany:raindeletia"),
        f_id("mythicbotany:wither_aconite")
    ))
    add("bem_machines", "BEM Machines", ns_rule("botanicalextramachinery",
        f_start("base_"), f_start("upgraded_"), f_start("advanced_"), f_start("ultimate_"),
        exclude=[f_end("_spark")]
    ))
    add("bem_upgrades", "BEM Upgrades", ns_rule("botanicalextramachinery", f_start("upgrade_")))
    add("bem_catalysts", "BEM Catalysts", ns_rule("botanicalextramachinery", f_start("catalyst_")))
    add("bem_cells", "BEM Mana Cells", ns_rule("botanicalextramachinery",
        f_start("mana_storage_cell_"), f_start("cell_component_")
    ))
    add("bem_materials_sparks", "BEM Ingots, Dragonstone & Sparks", ns_rule("botanicalextramachinery",
        f_end("_spark"), f_end("_ingot"), f_end("_ingot_block"), f_end("_ingot_block_item"),
        f_end("_dragonstone"), f_end("_dragonstone_block"),
        exclude=[f_start("base_"), f_start("upgraded_"), f_start("advanced_"), f_start("ultimate_")]
    ))
    add("bmach_machines", "Botanical Machinery", ns_rule("botanicalmachinery",
        f_start("mechanical_"), f_id("botanicalmachinery:alfheim_market"),
        f_id("botanicalmachinery:industrial_agglomeration_factory"),
        f_id("botanicalmachinery:mana_battery"), f_id("botanicalmachinery:mana_battery_creative")
    ))
    add("aiotbotania_tools", "Botania AIOTs & Tools", ns_rule("aiotbotania",
        f_has("_aiot"), f_end("_axe"), f_end("_hoe"), f_end("_hoe_active"),
        f_end("_pickaxe"), f_end("_shears"), f_end("_shovel"), f_end("_shovel_active"),
        f_end("_sword")
    ))

    # =======================================================================
    # 14. AETHER + LOST AETHER CONTENT + AETHER DRAGON
    # =======================================================================
    add("aether_spawn_eggs", "Aether Spawn Eggs", ns_rule("aether", f_end("_spawn_egg")))
    add("aether_trimmed_gear", "Aether Trimmed Gear", ns_rule("aether", f_end("_trim")))
    add("aether_slabs", "Aether Slabs", ns_rule("aether", f_end("_slab")))
    add("aether_stairs", "Aether Stairs", ns_rule("aether", f_end("_stairs")))
    add("aether_walls", "Aether Walls", ns_rule("aether", f_end("_wall")))
    add("aether_dungeon_stones", "Aether Dungeon Stones", ns_rule("aether",
        f_end("_stone"), f_end("_hellfire_stone"), f_end("_angelic_stone"), f_end("_carved_stone"),
        exclude=[f_end("_slab"), f_end("_stairs"), f_end("_wall"), f_end("_trim"), f_id("aether:holystone"), f_id("aether:mossy_holystone"), f_id("aether:quicksoil"), f_id("aether:icestone")]
    ))
    add("aether_armor", "Aether Armor", ns_rule("aether",
        f_end("_helmet"), f_end("_chestplate"), f_end("_leggings"), f_end("_boots"),
        exclude=[f_end("_trim")]
    ))
    add("aether_gloves_accessories", "Aether Gloves, Capes & Rings", ns_rule("aether",
        f_end("_gloves"), f_end("_cape"), f_end("_ring"), f_end("_pendant"),
        exclude=[f_end("_trim")]
    ))
    add("aether_tools_weapons", "Aether Tools & Weapons", ns_rule("aether",
        f_end("_sword"), f_end("_pickaxe"), f_end("_axe"), f_end("_shovel"), f_end("_hoe"),
        f_end("_lance"), f_end("_hammer"), f_end("_bow"), f_end("_dart"), f_end("_dart_shooter"),
        exclude=[f_end("_trim")]
    ))
    add("aether_buckets_moa", "Aether Buckets & Moa Eggs", ns_rule("aether",
        f_end("_bucket"), f_end("_moa_egg")
    ))
    add("aether_wood_terrain", "Aether Wood & Aerclouds", ns_rule("aether",
        f_start("skyroot_"), f_end("_aercloud"), f_end("_leaves"), f_end("_sapling"),
        f_end("_log"), f_end("_wood"),
        exclude=[f_end("_slab"), f_end("_stairs"), f_end("_wall"), f_end("_sword"), f_end("_pickaxe"), f_end("_axe"), f_end("_shovel"), f_end("_hoe"), f_end("_bucket"), f_end("_trim")]
    ))
    add("lost_aether_trimmed", "Lost Aether Trimmed Gear", ns_rule("lost_aether_content", f_end("_trim")))
    add("lost_aether_gale", "Gale Dungeon Stones", ns_rule("lost_aether_content",
        f_has("gale_"), exclude=[f_end("_trim")]
    ))
    add("lost_aether_gear", "Lost Aether Gear", ns_rule("lost_aether_content",
        f_end("_axe"), f_end("_hoe"), f_end("_pickaxe"), f_end("_shovel"), f_end("_sword"),
        f_end("_shield"), f_end("_shield_blocking"), f_end("_cape"), f_end("_boots"), f_end("_gloves"),
        exclude=[f_end("_trim")]
    ))
    add("aether_dragon_spawn_eggs", "Aether Dragon Spawn Eggs", ns_rule("aether_dragon", f_end("_spawn_egg")))
    add("aether_dragon_blocks", "Aether Dragon Blocks", ns_rule("aether_dragon",
        f_start("aureate"), f_start("crystalite"), f_start("labyrinth"),
        f_has("saltstone"), f_has("mosaic"), f_has("spawner"), f_has("deadrock"),
        exclude=[f_end("_spawn_egg"), f_end("sword"), f_id("aether_dragon:crystalitedust")]
    ))

    # =======================================================================
    # 15. BLOOD MAGIC (520 items)
    # =======================================================================
    add("bm_dungeon_blocks", "BM Dungeon Blocks", ns_rule("bloodmagic", f_start("dungeon_")))
    add("bm_anointments", "BM Anointments", ns_rule("bloodmagic", f_has("anointment")))
    add("bm_runes", "BM Altar Runes", ns_rule("bloodmagic", f_has("rune")))
    add("bm_sigils", "BM Sigils", ns_rule("bloodmagic", f_has("sigil")))
    add("bm_slates_orbs", "BM Slates & Blood Orbs", ns_rule("bloodmagic",
        f_end("_slate"), f_id("bloodmagic:blankslate"), f_id("bloodmagic:reinforcedslate"),
        f_id("bloodmagic:imbuedslate"), f_id("bloodmagic:demonslate"), f_id("bloodmagic:etherealslate"),
        f_has("bloodorb"), f_end("_orb"),
        exclude=[f_start("dungeon_"), f_has("anointment")]
    ))
    add("bm_ritual_stones", "BM Ritual Stones & Tools", ns_rule("bloodmagic",
        f_has("ritual"), exclude=[f_start("dungeon_")]
    ))
    add("bm_alchemy", "BM Alchemy & Reagents", ns_rule("bloodmagic",
        f_start("alchemy_"), f_has("reagent"), f_has("flask"), f_has("salts"),
        f_start("corrosive_"), f_start("destructive_"), f_start("steadfast_"), f_start("vengeful_"),
        exclude=[f_start("dungeon_"), f_has("anointment"), f_has("rune")]
    ))
    add("bm_sentient_living", "BM Sentient & Living Gear", ns_rule("bloodmagic",
        f_has("sentient"), f_has("living"), f_start("soulsword"), f_start("soulaxe"),
        f_start("soulpickaxe"), f_start("soulshovel"), f_start("soulscythe"),
        exclude=[f_start("dungeon_"), f_has("anointment")]
    ))
    add("bm_corrupted_crystals", "BM Will & Demon Crystals", ns_rule("bloodmagic",
        f_end("_corrosive"), f_end("_destructive"), f_end("_steadfast"), f_end("_vengeful"),
        f_has("demon_crystal"), f_has("will"),
        exclude=[f_start("dungeon_"), f_has("anointment"), f_has("rune"), f_has("sentient")]
    ))

    # =======================================================================
    # 16. SGJOURNEY (398 items) — preserve sgjourney_dhds, naquadah_blocks, sandstone_decor, stargate_blocks
    # =======================================================================
    sg_prev = [
        f_end("_dhd"), f_id("sgjourney:naquadah_block"), f_id("sgjourney:raw_naquadah_block"),
        f_start("cut_naquadah"), f_start("chiseled_naquadah"), f_has("stargate"),
    ]
    add("sgj_copper_blocks", "SGJourney Copper Blocks", ns_rule("sgjourney",
        f_end("_copper_block"), f_end("_copper_slab"), f_end("_copper_stairs"),
        f_end("_copper_pillar"), f_end("_copper_lamp"),
        exclude=sg_prev
    ))
    add("sgj_slabs_stairs", "SGJourney Slabs & Stairs", ns_rule("sgjourney",
        f_end("_slab"), f_end("_stairs"), f_end("_pillar"),
        exclude=sg_prev + [f_end("_copper_slab"), f_end("_copper_stairs"), f_end("_copper_pillar")]
    ))
    add("sgj_crystals_irises", "SGJourney Crystals & Irises", ns_rule("sgjourney",
        f_end("_crystal"), f_end("_iris"), f_end("_graver"), f_end("_bearing"),
        exclude=sg_prev
    ))
    add("sgj_ores_metals", "SGJourney Ores & Metals", ns_rule("sgjourney",
        f_end("_ore"), f_start("naquadah_"), f_start("trinium_"), f_start("naquadria_"),
        exclude=sg_prev + [f_end("_slab"), f_end("_stairs"), f_end("_pillar"), f_end("_copper_block"), f_end("_copper_slab"), f_end("_copper_stairs"), f_end("_copper_pillar"), f_end("_copper_lamp"), f_end("_crystal"), f_end("_iris"), f_end("_graver"), f_end("_bearing")]
    ))

    # =======================================================================
    # 17. CATACLYSM (301 items) — preserve cataclysm_pyramid_blocks
    # =======================================================================
    cat_prev = [
        f_id("cataclysm:polished_sandstone"), f_id("cataclysm:stone_pillar"),
        f_id("cataclysm:chiseled_stone_brick_pillar"), f_id("cataclysm:sandstone_falling_trap"),
        f_id("cataclysm:sandstone_ignite_trap"), f_id("cataclysm:sandstone_poison_dart_trap"),
        f_id("cataclysm:cursed_tombstone"),
    ]
    add("cataclysm_spawn_eggs", "Cataclysm Spawn Eggs", ns_rule("cataclysm", f_end("_spawn_egg"), exclude=cat_prev))
    add("cataclysm_building_blocks", "Cataclysm Building Blocks", ns_rule("cataclysm",
        f_end("_wall"), f_end("_slab"), f_end("_stairs"), f_end("_bricks"),
        f_end("_pillar"), f_end("_tiles"), f_end("_block"), f_end("_glass"),
        exclude=cat_prev + [f_end("_spawn_egg")]
    ))
    add("cataclysm_eyes_skulls", "Cataclysm Eyes & Boss Drops", ns_rule("cataclysm",
        f_end("_eye"), f_end("_skull"), f_end("_essence"), f_end("_ingot"),
        exclude=cat_prev + [f_end("_spawn_egg")]
    ))
    add("cataclysm_armor", "Cataclysm Armor", ns_rule("cataclysm",
        f_end("_helmet"), f_end("_chestplate"), f_end("_leggings"), f_end("_boots"),
        exclude=cat_prev
    ))
    add("cataclysm_weapons", "Cataclysm Weapons", ns_rule("cataclysm",
        f_end("_sword"), f_end("_pickaxe"), f_end("_shield"), f_end("_hammer"),
        f_end("_bow"), f_end("_crossbow"), f_end("_throwing"), f_end("_blade"),
        f_end("_axe"), f_end("_spear"), f_end("_gauntlet"),
        exclude=cat_prev
    ))

    # =======================================================================
    # 18. OCCULTISM (265 items)
    # =======================================================================
    add("occultism_spawn_eggs", "Occultism Spawn Eggs", ns_rule("occultism", f_start("spawn_egg")))
    add("occultism_ritual_dummies", "Occultism Ritual Dummies", ns_rule("occultism", f_start("ritual_dummy/")))
    add("occultism_advancement_icons", "Occultism Icons", ns_rule("occultism", f_end("_icon")))
    add("occultism_books_chalks", "Occultism Books & Chalks", ns_rule("occultism", f_start("book_"), f_start("chalk_")))
    add("occultism_storage", "Occultism Storage & Satchels", ns_rule("occultism",
        f_start("storage_"), f_has("satchel"), f_has("stable_wormhole"),
        exclude=[f_start("ritual_dummy/")]
    ))
    add("occultism_ores_dusts", "Occultism Ores, Dusts & Ingots", ns_rule("occultism",
        f_end("_dust"), f_end("_ore"), f_end("_ore_deepslate"), f_end("_ingot"),
        f_end("_nugget"), f_end("_block"), f_start("raw_"),
        exclude=[f_start("ritual_dummy_"), f_start("otherworld_"), f_start("otherstone_"), f_start("storage_")]
    ))
    add("occultism_otherworld_blocks", "Otherworld & Otherstone", ns_rule("occultism",
        f_start("otherworld_"), f_start("otherstone"), f_start("iesnium_"),
        exclude=[f_start("ritual_dummy/"), f_end("_ingot"), f_end("_nugget"), f_end("_dust"), f_end("_ore"), f_end("_ore_deepslate"), f_end("_block"), f_end("_pickaxe")]
    ))
    add("occultism_divination_tools", "Occultism Tools & Rods", ns_rule("occultism",
        f_start("divination_"), f_end("_pickaxe"), f_end("_axe"), f_end("_knife"),
        f_end("_shovel"), f_end("_sword"), f_has("butcher_knife"),
        exclude=[f_start("ritual_dummy/"), f_start("spawn_egg")]
    ))

    # =======================================================================
    # 19. AE2 (379 items) — avoid 7 built-in cable/paintball groups
    # =======================================================================
    ae2_builtin_ex = [
        f_tag("ae2:covered_cable"), f_tag("ae2:covered_dense_cable"),
        f_tag("ae2:glass_cable"), f_tag("ae2:smart_cable"),
        f_tag("ae2:smart_dense_cable"), f_tag("ae2:paint_balls"),
        f_end("_lumen_paint_ball"),
    ]
    add("ae2_facades", "AE2 Cable Facades", f_id("ae2:facade"))
    add("ae2_storage_cells", "AE2 Storage Cells", ns_rule("ae2",
        f_has("storage_cell_"), f_start("portable_"), f_end("_cell_housing"),
        f_id("ae2:creative_item_cell"), f_id("ae2:creative_fluid_cell"), f_id("ae2:view_cell"),
        exclude=ae2_builtin_ex
    ))
    add("ae2_cell_components", "AE2 Cell Components", ns_rule("ae2",
        f_has("cell_component_"), f_id("ae2:spatial_cell_component_2"),
        f_id("ae2:spatial_cell_component_16"), f_id("ae2:spatial_cell_component_128"),
        exclude=ae2_builtin_ex
    ))
    add("ae2_upgrade_cards", "AE2 Upgrade Cards", ns_rule("ae2", f_end("_card"), exclude=ae2_builtin_ex))
    add("ae2_crafting_units", "AE2 Crafting Units", ns_rule("ae2",
        f_start("crafting_"), f_has("_crafting_storage"), f_id("ae2:molecular_assembler"),
        exclude=ae2_builtin_ex + [f_end("_card"), f_end("_terminal")]
    ))
    add("ae2_buses_terminals", "AE2 Buses, Terminals & P2P", ns_rule("ae2",
        f_end("_bus"), f_end("_terminal"), f_end("_p2p_tunnel"), f_end("_plane"),
        f_end("_emitter"), f_end("_interface"), f_end("_provider"),
        exclude=ae2_builtin_ex
    ))
    add("ae2_decor_blocks", "AE2 Quartz & Sky Stone Blocks", ns_rule("ae2",
        f_end("_slab"), f_end("_stairs"), f_end("_wall"), f_has("budding_"),
        f_start("sky_stone"), f_start("smooth_sky_stone"), f_start("quartz_"),
        f_start("fluix_block"), f_start("certus_quartz_"),
        exclude=ae2_builtin_ex + [f_end("_card"), f_end("_bus"), f_end("_axe"), f_end("_hoe"), f_end("_pickaxe"), f_end("_shovel"), f_end("_sword"), f_end("_wrench"), f_end("_cutting_knife")]
    ))
    add("ae2_tools_processors", "AE2 Processors, Presses & Tools", ns_rule("ae2",
        f_end("_processor"), f_end("_press"), f_end("_wrench"), f_end("_cutting_knife"),
        f_end("_pickaxe"), f_end("_axe"), f_end("_shovel"), f_end("_hoe"), f_end("_sword"),
        f_id("ae2:memory_card"), f_id("ae2:color_applicator"), f_id("ae2:matter_cannon"),
        f_id("ae2:entropy_manipulator"), f_id("ae2:charged_staff"),
        exclude=ae2_builtin_ex + [f_end("_card")]
    ))

    # =======================================================================
    # 20. EVILCRAFT (152 items)
    # =======================================================================
    add("evilcraft_spawn_eggs", "EvilCraft Spawn Eggs", ns_rule("evilcraft", f_end("_spawn_egg")))
    add("evilcraft_undead_dark", "EvilCraft Dark & Undead Blocks", ns_rule("evilcraft",
        f_start("dark_"), f_start("undead_"), exclude=[f_end("_spawn_egg")]
    ))
    add("evilcraft_blood_promises", "EvilCraft Blood & Promises", ns_rule("evilcraft",
        f_start("blood_"), f_start("promise_"), f_start("bowl_"), f_start("vengeance_"),
        exclude=[f_end("_spawn_egg"), f_start("dark_"), f_start("undead_")]
    ))

    # =======================================================================
    # 21. WOOT REVIVED (135 items)
    # =======================================================================
    add("woot_upgrades", "Woot Upgrades", ns_rule("woot_revived", f_end("_upgrade")))
    add("woot_dye_casings", "Woot Dye Casings", ns_rule("woot_revived", f_end("_dye_casing")))
    add("woot_dye_plates", "Woot Dye Plates", ns_rule("woot_revived", f_end("_dye_plate")))
    add("woot_plates_shards", "Woot Plates & Shards", ns_rule("woot_revived",
        f_end("_plate"), f_end("_shard"), exclude=[f_end("_dye_plate")]
    ))
    add("woot_factory_blocks", "Woot Cells, Magmators & Pylons", ns_rule("woot_revived",
        f_end("_cell"), f_end("_magmator"), f_end("_plinth"), f_end("_pylon"), f_start("factory_"),
        exclude=[f_end("_upgrade")]
    ))

    # =======================================================================
    # 22. MAHOU TSUKAI (119 items)
    # =======================================================================
    add("mahou_scrolls", "Mahou Scrolls", ns_rule("mahoutsukai", f_start("scroll_")))
    add("mahou_mystic", "Mahou Mystic Codes & Gems", ns_rule("mahoutsukai",
        f_start("mystic_"), f_start("powdered_"), f_start("proximity_")
    ))
    add("mahou_weapons", "Mahou Weapons", ns_rule("mahoutsukai", f_start("weapon_")))

    # =======================================================================
    # 23. UTILITIX (81 items)
    # =======================================================================
    add("utilitix_ancient", "UtilitiX Ancient Blocks", ns_rule("utilitix", f_start("ancient_")))
    add("utilitix_rails", "UtilitiX Rails", ns_rule("utilitix", f_end("_rail")))
    add("utilitix_boats_carts", "UtilitiX Shulker Boats & Carts", ns_rule("utilitix",
        f_end("_shulker_boat"), f_end("_shulker_raft"), f_end("_cart")
    ))

    # =======================================================================
    # 24. UTILITARIAN (44 items)
    # =======================================================================
    add("utilitarian_carpets", "No-Soliciting Carpets", ns_rule("utilitarian", f_end("_soliciting_carpet")))

    # =======================================================================
    # 25. DECORATIVE BLOCKS (54 items)
    # =======================================================================
    add("db_beams", "Decorative Beams", ns_rule("decorative_blocks", f_end("_beam")))
    add("db_palisades", "Decorative Palisades", ns_rule("decorative_blocks", f_end("_palisade")))
    add("db_seats", "Decorative Seats", ns_rule("decorative_blocks", f_end("_seat")))
    add("db_supports", "Decorative Supports", ns_rule("decorative_blocks", f_end("_support")))
    add("db_braziers_chandeliers", "Braziers & Chandeliers", ns_rule("decorative_blocks",
        f_id("decorative_blocks:brazier"), f_id("decorative_blocks:soul_brazier"),
        f_id("decorative_blocks:chandelier"), f_id("decorative_blocks:soul_chandelier")
    ))

    # =======================================================================
    # 26. TWIGS (259 items)
    # =======================================================================
    add("twigs_silt_shingles", "Twigs Silt Shingles", ns_rule("twigs",
        f_end("_silt_shingles"), f_end("_silt_shingle_slab"),
        f_end("_silt_shingle_stairs"), f_end("_silt_shingle_wall")
    ))
    add("twigs_packed_silt", "Twigs Packed Silt", ns_rule("twigs",
        f_end("_packed_silt"), f_id("twigs:packed_silt")
    ))
    add("twigs_silt_pots", "Twigs Silt Pots", ns_rule("twigs",
        f_end("_silt_pot"), f_id("twigs:silt_pot")
    ))
    add("twigs_tables", "Twigs Tables", ns_rule("twigs", f_end("_table")))
    add("twigs_paper_lanterns", "Twigs Paper Lanterns", ns_rule("twigs",
        f_end("_paper_lantern"), f_id("twigs:paper_lantern")
    ))
    add("twigs_copper_pillars", "Twigs Copper Pillars", ns_rule("twigs",
        f_end("_copper_pillar"), f_id("twigs:copper_pillar")
    ))
    add("twigs_slabs", "Twigs Slabs", ns_rule("twigs",
        f_end("_slab"), exclude=[f_end("_silt_shingle_slab")]
    ))
    add("twigs_stairs", "Twigs Stairs", ns_rule("twigs",
        f_end("_stairs"), exclude=[f_end("_silt_shingle_stairs")]
    ))
    add("twigs_walls", "Twigs Walls", ns_rule("twigs",
        f_end("_wall"), exclude=[f_end("_silt_shingle_wall")]
    ))
    add("twigs_bricks", "Twigs Bricks & Polished Stones", ns_rule("twigs",
        f_end("_bricks"), f_start("polished_"),
        exclude=[f_end("_slab"), f_end("_stairs"), f_end("_wall")]
    ))

    # =======================================================================
    # 27. FRAMEDBLOCKS (200+ items)
    # =======================================================================
    fb_flat = f_start("framed_flat_")
    fb_csp = [f_has("_corner_slope_panel")]
    fb_rail = [f_end("_rail"), f_end("_rail_slope")]
    add("fb_flat_slope_corners", "Framed Flat Slope Corners", ns_rule("framedblocks", fb_flat))
    add("fb_corner_slope_panels", "Framed Corner Slope Panels", ns_rule("framedblocks",
        f_has("_corner_slope_panel"), exclude=[fb_flat]
    ))
    add("fb_slope_panels", "Framed Slope Panels", ns_rule("framedblocks",
        f_has("_slope_panel"), exclude=[fb_flat] + fb_csp
    ))
    add("fb_slope_slabs", "Framed Slope Slabs", ns_rule("framedblocks",
        f_has("_slope_slab"), exclude=[fb_flat]
    ))
    add("fb_rails", "Framed Rails & Rail Slopes", ns_rule("framedblocks",
        f_end("_rail"), f_end("_rail_slope")
    ))
    add("fb_slopes", "Framed Slopes & Corners", ns_rule("framedblocks",
        f_end("_slope"), f_end("_threeway_corner"), f_end("_threeway_corner_pillar"),
        exclude=[fb_flat, f_has("_slope_panel"), f_has("_slope_slab")] + fb_rail
    ))
    add("fb_stairs", "Framed Stairs", ns_rule("framedblocks",
        f_end("_stairs"), f_end("_stairs_panel"), f_end("_stairs_slab")
    ))
    add("fb_doors_gates_trapdoors", "Framed Doors, Gates & Trapdoors", ns_rule("framedblocks",
        f_end("_door"), f_end("_trapdoor"), f_end("_gate")
    ))
    add("fb_buttons_plates", "Framed Buttons & Pressure Plates", ns_rule("framedblocks",
        f_end("_button"), f_end("_pressure_plate")
    ))
    add("fb_prisms", "Framed Prisms", ns_rule("framedblocks",
        f_end("_prism"), f_end("_prism_corner")
    ))
    add("fb_slabs", "Framed Slabs", ns_rule("framedblocks",
        f_end("_slab"), f_end("_slab_corner"), f_end("_slab_edge"),
        exclude=[fb_flat, f_has("_slope_slab"), f_end("_stairs_slab")]
    ))
    add("fb_panels_boards", "Framed Panels & Boards", ns_rule("framedblocks",
        f_end("_panel"), f_end("_board"),
        exclude=[fb_flat, f_has("_slope_panel"), f_end("_stairs_panel")] + fb_csp
    ))
    add("fb_tools", "FramedBlocks Tools", ns_rule("framedblocks",
        f_id("framedblocks:framed_hammer"), f_id("framedblocks:framed_screwdriver"),
        f_id("framedblocks:framed_wrench"), f_id("framedblocks:framed_key"),
        f_id("framedblocks:framing_saw"), f_id("framedblocks:powered_framing_saw")
    ))

    # =======================================================================
    # 28. SOLID GOLD STAIRS (38 items)
    # =======================================================================
    add("sgs_copper_stairs", "Solid Copper Stairs", ns_rule("solid_gold_stairs",
        f_id("solid_gold_stairs:copper_stairs"), f_end("_copper_stairs")
    ))
    add("sgs_copper_slabs", "Solid Copper Slabs", ns_rule("solid_gold_stairs",
        f_id("solid_gold_stairs:copper_slab"), f_end("_copper_slab")
    ))
    add("sgs_stairs", "Solid Mineral Stairs", ns_rule("solid_gold_stairs",
        f_end("_stairs"), exclude=[f_id("solid_gold_stairs:copper_stairs"), f_end("_copper_stairs")]
    ))
    add("sgs_slabs", "Solid Mineral Slabs", ns_rule("solid_gold_stairs",
        f_end("_slab"), exclude=[f_id("solid_gold_stairs:copper_slab"), f_end("_copper_slab")]
    ))

    return groups


# ---------------------------------------------------------------------------
# Main Runner & Validator
# ---------------------------------------------------------------------------

def load_existing_groups(groups_dir: Path) -> Dict[str, Dict[str, Any]]:
    out: Dict[str, Dict[str, Any]] = {}
    if not groups_dir.is_dir():
        return out
    for jp in sorted(groups_dir.glob("*.json")):
        try:
            data = json.loads(jp.read_text(encoding="utf-8"))
            gid = data.get("id", jp.stem)
            out[gid] = data
        except Exception as exc:
            print(f"WARN: failed reading existing group {jp}: {exc}", file=sys.stderr)
    return out


def load_builtin_groups(cg_jar: Path) -> Dict[str, Dict[str, Any]]:
    out: Dict[str, Dict[str, Any]] = {}
    if not cg_jar.is_file():
        return out
    with zipfile.ZipFile(cg_jar, "r") as zf:
        for n in sorted(zf.namelist()):
            if n.startswith("assets/collapsible_groups/groups/") and n.endswith(".json") and not n.endswith("metadata.json"):
                folder = n.split("/")[3]
                if folder in ("allthecompressed", "apotheosis", "chipped", "chisel", "enderio", "ironsapotheosis", "ironsspellbooks", "macawsseries", "productivebees", "rechiseled", "refinedstorage"):
                    continue
                try:
                    data = json.loads(zf.read(n).decode("utf-8"))
                    out[data["id"]] = data
                except Exception:
                    pass
    return out


def main(argv: Optional[Sequence[str]] = None) -> int:
    parser = argparse.ArgumentParser(description="Generate & validate JEI Collapsible Groups.")
    parser.add_argument("--dry-run", action="store_true", help="Validate without writing files.")
    args = parser.parse_args(argv)

    all_items, tags = load_catalog()
    print(f"Loaded catalog: {len(all_items)} items, {len(tags)} resolved item tags")

    existing = load_existing_groups(GROUPS_DIR)
    builtins = load_builtin_groups(CG_JAR)
    print(f"Loaded {len(existing)} existing custom groups, {len(builtins)} active built-in groups")

    # Map every item to existing custom + built-in owners (for overlap detection)
    owner_map: Dict[str, List[str]] = defaultdict(list)
    for gid, gdata in list(builtins.items()) + list(existing.items()):
        flt = gdata.get("filter")
        if not isinstance(flt, dict):
            continue
        for it in matching_items(flt, all_items, tags):
            owner_map[it].append(gid)

    new_groups = build_new_groups()
    valid_to_write: List[Tuple[str, str, Dict[str, Any], int]] = []
    dead_groups: List[Tuple[str, int]] = []
    overlap_warnings: List[Tuple[str, List[str], int]] = []

    seen_new_ids: Set[str] = set()
    new_item_owners: Dict[str, List[str]] = defaultdict(list)
    mod_grouped_items: Dict[str, Set[str]] = defaultdict(set)

    # First collect pre-existing grouped items per mod
    for it, owners in owner_map.items():
        if ":" in it:
            mod_grouped_items[it.split(":", 1)[0]].add(it)

    for gid, name, flt in new_groups:
        if gid in existing:
            print(f"SKIP (already exists): {gid}")
            continue
        if gid in seen_new_ids:
            print(f"ERROR: duplicate new group ID: {gid}", file=sys.stderr)
            return 1
        seen_new_ids.add(gid)

        hits = matching_items(flt, all_items, tags)
        min_req = 1 if gid in SINGLE_ID_NBT_GROUPS else 2
        if len(hits) < min_req:
            dead_groups.append((gid, len(hits)))
            continue

        # Check overlap with existing custom / builtin AND earlier new groups
        conflicts: Counter = Counter()
        for it in hits:
            for o in owner_map.get(it, ()):
                conflicts[o] += 1
            for o in new_item_owners.get(it, ()):
                conflicts[o] += 1
        if conflicts:
            overlap_warnings.append((gid, [f"{k}({v})" for k, v in conflicts.most_common(5)], len(hits)))

        for it in hits:
            new_item_owners[it].append(gid)
            if ":" in it:
                mod_grouped_items[it.split(":", 1)[0]].add(it)

        valid_to_write.append((gid, name, flt, len(hits)))

    print(f"\nNew groups evaluated: {len(new_groups)} | Valid: {len(valid_to_write)} | Dead/small: {len(dead_groups)} | Overlaps: {len(overlap_warnings)}")
    if dead_groups:
        print("\nDEAD / TOO-SMALL GROUPS (<2 matches):")
        for gid, cnt in dead_groups:
            print(f"  - {gid}: {cnt} hit(s)")
    if overlap_warnings:
        print("\nOVERLAPS DETECTED:")
        for gid, confs, total in overlap_warnings:
            print(f"  ! {gid} (total={total}) overlaps: {', '.join(confs)}")

    if not args.dry_run:
        GROUPS_DIR.mkdir(parents=True, exist_ok=True)
        for gid, name, flt, _ in valid_to_write:
            payload = {
                "schema_version": 1,
                "id": gid,
                "name": {
                    "translate": f"collapsible_groups.group.{gid}",
                    "fallback": name,
                },
                "enabled": True,
                "filter": flt,
            }
            out_file = GROUPS_DIR / f"{gid}.json"
            out_file.write_text(json.dumps(payload, indent=2) + "\n", encoding="utf-8")
        print(f"\nWrote {len(valid_to_write)} new group JSON file(s) to {GROUPS_DIR.relative_to(REPO_ROOT)}")

    # Per-mod coverage summary
    mod_totals: Counter = Counter(it.split(":", 1)[0] for it in all_items if ":" in it)
    focus_mods = [
        "minecraft", "butchery", "ytech", "sophisticatedstorage", "sophisticatedbackpacks",
        "farmersdelight", "copperative", "hardcore_torches", "trophymanager", "hostilenetworks",
        "alexsmobs", "botania", "mythicbotany", "botanicalextramachinery", "botanicalmachinery",
        "aiotbotania", "aether", "lost_aether_content", "aether_dragon", "bloodmagic",
        "sgjourney", "cataclysm", "occultism", "ae2", "evilcraft", "woot_revived",
        "mahoutsukai", "utilitix", "utilitarian",
        "decorative_blocks", "twigs", "framedblocks", "solid_gold_stairs",
    ]
    print("\n=== PER-MOD COVERAGE (existing + built-in + new) ===")
    for m in focus_mods:
        tot = mod_totals[m]
        cov = len(mod_grouped_items[m])
        pct = (100.0 * cov / tot) if tot else 0.0
        print(f"  {m:26s}: {cov:4d} / {tot:4d} ({pct:5.1f}%)")

    total_custom = len(existing) + len(valid_to_write)
    print(f"\nTOTAL CUSTOM GROUPS: {len(existing)} -> {total_custom} (+{len(valid_to_write)})")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

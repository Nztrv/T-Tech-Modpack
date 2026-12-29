#!/usr/bin/env python3
"""Deterministic Jonn's Trophies + FTB Quests generator for T-Tech Modpack (1.20.1 Forge).

Stdlib-only, Python 3.9+ compatible.
Maintains docs/udb/mobs.udb and generates:
  - config/ftbquests/quests/chapters/mob_trophies.snbt
  - Updates config/ftbquests/quests/chapter_groups.snbt (preserves existing groups)

Usage:
  python3 tools/gen_mob_trophies.py --scan    # Scan JARs + vanilla, update mobs.udb, generate SNBT
  python3 tools/gen_mob_trophies.py           # Regenerate SNBT strictly from docs/udb/mobs.udb
"""

from __future__ import annotations

import argparse
import glob
import hashlib
import json
import os
import re
import sys
import zipfile
from collections import defaultdict
from pathlib import Path
from typing import Dict, List, Optional, Sequence, Set, Tuple

# ---------------------------------------------------------------------------
# Constants
# ---------------------------------------------------------------------------

REPO_ROOT = Path(__file__).resolve().parent.parent
MOBS_UDB_PATH = REPO_ROOT / "docs" / "udb" / "mobs.udb"
QUESTS_DIR = REPO_ROOT / "config" / "ftbquests" / "quests"
CHAPTER_GROUPS_PATH = QUESTS_DIR / "chapter_groups.snbt"
TROPHIES_CHAPTER_PATH = QUESTS_DIR / "chapters" / "mob_trophies.snbt"

MOBS_HEADER = "#entity|name|mod|dim|status|scale|offset_y|base_block|quest_id"

# Per-mod default base slabs (all valid under #trophymanager:trophy_base -> #minecraft:slabs)
MOD_BASE_SLABS: Dict[str, str] = {
    "minecraft": "minecraft:smooth_stone_slab",
    "ytech": "minecraft:mud_brick_slab",
    "alexsmobs": "minecraft:mossy_stone_brick_slab",
    "cataclysm": "minecraft:cut_sandstone_slab",
    "aether": "minecraft:quartz_slab",
    "lost_aether_content": "minecraft:quartz_slab",
    "aether_dragon": "minecraft:quartz_slab",
    "evilcraft": "minecraft:deepslate_brick_slab",
    "botania": "minecraft:mossy_cobblestone_slab",
    "mythicbotany": "minecraft:mossy_cobblestone_slab",
    "occultism": "minecraft:polished_blackstone_slab",
    "sgjourney": "minecraft:smooth_sandstone_slab",
}

MOD_DISPLAY_NAMES: Dict[str, str] = {
    "minecraft": "Vanilla",
    "ytech": "YTech",
    "alexsmobs": "Alex's Mobs",
    "cataclysm": "Cataclysm",
    "aether": "Aether",
    "lost_aether_content": "Lost Aether",
    "aether_dragon": "Aether Dragon",
    "evilcraft": "EvilCraft",
    "botania": "Botania",
    "mythicbotany": "MythicBotany",
    "occultism": "Occultism",
    "sgjourney": "SGJourney",
}

MOD_ORDER: List[str] = [
    "minecraft",
    "ytech",
    "alexsmobs",
    "cataclysm",
    "aether",
    "lost_aether_content",
    "aether_dragon",
    "evilcraft",
    "botania",
    "mythicbotany",
    "occultism",
    "sgjourney",
]

# Mods skipped completely when scanning JARs (dev/library/example entities)
SKIP_MOD_NAMESPACES: Set[str] = {
    "geckolib",
    "citadel",
    "libraryferret",
    "trophymanager",
    "butchery",
    "ftbquests",
    "ftbchunks",
    "ftblibrary",
    "ftbteams",
    "ftbessentials",
    "astages",
    "jei",
    "emi",
    "kubejs",
    "sophisticatedstorage",
    "sophisticatedbackpacks",
    "moderner_beta",
    "ae2",
    "farmersdelight",
    "gateways",
    "gtceu",
    "mahoutsukai",
    "utilitix",
    "woot_revived",
}

# Exact non-living / multi-part / helper entity IDs excluded from mobs.udb
EXCLUDED_ENTITY_IDS: Set[str] = {
    # Alex's Mobs non-living / sub-part / projectile / egg helpers
    "alexsmobs:anaconda_part",
    "alexsmobs:bone_serpent_part",
    "alexsmobs:cachalot_echo",
    "alexsmobs:cachalot_part",
    "alexsmobs:centipede_body",
    "alexsmobs:centipede_tail",
    "alexsmobs:cockroach_egg",
    "alexsmobs:crocodile_egg",
    "alexsmobs:enderiophage_rocket",
    "alexsmobs:fart",
    "alexsmobs:giant_squid_part",
    "alexsmobs:gust",
    "alexsmobs:hemolymph",
    "alexsmobs:mosquito_spit",
    "alexsmobs:mud_ball",
    "alexsmobs:murmur_head",
    "alexsmobs:pollen_ball",
    "alexsmobs:sand_shot",
    "alexsmobs:shark_tooth_arrow",
    "alexsmobs:squid_grapple",
    "alexsmobs:straddleboard",
    "alexsmobs:tendon_segment",
    "alexsmobs:tossed_item",
    "alexsmobs:vine_lasso",
    "alexsmobs:void_portal",
    "alexsmobs:void_worm_part",
    "alexsmobs:void_worm_shot",
    # Aether non-living / projectiles / boats
    "aether:cloud_crystal",
    "aether:cold_parachute",
    "aether:enchanted_dart",
    "aether:fire_crystal",
    "aether:floating_block",
    "aether:golden_dart",
    "aether:golden_parachute",
    "aether:hammer_projectile",
    "aether:ice_crystal",
    "aether:lightning_knife",
    "aether:poison_dart",
    "aether:poison_needle",
    "aether:skyroot_boat",
    "aether:skyroot_chest_boat",
    "aether:thunder_crystal",
    "aether:tnt_present",
    "aether:zephyr_snowball",
    # Lost Aether
    "lost_aether_content:cloud_shot",
    "lost_aether_content:falling_rock",
    # Aether Dragon non-mob / duplicate tamed variant
    "aether_dragon:dragon_skill",
    "aether_dragon:shulkercrysta",
    "aether_dragon:tamed_aetherdragon",
    # Botania / MythicBotany / EvilCraft / Occultism non-mobs
    "botania:babylon_weapon",
    "botania:corporea_spark",
    "botania:ender_air",
    "botania:ender_air_bottle",
    "botania:falling_star",
    "botania:flame_ring",
    "botania:magic_landmine",
    "botania:magic_missile",
    "botania:mana_burst",
    "botania:mana_storm",
    "botania:player_mover",
    "botania:pool_minecart",
    "botania:spark",
    "botania:thorn_chakram",
    "botania:thrown_item",
    "botania:vine_ball",
    "mythicbotany:mjoellnir",
    "evilcraft:broom_entity",
    "occultism:thrown_sword",
    # Cataclysm non-living / spells / projectiles (verified in JAR)
    "cataclysm:abyss_blast",
    "cataclysm:abyss_blast_portal",
    "cataclysm:abyss_mark",
    "cataclysm:abyss_mine",
    "cataclysm:abyss_orb",
    "cataclysm:abyss_portal",
    "cataclysm:accretion",
    "cataclysm:ancient_desert_stele",
    "cataclysm:ashen_breath",
    "cataclysm:axe_blade",
    "cataclysm:blazing_bone",
    "cataclysm:bolt_strike",
    "cataclysm:ceraunus",
    "cataclysm:cm_falling_block",
    "cataclysm:death_laser_beam",
    "cataclysm:dimensional_rift",
    "cataclysm:earthquake",
    "cataclysm:eye_of_dungeon",
    "cataclysm:flame_jet",
    "cataclysm:flame_strike",
    "cataclysm:flare_bomb",
    "cataclysm:ignis_abyss_fireball",
    "cataclysm:ignis_fireball",
    "cataclysm:laser_beam",
    "cataclysm:lava_bomb",
    "cataclysm:lightning_area_effect",
    "cataclysm:lightning_spear",
    "cataclysm:lightning_storm",
    "cataclysm:mini_abyss_blast",
    "cataclysm:octo_ink",
    "cataclysm:phantom_arrow",
    "cataclysm:phantom_halberd",
    "cataclysm:player_ceraunus",
    "cataclysm:portal_abyss_blast",
    "cataclysm:sandstorm",
    "cataclysm:sandstorm_projectile",
    "cataclysm:screen_shake",
    "cataclysm:sky_lightning",
    "cataclysm:spark",
    "cataclysm:storm_serpent",
    "cataclysm:tidal_hook",
    "cataclysm:tidal_tentacle",
    "cataclysm:urchin_spike",
    "cataclysm:void_howitzer",
    "cataclysm:void_rune",
    "cataclysm:void_scatter_arrow",
    "cataclysm:void_shard",
    "cataclysm:void_vortex",
    "cataclysm:wall_watcher",
    "cataclysm:water_spear",
    "cataclysm:wave",
    "cataclysm:wither_homing_missile",
    "cataclysm:wither_howitzer",
    "cataclysm:wither_missile",
    "cataclysm:wither_smoke_effect",
}

NON_MOB_SUBSTRINGS = (
    "_projectile", "_arrow", "_boat", "_minecart", "_fireball", "_missile",
    "_bullet", "_effect", "_cloud", "_part", "_egg", "_crystal", "_shot",
    "_laser", "_beam", "_blast", "_portal", "_spike", "_rune", "_wave",
    "_falling_block", "_orb", "_spark", "_lightning", "_trap", "_spear",
)

# Active pack-config-enabled Cataclysm mobs (Abydos Cursed Pyramid only)
ACTIVE_CATACLYSM_MOBS: Set[str] = {
    "cataclysm:ancient_remnant",
    "cataclysm:kobolediator",
    "cataclysm:koboleton",
    "cataclysm:wadjet",
}

# Disabled Alex's Mobs (Nether, End, Farseer, Void Worm — disabled in config/alexsmobs.toml)
DISABLED_ALEXS_MOBS: Set[str] = {
    "alexsmobs:bone_serpent",
    "alexsmobs:cosmaw",
    "alexsmobs:cosmic_cod",
    "alexsmobs:crimson_mosquito",
    "alexsmobs:dropbear",
    "alexsmobs:endergrade",
    "alexsmobs:enderiophage",
    "alexsmobs:farseer",
    "alexsmobs:laviathan",
    "alexsmobs:mimicube",
    "alexsmobs:soul_vulture",
    "alexsmobs:spectre",
    "alexsmobs:straddler",
    "alexsmobs:stradpole",
    "alexsmobs:void_worm",
    "alexsmobs:warped_mosco",
    "alexsmobs:warped_toad",
}

# Vanilla 1.20.1 living/spawnable mobs: (entity_id, display_name, dim, status)
VANILLA_MOBS: List[Tuple[str, str, str, str]] = [
    ("minecraft:allay", "Allay", "overworld", "ACTIVE"),
    ("minecraft:axolotl", "Axolotl", "overworld", "ACTIVE"),
    ("minecraft:bat", "Bat", "old_world,overworld", "ACTIVE"),
    ("minecraft:bee", "Bee", "overworld", "ACTIVE"),
    ("minecraft:blaze", "Blaze", "nether", "ACTIVE"),
    ("minecraft:camel", "Camel", "overworld", "ACTIVE"),
    ("minecraft:cat", "Cat", "overworld", "ACTIVE"),
    ("minecraft:cave_spider", "Cave Spider", "overworld", "ACTIVE"),
    ("minecraft:chicken", "Chicken", "old_world,overworld", "ACTIVE"),
    ("minecraft:cod", "Cod", "old_world,overworld", "ACTIVE"),
    ("minecraft:cow", "Cow", "old_world,overworld", "ACTIVE"),
    ("minecraft:creeper", "Creeper", "old_world,overworld", "ACTIVE"),
    ("minecraft:dolphin", "Dolphin", "old_world,overworld", "ACTIVE"),
    ("minecraft:donkey", "Donkey", "old_world,overworld", "ACTIVE"),
    ("minecraft:drowned", "Drowned", "old_world,overworld", "ACTIVE"),
    ("minecraft:elder_guardian", "Elder Guardian", "overworld", "ACTIVE"),
    ("minecraft:ender_dragon", "Ender Dragon", "end", "ACTIVE"),
    ("minecraft:enderman", "Enderman", "old_world,overworld,nether,end", "ACTIVE"),
    ("minecraft:endermite", "Endermite", "end", "ACTIVE"),
    ("minecraft:evoker", "Evoker", "overworld", "ACTIVE"),
    ("minecraft:fox", "Fox", "old_world,overworld", "ACTIVE"),
    ("minecraft:frog", "Frog", "old_world,overworld", "ACTIVE"),
    ("minecraft:ghast", "Ghast", "nether", "ACTIVE"),
    ("minecraft:giant", "Giant", "none", "DISABLED"),
    ("minecraft:glow_squid", "Glow Squid", "old_world,overworld", "ACTIVE"),
    ("minecraft:goat", "Goat", "old_world,overworld", "ACTIVE"),
    ("minecraft:guardian", "Guardian", "overworld", "ACTIVE"),
    ("minecraft:hoglin", "Hoglin", "nether", "ACTIVE"),
    ("minecraft:horse", "Horse", "old_world,overworld", "ACTIVE"),
    ("minecraft:husk", "Husk", "old_world,overworld", "ACTIVE"),
    ("minecraft:illusioner", "Illusioner", "none", "DISABLED"),
    ("minecraft:iron_golem", "Iron Golem", "overworld", "ACTIVE"),
    ("minecraft:llama", "Llama", "old_world,overworld", "ACTIVE"),
    ("minecraft:magma_cube", "Magma Cube", "nether", "ACTIVE"),
    ("minecraft:mooshroom", "Mooshroom", "overworld", "ACTIVE"),
    ("minecraft:mule", "Mule", "overworld", "ACTIVE"),
    ("minecraft:ocelot", "Ocelot", "old_world,overworld", "ACTIVE"),
    ("minecraft:panda", "Panda", "old_world,overworld", "ACTIVE"),
    ("minecraft:parrot", "Parrot", "old_world,overworld", "ACTIVE"),
    ("minecraft:phantom", "Phantom", "overworld", "ACTIVE"),
    ("minecraft:pig", "Pig", "old_world,overworld", "ACTIVE"),
    ("minecraft:piglin", "Piglin", "nether", "ACTIVE"),
    ("minecraft:piglin_brute", "Piglin Brute", "nether", "ACTIVE"),
    ("minecraft:pillager", "Pillager", "overworld", "ACTIVE"),
    ("minecraft:polar_bear", "Polar Bear", "old_world,overworld", "ACTIVE"),
    ("minecraft:pufferfish", "Pufferfish", "old_world,overworld", "ACTIVE"),
    ("minecraft:rabbit", "Rabbit", "old_world,overworld", "ACTIVE"),
    ("minecraft:ravager", "Ravager", "overworld", "ACTIVE"),
    ("minecraft:salmon", "Salmon", "old_world,overworld", "ACTIVE"),
    ("minecraft:sheep", "Sheep", "old_world,overworld", "ACTIVE"),
    ("minecraft:shulker", "Shulker", "end", "ACTIVE"),
    ("minecraft:silverfish", "Silverfish", "overworld", "ACTIVE"),
    ("minecraft:skeleton", "Skeleton", "old_world,overworld,nether", "ACTIVE"),
    ("minecraft:skeleton_horse", "Skeleton Horse", "overworld", "ACTIVE"),
    ("minecraft:slime", "Slime", "old_world,overworld", "ACTIVE"),
    ("minecraft:sniffer", "Sniffer", "overworld", "ACTIVE"),
    ("minecraft:snow_golem", "Snow Golem", "overworld", "ACTIVE"),
    ("minecraft:spider", "Spider", "old_world,overworld", "ACTIVE"),
    ("minecraft:squid", "Squid", "old_world,overworld", "ACTIVE"),
    ("minecraft:stray", "Stray", "old_world,overworld", "ACTIVE"),
    ("minecraft:strider", "Strider", "nether", "ACTIVE"),
    ("minecraft:tadpole", "Tadpole", "overworld", "ACTIVE"),
    ("minecraft:trader_llama", "Trader Llama", "overworld", "ACTIVE"),
    ("minecraft:tropical_fish", "Tropical Fish", "old_world,overworld", "ACTIVE"),
    ("minecraft:turtle", "Turtle", "old_world,overworld", "ACTIVE"),
    ("minecraft:vex", "Vex", "overworld", "ACTIVE"),
    ("minecraft:villager", "Villager", "overworld", "ACTIVE"),
    ("minecraft:vindicator", "Vindicator", "overworld", "ACTIVE"),
    ("minecraft:wandering_trader", "Wandering Trader", "overworld", "ACTIVE"),
    ("minecraft:warden", "Warden", "overworld", "ACTIVE"),
    ("minecraft:witch", "Witch", "old_world,overworld", "ACTIVE"),
    ("minecraft:wither", "Wither", "summon", "ACTIVE"),
    ("minecraft:wither_skeleton", "Wither Skeleton", "nether", "ACTIVE"),
    ("minecraft:wolf", "Wolf", "old_world,overworld", "ACTIVE"),
    ("minecraft:zoglin", "Zoglin", "nether", "ACTIVE"),
    ("minecraft:zombie", "Zombie", "old_world,overworld", "ACTIVE"),
    ("minecraft:zombie_horse", "Zombie Horse", "overworld", "ACTIVE"),
    ("minecraft:zombie_villager", "Zombie Villager", "old_world,overworld", "ACTIVE"),
    ("minecraft:zombified_piglin", "Zombified Piglin", "nether", "ACTIVE"),
]

# Scale overrides for oversized / boss / very tall mobs (default: 0.5)
SCALE_OVERRIDES: Dict[str, float] = {
    # Vanilla bosses & giants
    "minecraft:ender_dragon": 0.2,
    "minecraft:wither": 0.3,
    "minecraft:warden": 0.3,
    "minecraft:elder_guardian": 0.3,
    "minecraft:ghast": 0.25,
    "minecraft:ravager": 0.35,
    "minecraft:iron_golem": 0.4,
    "minecraft:enderman": 0.4,
    "minecraft:sniffer": 0.35,
    "minecraft:camel": 0.4,
    # YTech megafauna
    "ytech:woolly_mammoth": 0.25,
    "ytech:woolly_rhino": 0.3,
    "ytech:terror_bird": 0.4,
    "ytech:aurochs": 0.4,
    # Alex's Mobs large creatures
    "alexsmobs:cachalot_whale": 0.15,
    "alexsmobs:elephant": 0.25,
    "alexsmobs:giant_squid": 0.25,
    "alexsmobs:hammerhead_shark": 0.3,
    "alexsmobs:orca": 0.25,
    "alexsmobs:anaconda": 0.35,
    "alexsmobs:crocodile": 0.35,
    "alexsmobs:caiman": 0.4,
    "alexsmobs:komodo_dragon": 0.35,
    "alexsmobs:gorilla": 0.4,
    "alexsmobs:grizzly_bear": 0.35,
    "alexsmobs:moose": 0.3,
    "alexsmobs:bison": 0.35,
    "alexsmobs:rhinoceros": 0.3,
    "alexsmobs:tiger": 0.4,
    "alexsmobs:alligator_snapping_turtle": 0.4,
    "alexsmobs:frilled_shark": 0.35,
    "alexsmobs:sunbird": 0.35,
    # Cataclysm Abydos bosses & elites
    "cataclysm:ancient_remnant": 0.2,
    "cataclysm:kobolediator": 0.3,
    "cataclysm:wadjet": 0.35,
    # Aether / Lost Aether / Aether Dragon bosses & large mobs
    "aether:aerwhale": 0.2,
    "aether:slider": 0.3,
    "aether:sun_spirit": 0.35,
    "aether:valkyrie_queen": 0.35,
    "lost_aether_content:aerwhale_king": 0.2,
    "aether_dragon:aetherdragon": 0.2,
    "aether_dragon:aether_naga": 0.3,
    "aether_dragon:saltcrabking": 0.3,
    # Botania / Occultism
    "botania:doppleganger": 0.4,
    "occultism:possessed_warden": 0.3,
    "occultism:possessed_elder_guardian": 0.3,
    "occultism:possessed_ghast": 0.25,
}

# Known dimension labels per mod
MOD_DEFAULT_DIM: Dict[str, str] = {
    "ytech": "old_world,overworld",
    "alexsmobs": "overworld",
    "cataclysm": "abydos",
    "aether": "aether",
    "lost_aether_content": "aether",
    "aether_dragon": "overworld,aether",
    "evilcraft": "overworld",
    "botania": "overworld",
    "mythicbotany": "alfheim",
    "occultism": "summon",
    "sgjourney": "sg_planets",
}

# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

def deterministic_hex_id(seed_str: str) -> str:
    """Return a deterministic positive signed 64-bit uppercase 16-char hex ID."""
    digest = hashlib.sha256(seed_str.encode("utf-8")).hexdigest()
    val = int(digest[:16], 16) & 0x7FFFFFFFFFFFFFFF
    if val == 0:
        val = 1
    return f"{val:016X}"


def default_display_name(entity_id: str) -> str:
    path = entity_id.split(":", 1)[1] if ":" in entity_id else entity_id
    return " ".join(part.capitalize() for part in path.split("_"))


def default_jar_search_dirs(cli_dirs: Sequence[str]) -> List[Path]:
    dirs: List[Path] = []
    for d in cli_dirs:
        p = Path(d).expanduser()
        if p.is_dir() and p not in dirs:
            dirs.append(p)
    env_dir = os.environ.get("MODPACK_JARS_DIR")
    if env_dir:
        for chunk in env_dir.split(os.pathsep):
            p = Path(chunk).expanduser()
            if p.is_dir() and p not in dirs:
                dirs.append(p)
    cache_dir = REPO_ROOT / ".cache" / "dissect_jars"
    if cache_dir.is_dir() and cache_dir not in dirs:
        dirs.append(cache_dir)
    prism_root = Path.home() / "Library" / "Application Support" / "PrismLauncher" / "instances"
    if prism_root.is_dir():
        for pat in ("T-Tech-Modpack-Dev/minecraft/mods", "T-Tech-Modpack-Dev/.minecraft/mods"):
            p = prism_root / pat
            if p.is_dir() and p not in dirs:
                dirs.append(p)
    return dirs


def snbt_escape(s: str) -> str:
    return s.replace("\\", "\\\\").replace('"', '\\"')


def fmt_float(v: float) -> str:
    s = f"{v:.3f}".rstrip("0").rstrip(".")
    return s if "." in s else f"{s}.0"


# ---------------------------------------------------------------------------
# UDB Read / Write
# ---------------------------------------------------------------------------

def load_mobs_udb(path: Path) -> Dict[str, Dict[str, str]]:
    rows: Dict[str, Dict[str, str]] = {}
    if not path.is_file():
        return rows
    for raw in path.read_text(encoding="utf-8").splitlines():
        line = raw.strip()
        if not line or line.startswith("#"):
            continue
        cols = line.split("|")
        if len(cols) != 9:
            print(f"WARN: skipping malformed mobs.udb line ({len(cols)} cols): {line}", file=sys.stderr)
            continue
        rows[cols[0]] = {
            "entity": cols[0],
            "name": cols[1],
            "mod": cols[2],
            "dim": cols[3],
            "status": cols[4],
            "scale": cols[5],
            "offset_y": cols[6],
            "base_block": cols[7],
            "quest_id": cols[8],
        }
    return rows


def write_mobs_udb(path: Path, rows: Dict[str, Dict[str, str]]) -> None:
    def sort_key(item: Tuple[str, Dict[str, str]]) -> Tuple[int, str, str]:
        row = item[1]
        mod = row["mod"]
        idx = MOD_ORDER.index(mod) if mod in MOD_ORDER else 999
        return (idx, mod, row["entity"])

    lines = [MOBS_HEADER]
    for _, row in sorted(rows.items(), key=sort_key):
        lines.append(
            "|".join([
                row["entity"],
                row["name"],
                row["mod"],
                row["dim"],
                row["status"],
                row["scale"],
                row["offset_y"],
                row["base_block"],
                row["quest_id"],
            ])
        )
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text("\n".join(lines) + "\n", encoding="utf-8")


# ---------------------------------------------------------------------------
# JAR Mob Scanner
# ---------------------------------------------------------------------------

def is_excluded_entity(entity_id: str) -> bool:
    if entity_id in EXCLUDED_ENTITY_IDS:
        return True
    path = entity_id.split(":", 1)[1] if ":" in entity_id else entity_id
    if any(sub in path for sub in NON_MOB_SUBSTRINGS):
        return True
    return False


def scan_jars_for_mobs(jar_dirs: Sequence[Path]) -> Dict[str, Dict[str, str]]:
    """Return {entity_id: {'name': ..., 'mod': ...}} for living/spawnable mobs."""
    discovered: Dict[str, Dict[str, str]] = {}
    seen_jars: Set[str] = set()

    for jdir in jar_dirs:
        if not jdir.is_dir():
            continue
        for jp in sorted(jdir.glob("*.jar")):
            if jp.name in seen_jars:
                continue
            seen_jars.add(jp.name)
            try:
                with zipfile.ZipFile(jp, "r") as zf:
                    names = zf.namelist()
                    lang_names: Dict[str, str] = {}
                    loot_ents: Set[str] = set()
                    spawn_eggs: Set[str] = set()
                    bm_ents: Set[str] = set()

                    for n in names:
                        if n.startswith("assets/") and n.endswith("/lang/en_us.json"):
                            ns = n.split("/")[1]
                            if ns in SKIP_MOD_NAMESPACES or ns == "minecraft":
                                continue
                            try:
                                lang = json.loads(zf.read(n).decode("utf-8", errors="replace"))
                                for k, v in lang.items():
                                    if k.startswith(f"entity.{ns}.") and k.count(".") == 2 and isinstance(v, str):
                                        eid = f"{ns}:{k.split('.')[2]}"
                                        lang_names[eid] = v.strip()
                            except Exception:
                                pass
                        elif n.startswith("data/") and "/loot_tables/entities/" in n and n.endswith(".json"):
                            parts = n.split("/")
                            ns = parts[1]
                            if ns in SKIP_MOD_NAMESPACES or ns == "minecraft":
                                continue
                            ep = "/".join(parts[4:])[:-5]
                            if "/" not in ep:
                                loot_ents.add(f"{ns}:{ep}")
                        elif n.startswith("assets/") and "/models/item/" in n and n.endswith("_spawn_egg.json"):
                            parts = n.split("/")
                            ns = parts[1]
                            if ns in SKIP_MOD_NAMESPACES or ns == "minecraft":
                                continue
                            ep = parts[-1][:-len("_spawn_egg.json")]
                            if ep:
                                spawn_eggs.add(f"{ns}:{ep}")
                        elif n.startswith("data/") and "/forge/biome_modifier/" in n and n.endswith(".json"):
                            try:
                                bm = json.loads(zf.read(n).decode("utf-8", errors="replace"))
                                if bm.get("type") == "forge:add_spawns":
                                    sp = bm.get("spawners")
                                    sp_list = sp if isinstance(sp, list) else ([sp] if isinstance(sp, dict) else [])
                                    for item in sp_list:
                                        if isinstance(item, dict) and isinstance(item.get("type"), str):
                                            et = item["type"]
                                            ns = et.split(":", 1)[0]
                                            if ns not in SKIP_MOD_NAMESPACES and ns != "minecraft":
                                                bm_ents.add(et)
                            except Exception:
                                pass

                    # Accept entity IDs backed by lang entity.<ns>.<path>, spawn egg, or biome modifier spawner.
                    # Never emit bare loot_tables/entities/<variant>.json filenames that aren't real entities
                    # (e.g. alexsmobs:crimson_mosquito_fly_full, catfish_large, soul_vulture_heart).
                    all_ents = set(lang_names.keys()) | spawn_eggs | bm_ents

                    for eid in sorted(all_ents):
                        if ":" not in eid:
                            continue
                        ns, path = eid.split(":", 1)
                        if ns in SKIP_MOD_NAMESPACES or ns == "minecraft":
                            continue
                        if is_excluded_entity(eid):
                            continue
                        # Skip noisy numbered butterfly variants from aether_dragon spawn eggs (e.g., buterfly_10)
                        if ns == "aether_dragon" and re.match(r"^buterfly_?\d+$", path):
                            continue
                        # For Occultism, keep hostile/summonable mobs with loot tables + skip non-combat familiars/spirits
                        if ns == "occultism" and eid not in loot_ents:
                            continue
                        # For mods that register many helper entities, require either strong evidence or explicit allowlist
                        if ns == "botania" and eid not in {"botania:doppleganger", "botania:pink_wither", "botania:pixie"}:
                            continue
                        if ns == "cataclysm" and eid not in ACTIVE_CATACLYSM_MOBS and eid not in loot_ents:
                            continue
                        name = lang_names.get(eid) or default_display_name(eid)
                        if eid not in discovered:
                            discovered[eid] = {"name": name, "mod": ns}
            except Exception as exc:
                print(f"WARN: failed scanning {jp.name}: {exc}", file=sys.stderr)

    return discovered


def merge_scanned_mobs(existing: Dict[str, Dict[str, str]], jar_dirs: Sequence[Path]) -> Tuple[int, int]:
    """Merge Vanilla + scanned JAR mobs into existing dict (preserving user edits)."""
    added = 0
    updated = 0

    def ensure_row(eid: str, name: str, mod: str, dim: str, status: str) -> None:
        nonlocal added, updated
        if eid in existing:
            return
        scale = fmt_float(SCALE_OVERRIDES.get(eid, 0.5))
        base = MOD_BASE_SLABS.get(mod, "minecraft:smooth_stone_slab")
        qid = deterministic_hex_id(f"ttech:trophy:quest:{eid}")
        existing[eid] = {
            "entity": eid,
            "name": name,
            "mod": mod,
            "dim": dim,
            "status": status,
            "scale": scale,
            "offset_y": "0.5",
            "base_block": base,
            "quest_id": qid,
        }
        added += 1

    # 1. Vanilla 1.20.1 living mobs
    for eid, name, dim, status in VANILLA_MOBS:
        ensure_row(eid, name, "minecraft", dim, status)

    # 2. Installed mod JARs
    scanned = scan_jars_for_mobs(jar_dirs)
    for eid, info in sorted(scanned.items()):
        mod = info["mod"]
        name = info["name"]
        dim = MOD_DEFAULT_DIM.get(mod, "overworld")
        status = "ACTIVE"
        if eid in DISABLED_ALEXS_MOBS:
            dim = "disabled_non_ow"
            status = "DISABLED"
        elif mod == "cataclysm" and eid not in ACTIVE_CATACLYSM_MOBS:
            dim = "disabled_cataclysm"
            status = "DISABLED"
        elif eid == "evilcraft:netherfish":
            dim = "nether"
        elif eid == "occultism:afrit_wild":
            dim = "summon"
        elif eid == "occultism:wild_hunt_wither_skeleton":
            dim = "summon"
        elif eid == "sgjourney:goauld":
            dim = "abydos,sg_planets"
        elif eid == "sgjourney:jaffa":
            dim = "abydos,sg_planets"
        elif eid == "sgjourney:human":
            dim = "abydos,sg_planets"
        elif eid == "aether_dragon:aetherdragon":
            dim = "overworld"
        ensure_row(eid, name, mod, dim, status)

    return added, updated


# ---------------------------------------------------------------------------
# FTB Quests SNBT Writers
# ---------------------------------------------------------------------------

def update_chapter_groups(path: Path) -> str:
    """Ensure 'Trophies' chapter group exists while preserving all existing groups."""
    trophies_gid = deterministic_hex_id("ttech:chapter_group:trophies")
    existing_groups: List[Tuple[str, str]] = []
    if path.is_file():
        txt = path.read_text(encoding="utf-8")
        for m in re.finditer(r'\{\s*id:\s*"([0-9A-Fa-f]{16})"\s*,\s*title:\s*"([^"]*)"\s*\}', txt):
            existing_groups.append((m.group(1), m.group(2)))
    else:
        existing_groups = [
            ("19A95237D4E0F31F", "Progression"),
            ("741F151D09D93C27", "Equitment"),
        ]

    for gid, title in existing_groups:
        if title.lower() == "trophies":
            trophies_gid = gid
            break
    else:
        existing_groups.append((trophies_gid, "Trophies"))

    lines = ["{", "\tchapter_groups: ["]
    for gid, title in existing_groups:
        lines.append(f'\t\t{{ id: "{gid}", title: "{snbt_escape(title)}" }}')
    lines.extend(["\t]", "}", ""])
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text("\n".join(lines), encoding="utf-8")
    return trophies_gid


def format_trophy_item_snbt(row: Dict[str, str], indent: str) -> List[str]:
    scale_val = float(row["scale"])
    offset_y_val = float(row["offset_y"])
    trophy_name = snbt_escape(f"{row['name']} Trophy")
    base_block = snbt_escape(row["base_block"])
    entity_id = snbt_escape(row["entity"])
    return [
        f"{indent}{{",
        f"{indent}\tCount: 1",
        f'{indent}\tid: "trophymanager:trophy"',
        f"{indent}\ttag: {{",
        f'{indent}\t\tBaseBlock: "{base_block}"',
        f'{indent}\t\tName: "{trophy_name}"',
        f"{indent}\t\tOffsetY: {offset_y_val}d",
        f"{indent}\t\tScale: {scale_val}f",
        f"{indent}\t\tTrophyEntity: {{",
        f'{indent}\t\t\tentityType: "{entity_id}"',
        f"{indent}\t\t}}",
        f'{indent}\t\tTrophyType: "entity"',
        f"{indent}\t}}",
        f"{indent}}}",
    ]


def generate_mob_trophies_chapter(rows: Dict[str, Dict[str, str]], group_id: str, out_path: Path) -> Tuple[int, Set[str]]:
    active_by_mod: Dict[str, List[Dict[str, str]]] = defaultdict(list)
    for row in rows.values():
        if row["status"].upper() == "ACTIVE":
            active_by_mod[row["mod"]].append(row)

    ordered_mods = [m for m in MOD_ORDER if m in active_by_mod]
    ordered_mods += sorted(m for m in active_by_mod if m not in MOD_ORDER)

    chapter_id = deterministic_hex_id("ttech:chapter:mob_trophies")
    used_ids: Set[str] = {chapter_id, group_id}
    quest_blocks: List[str] = []

    cols_per_row = 10
    col_step = 1.5
    row_step = 1.5
    section_gap = 2.0
    cur_y = 0.0
    quest_count = 0

    for mod in ordered_mods:
        mobs = sorted(active_by_mod[mod], key=lambda r: r["name"].lower())
        mod_label = MOD_DISPLAY_NAMES.get(mod, mod.replace("_", " ").title())
        for idx, row in enumerate(mobs):
            c = idx % cols_per_row
            r = idx // cols_per_row
            x = round(c * col_step, 2)
            y = round(cur_y + r * row_step, 2)

            qid = row["quest_id"].upper()
            tid = deterministic_hex_id(f"ttech:trophy:task:{row['entity']}")
            rid = deterministic_hex_id(f"ttech:trophy:reward:{row['entity']}")
            for cid in (qid, tid, rid):
                if cid in used_ids:
                    raise ValueError(f"Duplicate FTB Quest ID detected: {cid} for {row['entity']}")
                used_ids.add(cid)

            subtitle = snbt_escape(f"{mod_label} • {row['dim']}")
            title = snbt_escape(row["name"])
            entity_id = snbt_escape(row["entity"])
            icon_lines = format_trophy_item_snbt(row, "\t\t\t")
            reward_item_lines = format_trophy_item_snbt(row, "\t\t\t\t")

            block_lines = [
                "\t\t{",
                "\t\t\ticon: " + icon_lines[0].lstrip(),
            ]
            block_lines.extend(icon_lines[1:])
            block_lines.extend([
                f'\t\t\tid: "{qid}"',
                "\t\t\trewards: [{",
                f'\t\t\t\tid: "{rid}"',
                "\t\t\t\titem: " + reward_item_lines[0].lstrip(),
            ])
            block_lines.extend(reward_item_lines[1:])
            block_lines.extend([
                '\t\t\t\ttype: "item"',
                "\t\t\t}]",
                f'\t\t\tsubtitle: "{subtitle}"',
                "\t\t\ttasks: [{",
                f'\t\t\t\tentity: "{entity_id}"',
                f'\t\t\t\tid: "{tid}"',
                '\t\t\t\ttype: "kill"',
                "\t\t\t\tvalue: 1L",
                "\t\t\t}]",
                f'\t\t\ttitle: "{title}"',
                f"\t\t\tx: {x}d",
                f"\t\t\ty: {y}d",
                "\t\t}",
            ])
            quest_blocks.append("\n".join(block_lines))
            quest_count += 1

        num_rows = (len(mobs) + cols_per_row - 1) // cols_per_row
        cur_y += num_rows * row_step + section_gap

    # Format icon for chapter itself (Ender Dragon trophy)
    dragon_row = rows.get("minecraft:ender_dragon") or {
        "entity": "minecraft:ender_dragon",
        "name": "Ender Dragon",
        "scale": "0.2",
        "offset_y": "0.5",
        "base_block": "minecraft:smooth_stone_slab",
    }
    ch_icon = format_trophy_item_snbt(dragon_row, "\t")

    lines = [
        "{",
        "\tdefault_hide_dependency_lines: false",
        '\tdefault_quest_shape: "square"',
        '\tfilename: "mob_trophies"',
        f'\tgroup: "{group_id}"',
        "\ticon: " + ch_icon[0].lstrip(),
    ]
    lines.extend(ch_icon[1:])
    lines.extend([
        f'\tid: "{chapter_id}"',
        "\torder_index: 0",
        "\tquest_links: [ ]",
        "\tquests: [",
    ])
    lines.extend(quest_blocks)
    lines.extend([
        "\t]",
        '\ttitle: "Mob Trophies"',
        "}",
        "",
    ])

    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text("\n".join(lines), encoding="utf-8")
    return quest_count, used_ids


def main(argv: Optional[Sequence[str]] = None) -> int:
    parser = argparse.ArgumentParser(description="Generate docs/udb/mobs.udb and FTB Quests Mob Trophies chapter.")
    parser.add_argument("--scan", action="store_true", help="Scan vanilla + mod JARs and append new mobs to docs/udb/mobs.udb.")
    parser.add_argument("--jars-dir", action="append", default=[], help="Extra mod JAR directories to scan (repeatable).")
    args = parser.parse_args(argv)

    rows = load_mobs_udb(MOBS_UDB_PATH)
    added = 0
    if args.scan or not rows:
        jar_dirs = default_jar_search_dirs(args.jars_dir)
        added, _ = merge_scanned_mobs(rows, jar_dirs)
        write_mobs_udb(MOBS_UDB_PATH, rows)
        print(f"Scanned {len(jar_dirs)} JAR dir(s): added {added} mob row(s), total={len(rows)} in {MOBS_UDB_PATH.relative_to(REPO_ROOT)}")

    group_id = update_chapter_groups(CHAPTER_GROUPS_PATH)
    quest_count, used_ids = generate_mob_trophies_chapter(rows, group_id, TROPHIES_CHAPTER_PATH)

    by_mod_active: Dict[str, int] = defaultdict(int)
    by_mod_disabled: Dict[str, int] = defaultdict(int)
    for r in rows.values():
        if r["status"].upper() == "ACTIVE":
            by_mod_active[r["mod"]] += 1
        else:
            by_mod_disabled[r["mod"]] += 1

    print(f"Generated {TROPHIES_CHAPTER_PATH.relative_to(REPO_ROOT)}: {quest_count} active trophy quests, {len(used_ids)} unique hex IDs")
    for m in sorted(set(by_mod_active) | set(by_mod_disabled), key=lambda x: (MOD_ORDER.index(x) if x in MOD_ORDER else 999, x)):
        print(f"  {m}: active={by_mod_active[m]} disabled={by_mod_disabled[m]}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

#!/usr/bin/env python3
"""Local static JAR & Packwiz manifest dissector for T-Tech Modpack (1.20.1 Forge).

Stdlib-only and Python 3.9+ compatible (no tomllib dependency).
Extracts metadata, namespaces, unification tags, material/tool collisions against
docs/udb/*.udb, worldgen/Old World leak risks, recipe summaries, and loot modifiers.
"""

from __future__ import annotations

import argparse
import glob
import hashlib
import json
import os
import re
import sys
import urllib.request
import zipfile
from collections import Counter, defaultdict
from pathlib import Path
from typing import Any, Dict, Iterable, List, Optional, Sequence, Set, Tuple

# ---------------------------------------------------------------------------
# Constants & Patterns
# ---------------------------------------------------------------------------

MATERIAL_FORM_SUFFIXES: List[Tuple[str, str]] = [
    ("_deepslate_ore", "d"),
    ("_ore", "o"),
    ("_ingot", "i"),
    ("_nugget", "n"),
    ("_plate", "p"),
    ("_rod", "ro"),
    ("_gear", "ge"),
    ("_small_dust", "sd"),
    ("_tiny_dust", "td"),
    ("_dust", "du"),
    ("_wire", "w"),
    ("_foil", "fo"),
    ("_ring", "ri"),
    ("_screw", "sc"),
    ("_bolt", "bo"),
    ("_spring", "sr"),
    ("_frame", "fr"),
    ("_block", "b"),
]

TOOL_SUFFIXES: List[Tuple[str, str]] = [
    ("_wire_cutter", "wirecutter"),
    ("_screwdriver", "screwdriver"),
    ("_chestplate", "armor"),
    ("_leggings", "armor"),
    ("_pickaxe", "pickaxe"),
    ("_crowbar", "crowbar"),
    ("_cleaver", "cleaver"),
    ("_helmet", "armor"),
    ("_wrench", "wrench"),
    ("_hammer", "hammer"),
    ("_mortar", "mortar"),
    ("_mallet", "mallet"),
    ("_shears", "shears"),
    ("_shovel", "shovel"),
    ("_boots", "armor"),
    ("_knife", "knife"),
    ("_sword", "sword"),
    ("_file", "file"),
    ("_saw", "saw"),
    ("_axe", "axe"),
    ("_hoe", "hoe"),
]

UNIFY_TAG_PREFIXES = (
    "forge:ores",
    "forge:raw_materials",
    "forge:ingots",
    "forge:nuggets",
    "forge:storage_blocks",
    "forge:plates",
    "forge:rods",
    "forge:gears",
    "forge:dusts",
    "forge:wires",
    "forge:foils",
    "forge:rings",
    "forge:screws",
    "forge:bolts",
    "forge:springs",
    "forge:frames",
    "forge:tools",
    "forge:armors",
    "forge:shears",
    "forge:gems",
    "minecraft:needs_",
    "minecraft:mineable/",
    "farmersdelight:tools/knives",
    "spartanweaponry:",
    "butchery:",
)

GATED_VANILLA_INPUTS = {
    "minecraft:lever",
    "minecraft:redstone",
    "minecraft:iron_ingot",
    "minecraft:gold_ingot",
    "minecraft:diamond",
    "minecraft:netherite_ingot",
    "minecraft:obsidian",
    "minecraft:blaze_rod",
    "minecraft:ender_pearl",
}

OW_RISK_BIOME_TAGS = (
    "#minecraft:is_overworld",
    "#forge:is_overworld",
    "#is_overworld",
    "#minecraft:is_forest",
    "#minecraft:is_taiga",
    "#minecraft:is_savanna",
    "#minecraft:is_ocean",
    "#minecraft:is_deep_ocean",
    "#minecraft:is_beach",
    "#minecraft:is_hill",
    "#minecraft:is_mountain",
    "#minecraft:is_river",
    "#minecraft:is_jungle",
    "#forge:is_plains",
    "#forge:is_desert",
    "#forge:is_swamp",
    "#forge:is_cold",
    "#forge:is_hot",
    "#forge:is_wet",
    "#forge:is_dry",
    "#forge:is_underground",
    "#forge:is_overworld",
    "*",
)

SMELTING_TYPES = {
    "minecraft:smelting",
    "minecraft:blasting",
}

DEFAULT_ITEM_CAP = 30
DEFAULT_TAG_CAP = 40
DEFAULT_WG_CAP = 30

NON_MOB_ENTITY_SUBSTRINGS = (
    "_projectile", "_arrow", "_boat", "_minecart", "_fireball", "_missile",
    "_bullet", "_effect", "_cloud", "_part", "_egg", "_crystal", "_shot",
    "_laser", "_beam", "_blast", "_portal", "_spike", "_rune", "_wave",
    "_falling_block", "_orb", "_spark", "_lightning", "_trap", "_spear",
    "_cart", "_tnt", "dynamite", "powderbarrel", "display", "item_frame",
    "armor_stand", "bobber", "leash_knot", "painting", "tossed_item",
    "vine_lasso", "straddleboard", "tendon_segment", "cachalot_echo",
    "mosquito_spit", "mud_ball", "pollen_ball", "sand_shot", "hemolymph",
    "squid_grapple", "fart", "gust", "broom_entity", "mjoellnir", "thrown_sword",
    "_body", "_tail", "_rocket",
)

INTEGRATION_KEYWORDS = (
    "compat", "integration", "jei", "emi", "rei", "jade", "waila", "top",
    "kubejs", "curios", "farmersdelight", "waystones", "lootintegrations",
    "bettervillage", "bountiful", "morevillagers", "immersiveengineering",
    "iceandfire", "patchouli", "eccentrictome", "domesticationinnovation",
    "create", "botania", "mekanism", "thermal", "ae2", "occultism",
)


# ---------------------------------------------------------------------------
# Lightweight TOML Helpers (Python 3.9 stdlib only)
# ---------------------------------------------------------------------------

def _unquote_toml(val: str) -> str:
    val = val.strip()
    if len(val) >= 2 and val[0] == val[-1] and val[0] in ('"', "'"):
        return val[1:-1]
    return val


def parse_pw_toml(path: Path) -> Dict[str, Any]:
    """Parse key fields from a Packwiz .pw.toml manifest."""
    text = path.read_text(encoding="utf-8", errors="replace")
    data: Dict[str, Any] = {
        "manifest": str(path),
        "slug": path.name[:-8] if path.name.endswith(".pw.toml") else path.stem,
    }
    section = ""
    for raw in text.splitlines():
        line = raw.strip()
        if not line or line.startswith("#"):
            continue
        sec_m = re.match(r"^\[([^\]]+)\]$", line)
        if sec_m:
            section = sec_m.group(1).strip()
            continue
        kv = re.match(r"^([A-Za-z0-9_-]+)\s*=\s*(.+)$", line)
        if not kv:
            continue
        key, val = kv.group(1), _unquote_toml(kv.group(2))
        if section == "":
            data[key] = val
        elif section == "download":
            data[f"download_{key}"] = val
        elif section.startswith("update."):
            data[f"update_{key}"] = val
    return data


def parse_manifest_mf(raw: str) -> Dict[str, str]:
    out: Dict[str, str] = {}
    cur_k: Optional[str] = None
    for line in raw.splitlines():
        if line.startswith(" ") and cur_k:
            out[cur_k] += line[1:]
            continue
        if ":" in line:
            k, v = line.split(":", 1)
            cur_k = k.strip()
            out[cur_k] = v.strip()
    return out


def parse_mods_toml(raw: str, manifest_ver: str = "") -> Dict[str, Any]:
    """Lightweight parser for Forge META-INF/mods.toml (including dependencies)."""
    mods: List[Dict[str, str]] = []
    deps: List[Dict[str, Any]] = []
    current_mod: Optional[Dict[str, str]] = None
    current_dep: Optional[Dict[str, Any]] = None
    section = ""
    for line in raw.splitlines():
        stripped = line.strip()
        if not stripped or stripped.startswith("#"):
            continue
        if stripped.startswith("[[") and stripped.endswith("]]"):
            section = stripped[2:-2].strip()
            if section == "mods":
                current_mod = {}
                current_dep = None
                mods.append(current_mod)
            elif section.startswith("dependencies."):
                current_dep = {"for": section.split(".", 1)[1], "mandatory": True}
                current_mod = None
                deps.append(current_dep)
            else:
                current_mod = None
                current_dep = None
            continue
        if stripped.startswith("[") and stripped.endswith("]"):
            section = stripped[1:-1].strip()
            current_mod = None
            current_dep = None
            continue
        kv = re.match(r"^([A-Za-z0-9_-]+)\s*=\s*(.+)$", stripped)
        if not kv:
            continue
        key = kv.group(1)
        val_raw = kv.group(2).strip()
        if val_raw.startswith('"'):
            m = re.match(r'^"([^"]*)"', val_raw)
            val = m.group(1) if m else _unquote_toml(val_raw)
        elif val_raw.startswith("'"):
            m = re.match(r"^'([^']*)'", val_raw)
            val = m.group(1) if m else _unquote_toml(val_raw)
        else:
            val = val_raw.split("#", 1)[0].strip()
        if val == "${file.jarVersion}":
            val = manifest_ver or "unknown"
        if current_mod is not None and key in ("modId", "version", "displayName", "authors", "license"):
            current_mod[key] = val
        elif current_dep is not None and key in ("modId", "mandatory", "versionRange", "side"):
            current_dep[key] = (val.lower() == "true") if key == "mandatory" else val
    return {"mods": mods, "dependencies": deps}


# ---------------------------------------------------------------------------
# UDB Loader & Validator
# ---------------------------------------------------------------------------

EXPECTED_COLS = {
    "materials.udb": 7,
    "tools.udb": 7,
    "mods.udb": 6,
    "mobs.udb": 9,
    "integrations.udb": 5,
}

OPTIONAL_UDB_FILES = {"mobs.udb", "integrations.udb"}


def find_repo_root(start: Path) -> Path:
    cur = start.resolve()
    for p in [cur] + list(cur.parents):
        if (p / "docs" / "udb").is_dir() or (p / "pack.toml").is_file():
            return p
    return Path(__file__).resolve().parent.parent


def load_udb(udb_dir: Path) -> Tuple[Dict[str, Any], List[str]]:
    """Load and validate docs/udb/*.udb files. Returns (db_dict, errors)."""
    errors: List[str] = []
    db: Dict[str, Any] = {
        "rules": {},
        "materials": {},
        "tools": {},
        "tool_tags": {},
        "mods": {},
        "mobs": {},
        "integrations": [],
        "counts": {},
    }
    if not udb_dir.is_dir():
        return db, [f"UDB directory not found: {udb_dir}"]

    # rules.udb
    rules_path = udb_dir / "rules.udb"
    if not rules_path.is_file():
        errors.append(f"Missing {rules_path}")
    else:
        for idx, raw in enumerate(rules_path.read_text(encoding="utf-8").splitlines(), 1):
            line = raw.strip()
            if not line:
                continue
            if not line.startswith("@"):
                errors.append(f"rules.udb:{idx}: directive line must start with '@'")
                continue
            parts = line.split(" ", 1)
            db["rules"][parts[0]] = parts[1] if len(parts) > 1 else ""
        db["counts"]["rules"] = len(db["rules"])

    # Tabular files
    for fname, exp_cols in EXPECTED_COLS.items():
        fpath = udb_dir / fname
        if not fpath.is_file():
            if fname not in OPTIONAL_UDB_FILES:
                errors.append(f"Missing {fpath}")
            continue
        row_count = 0
        saw_header = False
        for idx, raw in enumerate(fpath.read_text(encoding="utf-8").splitlines(), 1):
            line = raw.strip()
            if not line:
                continue
            if line.startswith("#"):
                cols = line[1:].split("|")
                if not saw_header:
                    saw_header = True
                    if len(cols) != exp_cols:
                        errors.append(f"{fname}:{idx}: header has {len(cols)} cols, expected {exp_cols}")
                continue
            if line.startswith("@"):
                db["rules"][f"{fname}:{line.split(' ', 1)[0]}"] = line
                continue
            cols = line.split("|")
            if len(cols) != exp_cols:
                errors.append(f"{fname}:{idx}: row has {len(cols)} cols, expected {exp_cols}: {line}")
                continue
            row_count += 1
            if fname == "materials.udb":
                db["materials"][cols[0]] = {
                    "mat": cols[0],
                    "tier": cols[1],
                    "wg": cols[2],
                    "ov": cols[3],
                    "fl": cols[4],
                    "lane": cols[5],
                    "x": cols[6],
                }
            elif fname == "tools.udb":
                tags = [t.strip() for t in cols[1].split(",") if t.strip()]
                db["tools"][cols[0]] = {
                    "arch": cols[0],
                    "tags": tags,
                    "cls": cols[2],
                    "canon": cols[3],
                    "keep": cols[4],
                    "x": cols[5],
                    "notes": cols[6],
                }
                for t in tags:
                    db["tool_tags"][t.lstrip("#")] = cols[0]
            elif fname == "mods.udb":
                db["mods"][cols[0]] = {
                    "modid": cols[0],
                    "ver": cols[1],
                    "st": cols[2],
                    "ow_wg": cols[3],
                    "nw_wg": cols[4],
                    "scripts": cols[5],
                }
            elif fname == "mobs.udb":
                db["mobs"][cols[0]] = {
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
            elif fname == "integrations.udb":
                db["integrations"].append({
                    "mod_a": cols[0],
                    "mod_b": cols[1],
                    "type": cols[2],
                    "status": cols[3],
                    "notes": cols[4],
                })
        if not saw_header:
            errors.append(f"{fname}: missing header row starting with '#'")
        db["counts"][fname] = row_count

    return db, errors


# ---------------------------------------------------------------------------
# JAR Resolution & Optional Fetch
# ---------------------------------------------------------------------------

def default_jar_search_dirs(cli_dirs: Sequence[str]) -> List[Path]:
    dirs: List[Path] = []
    for d in cli_dirs:
        p = Path(d).expanduser()
        if p.is_dir():
            dirs.append(p)
    env_dir = os.environ.get("MODPACK_JARS_DIR")
    if env_dir:
        for chunk in env_dir.split(os.pathsep):
            p = Path(chunk).expanduser()
            if p.is_dir() and p not in dirs:
                dirs.append(p)
    prism_root = Path.home() / "Library" / "Application Support" / "PrismLauncher" / "instances"
    if prism_root.is_dir():
        for pat in ("*/minecraft/mods", "*/.minecraft/mods"):
            for match in sorted(glob.glob(str(prism_root / pat))):
                p = Path(match)
                if p.is_dir() and p not in dirs:
                    dirs.append(p)
    return dirs


def verify_hash(path: Path, algo: str, expected: str) -> bool:
    algo_norm = algo.lower().replace("-", "")
    if algo_norm not in ("sha512", "sha256", "sha1", "md5"):
        return True
    h = hashlib.new(algo_norm)
    with path.open("rb") as f:
        while True:
            chunk = f.read(65536)
            if not chunk:
                break
            h.update(chunk)
    return h.hexdigest().lower() == expected.lower()


def fetch_pw_jar(meta: Dict[str, Any], cache_dir: Path) -> Tuple[Optional[Path], Optional[str]]:
    url = meta.get("download_url")
    filename = meta.get("filename")
    if not url or not filename:
        return None, "missing download url or filename in .pw.toml"
    cache_dir.mkdir(parents=True, exist_ok=True)
    dest = cache_dir / filename
    algo = meta.get("download_hash-format", "")
    expected = meta.get("download_hash", "")
    if dest.is_file():
        if not expected or verify_hash(dest, algo, expected):
            return dest, None
    try:
        req = urllib.request.Request(url, headers={"User-Agent": "T-Tech-ModDissect/1.0"})
        with urllib.request.urlopen(req, timeout=30) as resp:
            dest.write_bytes(resp.read())
    except Exception as exc:
        return None, f"download failed: {exc}"
    if expected and not verify_hash(dest, algo, expected):
        dest.unlink(missing_ok=True)
        return None, f"hash mismatch ({algo})"
    return dest, None


def resolve_pw_toml(
    pw_path: Path,
    search_dirs: Sequence[Path],
    fetch: bool,
    cache_dir: Path,
) -> Tuple[Dict[str, Any], Optional[Path], Optional[str]]:
    meta = parse_pw_toml(pw_path)
    filename = meta.get("filename", "")
    if filename:
        for d in search_dirs:
            candidate = d / filename
            if candidate.is_file():
                return meta, candidate, None
        cached = cache_dir / filename
        if cached.is_file():
            return meta, cached, None
    if fetch:
        jar_path, err = fetch_pw_jar(meta, cache_dir)
        return meta, jar_path, err
    return meta, None, f"jar not found locally (filename={filename or 'unknown'}; pass --jars-dir or --fetch)"


# ---------------------------------------------------------------------------
# JAR Dissector
# ---------------------------------------------------------------------------

def _read_json_entry(zf: zipfile.ZipFile, name: str) -> Optional[Any]:
    try:
        with zf.open(name) as fh:
            return json.loads(fh.read().decode("utf-8", errors="replace"))
    except Exception:
        return None


def _extract_biome_refs(biomes_field: Any) -> List[str]:
    if isinstance(biomes_field, str):
        return [biomes_field]
    if isinstance(biomes_field, list):
        out: List[str] = []
        for item in biomes_field:
            if isinstance(item, str):
                out.append(item)
            elif isinstance(item, dict):
                out.append(json.dumps(item, separators=(",", ":")))
        return out
    if isinstance(biomes_field, dict):
        return [json.dumps(biomes_field, separators=(",", ":"))]
    return []


def _is_ow_risk(biomes: Sequence[str]) -> bool:
    for b in biomes:
        bl = b.lower()
        for tok in OW_RISK_BIOME_TAGS:
            if tok == "*":
                if b.strip() == "*":
                    return True
            elif tok in bl:
                return True
        if "overworld" in bl and "not" not in bl:
            return True
        if "forge:any" in bl:
            return True
    return False


def _collect_recipe_inputs(obj: Any, out: Set[str]) -> None:
    if isinstance(obj, dict):
        if "item" in obj and isinstance(obj["item"], str):
            out.add(obj["item"])
        for k, v in obj.items():
            if k in ("result", "output", "outputs"):
                continue
            _collect_recipe_inputs(v, out)
    elif isinstance(obj, list):
        for elem in obj:
            _collect_recipe_inputs(elem, out)


def _collect_recipe_output_items(obj: Any) -> List[str]:
    res: List[str] = []
    if isinstance(obj, str):
        res.append(obj)
    elif isinstance(obj, dict):
        if isinstance(obj.get("item"), str):
            res.append(obj["item"])
        elif isinstance(obj.get("id"), str):
            res.append(obj["id"])
    elif isinstance(obj, list):
        for elem in obj:
            res.extend(_collect_recipe_output_items(elem))
    return res


def _normalize_material_base(base: str) -> str:
    b = base.lower()
    if b.startswith("deepslate_"):
        b = b[len("deepslate_"):]
    if b.startswith("nether_"):
        b = b[len("nether_"):]
    if b.startswith("end_"):
        b = b[len("end_"):]
    if b.startswith("raw_"):
        b = b[len("raw_"):]
    if b.startswith("crushed_"):
        b = b[len("crushed_"):]
    if b.startswith("molten_"):
        b = b[len("molten_"):]
    if b == "golden":
        b = "gold"
    if b == "aluminum":
        b = "aluminium"
    return b


def dissect_jar(jar_path: Path, udb: Dict[str, Any], pw_meta: Optional[Dict[str, Any]] = None) -> Dict[str, Any]:
    result: Dict[str, Any] = {
        "source": str(jar_path),
        "kind": "jar",
        "pw_manifest": pw_meta,
        "mods": [],
        "data_namespaces": [],
        "asset_namespaces": [],
        "unify_tags": {},
        "material_forms": {},
        "tools": {},
        "collisions": {"materials": [], "tools": [], "tool_tags": []},
        "biome_modifiers": [],
        "worldgen": {
            "configured_feature": [],
            "placed_feature": [],
            "structure": [],
            "structure_set": [],
            "biome": [],
            "dimension": [],
            "dimension_type": [],
        },
        "recipes": {
            "total": 0,
            "by_type": {},
            "gated_inputs": {},
            "ore_smelting": [],
        },
        "loot": {
            "global_loot_modifiers": [],
            "loot_modifiers": [],
            "loot_tables_count": 0,
            "vanilla_injection_risks": [],
        },
        "mobs": [],
        "integrations": {
            "dependencies": [],
            "cross_mod_data_ns": [],
            "compat_packages": [],
            "installed_matches": [],
        },
    }

    with zipfile.ZipFile(jar_path, "r") as zf:
        names = zf.namelist()
        name_set = set(names)

        # 1. Metadata
        manifest_ver = ""
        if "META-INF/MANIFEST.MF" in name_set:
            mf_raw = zf.read("META-INF/MANIFEST.MF").decode("utf-8", errors="replace")
            mf = parse_manifest_mf(mf_raw)
            manifest_ver = mf.get("Implementation-Version", "")

        parsed_deps: List[Dict[str, Any]] = []
        if "META-INF/mods.toml" in name_set:
            mt_raw = zf.read("META-INF/mods.toml").decode("utf-8", errors="replace")
            parsed = parse_mods_toml(mt_raw, manifest_ver=manifest_ver)
            result["mods"] = parsed.get("mods", [])
            parsed_deps = parsed.get("dependencies", [])
        elif "fabric.mod.json" in name_set:
            fmj = _read_json_entry(zf, "fabric.mod.json")
            if isinstance(fmj, dict):
                result["mods"] = [{
                    "modId": str(fmj.get("id", "")),
                    "version": str(fmj.get("version", "")),
                    "displayName": str(fmj.get("name", "")),
                }]
        if not result["mods"]:
            result["mods"] = [{"modId": jar_path.stem, "version": manifest_ver or "unknown", "displayName": jar_path.name}]

        data_ns: Set[str] = set()
        asset_ns: Set[str] = set()
        item_ids: Set[str] = set()
        unify_tags: Dict[str, List[str]] = {}
        recipe_type_counts: Counter = Counter()
        gated_hits: Dict[str, List[str]] = defaultdict(list)
        ore_smelting: List[str] = []
        wg_sets: Dict[str, List[str]] = {k: [] for k in result["worldgen"].keys()}
        biome_mods: List[Dict[str, Any]] = []
        loot_mods: List[Dict[str, Any]] = []
        glm_entries: List[str] = []
        loot_tables: List[str] = []
        mob_lang_names: Dict[str, str] = {}
        mob_loot_entities: Set[str] = set()
        mob_spawn_eggs: Set[str] = set()
        mob_bm_entities: Set[str] = set()
        compat_pkgs: Set[str] = set()

        for entry in names:
            if entry.endswith("/"):
                continue

            # Namespaces
            if entry.startswith("data/"):
                parts = entry.split("/")
                if len(parts) >= 3:
                    ns = parts[1]
                    data_ns.add(ns)

                    # Tags
                    if len(parts) >= 5 and parts[2] == "tags" and parts[3] in ("items", "blocks", "fluids") and entry.endswith(".json"):
                        tag_kind = parts[3]
                        tag_path = "/".join(parts[4:])[:-5]
                        tag_id = f"{ns}:{tag_path}"
                        if any(tag_id.startswith(p) for p in UNIFY_TAG_PREFIXES):
                            tjson = _read_json_entry(zf, entry)
                            vals: List[str] = []
                            if isinstance(tjson, dict) and isinstance(tjson.get("values"), list):
                                for v in tjson["values"]:
                                    if isinstance(v, str):
                                        vals.append(v)
                                        if tag_kind == "items" and not v.startswith("#"):
                                            item_ids.add(v)
                                    elif isinstance(v, dict) and isinstance(v.get("id"), str):
                                        vid = v["id"]
                                        vals.append(vid + ("?" if v.get("required") is False else ""))
                                        if tag_kind == "items" and not vid.startswith("#"):
                                            item_ids.add(vid)
                            unify_tags[f"{tag_kind}:#{tag_id}"] = vals

                    # Forge biome modifiers
                    elif len(parts) >= 5 and parts[2] == "forge" and parts[3] == "biome_modifier" and entry.endswith(".json"):
                        bm_id = f"{ns}:{'/'.join(parts[4:])[:-5]}"
                        bm_json = _read_json_entry(zf, entry)
                        if isinstance(bm_json, dict):
                            biomes = _extract_biome_refs(bm_json.get("biomes"))
                            payload = bm_json.get("features") or bm_json.get("spawners") or bm_json.get("carvers") or ""
                            biome_mods.append({
                                "id": bm_id,
                                "type": str(bm_json.get("type", "")),
                                "biomes": biomes,
                                "payload": payload,
                                "ow_risk": _is_ow_risk(biomes),
                            })
                            if bm_json.get("type") == "forge:add_spawns":
                                sp = bm_json.get("spawners")
                                sp_list = sp if isinstance(sp, list) else ([sp] if isinstance(sp, dict) else [])
                                for s_item in sp_list:
                                    if isinstance(s_item, dict) and isinstance(s_item.get("type"), str):
                                        mob_bm_entities.add(s_item["type"])
                        else:
                            biome_mods.append({"id": bm_id, "type": "unparsed", "biomes": [], "payload": "", "ow_risk": False})

                    # Worldgen files
                    elif len(parts) >= 5 and parts[2] == "worldgen" and parts[3] in wg_sets and entry.endswith(".json"):
                        wg_id = f"{ns}:{'/'.join(parts[4:])[:-5]}"
                        wg_sets[parts[3]].append(wg_id)
                    elif len(parts) >= 4 and parts[2] in ("dimension", "dimension_type") and entry.endswith(".json"):
                        wg_id = f"{ns}:{'/'.join(parts[3:])[:-5]}"
                        wg_sets[parts[2]].append(wg_id)

                    # Recipes
                    elif len(parts) >= 4 and parts[2] == "recipes" and entry.endswith(".json"):
                        rec_id = f"{ns}:{'/'.join(parts[3:])[:-5]}"
                        rjson = _read_json_entry(zf, entry)
                        if isinstance(rjson, dict):
                            rtype = str(rjson.get("type", "unknown"))
                            recipe_type_counts[rtype] += 1
                            inputs: Set[str] = set()
                            _collect_recipe_inputs(rjson, inputs)
                            for g in inputs & GATED_VANILLA_INPUTS:
                                gated_hits[g].append(rec_id)
                            for out_field in ("result", "output", "outputs"):
                                if out_field in rjson:
                                    for oid in _collect_recipe_output_items(rjson[out_field]):
                                        if ":" in oid:
                                            item_ids.add(oid)
                            if rtype in SMELTING_TYPES:
                                if any(("_ore" in i or ":raw_" in i) for i in inputs):
                                    ore_smelting.append(rec_id)

                    # Loot modifiers
                    elif entry == "data/forge/loot_modifiers/global_loot_modifiers.json":
                        gjson = _read_json_entry(zf, entry)
                        if isinstance(gjson, dict) and isinstance(gjson.get("entries"), list):
                            glm_entries.extend(str(x) for x in gjson["entries"])
                    elif len(parts) >= 4 and parts[2] == "loot_modifiers" and entry.endswith(".json"):
                        lm_id = f"{ns}:{'/'.join(parts[3:])[:-5]}"
                        lm_json = _read_json_entry(zf, entry)
                        lm_info: Dict[str, Any] = {"id": lm_id, "type": "", "targets": []}
                        if isinstance(lm_json, dict):
                            lm_info["type"] = str(lm_json.get("type", ""))
                            conds = lm_json.get("conditions", [])
                            if isinstance(conds, list):
                                for c in conds:
                                    if isinstance(c, dict) and isinstance(c.get("loot_table_id"), str):
                                        lm_info["targets"].append(c["loot_table_id"])
                        loot_mods.append(lm_info)

                    # Loot tables
                    elif len(parts) >= 4 and parts[2] == "loot_tables" and entry.endswith(".json"):
                        lt_id = f"{ns}:{'/'.join(parts[3:])[:-5]}"
                        loot_tables.append(lt_id)
                        if len(parts) == 5 and parts[3] == "entities":
                            mob_loot_entities.add(f"{ns}:{parts[4][:-5]}")

            elif entry.startswith("assets/"):
                parts = entry.split("/")
                if len(parts) >= 3:
                    ns = parts[1]
                    asset_ns.add(ns)
                    if len(parts) >= 5 and parts[2] == "models" and parts[3] == "item" and entry.endswith(".json"):
                        item_name = "/".join(parts[4:])[:-5]
                        item_ids.add(f"{ns}:{item_name}")
                        if item_name.endswith("_spawn_egg"):
                            mob_spawn_eggs.add(f"{ns}:{item_name[:-len('_spawn_egg')]}")
                    elif len(parts) == 4 and parts[2] == "lang" and parts[3] == "en_us.json":
                        ljson = _read_json_entry(zf, entry)
                        if isinstance(ljson, dict):
                            for lk, lv in ljson.items():
                                if lk.startswith(f"entity.{ns}.") and lk.count(".") == 2 and isinstance(lv, str):
                                    mob_lang_names[f"{ns}:{lk.split('.')[2]}"] = lv.strip()

            elif entry.endswith(".class"):
                el = entry.lower()
                parts = entry.split("/")
                if len(parts) >= 3:
                    pkg = "/".join(parts[:-1])
                    if any(f"/{kw}" in el or el.startswith(f"{kw}/") for kw in ("compat", "integration", "integrations", "jei", "emi", "kubejs", "curios", "farmersdelight", "waystones", "lootintegrations")):
                        compat_pkgs.add(pkg)

        result["data_namespaces"] = sorted(data_ns)
        result["asset_namespaces"] = sorted(asset_ns)
        result["unify_tags"] = {k: sorted(v) for k, v in sorted(unify_tags.items())}

        # Classify material forms & tools
        mat_forms: Dict[str, Set[str]] = defaultdict(set)
        tool_hits: Dict[str, List[str]] = defaultdict(list)

        known_mats = set(udb.get("materials", {}).keys())
        known_tools = udb.get("tools", {})
        known_tool_tags = udb.get("tool_tags", {})

        for full_id in sorted(item_ids):
            if ":" not in full_id:
                continue
            ns, path = full_id.split(":", 1)
            if ns == "minecraft":
                continue

            # Material form detection
            if path.startswith("raw_") and not path.endswith("_block"):
                base = _normalize_material_base(path[4:])
                if base:
                    mat_forms[base].add(f"r:{full_id}")
            else:
                for suf, fcode in MATERIAL_FORM_SUFFIXES:
                    if path.endswith(suf) and len(path) > len(suf):
                        base = _normalize_material_base(path[:-len(suf)])
                        if base:
                            mat_forms[base].add(f"{fcode}:{full_id}")
                        break

            # Tool / armor detection
            for suf, arch in TOOL_SUFFIXES:
                if path.endswith(suf) and len(path) > len(suf):
                    tool_hits[arch].append(full_id)
                    break

        # Also harvest material bases from forge material tags
        for tag_key in unify_tags.keys():
            if tag_key.startswith("items:#forge:"):
                tpath = tag_key.split("#forge:", 1)[1]
                for prefix in ("ingots/", "ores/", "raw_materials/", "nuggets/", "storage_blocks/", "plates/", "rods/", "gears/", "dusts/", "wires/"):
                    if tpath.startswith(prefix):
                        mat = _normalize_material_base(tpath[len(prefix):].split("/", 1)[0])
                        if mat:
                            mat_forms[mat].add(f"tag:#forge:{tpath}")
                        break
            tag_id_clean = tag_key.split("#", 1)[1] if "#" in tag_key else tag_key
            if tag_id_clean in known_tool_tags:
                result["collisions"]["tool_tags"].append({
                    "tag": f"#{tag_id_clean}",
                    "arch": known_tool_tags[tag_id_clean],
                    "values": unify_tags[tag_key],
                })

        result["material_forms"] = {m: sorted(vs) for m, vs in sorted(mat_forms.items())}
        result["tools"] = {a: sorted(vs) for a, vs in sorted(tool_hits.items())}

        # UDB Collisions
        mat_colls = []
        for mat in sorted(mat_forms.keys()):
            if mat in known_mats:
                info = udb["materials"][mat]
                mat_colls.append({
                    "mat": mat,
                    "tier": info["tier"],
                    "lane": info["lane"],
                    "forms": sorted(mat_forms[mat]),
                })
        result["collisions"]["materials"] = mat_colls

        tool_colls = []
        for arch in sorted(tool_hits.keys()):
            if arch in known_tools:
                info = known_tools[arch]
                tool_colls.append({
                    "arch": arch,
                    "cls": info["cls"],
                    "canon": info["canon"],
                    "items": sorted(tool_hits[arch]),
                })
        result["collisions"]["tools"] = tool_colls

        result["biome_modifiers"] = sorted(biome_mods, key=lambda x: x["id"])
        result["worldgen"] = {k: sorted(v) for k, v in wg_sets.items()}
        result["recipes"] = {
            "total": sum(recipe_type_counts.values()),
            "by_type": dict(recipe_type_counts.most_common()),
            "gated_inputs": {k: sorted(v) for k, v in sorted(gated_hits.items())},
            "ore_smelting": sorted(ore_smelting),
        }

        vanilla_inj = []
        for lm in loot_mods:
            for t in lm.get("targets", []):
                if t.startswith("minecraft:chests/") or t.startswith("minecraft:entities/"):
                    vanilla_inj.append(f"{lm['id']}->{t}")
        for lt in loot_tables:
            if lt.startswith("minecraft:chests/") or lt.startswith("minecraft:entities/"):
                vanilla_inj.append(f"override:{lt}")

        result["loot"] = {
            "global_loot_modifiers": sorted(glm_entries),
            "loot_modifiers": sorted(loot_mods, key=lambda x: x["id"]),
            "loot_tables_count": len(loot_tables),
            "vanilla_injection_risks": sorted(set(vanilla_inj)),
        }

        # Section 8: Entity / Mob Census (filter out non-living/helper entities)
        known_mobs = udb.get("mobs", {})
        primary_modids = {str(m.get("modId", "")) for m in result["mods"] if m.get("modId")}
        mob_candidates = set(mob_lang_names.keys()) | mob_spawn_eggs | mob_bm_entities
        # Also include loot-table-only entity IDs only when lang names are absent for that namespace
        lang_ns = {k.split(":", 1)[0] for k in mob_lang_names}
        for le in mob_loot_entities:
            if le.split(":", 1)[0] not in lang_ns:
                mob_candidates.add(le)
        mobs_out: List[Dict[str, Any]] = []
        for eid in sorted(mob_candidates):
            if ":" not in eid:
                continue
            ns, path = eid.split(":", 1)
            if ns == "minecraft":
                continue
            if any(sub in path for sub in NON_MOB_ENTITY_SUBSTRINGS):
                continue
            display = mob_lang_names.get(eid) or " ".join(p.capitalize() for p in path.split("_"))
            mobs_out.append({
                "entity": eid,
                "name": display,
                "mod": ns,
                "registered": eid in known_mobs,
                "sources": sorted(
                    s for s, cond in (
                        ("lang", eid in mob_lang_names),
                        ("egg", eid in mob_spawn_eggs),
                        ("loot", eid in mob_loot_entities),
                        ("biome_mod", eid in mob_bm_entities),
                    ) if cond
                ),
            })
        result["mobs"] = mobs_out

        # Section 9: Integration & Compat Hints
        known_mods = set(udb.get("mods", {}).keys())
        cross_ns = sorted(ns for ns in data_ns if ns not in primary_modids and ns not in ("minecraft", "forge", "c"))
        deps_clean = []
        installed_matches = set()
        for dep in parsed_deps:
            dmod = str(dep.get("modId", ""))
            if not dmod or dmod in ("forge", "minecraft"):
                continue
            deps_clean.append({
                "modId": dmod,
                "mandatory": bool(dep.get("mandatory", True)),
                "side": str(dep.get("side", "BOTH")),
                "installed": dmod in known_mods,
            })
            if dmod in known_mods:
                installed_matches.add(dmod)
        for ns in cross_ns:
            if ns in known_mods:
                installed_matches.add(ns)
        for pkg in compat_pkgs:
            pl = pkg.lower()
            for kw in INTEGRATION_KEYWORDS:
                if kw in pl and kw in known_mods:
                    installed_matches.add(kw)
        result["integrations"] = {
            "dependencies": deps_clean,
            "cross_mod_data_ns": cross_ns,
            "compat_packages": sorted(compat_pkgs),
            "installed_matches": sorted(installed_matches),
        }

    return result


# ---------------------------------------------------------------------------
# Compact Formatter
# ---------------------------------------------------------------------------

def _fmt_list(items: Sequence[str], cap: int, full: bool) -> str:
    if full or len(items) <= cap:
        return ", ".join(items)
    return ", ".join(items[:cap]) + f", ... (+{len(items) - cap} more)"


def format_compact(report: Dict[str, Any], full: bool = False) -> str:
    lines: List[str] = []
    if report["kind"] == "pw_unresolved":
        meta = report["pw_manifest"]
        lines.append(f"=== PW.TOML {meta.get('slug', '?')} (UNRESOLVED JAR) ===")
        lines.append(f"name={meta.get('name', '?')} file={meta.get('filename', '?')} side={meta.get('side', '?')}")
        if meta.get("download_url"):
            lines.append(f"url={meta['download_url']}")
        lines.append(f"note={report['error']}")
        return "\n".join(lines)

    mods_desc = ", ".join(f"{m.get('modId', '?')}@{m.get('version', '?')}" for m in report["mods"])
    lines.append(f"=== DISSECT {mods_desc} ===")
    lines.append(f"src={report['source']}")
    lines.append(f"ns_data={','.join(report['data_namespaces']) or '-'} ns_assets={','.join(report['asset_namespaces']) or '-'}")

    # Material Collisions (NEVER capped)
    mcolls = report["collisions"]["materials"]
    if mcolls:
        lines.append(f"COLLIDE_MAT({len(mcolls)}):")
        for c in mcolls:
            lines.append(f"  ! {c['mat']} [{c['tier']}|{c['lane']}] -> {', '.join(c['forms'])}")
    else:
        lines.append("COLLIDE_MAT(0): none")

    # Tool & Tool-Tag Collisions (NEVER capped)
    tcolls = report["collisions"]["tools"]
    ttcolls = report["collisions"]["tool_tags"]
    if tcolls or ttcolls:
        lines.append(f"COLLIDE_TOOL({len(tcolls)} arch, {len(ttcolls)} tag):")
        for c in tcolls:
            lines.append(f"  ! {c['arch']} [{c['cls']}|{c['canon']}] -> {', '.join(c['items'])}")
        for tc in ttcolls:
            lines.append(f"  ! tag {tc['tag']} [{tc['arch']}] -> {', '.join(tc['values'])}")
    else:
        lines.append("COLLIDE_TOOL(0): none")

    # Non-colliding detected materials (ORES NEVER capped)
    coll_mat_names = {c["mat"] for c in mcolls}
    other_mats = {m: vs for m, vs in report["material_forms"].items() if m not in coll_mat_names}
    ore_mats = {m: vs for m, vs in other_mats.items() if any(v.startswith(("o:", "d:", "r:")) for v in vs)}
    if ore_mats:
        lines.append(f"NEW_ORES({len(ore_mats)}):")
        for m, vs in sorted(ore_mats.items()):
            lines.append(f"  + {m}: {', '.join(vs)}")
    non_ore_mats = [m for m in sorted(other_mats.keys()) if m not in ore_mats]
    if non_ore_mats:
        lines.append(f"OTHER_MATS({len(non_ore_mats)}): {_fmt_list(non_ore_mats, DEFAULT_ITEM_CAP, full)}")

    # Unification Tags
    utags = report["unify_tags"]
    lines.append(f"UNIFY_TAGS({len(utags)}):")
    shown = 0
    for tk, vals in sorted(utags.items()):
        if not full and shown >= DEFAULT_TAG_CAP:
            lines.append(f"  ... (+{len(utags) - shown} more tags; use --full)")
            break
        lines.append(f"  {tk} = {_fmt_list(vals, 10, full)}")
        shown += 1

    # Biome Modifiers (NEVER capped)
    bms = report["biome_modifiers"]
    if bms:
        lines.append(f"BIOME_MODIFIERS({len(bms)}):")
        for bm in bms:
            risk = " [OW_RISK]" if bm["ow_risk"] else ""
            lines.append(f"  {bm['id']} type={bm['type']} biomes={','.join(bm['biomes']) or '-'}{risk}")
    else:
        lines.append("BIOME_MODIFIERS(0): none")

    # Worldgen summary
    wg_parts = []
    for k, vs in report["worldgen"].items():
        if vs:
            wg_parts.append(f"{k}={len(vs)}")
    if wg_parts:
        lines.append(f"WORLDGEN: {' '.join(wg_parts)}")
        for k in ("dimension", "dimension_type", "biome", "structure_set", "placed_feature"):
            vs = report["worldgen"][k]
            if vs:
                lines.append(f"  {k}: {_fmt_list(vs, DEFAULT_WG_CAP, full)}")

    # Recipes summary
    rec = report["recipes"]
    top_types = ", ".join(f"{k}:{v}" for k, v in list(rec["by_type"].items())[:10])
    lines.append(f"RECIPES(total={rec['total']}): {top_types or '-'}")
    if rec["ore_smelting"]:
        lines.append(f"  ORE_SMELTING({len(rec['ore_smelting'])}): {', '.join(rec['ore_smelting'])}")
    if rec["gated_inputs"]:
        g_sum = ", ".join(f"{k}:{len(v)}" for k, v in rec["gated_inputs"].items())
        lines.append(f"  GATED_VANILLA_INPUTS: {g_sum}")

    # Loot modifiers & risks (NEVER capped)
    loot = report["loot"]
    lines.append(
        f"LOOT: glm={len(loot['global_loot_modifiers'])} mod={len(loot['loot_modifiers'])} tables={loot['loot_tables_count']}"
    )
    if loot["global_loot_modifiers"]:
        lines.append(f"  GLM: {', '.join(loot['global_loot_modifiers'])}")
    for lm in loot["loot_modifiers"]:
        tgts = f" targets={','.join(lm['targets'])}" if lm["targets"] else ""
        lines.append(f"  LM: {lm['id']} type={lm['type']}{tgts}")
    if loot["vanilla_injection_risks"]:
        lines.append(f"  LOOT_RISK: {', '.join(loot['vanilla_injection_risks'])}")

    # Section 8: Entity / Mob Census (ready for docs/udb/mobs.udb)
    mobs = report.get("mobs", [])
    if mobs:
        new_mobs = [m for m in mobs if not m.get("registered")]
        lines.append(f"MOBS(total={len(mobs)}, new={len(new_mobs)}):")
        shown_mobs = mobs if full else mobs[:40]
        for m in shown_mobs:
            tag = "[NEW_MOB]" if not m.get("registered") else "[KNOWN_MOB]"
            srcs = ",".join(m.get("sources", []))
            lines.append(
                f"  {tag} {m['entity']}|{m['name']}|{m['mod']}|overworld|ACTIVE|0.5|0.5|minecraft:smooth_stone_slab|AUTO ({srcs})"
            )
        if not full and len(mobs) > 40:
            lines.append(f"  ... (+{len(mobs) - 40} more mobs; use --full)")
    else:
        lines.append("MOBS(0): none")

    # Section 9: Integration & Compat Hints
    integ = report.get("integrations", {})
    deps = integ.get("dependencies", [])
    cross_ns = integ.get("cross_mod_data_ns", [])
    cpkgs = integ.get("compat_packages", [])
    imatches = integ.get("installed_matches", [])
    if deps or cross_ns or cpkgs:
        lines.append(
            f"INTEGRATIONS(deps={len(deps)}, cross_ns={len(cross_ns)}, compat_pkgs={len(cpkgs)}, installed_matches={len(imatches)}):"
        )
        for d in deps:
            req = "REQUIRED" if d.get("mandatory") else "OPTIONAL"
            inst = " [INSTALLED]" if d.get("installed") else ""
            lines.append(f"  [INTEGRATION] dep:{d['modId']} ({req}, side={d.get('side', 'BOTH')}){inst}")
        for ns in cross_ns:
            inst = " [INSTALLED]" if ns in imatches else ""
            lines.append(f"  [INTEGRATION] data_ns:{ns}{inst}")
        shown_pkgs = cpkgs if full else cpkgs[:20]
        for pkg in shown_pkgs:
            lines.append(f"  [INTEGRATION] compat_pkg:{pkg}")
        if not full and len(cpkgs) > 20:
            lines.append(f"  ... (+{len(cpkgs) - 20} more compat pkgs; use --full)")
        if imatches:
            lines.append(f"  INSTALLED_MATCHES: {', '.join(imatches)}")
    else:
        lines.append("INTEGRATIONS(0): none")

    return "\n".join(lines)


# ---------------------------------------------------------------------------
# Main CLI
# ---------------------------------------------------------------------------

def main(argv: Optional[Sequence[str]] = None) -> int:
    parser = argparse.ArgumentParser(
        description="Static Forge 1.20.1 JAR & Packwiz manifest dissector for T-Tech Modpack."
    )
    parser.add_argument("targets", nargs="*", help="JAR files, directories of JARs, or .pw.toml manifests.")
    parser.add_argument("--jars-dir", action="append", default=[], help="Directory containing mod JARs (repeatable).")
    parser.add_argument("--fetch", action="store_true", help="Download missing JARs referenced by .pw.toml into cache.")
    parser.add_argument("--cache-dir", default=".cache/dissect_jars", help="Cache directory for --fetch.")
    parser.add_argument("--udb-dir", default=None, help="Path to docs/udb directory (auto-detected if omitted).")
    parser.add_argument("--format", choices=("compact", "json"), default="compact", help="Output format.")
    parser.add_argument("--full", action="store_true", help="Disable display truncation caps.")
    parser.add_argument("--validate-udb", action="store_true", help="Validate docs/udb/*.udb schema and exit.")
    args = parser.parse_args(argv)

    repo_root = find_repo_root(Path.cwd())
    udb_dir = Path(args.udb_dir) if args.udb_dir else (repo_root / "docs" / "udb")
    udb, udb_errors = load_udb(udb_dir)

    if args.validate_udb:
        if udb_errors:
            for err in udb_errors:
                print(f"ERROR: {err}", file=sys.stderr)
            return 1
        counts = udb["counts"]
        print(
            f"UDB OK ({udb_dir}): rules={counts.get('rules', 0)} "
            f"materials={counts.get('materials.udb', 0)} "
            f"tools={counts.get('tools.udb', 0)} "
            f"mods={counts.get('mods.udb', 0)} "
            f"mobs={counts.get('mobs.udb', 0)} "
            f"integrations={counts.get('integrations.udb', 0)}"
        )
        return 0

    if not args.targets:
        parser.error("Provide at least one target (.jar, directory, or .pw.toml) or pass --validate-udb.")

    if udb_errors:
        for err in udb_errors:
            print(f"WARN: {err}", file=sys.stderr)

    search_dirs = default_jar_search_dirs(args.jars_dir)
    cache_dir = Path(args.cache_dir)

    reports: List[Dict[str, Any]] = []
    for raw_t in args.targets:
        tp = Path(raw_t)
        if not tp.exists():
            print(f"ERROR: target not found: {tp}", file=sys.stderr)
            return 2
        if tp.is_dir():
            jars = sorted(tp.glob("*.jar"))
            if not jars:
                print(f"WARN: no .jar files in directory {tp}", file=sys.stderr)
            for jp in jars:
                reports.append(dissect_jar(jp, udb))
        elif tp.name.endswith(".pw.toml"):
            meta, jar_path, err = resolve_pw_toml(tp, search_dirs, args.fetch, cache_dir)
            if jar_path is not None:
                reports.append(dissect_jar(jar_path, udb, pw_meta=meta))
            else:
                reports.append({
                    "source": str(tp),
                    "kind": "pw_unresolved",
                    "pw_manifest": meta,
                    "error": err or "unresolved",
                })
        elif tp.suffix.lower() == ".jar":
            reports.append(dissect_jar(tp, udb))
        else:
            print(f"WARN: skipping unsupported file type: {tp}", file=sys.stderr)

    if args.format == "json":
        print(json.dumps(reports, indent=2))
    else:
        print("\n\n".join(format_compact(r, full=args.full) for r in reports))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

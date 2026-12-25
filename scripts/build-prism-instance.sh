#!/usr/bin/env bash
set -euo pipefail

PACK_URL="https://nztrv.github.io/T-Tech-Modpack/pack.toml"
OUTPUT="dist/T-Tech-Modpack-Prism.zip"
BOOTSTRAP_URL="https://github.com/packwiz/packwiz-installer-bootstrap/releases/download/v0.0.3/packwiz-installer-bootstrap.jar"

while [ "$#" -gt 0 ]; do
  case "$1" in
    --pack-url)
      PACK_URL="$2"
      shift 2
      ;;
    --pack-url=*)
      PACK_URL="${1#*=}"
      shift
      ;;
    --output)
      OUTPUT="$2"
      shift 2
      ;;
    --output=*)
      OUTPUT="${1#*=}"
      shift
      ;;
    -h|--help)
      echo "Usage: $0 [--pack-url URL] [--output PATH]"
      exit 0
      ;;
    *)
      echo "Unknown argument: $1" >&2
      exit 1
      ;;
  esac
done

tmp_dir=""
cleanup() {
  if [ -n "$tmp_dir" ] && [ -d "$tmp_dir" ]; then
    rm -rf "$tmp_dir"
  fi
}
trap cleanup EXIT

if [ -n "${PACKWIZ_BOOTSTRAP_JAR:-}" ] && [ -s "${PACKWIZ_BOOTSTRAP_JAR}" ]; then
  bootstrap_jar="${PACKWIZ_BOOTSTRAP_JAR}"
else
  tmp_dir="$(mktemp -d)"
  bootstrap_jar="$tmp_dir/packwiz-installer-bootstrap.jar"
  curl -fsSL -o "$bootstrap_jar" "$BOOTSTRAP_URL"
fi

python3 - "$PACK_URL" "$OUTPUT" "$bootstrap_jar" <<'PY'
import json
import os
import sys
import tempfile
import tomllib
import zipfile
from pathlib import Path

pack_url, output_str, bootstrap_path = sys.argv[1], sys.argv[2], Path(sys.argv[3])
pack_path = Path("pack.toml")
with pack_path.open("rb") as f:
    pack = tomllib.load(f)

pack_name = str(pack["name"])
versions = pack["versions"]
mc_version = str(versions["minecraft"])
forge_version = str(versions["forge"])

escaped_url = pack_url.replace("\\", "\\\\").replace('"', '\\"')
instance_cfg = "\n".join(
    [
        "[General]",
        "ConfigVersion=1.3",
        "InstanceType=OneSix",
        "OverrideCommands=true",
        f'PreLaunchCommand="\\"$INST_JAVA\\" -jar packwiz-installer-bootstrap.jar {escaped_url}"',
        "iconKey=default",
        f"name={pack_name}",
        "",
    ]
)

mmc_pack = {
    "components": [
        {
            "cachedName": "LWJGL 3",
            "cachedVersion": "3.3.1",
            "cachedVolatile": True,
            "dependencyOnly": True,
            "uid": "org.lwjgl3",
            "version": "3.3.1",
        },
        {
            "cachedName": "Minecraft",
            "cachedRequires": [
                {
                    "suggests": "3.3.1",
                    "uid": "org.lwjgl3",
                }
            ],
            "cachedVersion": mc_version,
            "important": True,
            "uid": "net.minecraft",
            "version": mc_version,
        },
        {
            "cachedName": "Forge",
            "cachedRequires": [
                {
                    "equals": mc_version,
                    "uid": "net.minecraft",
                }
            ],
            "cachedVersion": forge_version,
            "uid": "net.minecraftforge",
            "version": forge_version,
        },
    ],
    "formatVersion": 1,
}

output_path = Path(output_str)
output_path.parent.mkdir(parents=True, exist_ok=True)
fd, tmp_zip_str = tempfile.mkstemp(dir=output_path.parent, suffix=".tmp")
os.close(fd)
tmp_zip = Path(tmp_zip_str)
try:
    with zipfile.ZipFile(tmp_zip, "w", compression=zipfile.ZIP_DEFLATED) as zf:
        zf.writestr("instance.cfg", instance_cfg)
        zf.writestr("mmc-pack.json", json.dumps(mmc_pack, indent=2) + "\n")
        zf.write(bootstrap_path, "minecraft/packwiz-installer-bootstrap.jar")
    os.chmod(tmp_zip, 0o644)
    os.replace(tmp_zip, output_path)
except Exception:
    if tmp_zip.exists():
        tmp_zip.unlink()
    raise

print(f"Built Prism Launcher instance zip: {output_path}")
PY

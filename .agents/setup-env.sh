#!/usr/bin/env bash
set -euo pipefail

# Strip Debian's non-interactive early-return guard from ~/.bashrc so
# non-interactive shells sourcing ~/.bashrc via BASH_ENV pick up exports.
if [ -f "$HOME/.bashrc" ]; then
  sed -i '/case \$- in/,/esac/d' "$HOME/.bashrc" 2>/dev/null || true
fi

# Install OpenJDK 17 JDK for Minecraft 1.20.1 / Forge 47.x while keeping any
# preinstalled JDKs (such as OpenJDK 21) intact.
if [ ! -x /usr/lib/jvm/java-17-openjdk-amd64/bin/javac ]; then
  sudo apt-get update -qq
  sudo DEBIAN_FRONTEND=noninteractive apt-get install -y -qq openjdk-17-jdk
fi

mkdir -p "$HOME/.local/bin" "$HOME/.local/share/mc-tools"
touch "$HOME/.bashrc"

for line in \
  'export JAVA_HOME=/usr/lib/jvm/java-17-openjdk-amd64' \
  'case ":$PATH:" in *":$JAVA_HOME/bin:"*) ;; *) export PATH="$JAVA_HOME/bin:$PATH" ;; esac' \
  'case ":$PATH:" in *":$HOME/.local/bin:"*) ;; *) export PATH="$HOME/.local/bin:$PATH" ;; esac' \
  'export PACKWIZ_BOOTSTRAP_JAR="$HOME/.local/share/mc-tools/packwiz-installer-bootstrap.jar"'
do
  grep -qxF "$line" "$HOME/.bashrc" || printf '%s\n' "$line" >> "$HOME/.bashrc"
done

export JAVA_HOME=/usr/lib/jvm/java-17-openjdk-amd64
case ":$PATH:" in *":$JAVA_HOME/bin:"*) ;; *) export PATH="$JAVA_HOME/bin:$PATH" ;; esac
case ":$PATH:" in *":$HOME/.local/bin:"*) ;; *) export PATH="$HOME/.local/bin:$PATH" ;; esac
export PACKWIZ_BOOTSTRAP_JAR="$HOME/.local/share/mc-tools/packwiz-installer-bootstrap.jar"

# Install packwiz CLI for Git-friendly modpack management.
if ! command -v packwiz >/dev/null 2>&1; then
  go install github.com/packwiz/packwiz@latest
fi

# Download packwiz-installer-bootstrap v0.0.3 atomically and install wrapper.
bootstrap_jar="$HOME/.local/share/mc-tools/packwiz-installer-bootstrap.jar"
if [ ! -s "$bootstrap_jar" ]; then
  tmp_jar="$(mktemp "$bootstrap_jar.XXXXXX")"
  if ! curl -fsSL -o "$tmp_jar" "https://github.com/packwiz/packwiz-installer-bootstrap/releases/download/v0.0.3/packwiz-installer-bootstrap.jar"; then
    rm -f "$tmp_jar"
    exit 1
  fi
  mv -f "$tmp_jar" "$bootstrap_jar"
fi
cat <<'EOF' > "$HOME/.local/bin/packwiz-installer-bootstrap"
#!/usr/bin/env bash
exec "${JAVA_HOME:-/usr/lib/jvm/java-17-openjdk-amd64}/bin/java" -jar "$HOME/.local/share/mc-tools/packwiz-installer-bootstrap.jar" "$@"
EOF
chmod +x "$HOME/.local/bin/packwiz-installer-bootstrap"

# Download Vineflower v1.12.0 atomically and install wrapper.
vineflower_jar="$HOME/.local/share/mc-tools/vineflower.jar"
if [ ! -s "$vineflower_jar" ]; then
  tmp_jar="$(mktemp "$vineflower_jar.XXXXXX")"
  if ! curl -fsSL -o "$tmp_jar" "https://github.com/Vineflower/vineflower/releases/download/1.12.0/vineflower-1.12.0.jar"; then
    rm -f "$tmp_jar"
    exit 1
  fi
  mv -f "$tmp_jar" "$vineflower_jar"
fi
cat <<'EOF' > "$HOME/.local/bin/vineflower"
#!/usr/bin/env bash
exec "${JAVA_HOME:-/usr/lib/jvm/java-17-openjdk-amd64}/bin/java" -jar "$HOME/.local/share/mc-tools/vineflower.jar" "$@"
EOF
chmod +x "$HOME/.local/bin/vineflower"

# Install Python config/NBT/datapack libraries.
if ! python3 -c "import nbtlib, tomlkit, json5, jsonschema" >/dev/null 2>&1; then
  python3 -m pip install --no-input -q nbtlib tomlkit json5 jsonschema
fi

# Install TypeScript compiler globally for KubeJS / ProbeJS type-checking.
if ! command -v tsc >/dev/null 2>&1; then
  npm install -g --no-audit --no-fund typescript
fi

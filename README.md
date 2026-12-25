# T-Tech Modpack

Auto-updating **Minecraft `1.20.1`** / **Forge `47.4.32`** modpack managed with [packwiz](https://packwiz.infra.link/) and deployed to GitHub Pages on every push to `main`.

- **Auto-update page & Prism zip:** <https://nztrv.github.io/T-Tech-Modpack/>
- **Live `pack.toml` URL:** `https://nztrv.github.io/T-Tech-Modpack/pack.toml`

## macOS Prism Launcher Quick Start

### Option A: One-Click Import (Recommended)

1. Download [`T-Tech-Modpack-Prism.zip`](https://nztrv.github.io/T-Tech-Modpack/T-Tech-Modpack-Prism.zip).
2. Open **Prism Launcher** on macOS and choose **Add Instance → Import** (or drag and drop the zip onto the Prism window).
3. In **Edit Instance → Settings**, confirm **Java 17** is selected if prompted.
4. Click **Launch**. On every launch, `packwiz-installer-bootstrap` automatically checks GitHub Pages and syncs any added, updated, or removed mods and configs before Minecraft starts.

### Option B: Manual Setup on an Existing Instance

On an existing Minecraft `1.20.1` + Forge `47.4.32` instance:

1. Download `packwiz-installer-bootstrap.jar` (`v0.0.3` from [packwiz-installer-bootstrap releases](https://github.com/packwiz/packwiz-installer-bootstrap/releases/tag/v0.0.3)) and place it inside the instance's `minecraft/` folder.
2. Open **Edit Instance → Settings → Custom commands**, check **Custom commands**, and paste this into **Pre-launch command**:

   ```sh
   "$INST_JAVA" -jar packwiz-installer-bootstrap.jar https://nztrv.github.io/T-Tech-Modpack/pack.toml
   ```

   Keeping `"$INST_JAVA"` quoted ensures macOS paths with spaces (such as `~/Library/Application Support/PrismLauncher/...`) work properly.

## Modpack Development Workflow

1. Add or update mods:
   ```sh
   packwiz mr add <slug-or-url>
   packwiz cf add <slug-or-url>
   ```
2. Edit configs, KubeJS scripts, or overrides, then recompute hashes:
   ```sh
   packwiz refresh
   ```
3. Commit and push to `main`. GitHub Actions publishes only `pack.toml`, `index.toml`, and indexed pack files (never `.agents/`, `.github/`, or `scripts/`) to GitHub Pages.
4. Launch your Prism Launcher instance to test—updates pull automatically on launch.

## Local Helper Scripts

- `python3 scripts/stage-pages.py --output _site --site-url https://nztrv.github.io/T-Tech-Modpack` — stages only packwiz-indexed files and generates the download landing page.
- `bash scripts/build-prism-instance.sh --pack-url https://nztrv.github.io/T-Tech-Modpack/pack.toml --output dist/T-Tech-Modpack-Prism.zip` — builds a fresh macOS-ready Prism Launcher import zip from `pack.toml`.

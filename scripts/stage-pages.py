#!/usr/bin/env python3
"""Stage only packwiz-indexed files and a landing page for GitHub Pages."""

from __future__ import annotations

import argparse
import html
import shutil
import tomllib
from pathlib import Path


def resolve_within(root: Path, rel_path: str) -> Path:
    candidate = (root / rel_path).resolve()
    if not candidate.is_relative_to(root):
        raise ValueError(f"Path escapes repository root: {rel_path}")
    return candidate


def render_index_html(
    *,
    name: str,
    author: str,
    version: str,
    mc_version: str,
    forge_version: str,
    pack_url: str,
    zip_name: str,
) -> str:
    esc_name = html.escape(name)
    esc_author = html.escape(author)
    esc_version = html.escape(version)
    esc_mc = html.escape(mc_version)
    esc_forge = html.escape(forge_version)
    esc_pack_url = html.escape(pack_url)
    esc_zip_name = html.escape(zip_name)
    manual_cmd = html.escape(
        f'"$INST_JAVA" -jar packwiz-installer-bootstrap.jar {pack_url}'
    )
    return f"""<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>{esc_name}</title>
  <style>
    :root {{ color-scheme: dark light; }}
    body {{
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      max-width: 720px;
      margin: 2.5rem auto;
      padding: 0 1.25rem;
      line-height: 1.55;
    }}
    h1 {{ margin-bottom: 0.25rem; }}
    .meta {{ color: #666; margin-top: 0; }}
    @media (prefers-color-scheme: dark) {{ .meta {{ color: #aaa; }} }}
    .btn {{
      display: inline-block;
      padding: 0.65rem 1.15rem;
      margin: 0.75rem 0 1.25rem;
      border-radius: 6px;
      background: #2563eb;
      color: #fff;
      text-decoration: none;
      font-weight: 600;
    }}
    .btn:hover {{ background: #1d4ed8; }}
    pre, code {{
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
      font-size: 0.9rem;
    }}
    pre {{
      padding: 0.75rem 1rem;
      border-radius: 6px;
      background: rgba(127, 127, 127, 0.14);
      overflow-x: auto;
    }}
    code {{
      padding: 0.1rem 0.3rem;
      border-radius: 4px;
      background: rgba(127, 127, 127, 0.14);
    }}
    pre code {{ padding: 0; background: none; }}
  </style>
</head>
<body>
  <h1>{esc_name}</h1>
  <p class="meta">Version {esc_version} &middot; Minecraft {esc_mc} &middot; Forge {esc_forge} &middot; by {esc_author}</p>

  <p>
    <a class="btn" href="{esc_zip_name}">Download Prism Launcher Instance ({esc_zip_name})</a>
  </p>

  <h2>macOS Prism Launcher Import (Recommended)</h2>
  <ol>
    <li>Download <code>{esc_zip_name}</code> above.</li>
    <li>Open Prism Launcher and click <strong>Add Instance &rarr; Import</strong> (or drag and drop the zip onto the window).</li>
    <li>Confirm Java 17 is selected in instance settings if prompted, then click <strong>Launch</strong>.</li>
  </ol>
  <p>Every launch automatically checks the pack URL below and downloads any new or updated mods and configs.</p>

  <h2>Pack URL</h2>
  <pre><code>{esc_pack_url}</code></pre>

  <h2>Manual Pre-launch Command</h2>
  <p>If using an existing Minecraft {esc_mc} + Forge {esc_forge} instance with <code>packwiz-installer-bootstrap.jar</code> inside its <code>minecraft/</code> folder:</p>
  <pre><code>{manual_cmd}</code></pre>
</body>
</html>
"""


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Stage packwiz modpack files for GitHub Pages deployment."
    )
    parser.add_argument(
        "--output",
        default="_site",
        help="Output staging directory (default: _site)",
    )
    parser.add_argument(
        "--site-url",
        default="https://nztrv.github.io/T-Tech-Modpack",
        help="Base URL where the GitHub Pages site is served",
    )
    args = parser.parse_args()

    root = Path.cwd().resolve()
    pack_path = root / "pack.toml"
    with pack_path.open("rb") as f:
        pack = tomllib.load(f)

    name = str(pack.get("name", "Modpack"))
    author = str(pack.get("author", ""))
    version = str(pack.get("version", "0.0.0"))
    index_rel = str(pack.get("index", {}).get("file", "index.toml"))
    versions = pack.get("versions", {})
    mc_version = str(versions.get("minecraft", ""))
    forge_version = str(versions.get("forge", ""))

    index_path = resolve_within(root, index_rel)
    with index_path.open("rb") as f:
        index = tomllib.load(f)

    output_dir = Path(args.output)
    if not output_dir.is_absolute():
        output_dir = root / output_dir
    if output_dir.exists():
        shutil.rmtree(output_dir)
    output_dir.mkdir(parents=True, exist_ok=True)

    # Copy pack.toml and index.toml
    shutil.copy2(pack_path, output_dir / "pack.toml")
    dest_index = output_dir / index_rel
    dest_index.parent.mkdir(parents=True, exist_ok=True)
    shutil.copy2(index_path, dest_index)

    # Copy only files explicitly listed in index.toml
    copied_count = 0
    for entry in index.get("files", []):
        rel_file = entry["file"]
        src_file = resolve_within(root, rel_file)
        if not src_file.is_file():
            raise FileNotFoundError(f"Indexed file not found: {rel_file}")
        dst_file = (output_dir / rel_file).resolve()
        if not dst_file.is_relative_to(output_dir.resolve()):
            raise ValueError(f"Output path escapes staging dir: {rel_file}")
        dst_file.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(src_file, dst_file)
        copied_count += 1

    # Disable Jekyll processing so dotfiles/directories are served verbatim
    (output_dir / ".nojekyll").write_text("", encoding="utf-8")

    site_url = args.site_url.rstrip("/")
    pack_url = f"{site_url}/pack.toml"
    html_content = render_index_html(
        name=name,
        author=author,
        version=version,
        mc_version=mc_version,
        forge_version=forge_version,
        pack_url=pack_url,
        zip_name="T-Tech-Modpack-Prism.zip",
    )
    (output_dir / "index.html").write_text(html_content, encoding="utf-8")
    print(f"Staged pack.toml, {index_rel}, {copied_count} indexed file(s), .nojekyll, and index.html -> {output_dir}")


if __name__ == "__main__":
    main()

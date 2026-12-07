"""
Export KaiOS launcher icons from the hand-authored SVG master.

The master artwork lives in icons/Ayn.svg: a 1024x1024 canvas with a
transparent background. This script rasterizes it once at 1024 px through the
first available SVG renderer, then downsamples it with Pillow to the launcher
sizes and writes the store icon from the same source.

Usage:

    python3 scripts/generate_icons.py

Outputs icons/icon-56.png, icons/icon-112.png, and icons/icon-1024.png.
Requires Pillow plus one rasterizer: cairosvg, a Chromium or Chrome binary,
rsvg-convert, or Inkscape.
"""

from __future__ import annotations

import io
import os
import shutil
import subprocess
import tempfile
from pathlib import Path

from PIL import Image

ROOT_DIR = Path(__file__).resolve().parent.parent
MASTER_FILENAME = "Ayn.svg"
CANVAS_SIZE = 1024

EXPORT_TARGETS: dict[str, int] = {
    "icon-56.png": 56,
    "icon-112.png": 112,
    "icon-1024.png": 1024,
}

CHROME_CANDIDATES = (
    "chromium",
    "chromium-browser",
    "google-chrome",
    "google-chrome-stable",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/Applications/Chromium.app/Contents/MacOS/Chromium",
)


def _find_chrome() -> str | None:
    for candidate in CHROME_CANDIDATES:
        if os.path.isabs(candidate):
            if Path(candidate).is_file():
                return candidate
            continue
        found = shutil.which(candidate)
        if found:
            return found
    return None


def _rasterize_with_cairosvg(svg_path: Path, size: int) -> Image.Image | None:
    try:
        import cairosvg  # type: ignore[import-not-found]
    except Exception:
        return None

    try:
        png = cairosvg.svg2png(
            url=str(svg_path), output_width=size, output_height=size
        )
    except Exception:
        return None
    return Image.open(io.BytesIO(png)).convert("RGBA")


def _rasterize_with_chrome(chrome: str, svg_path: Path, size: int) -> Image.Image:
    with tempfile.TemporaryDirectory() as tmp:
        tmp_path = Path(tmp)
        output = tmp_path / "master.png"
        env = dict(os.environ)
        env["HOME"] = str(tmp_path)
        command = [
            chrome,
            "--headless=new",
            "--disable-gpu",
            "--no-sandbox",
            "--disable-crash-reporter",
            "--hide-scrollbars",
            f"--user-data-dir={tmp_path / 'profile'}",
            "--default-background-color=00000000",
            f"--window-size={size},{size}",
            f"--screenshot={output}",
            svg_path.resolve().as_uri(),
        ]
        subprocess.run(command, check=False, capture_output=True, env=env)
        if not output.is_file():
            raise SystemExit(f"Chrome did not render {svg_path}")
        with Image.open(output) as image:
            return image.convert("RGBA").copy()


def rasterize_svg(svg_path: Path, size: int = CANVAS_SIZE) -> Image.Image:
    """Rasterize the SVG at the given square size with the first usable tool."""
    image = _rasterize_with_cairosvg(svg_path, size)
    if image is not None:
        return image

    chrome = _find_chrome()
    if chrome is not None:
        return _rasterize_with_chrome(chrome, svg_path, size)

    rsvg = shutil.which("rsvg-convert")
    if rsvg is not None:
        with tempfile.TemporaryDirectory() as tmp:
            output = Path(tmp) / "master.png"
            subprocess.run(
                [
                    rsvg,
                    "-w",
                    str(size),
                    "-h",
                    str(size),
                    str(svg_path),
                    "-o",
                    str(output),
                ],
                check=True,
                capture_output=True,
            )
            if not output.is_file():
                raise SystemExit(f"{rsvg} did not render {svg_path}")
            with Image.open(output) as image:
                return image.convert("RGBA").copy()

    inkscape = shutil.which("inkscape")
    if inkscape is not None:
        with tempfile.TemporaryDirectory() as tmp:
            output = Path(tmp) / "master.png"
            subprocess.run(
                [
                    inkscape,
                    str(svg_path),
                    "--export-type=png",
                    f"--export-filename={output}",
                    f"--export-width={size}",
                    f"--export-height={size}",
                ],
                check=True,
                capture_output=True,
            )
            with Image.open(output) as image:
                return image.convert("RGBA").copy()

    raise SystemExit(
        "No SVG rasterizer found. Install one of: cairosvg, Chromium or Chrome, "
        "rsvg-convert, or Inkscape."
    )


def generate_icons(output_dir: Path = ROOT_DIR / "icons") -> None:
    """Rasterize the master SVG into the launcher and store PNGs."""
    master_path = output_dir / MASTER_FILENAME
    if not master_path.is_file():
        raise SystemExit(f"Missing master logo: {master_path}")

    master = rasterize_svg(master_path, CANVAS_SIZE)
    if master.width != master.height:
        raise SystemExit(
            f"Master logo must be square, got {master.width}x{master.height}"
        )
    if master.size != (CANVAS_SIZE, CANVAS_SIZE):
        master = master.resize(
            (CANVAS_SIZE, CANVAS_SIZE), resample=Image.Resampling.LANCZOS
        )

    for filename, target_size in EXPORT_TARGETS.items():
        image = master.resize(
            (target_size, target_size), resample=Image.Resampling.LANCZOS
        )
        image.save(output_dir / filename, format="PNG", optimize=True)


if __name__ == "__main__":
    generate_icons()

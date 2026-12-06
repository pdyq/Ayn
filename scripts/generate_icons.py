"""
Generate pure flat-2D KaiOS launcher icons for KaiTube.

The design is a red rounded square with a white play triangle, following the
KaiOS launcher guide: flat solid fills, no gradients or textures, and artwork
kept inside the launcher safe area.

Writes a hand-authored 1024x1024 master SVG for reference and exports
transparent-margin PNGs at 56x56, 112x112, and 1024x1024 with Pillow. The PNGs
are rasterized from the same shape constants with 4x supersampling, so only
Pillow is required (no Cairo).

Usage:

    python3 scripts/generate_icons.py

Outputs icons/logo.svg, icons/icon-56.png, icons/icon-112.png, and
icons/icon-1024.png.
"""

from pathlib import Path

from PIL import Image, ImageDraw

ROOT_DIR = Path(__file__).resolve().parent.parent
MASTER_SVG_FILENAME = "logo.svg"

MASTER_SIZE: int = 1024
SUPERSAMPLE: int = 4
EXPORT_TARGETS: dict[str, int] = {
    "icon-56.png": 56,
    "icon-112.png": 112,
    "icon-1024.png": 1024,
}

COLOR_TILE: str = "#cc0000"
COLOR_PLAY: str = "#ffffff"

TILE_LEFT: int = 150
TILE_TOP: int = 140
TILE_RIGHT: int = 874
TILE_BOTTOM: int = 884
TILE_RADIUS: int = 110

TRIANGLE_POINTS: list[tuple[int, int]] = [
    (438, 372),
    (438, 652),
    (716, 512),
]


def build_master_svg() -> str:
    """Return the hand-authored 1024x1024 flat-2D SVG markup."""
    points = " ".join(f"{x},{y}" for x, y in TRIANGLE_POINTS)
    return f"""<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg"
     width="{MASTER_SIZE}"
     height="{MASTER_SIZE}"
     viewBox="0 0 {MASTER_SIZE} {MASTER_SIZE}">
  <rect x="{TILE_LEFT}" y="{TILE_TOP}"
        width="{TILE_RIGHT - TILE_LEFT}" height="{TILE_BOTTOM - TILE_TOP}"
        rx="{TILE_RADIUS}" ry="{TILE_RADIUS}"
        fill="{COLOR_TILE}" />
  <polygon points="{points}" fill="{COLOR_PLAY}" />
</svg>
"""


def rasterize_master(size: int = MASTER_SIZE) -> Image.Image:
    """Render the artwork with Pillow at the given square size (RGBA)."""
    scale = size * SUPERSAMPLE
    s = scale / MASTER_SIZE
    img = Image.new("RGBA", (scale, scale), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)

    box = [
        round(TILE_LEFT * s),
        round(TILE_TOP * s),
        round(TILE_RIGHT * s),
        round(TILE_BOTTOM * s),
    ]
    radius = round(TILE_RADIUS * s)
    polygon = [(round(x * s), round(y * s)) for x, y in TRIANGLE_POINTS]

    draw.rounded_rectangle(box, radius=radius, fill=COLOR_TILE)
    draw.polygon(polygon, fill=COLOR_PLAY)

    if size == MASTER_SIZE:
        return img
    return img.resize((size, size), resample=Image.Resampling.LANCZOS)


def generate_icons(output_dir: Path = ROOT_DIR / "icons") -> None:
    """Save the master SVG and export the launcher/store PNGs."""
    output_dir.mkdir(parents=True, exist_ok=True)
    svg_text = build_master_svg()
    (output_dir / MASTER_SVG_FILENAME).write_text(svg_text, encoding="utf-8")

    for filename, target_size in EXPORT_TARGETS.items():
        image = rasterize_master(target_size)
        image.save(output_dir / filename, format="PNG", optimize=True)


if __name__ == "__main__":
    generate_icons()

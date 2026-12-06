"""
Generate pure flat-2D KaiOS launcher icons for KaiTube.

Motif: the YouTube play button — a wide rounded rectangle with a dark-purple
play triangle — using the sister KaiSalah/KaiMushaf purple pair: a
bright-purple award frame around a white body. A thin gold pull tab with a
dark-amber grip bar peeks out under the lower-right edge, matching their gold
accents.

The design follows the KaiOS launcher guide: 56x56 baseline, 112x112 large,
flat solid fills, no gradients or textures, and artwork kept inside the
launcher safe area.

Writes a hand-authored 1024x1024 master SVG and exports transparent-margin
PNGs at 56x56, 112x112, and 1024x1024 with Pillow. The PNGs are rasterized
from the same shape constants with 4x supersampling, so only Pillow is
required (no Cairo).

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

# Shared with the KaiSalah/KaiMushaf icon set.
COLOR_FRAME: str = "#6219d6"
COLOR_BODY: str = "#ffffff"
COLOR_PLAY: str = "#4a10a8"
COLOR_ACCENT: str = "#f59e0b"
COLOR_ACCENT_DARK: str = "#d97706"

BUTTON_LEFT: int = 166
BUTTON_TOP: int = 282
BUTTON_WIDTH: int = 692
BUTTON_HEIGHT: int = 460
BUTTON_RADIUS: int = 128

INNER_INSET: int = 42
INNER_RADIUS: int = 86

# Equilateral-ratio play mark, centered on the white body (512, 512).
TRIANGLE_POINTS: list[tuple[int, int]] = [
    (421, 407),
    (421, 617),
    (603, 512),
]

# Thin gold pull tab with a flat bottom edge, under the lower-right body.
TAB_CX: int = 668
TAB_WIDTH: int = 34
TAB_TOP: int = 714
TAB_BOTTOM: int = 775

# Dark-amber grip bar capping the pull tab, just wider than the tab.
# Visible heights run 2:3 (light tab : dark bar).
BAR_WIDTH: int = 42
BAR_HEIGHT: int = 27
BAR_TOP: int = 760
BAR_RADIUS: int = 11


def build_master_svg() -> str:
    """Return the hand-authored 1024x1024 flat-2D SVG markup."""
    triangle = " ".join(f"{x},{y}" for x, y in TRIANGLE_POINTS)
    inner_left = BUTTON_LEFT + INNER_INSET
    inner_top = BUTTON_TOP + INNER_INSET
    inner_width = BUTTON_WIDTH - INNER_INSET * 2
    inner_height = BUTTON_HEIGHT - INNER_INSET * 2
    tab_left = TAB_CX - TAB_WIDTH // 2
    bar_left = TAB_CX - BAR_WIDTH // 2
    return f"""<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg"
     width="{MASTER_SIZE}"
     height="{MASTER_SIZE}"
     viewBox="0 0 {MASTER_SIZE} {MASTER_SIZE}">
  <rect x="{tab_left}" y="{TAB_TOP}"
        width="{TAB_WIDTH}" height="{TAB_BOTTOM - TAB_TOP}"
        fill="{COLOR_ACCENT}" />
  <rect x="{bar_left}" y="{BAR_TOP}"
        width="{BAR_WIDTH}" height="{BAR_HEIGHT}"
        rx="{BAR_RADIUS}" ry="{BAR_RADIUS}"
        fill="{COLOR_ACCENT_DARK}" />
  <rect x="{BUTTON_LEFT}" y="{BUTTON_TOP}"
        width="{BUTTON_WIDTH}" height="{BUTTON_HEIGHT}"
        rx="{BUTTON_RADIUS}" ry="{BUTTON_RADIUS}"
        fill="{COLOR_FRAME}" />
  <rect x="{inner_left}" y="{inner_top}"
        width="{inner_width}" height="{inner_height}"
        rx="{INNER_RADIUS}" ry="{INNER_RADIUS}"
        fill="{COLOR_BODY}" />
  <polygon points="{triangle}" fill="{COLOR_PLAY}" />
</svg>
"""


def rasterize_master(size: int = MASTER_SIZE) -> Image.Image:
    """Render the artwork with Pillow at the given square size (RGBA)."""
    scale = size * SUPERSAMPLE
    s = scale / MASTER_SIZE
    img = Image.new("RGBA", (scale, scale), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)

    tab_left = TAB_CX - TAB_WIDTH // 2
    draw.rectangle(
        [
            round(tab_left * s),
            round(TAB_TOP * s),
            round((tab_left + TAB_WIDTH) * s),
            round(TAB_BOTTOM * s),
        ],
        fill=COLOR_ACCENT,
    )

    bar_left = TAB_CX - BAR_WIDTH // 2
    draw.rounded_rectangle(
        [
            round(bar_left * s),
            round(BAR_TOP * s),
            round((bar_left + BAR_WIDTH) * s),
            round((BAR_TOP + BAR_HEIGHT) * s),
        ],
        radius=round(BAR_RADIUS * s),
        fill=COLOR_ACCENT_DARK,
    )

    draw.rounded_rectangle(
        [
            round(BUTTON_LEFT * s),
            round(BUTTON_TOP * s),
            round((BUTTON_LEFT + BUTTON_WIDTH) * s),
            round((BUTTON_TOP + BUTTON_HEIGHT) * s),
        ],
        radius=round(BUTTON_RADIUS * s),
        fill=COLOR_FRAME,
    )

    draw.rounded_rectangle(
        [
            round((BUTTON_LEFT + INNER_INSET) * s),
            round((BUTTON_TOP + INNER_INSET) * s),
            round((BUTTON_LEFT + BUTTON_WIDTH - INNER_INSET) * s),
            round((BUTTON_TOP + BUTTON_HEIGHT - INNER_INSET) * s),
        ],
        radius=round(INNER_RADIUS * s),
        fill=COLOR_BODY,
    )

    draw.polygon(
        [(round(x * s), round(y * s)) for x, y in TRIANGLE_POINTS],
        fill=COLOR_PLAY,
    )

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

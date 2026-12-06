"""
Generate pure flat-2D KaiOS launcher icons for KaiTube.

Motif: the YouTube play button — a wide rounded rectangle with a white play
triangle — using the same purple pair as the sister KaiSalah/KaiMushaf icons:
a bright-purple award frame around a darker-purple body. A tiny gold ribbon
tab peeks out from under the lower-right edge, matching their gold accents.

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
COLOR_BODY: str = "#4a10a8"
COLOR_PLAY: str = "#ffffff"
COLOR_ACCENT: str = "#f59e0b"

BUTTON_LEFT: int = 166
BUTTON_TOP: int = 260
BUTTON_WIDTH: int = 692
BUTTON_HEIGHT: int = 460
BUTTON_RADIUS: int = 128

INNER_INSET: int = 42
INNER_RADIUS: int = 86

TRIANGLE_POINTS: list[tuple[int, int]] = [
    (438, 385),
    (438, 595),
    (613, 490),
]

# Tiny notched ribbon tab peeking out under the lower-right edge.
TAB_X: int = 742
TAB_TOP: int = 690
TAB_WIDTH: int = 88
TAB_BOTTOM: int = 786
TAB_NOTCH: int = 18


def build_tab_path() -> str:
    """Return the closed SVG path for the notched ribbon tab."""
    right = TAB_X + TAB_WIDTH
    mid_x = TAB_X + TAB_WIDTH / 2
    notch_tip_y = TAB_BOTTOM - TAB_NOTCH
    return (
        f"M {TAB_X} {TAB_TOP} "
        f"L {right} {TAB_TOP} "
        f"L {right} {TAB_BOTTOM} "
        f"L {mid_x:g} {notch_tip_y} "
        f"L {TAB_X} {TAB_BOTTOM} Z"
    )


def build_master_svg() -> str:
    """Return the hand-authored 1024x1024 flat-2D SVG markup."""
    triangle = " ".join(f"{x},{y}" for x, y in TRIANGLE_POINTS)
    inner_left = BUTTON_LEFT + INNER_INSET
    inner_top = BUTTON_TOP + INNER_INSET
    inner_width = BUTTON_WIDTH - INNER_INSET * 2
    inner_height = BUTTON_HEIGHT - INNER_INSET * 2
    return f"""<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg"
     width="{MASTER_SIZE}"
     height="{MASTER_SIZE}"
     viewBox="0 0 {MASTER_SIZE} {MASTER_SIZE}">
  <path d="{build_tab_path()}" fill="{COLOR_ACCENT}" />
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

    right = TAB_X + TAB_WIDTH
    mid_x = TAB_X + TAB_WIDTH / 2
    tab_notch_y = TAB_BOTTOM - TAB_NOTCH
    draw.polygon(
        [
            (round(TAB_X * s), round(TAB_TOP * s)),
            (round(right * s), round(TAB_TOP * s)),
            (round(right * s), round(TAB_BOTTOM * s)),
            (round(mid_x * s), round(tab_notch_y * s)),
            (round(TAB_X * s), round(TAB_BOTTOM * s)),
        ],
        fill=COLOR_ACCENT,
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

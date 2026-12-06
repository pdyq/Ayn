"""
Generate pure flat-2D KaiOS launcher icons for KaiTube.

Motif: a YouTube-style play button drawn as a white triangle on a dark-purple
disc, framed by a lighter-purple creator-award ring. A yellow film strip peels
out of the lower right and ends in an amber rolled cinema-screen bar.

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

COLOR_RING: str = "#8b5cf6"
COLOR_BODY: str = "#3b0b63"
COLOR_PLAY: str = "#ffffff"
COLOR_FILM: str = "#ffc93c"
COLOR_FILM_ROLL: str = "#f59e0b"

DISC_CX: int = 470
DISC_CY: int = 440
RING_RADIUS: int = 310
BODY_RADIUS: int = 252

TRIANGLE_POINTS: list[tuple[int, int]] = [
    (395, 330),
    (395, 550),
    (585, 440),
]

# Quadratic bezier centreline of the film strip peeling out of the button.
FILM_START: tuple[float, float] = (660, 540)
FILM_CONTROL: tuple[float, float] = (800, 640)
FILM_END: tuple[float, float] = (790, 800)
FILM_WIDTH: int = 96
FILM_HOLE_TS: tuple[float, ...] = (0.45, 0.65, 0.85)
FILM_HOLE_RADIUS: int = 22

ROLL_LEFT: int = 690
ROLL_TOP: int = 817
ROLL_RIGHT: int = 900
ROLL_BOTTOM: int = 873
ROLL_RADIUS: int = 28


def bezier_point(t: float) -> tuple[float, float]:
    """Return a point on the film-strip centreline."""
    inv = 1.0 - t
    x = (
        inv * inv * FILM_START[0]
        + 2 * inv * t * FILM_CONTROL[0]
        + t * t * FILM_END[0]
    )
    y = (
        inv * inv * FILM_START[1]
        + 2 * inv * t * FILM_CONTROL[1]
        + t * t * FILM_END[1]
    )
    return (x, y)


def film_hole_centres() -> list[tuple[float, float]]:
    """Return the sprocket-hole centres along the visible film strip."""
    return [bezier_point(t) for t in FILM_HOLE_TS]


def film_centreline(steps: int = 64) -> list[tuple[float, float]]:
    """Sample the full film-strip centreline."""
    return [bezier_point(i / steps) for i in range(steps + 1)]


def build_master_svg() -> str:
    """Return the hand-authored 1024x1024 flat-2D SVG markup."""
    triangle = " ".join(f"{x},{y}" for x, y in TRIANGLE_POINTS)
    hole_markup = "\n".join(
        f'  <circle cx="{x:g}" cy="{y:g}" r="{FILM_HOLE_RADIUS}" '
        f'fill="{COLOR_BODY}" />'
        for x, y in film_hole_centres()
    )
    return f"""<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg"
     width="{MASTER_SIZE}"
     height="{MASTER_SIZE}"
     viewBox="0 0 {MASTER_SIZE} {MASTER_SIZE}">
  <path d="M {FILM_START[0]:g} {FILM_START[1]:g}
           Q {FILM_CONTROL[0]:g} {FILM_CONTROL[1]:g}
             {FILM_END[0]:g} {FILM_END[1]:g}"
        fill="none" stroke="{COLOR_FILM}" stroke-width="{FILM_WIDTH}"
        stroke-linecap="round" />
  <rect x="{ROLL_LEFT}" y="{ROLL_TOP}"
        width="{ROLL_RIGHT - ROLL_LEFT}" height="{ROLL_BOTTOM - ROLL_TOP}"
        rx="{ROLL_RADIUS}" ry="{ROLL_RADIUS}"
        fill="{COLOR_FILM_ROLL}" />
  <circle cx="{DISC_CX}" cy="{DISC_CY}" r="{RING_RADIUS}" fill="{COLOR_RING}" />
  <circle cx="{DISC_CX}" cy="{DISC_CY}" r="{BODY_RADIUS}" fill="{COLOR_BODY}" />
  <polygon points="{triangle}" fill="{COLOR_PLAY}" />
{hole_markup}
</svg>
"""


def rasterize_master(size: int = MASTER_SIZE) -> Image.Image:
    """Render the artwork with Pillow at the given square size (RGBA)."""
    scale = size * SUPERSAMPLE
    s = scale / MASTER_SIZE
    img = Image.new("RGBA", (scale, scale), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)

    stroke = max(1, round(FILM_WIDTH * s))
    centreline = [
        (round(x * s), round(y * s)) for x, y in film_centreline()
    ]
    draw.line(centreline, fill=COLOR_FILM, width=stroke, joint="curve")
    cap = stroke / 2
    for x, y in (centreline[0], centreline[-1]):
        draw.ellipse((x - cap, y - cap, x + cap, y + cap), fill=COLOR_FILM)

    draw.rounded_rectangle(
        [
            round(ROLL_LEFT * s),
            round(ROLL_TOP * s),
            round(ROLL_RIGHT * s),
            round(ROLL_BOTTOM * s),
        ],
        radius=round(ROLL_RADIUS * s),
        fill=COLOR_FILM_ROLL,
    )

    cx, cy = round(DISC_CX * s), round(DISC_CY * s)
    for radius, color in (
        (RING_RADIUS, COLOR_RING),
        (BODY_RADIUS, COLOR_BODY),
    ):
        r = round(radius * s)
        draw.ellipse((cx - r, cy - r, cx + r, cy + r), fill=color)

    draw.polygon(
        [(round(x * s), round(y * s)) for x, y in TRIANGLE_POINTS],
        fill=COLOR_PLAY,
    )

    hole_r = round(FILM_HOLE_RADIUS * s)
    for hx, hy in film_hole_centres():
        px, py = round(hx * s), round(hy * s)
        draw.ellipse(
            (px - hole_r, py - hole_r, px + hole_r, py + hole_r),
            fill=COLOR_BODY,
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

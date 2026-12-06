# Icon generator

`generate_icons.py` writes `icons/logo.svg` (hand-authored master) and exports
the KaiOS launcher PNGs (56x56, 112x112) plus a 1024x1024 store icon.

Dependencies: Pillow only (`pip3 install pillow`). The PNGs are rasterized from
the same shape constants as the SVG with 4x supersampling, so no Cairo or
CairoSVG is required.

```sh
python3 scripts/generate_icons.py
```

The design is a dark-purple play button with a white triangle, framed by a
lighter-purple creator-award ring, with a yellow film strip peeling out of the
lower right into an amber rolled cinema-screen bar. It follows the KaiOS
launcher icon guide: flat 2D, solid fills, no gradients or textures, artwork
inside the launcher safe area.

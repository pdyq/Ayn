# Icon generator

`generate_icons.py` writes `icons/logo.svg` (hand-authored master) and exports
the KaiOS launcher PNGs (56x56, 112x112) plus a 1024x1024 store icon.

Dependencies: Pillow only (`pip3 install pillow`). The PNGs are rasterized from
the same shape constants as the SVG with 4x supersampling, so no Cairo or
CairoSVG is required.

```sh
python3 scripts/generate_icons.py
```

The design is a YouTube-style rounded-rectangle play button: a dark-purple
triangle on a white body inside a bright-purple award frame, with a thin gold
pull tab and dark-amber grip bar peeking out under the lower-right edge. It follows
the KaiOS launcher icon guide: flat 2D, solid fills, no gradients or textures,
artwork inside the launcher safe area.

# Icon generator

`generate_icons.py` exports the KaiOS launcher PNGs (56x56, 112x112) plus a
1024x1024 store icon from the hand-authored master at `icons/Ayn.svg`.

Dependencies: Pillow plus one SVG rasterizer. The script uses the first one it
finds:

- the `cairosvg` Python module
- a Chromium or Chrome binary (headless screenshot)
- `rsvg-convert`
- Inkscape

```sh
python3 scripts/generate_icons.py
```

Keep `icons/Ayn.svg` square with a transparent background. The script
rasterizes it at 1024x1024 and downsamples with Lanczos; it does not redraw or
recolor the artwork. Only `icon-56.png` and `icon-112.png` are bundled in the
app package; `icon-1024.png` is for the store listing.

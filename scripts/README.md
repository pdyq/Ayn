# Icon generator

`generate_icons.py` exports the KaiOS launcher PNGs (56x56, 112x112) plus a
1024x1024 store icon from the hand-authored master at `icons/logo.png`.

Dependencies: Pillow only (`pip3 install pillow`).

```sh
python3 scripts/generate_icons.py
```

Keep `icons/logo.png` square with a transparent background. The script
downsamples it with Lanczos; it does not redraw or recolor the artwork.

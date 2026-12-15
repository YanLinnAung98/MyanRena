#!/usr/bin/env python3
"""Stage 4: apply MyanRena owl icon + splash to the generated Capacitor
Android project (android/ is generated in CI, not committed).

Usage:  python3 scripts/apply-android-branding.py
Needs:  Pillow (pip install pillow), resources/icon.png + resources/splash.png
        (run `node scripts/extract-android-resources.mjs` first), and an
        existing android/ project (`npx cap add android`).
"""
import os
import sys

try:
    from PIL import Image, ImageDraw
except ImportError:
    sys.exit("Pillow is required: pip install pillow")

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
RES = os.path.join(ROOT, "android", "app", "src", "main", "res")
ICON = os.path.join(ROOT, "resources", "icon.png")
SPLASH = os.path.join(ROOT, "resources", "splash.png")
if not os.path.isdir(RES):
    sys.exit("android/ project not found — run `npx cap add android` first")
for f in (ICON, SPLASH):
    if not os.path.exists(f):
        sys.exit(f"{f} missing — run `node scripts/extract-android-resources.mjs` first")

icon = Image.open(ICON).convert("RGB")      # 1024x1024 owl on navy/gold
splash = Image.open(SPLASH).convert("RGB")  # 2732x2732

# Launcher icons: legacy square + round + adaptive foreground (108dp canvas,
# artwork inside the 72dp safe zone).
DENSITIES = {"mdpi": 1, "hdpi": 1.5, "xhdpi": 2, "xxhdpi": 3, "xxxhdpi": 4}
for name, scale in DENSITIES.items():
    folder = os.path.join(RES, f"mipmap-{name}")
    os.makedirs(folder, exist_ok=True)
    size = int(48 * scale)
    icon.resize((size, size), Image.LANCZOS).save(os.path.join(folder, "ic_launcher.png"))
    round_icon = icon.resize((size, size), Image.LANCZOS).convert("RGBA")
    mask = Image.new("L", (size, size), 0)
    ImageDraw.Draw(mask).ellipse([0, 0, size, size], fill=255)
    round_icon.putalpha(mask)
    round_icon.save(os.path.join(folder, "ic_launcher_round.png"))
    fg_size = int(108 * scale)
    fg = Image.new("RGBA", (fg_size, fg_size), (7, 11, 20, 255))
    inner = int(80 * scale)
    fg.paste(icon.resize((inner, inner), Image.LANCZOS), ((fg_size - inner) // 2, (fg_size - inner) // 2))
    fg.convert("RGB").save(os.path.join(folder, "ic_launcher_foreground.png"))

# Adaptive-icon background = navy (matches icon artwork edge).
bg = os.path.join(RES, "drawable", "ic_launcher_background.xml")
with open(bg, "w") as fh:
    fh.write('<?xml version="1.0" encoding="utf-8"?>\n'
             '<shape xmlns:android="http://schemas.android.com/apk/res/android" '
             'android:shape="rectangle"><solid android:color="#070B14"/></shape>\n')

# Splash screens (Capacitor default drawable sizes per density/orientation).
SPLASH_SIZES = {
    "drawable": (480, 320),
    "drawable-land-mdpi": (480, 320), "drawable-port-mdpi": (320, 480),
    "drawable-land-hdpi": (800, 480), "drawable-port-hdpi": (480, 800),
    "drawable-land-xhdpi": (1280, 720), "drawable-port-xhdpi": (720, 1280),
    "drawable-land-xxhdpi": (1600, 960), "drawable-port-xxhdpi": (960, 1600),
    "drawable-land-xxxhdpi": (1920, 1280), "drawable-port-xxxhdpi": (1280, 1920),
}
for folder, (w, h) in SPLASH_SIZES.items():
    path = os.path.join(RES, folder)
    if not os.path.isdir(path):
        continue
    # Center-crop the square splash art to the target aspect.
    target = w / h
    sw, sh = splash.size
    if sw / sh > target:
        crop_w = int(sh * target)
        box = ((sw - crop_w) // 2, 0, (sw + crop_w) // 2, sh)
    else:
        crop_h = int(sw / target)
        box = (0, (sh - crop_h) // 2, sw, (sh + crop_h) // 2)
    splash.crop(box).resize((w, h), Image.LANCZOS).save(os.path.join(path, "splash.png"))

print("Android branding applied: launcher icons (5 densities), adaptive icon, splash screens.")

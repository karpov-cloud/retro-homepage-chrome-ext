#!/usr/bin/env python3
"""bookmarkOS: extension icons and the zip for the Chrome Web Store. Standard library only.

  python3 tools/build.py          # icons/*.png from the terminal pixel icon + dist/bookmarkos-<version>.zip
  python3 tools/build.py --icons  # icons only
"""
import json
import re
import struct
import sys
import zipfile
import zlib
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
ICON = "terminal"
SIZES = (16, 32, 48, 128)
# what goes into the store package (everything else is sources and tools)
PACKAGE = ["manifest.json", "newtab.html", "_locales", "css", "js", "fonts", "icons"]


def pixel_icon(name):
    js = (ROOT / "js/icons.js").read_text(encoding="utf-8")
    start = js.index("export const PAL = {")
    pal_src = js[start:js.index("};", start)]
    pal = {(a or b): c for a, b, c in re.findall(r'(?:"(.)"|(\w)):\s*"(#[0-9a-fA-F]{6})"', pal_src)}
    m = re.search(r"^\s{2}" + re.escape(name) + r": \[(.*?)\],", js, re.M | re.S)
    rows = [r.ljust(16, ".") for r in re.findall(r'"([^"]*)"', m.group(1))]
    rows += ["." * 16] * (16 - len(rows))
    return [[pal.get(ch) for ch in row[:16]] for row in rows[:16]]


def png(grid, size, pad=0):
    """PNG without Pillow: pixels are scaled without smoothing."""
    inner = size - 2 * pad
    raw = bytearray()
    for py in range(size):
        raw.append(0)
        for px in range(size):
            ix, iy = px - pad, py - pad
            c = grid[iy * 16 // inner][ix * 16 // inner] if 0 <= ix < inner and 0 <= iy < inner else None
            raw += bytes((int(c[1:3], 16), int(c[3:5], 16), int(c[5:7], 16), 255)) if c else b"\0\0\0\0"

    def chunk(kind, data):
        return struct.pack(">I", len(data)) + kind + data + struct.pack(">I", zlib.crc32(kind + data) & 0xFFFFFFFF)

    return (b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", size, size, 8, 6, 0, 0, 0))
            + chunk(b"IDAT", zlib.compress(bytes(raw), 9)) + chunk(b"IEND", b""))


def icons():
    grid = pixel_icon(ICON)
    (ROOT / "icons").mkdir(exist_ok=True)
    for s in SIZES:
        # 128: per store guidelines the image itself is 96×96 with 16 px margins
        (ROOT / f"icons/icon-{s}.png").write_bytes(png(grid, s, pad=16 if s == 128 else 0))
    print("icons:", ", ".join(f"icon-{s}.png" for s in SIZES))


def package():
    version = json.loads((ROOT / "manifest.json").read_text())["version"]
    out = ROOT / "dist" / f"bookmarkos-{version}.zip"
    out.parent.mkdir(exist_ok=True)
    with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED, compresslevel=9) as z:
        for item in PACKAGE:
            p = ROOT / item
            for f in sorted([p] if p.is_file() else p.rglob("*")):
                if f.is_file() and not f.name.startswith("."):
                    z.write(f, f.relative_to(ROOT).as_posix())
    print(f"package: {out.relative_to(ROOT)} ({out.stat().st_size // 1024} KB)")


if __name__ == "__main__":
    icons()
    if "--icons" not in sys.argv:
        package()

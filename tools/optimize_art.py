# -*- coding: utf-8 -*-
"""
optimize_art.py -- shrink the campaign art for the mobile web build.

What it does
------------
1. Moves the source PNG backgrounds from assets/art/ to backups/art-src/
   (backups/ is gitignored, the PNGs are not shipped any more).
2. Writes assets/art/<name>.jpg for every background: 1600x900, quality 82-85,
   optimize=True. Target <= 350 KB per file.
3. Sector thumbnails: assets/art/sector-NN.jpg at 512x512, quality 82-85,
   optimize=True, target <= 90 KB. The PNG source moves to backups/art-src/.
4. Keeps the seamless textures as PNG. Only files over 200 KB are touched:
   re-saved with optimize=True and, if needed, downscaled to 768x768 through a
   3x3 periodic tile so the wrap-around seam stays intact.
5. Moves the assets/art/_raw/ working folder to backups/art-src/_raw/ so the
   shipped folder holds nothing but the files the game loads.
6. Updates assets/art/manifest.json additively: every processed entry gets
   "optimized", "bytes" (new size on disk), "bytes_src" and "src_moved_to";
   the raw dump is recorded under "raw_sources".
7. Prints a before/after table.

Run from anywhere:
    python tools/optimize_art.py            # do the work
    python tools/optimize_art.py --dry-run  # report only, touch nothing
    python tools/optimize_art.py --check    # re-measure what is on disk now

No network, ASCII only.
"""

import argparse
import io
import json
import os
import shutil
import sys

from PIL import Image
import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ART = os.path.join(ROOT, "assets", "art")
BACKUP = os.path.join(ROOT, "backups", "art-src")
MANIFEST = os.path.join(ART, "manifest.json")

BACKGROUNDS = ["menu-bg", "map-bg", "shop-bg", "victory-bg"]
TEXTURES = ["tex-paper", "tex-sand", "tex-metal"]
SECTORS = ["sector-01"]
RAW_DIR = os.path.join(ART, "_raw")

BG_WIDTH = 1600
BG_HEIGHT = 900
BG_QUALITIES = [85, 84, 83, 82]
BG_MAX_BYTES = 350 * 1024

TEX_MAX_BYTES = 200 * 1024
TEX_SIDES = [768, 704, 640]
# a wrap-around step below this many grey levels is invisible on a panel
SEAM_OK_GREY = 1.5

SECTOR_SIDE = 512
SECTOR_QUALITIES = [85, 84, 83, 82]
SECTOR_MAX_BYTES = 90 * 1024

KB = 1024.0


def rel(path):
    return os.path.relpath(path, ROOT).replace("\\", "/")


def size_of(path):
    return os.path.getsize(path) if os.path.exists(path) else 0


def fmt(n):
    return "%.0f KB" % (n / KB)


# ---------------------------------------------------------------- seam check

def seam_report(im):
    """Wrap-around edge difference, in grey levels.

    'wrap' is what a viewer sees when the tile repeats; 'inner' is a normal
    neighbour step inside the tile. Ratio is only meaningful on busy textures:
    on flat paper noise the interior step is ~0.01 grey and the ratio explodes
    while the absolute seam is still invisible.
    """
    a = np.asarray(im.convert("L"), dtype=np.float32)
    wrap_x = float(np.abs(a[:, 0] - a[:, -1]).mean())
    wrap_y = float(np.abs(a[0, :] - a[-1, :]).mean())
    inner_x = float(np.abs(np.diff(a, axis=1)).mean()) or 1e-6
    inner_y = float(np.abs(np.diff(a, axis=0)).mean()) or 1e-6
    return {
        "wrap_x": wrap_x,
        "wrap_y": wrap_y,
        "inner_x": inner_x,
        "inner_y": inner_y,
        "ratio_x": wrap_x / inner_x,
        "ratio_y": wrap_y / inner_y,
        "seamless": max(wrap_x, wrap_y) <= SEAM_OK_GREY,
    }


def resize_seamless(im, side):
    """Resize a tileable image without breaking the wrap: periodic 3x3 tile,
    resize, crop the centre tile."""
    w, h = im.size
    big = Image.new(im.mode, (w * 3, h * 3))
    for y in range(3):
        for x in range(3):
            big.paste(im, (x * w, y * h))
    big = big.resize((side * 3, side * 3), Image.LANCZOS)
    return big.crop((side, side, side * 2, side * 2))


# ---------------------------------------------------------------- backgrounds

def encode_jpeg(src_path, out_path, size, qualities, max_bytes, write=True):
    """Write a JPEG: best quality from `qualities` that fits `max_bytes`.

    Chroma subsampling is tried 4:4:4 first so the thick ink outlines stay
    crisp; 4:2:0 is only the fallback when a quality step would overshoot.
    With write=False nothing is saved, the size is only measured.
    """
    im = Image.open(src_path).convert("RGB")
    if im.size != size:
        im = im.resize(size, Image.LANCZOS)
    smallest = None
    for q in qualities:
        for sub in (0, 2):
            buf = io.BytesIO()
            im.save(buf, "JPEG", quality=q, optimize=True, subsampling=sub)
            data = buf.getvalue()
            if smallest is None or len(data) < len(smallest[1]):
                smallest = (q, data, sub)
            if len(data) <= max_bytes:
                if write:
                    with open(out_path, "wb") as fh:
                        fh.write(data)
                return q, len(data), im.size, sub
    # nothing fit: ship the smallest thing we produced
    q, data, sub = smallest
    if write:
        with open(out_path, "wb") as fh:
            fh.write(data)
    return q, len(data), im.size, sub


def encode_bg(src_path, out_path, write=True):
    return encode_jpeg(src_path, out_path, (BG_WIDTH, BG_HEIGHT), BG_QUALITIES, BG_MAX_BYTES, write)


# ---------------------------------------------------------------- textures

def optimize_texture(path, dry_run=False):
    """Return dict describing what happened to one texture."""
    info = {"resized": False, "quality_notes": [], "before": size_of(path)}
    im = Image.open(path).convert("RGB")
    info["size_before"] = im.size
    seam_before = seam_report(im)

    if info["before"] <= TEX_MAX_BYTES:
        info["action"] = "kept as is (already <= 200 KB)"
        info["after"] = info["before"]
        info["size_after"] = im.size
        info["seam"] = seam_before
        return info

    # first try: same pixels, just optimize=True
    candidate = io.BytesIO()
    im.save(candidate, "PNG", optimize=True)
    best = candidate.getvalue()
    info["quality_notes"].append("optimize=True at %dx%d -> %s" % (im.size[0], im.size[1], fmt(len(best))))

    best_im = im
    best_seam = seam_before
    if len(best) > TEX_MAX_BYTES and min(im.size) > min(TEX_SIDES):
        for side in TEX_SIDES:
            small = resize_seamless(im, side)
            seam_small = seam_report(small)
            ok = seam_small["seamless"] and max(seam_small["wrap_x"], seam_small["wrap_y"]) <= max(
                2.0 * max(seam_before["wrap_x"], seam_before["wrap_y"]), SEAM_OK_GREY
            )
            buf2 = io.BytesIO()
            small.save(buf2, "PNG", optimize=True)
            data2 = buf2.getvalue()
            info["quality_notes"].append(
                "resize %dx%d -> %dx%d (%s): seam %.2f/%.2f grey, seamless %s"
                % (
                    im.size[0], im.size[1], side, side, fmt(len(data2)),
                    seam_small["wrap_x"], seam_small["wrap_y"],
                    "yes" if ok else "NO",
                )
            )
            if not ok:
                info["quality_notes"].append("  rejected: wrap-around would become visible")
                continue
            if len(data2) > TEX_MAX_BYTES:
                continue
            best = data2
            best_im = small
            best_seam = seam_small
            info["resized"] = True
            break

    if len(best) > TEX_MAX_BYTES:
        info["quality_notes"].append("still %s > 200 KB target, kept the smaller variant" % fmt(len(best)))

    if not dry_run:
        with open(path, "wb") as fh:
            fh.write(best)

    info["action"] = "re-saved%s" % (" + downscaled" if info["resized"] else "")
    info["after"] = len(best)
    info["size_after"] = best_im.size
    info["seam"] = best_seam
    return info


# ---------------------------------------------------------------- manifest

def load_manifest():
    with open(MANIFEST, "r", encoding="utf-8") as fh:
        return json.load(fh)


def save_manifest(data):
    with open(MANIFEST, "w", encoding="utf-8") as fh:
        json.dump(data, fh, ensure_ascii=False, indent=2)
        fh.write("\n")


def manifest_entry(data, name):
    for item in data.get("files", []):
        if os.path.basename(item.get("file", "")) == name:
            return item
    return None


# ---------------------------------------------------------------- main

def main():
    ap = argparse.ArgumentParser(description="Compress campaign art for the web build")
    ap.add_argument("--dry-run", action="store_true", help="report only, touch nothing")
    ap.add_argument("--check", action="store_true", help="only measure what is on disk")
    args = ap.parse_args()

    if not os.path.isdir(ART):
        sys.exit("no such folder: %s" % ART)

    if args.check:
        total = 0
        print("%-18s %10s %12s" % ("file", "bytes", "note"))
        for name in sorted(os.listdir(ART)):
            p = os.path.join(ART, name)
            if os.path.isdir(p):
                continue
            n = size_of(p)
            total += n
            print("%-18s %10d %s" % (name, n, fmt(n)))
        print("assets/art total (no _raw): %d bytes (%s)" % (total, fmt(total)))
        return

    os.makedirs(BACKUP, exist_ok=True)
    rows = []
    manifest = load_manifest()

    # ---- 1+2: backgrounds -------------------------------------------------
    for name in BACKGROUNDS:
        png = os.path.join(ART, name + ".png")
        jpg = os.path.join(ART, name + ".jpg")
        moved_to = os.path.join(BACKUP, name + ".png")

        if os.path.exists(png):
            src_before = size_of(png)
            source = png
        elif os.path.exists(moved_to):
            src_before = size_of(moved_to)
            source = moved_to
        else:
            print("!! missing source for %s (no %s and no backup)" % (name, rel(png)))
            continue

        if os.path.exists(png) and not args.dry_run:
            shutil.move(png, moved_to)
        source = png if os.path.exists(png) else moved_to

        q, new_bytes, new_size, sub = encode_bg(source, jpg, write=not args.dry_run)
        rows.append((name, src_before, new_bytes,
                     "q%d %dx%d %s" % (q, new_size[0], new_size[1], "4:4:4" if sub == 0 else "4:2:0"),
                     rel(moved_to)))

        entry = manifest_entry(manifest, name + ".png")
        if entry is not None and not args.dry_run:
            entry["optimized"] = rel(jpg)
            entry["bytes_src"] = int(src_before)
            entry["bytes"] = int(new_bytes)
            entry["src_moved_to"] = rel(moved_to) if os.path.exists(moved_to) else None
            entry["optimized_format"] = "JPEG q%d %dx%d, %s, PIL optimize=True" % (
                q, new_size[0], new_size[1], "4:4:4" if sub == 0 else "4:2:0")

    # ---- 3: textures ------------------------------------------------------
    tex_rows = []
    for name in TEXTURES:
        png = os.path.join(ART, name + ".png")
        if not os.path.exists(png):
            print("!! missing texture %s" % rel(png))
            continue
        info = optimize_texture(png, dry_run=args.dry_run)
        tex_rows.append((name, info))

        entry = manifest_entry(manifest, name + ".png")
        if entry is not None and not args.dry_run:
            entry["optimized"] = rel(png)
            entry.setdefault("bytes_src", int(info["before"]))
            entry["bytes"] = int(size_of(png))
            entry["src_moved_to"] = None
            fmt_now = "PNG %dx%d, optimize=True%s" % (
                info["size_after"][0], info["size_after"][1],
                ", downscale via periodic 3x3 tile" if info["resized"] else "",
            )
            # a previous run already downscaled it: keep that fact on record
            if "downscale" in (entry.get("optimized_format") or "") and not info["resized"]:
                fmt_now = entry["optimized_format"]
            entry["optimized_format"] = fmt_now
            entry["seam_check"] = {
                "wrap_grey_x": round(info["seam"]["wrap_x"], 3),
                "wrap_grey_y": round(info["seam"]["wrap_y"], 3),
                "seamless": bool(info["seam"]["seamless"]),
            }

    # ---- 3b: sector thumbnails -------------------------------------------
    sec_rows = []
    for name in SECTORS:
        png = os.path.join(ART, name + ".png")
        jpg = os.path.join(ART, name + ".jpg")
        moved_to = os.path.join(BACKUP, name + ".png")

        if os.path.exists(png):
            src_before = size_of(png)
            source = png
        elif os.path.exists(moved_to):
            src_before = size_of(moved_to)
            source = moved_to
        else:
            print("!! missing source for %s (no %s and no backup)" % (name, rel(png)))
            continue

        if os.path.exists(png) and not args.dry_run:
            shutil.move(png, moved_to)
        source = png if os.path.exists(png) else moved_to

        q, new_bytes, new_size, sub = encode_jpeg(
            source, jpg, (SECTOR_SIDE, SECTOR_SIDE), SECTOR_QUALITIES,
            SECTOR_MAX_BYTES, write=not args.dry_run,
        )
        sec_rows.append((name, src_before, new_bytes,
                         "q%d %dx%d %s" % (q, new_size[0], new_size[1], "4:4:4" if sub == 0 else "4:2:0")))

        entry = manifest_entry(manifest, name + ".png")
        if entry is not None and not args.dry_run:
            entry["optimized"] = rel(jpg)
            entry["bytes_src"] = int(src_before)
            entry["bytes"] = int(new_bytes)
            entry["src_moved_to"] = rel(moved_to) if os.path.exists(moved_to) else None
            entry["optimized_format"] = "JPEG q%d %dx%d, %s, PIL optimize=True" % (
                q, new_size[0], new_size[1], "4:4:4" if sub == 0 else "4:2:0")
            entry["status"] = "ok"

    # ---- 3c: raw dump out of the shipped folder --------------------------
    raw_info = None
    if os.path.isdir(RAW_DIR):
        raw_files = sorted(os.listdir(RAW_DIR))
        raw_bytes = sum(size_of(os.path.join(RAW_DIR, f)) for f in raw_files)
        dest = os.path.join(BACKUP, "_raw")
        raw_info = {
            "moved_to": rel(dest),
            "files": raw_files,
            "bytes": int(raw_bytes),
            "moved": True,
        }
        if not args.dry_run:
            os.makedirs(BACKUP, exist_ok=True)
            if os.path.isdir(dest):
                dest = os.path.join(BACKUP, "_raw_%d" % __import__("time").time())
            shutil.move(RAW_DIR, dest)
            raw_info["moved_to"] = rel(dest)
            manifest["raw_sources"] = raw_info
            manifest["raw_sources"]["note"] = (
                "assets/art/_raw/ (the 1024x1024 GigaChat originals) is a working folder: "
                "it was moved out of the shipped art folder to %s, which is gitignored. "
                "Safe to delete once the sector art is finalised." % rel(dest)
            )

    if not args.dry_run:
        manifest["optimization"] = {
            "script": "tools/optimize_art.py",
            "run_at": __import__("datetime").date.today().isoformat(),
            "backgrounds": "JPEG, 1600x900, quality 82-85, optimize=True",
            "sectors": "JPEG, 512x512, quality 82-85, optimize=True",
            "textures": "PNG optimize=True, downscale to 768x768 only above 200 KB",
            "sources": "backups/art-src/ (gitignored)",
        }
        save_manifest(manifest)

    # ---- report -----------------------------------------------------------
    print("")
    print("backgrounds")
    print("%-12s %12s %12s %8s  %s" % ("name", "png before", "jpg after", "ratio", "settings"))
    tot_b = tot_a = 0
    for name, before, after, settings, _ in rows:
        tot_b += before
        tot_a += after
        ratio = ("%.0f%%" % (100.0 * after / before)) if before and after else "-"
        print("%-12s %12s %12s %8s  %s" % (name, fmt(before), fmt(after), ratio, settings))
    print("%-12s %12s %12s" % ("TOTAL", fmt(tot_b), fmt(tot_a)))

    print("")
    print("textures")
    for name, info in tex_rows:
        print("%-12s %9s -> %9s  %s" % (name, fmt(info["before"]), fmt(info["after"]), info["action"]))
        for note in info["quality_notes"]:
            print("             %s" % note)
        print("             size %dx%d -> %dx%d, wrap-around seam %.2f / %.2f grey levels (%s)" % (
            info["size_before"][0], info["size_before"][1],
            info["size_after"][0], info["size_after"][1],
            info["seam"]["wrap_x"], info["seam"]["wrap_y"],
            "seamless" if info["seam"]["seamless"] else "SEAM"))

    print("")
    print("sectors")
    tot_sb = tot_sa = 0
    for name, before, after, settings in sec_rows:
        tot_sb += before
        tot_sa += after
        ratio = ("%.0f%%" % (100.0 * after / before)) if before and after else "-"
        print("%-12s %12s %12s %8s  %s" % (name, fmt(before), fmt(after), ratio, settings))
    if sec_rows:
        print("%-12s %12s %12s" % ("TOTAL", fmt(tot_sb), fmt(tot_sa)))

    if raw_info is not None:
        print("")
        print("raw dump : %d files, %s -> %s%s" % (
            len(raw_info["files"]), fmt(raw_info["bytes"]), raw_info["moved_to"],
            "  (dry run, left in place)" if args.dry_run else ""))

    if not args.dry_run:
        total = 0
        for name in sorted(os.listdir(ART)):
            p = os.path.join(ART, name)
            if os.path.isfile(p):
                total += size_of(p)
        print("")
        print("assets/art total (no _raw): %d bytes (%s)" % (total, fmt(total)))


if __name__ == "__main__":
    main()

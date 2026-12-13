#!/usr/bin/env python
# -*- coding: utf-8 -*-
"""
tts_scene_fish.py - generate the intro / finale voice lines with Fish Audio.

Reads the scene script (tools/voice3_script.json), renders every line with the
Fish Audio TTS API (free model, Russian voices) and writes one MP3 per role:

  assets/audio/voice3/raw/<role>.mp3      e.g. f-1.mp3 ... m-4.mp3

It also writes the prep map ({"role": "absolute path"}) so the rest of the
pipeline can run unchanged:

  python tools/tts_scene_fish.py
  python tools/prep_voice3.py --map tools/voice3_map_fish.json
  python tools/radio_voice3.py          # only the f-* lines, radio chain
  python tools/build_scene_audio.py     # intro-full / finale-full + timing.json

The API key is read from %USERPROFILE%\\.config\\gigachat\\credentials.txt
(the FISH_AUDIO_KEY=... line) and never printed.

Usage:
  python tools/tts_scene_fish.py --check
  python tools/tts_scene_fish.py
  python tools/tts_scene_fish.py --only f-1 m-1 --force

ASCII only in this file; Russian text lives in the JSON script.
"""

import argparse
import json
import os
import sys
import time

import requests

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
REPO_ROOT = os.path.dirname(SCRIPT_DIR)
SCRIPT_JSON = os.path.join(SCRIPT_DIR, "voice3_script.json")
DEFAULT_OUT = os.path.join(REPO_ROOT, "assets", "audio", "voice3", "raw")
DEFAULT_MAP = os.path.join(SCRIPT_DIR, "voice3_map_fish.json")
KEY_FILE = os.path.join(os.path.expanduser("~"), ".config", "gigachat", "credentials.txt")

API_URL = "https://api.fish.audio/v1/tts"
MIN_MP3_BYTES = 5000
RETRY_STATUSES = (429, 500, 502, 503, 504)


def read_key():
    if not os.path.isfile(KEY_FILE):
        sys.exit("ERROR: key file not found: %s" % KEY_FILE)
    with open(KEY_FILE, "r", encoding="utf-8", errors="replace") as fh:
        for line in fh:
            line = line.strip()
            if line.startswith("FISH_AUDIO_KEY"):
                _name, _sep, value = line.partition("=")
                value = value.strip().strip('"').strip("'")
                if value:
                    return value
    sys.exit("ERROR: FISH_AUDIO_KEY not found in %s" % KEY_FILE)


def load_script(path):
    with open(path, "r", encoding="utf-8") as fh:
        cfg = json.load(fh)
    for key in ("model", "voices", "scenes"):
        if key not in cfg:
            sys.exit("ERROR: %s has no '%s'" % (path, key))
    return cfg


def scene_lines(cfg):
    rows = []
    for scene, lines in cfg["scenes"].items():
        for line in lines:
            row = dict(line)
            row["scene"] = scene
            rows.append(row)
    return rows


def looks_like_mp3(data):
    if len(data) < MIN_MP3_BYTES:
        return False
    head = data[:4]
    return head[:3] == b"ID3" or (head[0] == 0xFF and (head[1] & 0xE0) == 0xE0)


def synth_line(key, cfg, row):
    voice = cfg["voices"].get(row["speaker"])
    if not voice:
        raise RuntimeError("unknown speaker %r for role %s" % (row["speaker"], row["role"]))
    payload = {
        "text": row["text"],
        "reference_id": voice["ref"],
        "format": "mp3",
        "normalize": True,
        "language": cfg.get("language", "ru"),
        "temperature": voice.get("temperature", 0.7),
        "prosody": {
            "speed": voice.get("speed", 1.0),
            "volume": 0,
            "normalize_loudness": True,
        },
    }
    headers = {
        "Authorization": "Bearer " + key,
        "Content-Type": "application/json",
        "model": cfg["model"],
    }

    last = None
    for attempt in range(4):
        try:
            resp = requests.post(API_URL, headers=headers, json=payload, timeout=180)
        except requests.RequestException as exc:
            last = "network: %s" % exc
        else:
            if resp.status_code == 200:
                data = resp.content
                if looks_like_mp3(data):
                    return data
                last = "bad audio payload (%d bytes)" % len(data)
                if data[:1] == b"{":
                    last = "json instead of audio: %s" % data[:300].decode("utf-8", "replace")
            else:
                last = "HTTP %d: %s" % (resp.status_code, resp.text[:300])
                if resp.status_code not in RETRY_STATUSES:
                    raise RuntimeError("%s: %s" % (row["role"], last))
        time.sleep(2 + attempt * 3)
    raise RuntimeError("%s: %s" % (row["role"], last))


def main(argv=None):
    ap = argparse.ArgumentParser(description="Generate scene voice lines with Fish Audio.")
    ap.add_argument("--script", default=SCRIPT_JSON, help="scene script JSON")
    ap.add_argument("--out-dir", default=DEFAULT_OUT, help="raw mp3 output folder")
    ap.add_argument("--map", default=DEFAULT_MAP, help="prep map JSON to write")
    ap.add_argument("--only", nargs="*", default=None, help="render only these roles")
    ap.add_argument("--force", action="store_true", help="re-render lines that already exist")
    ap.add_argument("--check", action="store_true", help="print the plan, render nothing")
    args = ap.parse_args(argv)

    cfg = load_script(os.path.abspath(args.script))
    rows = scene_lines(cfg)
    if args.only:
        wanted = set(args.only)
        unknown = wanted - {r["role"] for r in rows}
        if unknown:
            sys.exit("ERROR: unknown roles: %s" % ", ".join(sorted(unknown)))
        rows = [r for r in rows if r["role"] in wanted]

    out_dir = os.path.abspath(args.out_dir)
    print("Script: %s" % os.path.relpath(os.path.abspath(args.script), REPO_ROOT))
    print("Model:  %s" % cfg["model"])
    print("Lines:  %d" % len(rows))
    for r in rows:
        print("  %-4s %-7s %-6s %s"
              % (r["role"], r["speaker"], r["scene"],
                 r["text"][:70] + ("..." if len(r["text"]) > 70 else "")))
    if args.check:
        return 0

    key = read_key()
    if not os.path.isdir(out_dir):
        os.makedirs(out_dir)

    mapping = {}
    done = 0
    for r in rows:
        path = os.path.join(out_dir, r["role"] + ".mp3")
        mapping[r["role"]] = path.replace("\\", "/")
        if os.path.isfile(path) and not args.force:
            print("  [skip] %s (exists, %.1f kB)" % (r["role"], os.path.getsize(path) / 1024.0))
            continue
        data = synth_line(key, cfg, r)
        with open(path, "wb") as fh:
            fh.write(data)
        done += 1
        print("  [ok]   %s  %6.1f kB" % (r["role"], len(data) / 1024.0))

    with open(args.map, "w", encoding="utf-8") as fh:
        json.dump(mapping, fh, indent=2, ensure_ascii=True)
        fh.write("\n")
    print("Rendered %d line(s); map: %s"
          % (done, os.path.relpath(os.path.abspath(args.map), REPO_ROOT)))
    return 0


if __name__ == "__main__":
    sys.exit(main())

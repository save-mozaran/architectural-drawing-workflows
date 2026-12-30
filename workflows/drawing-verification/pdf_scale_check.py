"""Measure the scale of vector drawings in an exported PDF against their SVG source.

    python pdf_scale_check.py config.json

Vertices of the SVG are moved to where they should be on the page. The nearest PDF vertex is found for each one,
and a least-squares fit gives the scale that was really printed. See tests/ for a complete config.
"""
import argparse
import json
import re
from pathlib import Path

import numpy as np
import pdfplumber
from lxml import etree
from scipy.spatial import cKDTree

MM = 25.4 / 72


def pdf_vertices(page):
    """vertices of all vector objects, in mm from the top left corner of the page"""
    points = []
    for o in page.lines + page.curves + page.rects:
        points += o.get("pts") or [(o["x0"], o["top"]), (o["x1"], o["bottom"])]
    return np.array(points, float).reshape(-1, 2) * MM


def svg_vertices(path, groups):
    root = etree.parse(str(path)).getroot()
    out = []
    for g in groups:
        found = [e for e in root.iter() if e.get("id") == g]
        if not found:
            raise ValueError(f"group {g!r} not found in {path}")
        for e in found[0].iter():
            v = [float(x) for x in re.split(r"[ ,]+", (e.get("points") or "").strip()) if x]
            out += zip(v[::2], v[1::2])
    return np.array(out, float).reshape(-1, 2)


def measure(vertices, item, search_mm=0.15):
    """item: x, y (mm) of the frame, crop (x0, y0, x1, y1 in SVG units), model_mm_per_unit, denominator"""
    x0, y0, x1, y1 = item["crop"]
    m = item.get("margin", 20)
    source = svg_vertices(item["svg"], item["groups"])
    source = source[(source[:, 0] > x0 + m) & (source[:, 0] < x1 - m) & (source[:, 1] > y0 + m) & (source[:, 1] < y1 - m)]
    k = item["model_mm_per_unit"] / item["denominator"]
    expected = np.c_[item["x"] + k * (source[:, 0] - x0), item["y"] + k * (source[:, 1] - y0)]
    if len(vertices) == 0 or len(expected) == 0:
        return dict(points=len(expected), found=0.0)
    distance, index = cKDTree(vertices).query(expected)
    ok = distance < search_mm
    result = dict(points=len(expected), found=float(ok.mean()))
    if ok.sum() >= 3:
        fit = np.linalg.lstsq(np.c_[expected[ok], np.ones(ok.sum())], vertices[index[ok]], rcond=None)[0]
        result.update(median_mm=float(np.median(distance[ok])), scale_x=item["denominator"] / float(fit[0, 0]), scale_y=item["denominator"] / float(fit[1, 1]))
    return result


def check(config, base="."):
    base, out = Path(base), []
    with pdfplumber.open(base / config["pdf"]) as pdf:
        cache = {}
        for item in config["drawings"]:
            n = item["page"]
            if n not in cache:
                cache[n] = pdf_vertices(pdf.pages[n - 1])
            r = measure(cache[n], dict(item, svg=base / item["svg"]))
            den = item["denominator"]
            r["ok"] = r["found"] >= config.get("min_found", 0.9) and "scale_x" in r and max(abs(r["scale_x"] / den - 1), abs(r["scale_y"] / den - 1)) <= config.get("tolerance", 0.001)
            out.append(dict(id=item["id"], denominator=den, **r))
    return out


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("config")
    a = ap.parse_args()
    with open(a.config, encoding="utf-8") as f:
        results = check(json.load(f), Path(a.config).parent)
    print(json.dumps(results, indent=1))
    raise SystemExit(0 if all(r["ok"] for r in results) else 1)


if __name__ == "__main__":
    main()

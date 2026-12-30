"""Measure how far vector linework lies from the edges in a render's normal pass.

    python alignment_check.py lines.json normal.png result.json [--grid 8,5] [--exclude-layer Glass]

lines.json is a list of {"points": [...], "layer": "...", "behind_glass": false}. Coordinates are pixels.
The image is divided into a grid. In each cell, the window with the most corner-like linework is compared
with the edges of the normal pass by normalised cross-correlation. Measurement only: lines are never moved.
"""
import argparse
import json
import math

import cv2
import numpy as np

from lines import sample

ORIENTATIONS = 4


def edge_map(normal, threshold):
    n = normal.astype(np.int16)
    e = np.zeros(n.shape[:2], np.float32)
    e[:, 1:] += np.abs(n[:, 1:] - n[:, :-1]).sum(2) > threshold
    e[1:] += np.abs(n[1:] - n[:-1]).sum(2) > threshold
    return cv2.GaussianBlur(np.minimum(e, 1), (0, 0), 1.2)


def rasterise(lines, height, width):
    """one layer per line direction, one pixel wide"""
    out = np.zeros((ORIENTATIONS, height, width), np.float32)
    for line in lines:
        p = np.array(line["points"], float)
        q = sample(p, max(2, int(np.linalg.norm(p[-1] - p[0]) * 1.5) + 2))
        d = np.gradient(q, axis=0)
        b = ((np.degrees(np.arctan2(d[:, 1], d[:, 0])) % 180) / (180 / ORIENTATIONS)).astype(int) % ORIENTATIONS
        x, y = np.round(q[:, 0]).astype(int), np.round(q[:, 1]).astype(int)
        ok = (x >= 0) & (x < width) & (y >= 0) & (y < height)
        out[b[ok], y[ok], x[ok]] = 1
    return out


def pick_windows(raster, edges, grid, window, radius, min_line, min_edge):
    height, width = edges.shape
    points = []
    for j in range(grid[1]):
        for i in range(grid[0]):
            best = None
            for y in range(int(height * j / grid[1]) + radius, int(height * (j + 1) / grid[1]) - window - radius, 24):
                for x in range(int(width * i / grid[0]) + radius, int(width * (i + 1) / grid[0]) - window - radius, 24):
                    # the second strongest direction is high only where lines of two directions meet
                    score = sorted(r[y:y + window, x:x + window].sum() for r in raster)[-2]
                    if score > min_line and edges[y:y + window, x:x + window].mean() > min_edge and (best is None or score > best[0]):
                        best = (score, x, y)
            if best:
                points.append(best[1:])
    return points


def subpixel(a, b, c):
    return 0.5 * (a - c) / (a - 2 * b + c + 1e-9)


def check(lines, normal, grid=(8, 5), exclude_layers=(), window=72, radius=10, edge_threshold=40, min_score=0.35, min_line=25, min_edge=0.02):
    height, width = normal.shape[:2]
    used = [s for s in lines if not any(k in s.get("layer", "") for k in exclude_layers)]
    edges = edge_map(normal, edge_threshold)
    raster = rasterise(used, height, width)
    drawn = cv2.GaussianBlur(np.minimum(raster.sum(0), 1), (0, 0), 1.2)
    results = []
    for x, y in pick_windows(raster, edges, grid, window, radius, min_line, min_edge):
        cx, cy = x + window / 2, y + window / 2
        r = cv2.matchTemplate(edges[y - radius:y + window + radius, x - radius:x + window + radius], drawn[y:y + window, x:x + window], cv2.TM_CCOEFF_NORMED)
        _, score, _, (px, py) = cv2.minMaxLoc(r)
        if px in (0, 2 * radius) or py in (0, 2 * radius):  # best match on the border: no usable measurement
            results.append(dict(x=cx, y=cy, ok=False, score=float(score)))
            continue
        dx = px - radius + subpixel(r[py, px - 1], r[py, px], r[py, px + 1])
        dy = py - radius + subpixel(r[py - 1, px], r[py, px], r[py + 1, px])
        near = min(used, key=lambda s: min(math.hypot(p[0] - cx, p[1] - cy) for p in s["points"]))
        results.append(dict(x=cx, y=cy, dx=float(dx), dy=float(dy), error=float(math.hypot(dx, dy)), score=float(score), ok=bool(score > min_score),
                            layer=near.get("layer", ""), behind_glass=bool(near.get("behind_glass", False))))
    good = [r["error"] for r in results if r["ok"]]
    summary = dict(lines_used=len(used), lines_excluded=len(lines) - len(used), points_tested=len(results), points_valid=len(good))
    if good:
        e = np.array(good)
        summary.update(mean_px=float(e.mean()), median_px=float(np.median(e)), rms_px=float(np.sqrt((e**2).mean())), max_px=float(e.max()), within_2px=int((e <= 2).sum()))
    return dict(summary=summary, points=results)


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("lines")
    ap.add_argument("normal")
    ap.add_argument("result")
    ap.add_argument("--grid", default="8,5")
    ap.add_argument("--exclude-layer", action="append", default=[], help="part of a layer name; lines on it are not measured")
    a = ap.parse_args()
    normal = cv2.imread(a.normal)
    if normal is None:
        ap.error(f"cannot read {a.normal}")
    with open(a.lines, encoding="utf-8") as f:
        lines = json.load(f)
    out = check(lines, normal, tuple(int(v) for v in a.grid.split(",")), a.exclude_layer)
    with open(a.result, "w", encoding="utf-8") as f:
        json.dump(out, f, indent=1, ensure_ascii=False)
    print(json.dumps(out["summary"]))


if __name__ == "__main__":
    main()

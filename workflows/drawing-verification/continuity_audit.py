"""Find linework that disappeared during clean-up without a recorded reason.

    python continuity_audit.py source.json kept.json excluded.json result.json --size 3840,2160

Every point of the source lines (0.5 px steps) must lie on a kept line or on a line that was excluded on purpose.
What is left is reported as unexplained. Each file is a list of {"points": [...], "class": "..."}; only the source needs a class.
"""
import argparse
import json
from collections import Counter

import cv2
import numpy as np

from lines import polygon_length, sample


def distance_map(lines, width, height):
    m = np.ones((height, width), np.uint8)
    for s in lines:
        p = s["points"]
        q = np.round(sample(p, max(2, int(polygon_length(p) * 2) + 1))).astype(int)
        ok = (q[:, 0] >= 0) & (q[:, 0] < width) & (q[:, 1] >= 0) & (q[:, 1] < height)
        m[q[ok, 1], q[ok, 0]] = 0
    return cv2.distanceTransform(m, cv2.DIST_L2, 5)


def audit(source, kept, excluded, size, kept_tol=1.0, excluded_tol=1.6, min_loss=0.9):
    width, height = size
    to_kept = distance_map(kept, width, height)
    to_excluded = distance_map(excluded, width, height) if excluded else np.full((height, width), np.inf, np.float32)
    total, lost, pieces = Counter(), Counter(), []
    for s in source:
        length = polygon_length(s["points"])
        q = sample(s["points"], max(2, int(length * 2) + 1))
        step = length / max(1, len(q) - 1)
        x, y = q[:, 0].astype(int), q[:, 1].astype(int)
        inside = (x >= 0) & (x < width) & (y >= 0) & (y < height)
        if not inside.any():
            continue
        q = q[inside]
        xi = np.clip(np.round(q[:, 0]).astype(int), 0, width - 1)
        yi = np.clip(np.round(q[:, 1]).astype(int), 0, height - 1)
        missing = (to_kept[yi, xi] > kept_tol) & (to_excluded[yi, xi] > excluded_tol)
        name = s.get("class", "")
        total[name] += len(q) * step
        n = missing.sum() * step
        if n > min_loss:
            lost[name] += n
            pieces.append(dict(x=round(float(q[missing][:, 0].mean())), y=round(float(q[missing][:, 1].mean())), px=round(float(n), 1), **{"class": name}))
    return dict(total_px={k: round(float(v)) for k, v in total.items()}, unexplained_px={k: round(float(v), 1) for k, v in lost.items()},
                pieces=sorted(pieces, key=lambda p: -p["px"]))


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    for n in ("source", "kept", "excluded", "result"):
        ap.add_argument(n)
    ap.add_argument("--size", required=True, help="image width,height in pixels")
    a = ap.parse_args()
    data = []
    for p in (a.source, a.kept, a.excluded):
        with open(p, encoding="utf-8") as f:
            data.append(json.load(f))
    out = audit(*data, tuple(int(v) for v in a.size.split(",")))
    with open(a.result, "w", encoding="utf-8") as f:
        json.dump(out, f, indent=1, ensure_ascii=False)
    print(json.dumps({k: v for k, v in out.items() if k != "pieces"}), len(out["pieces"]), "pieces")


if __name__ == "__main__":
    main()

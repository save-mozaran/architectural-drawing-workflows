"""Clean up 2D linework taken from a hidden-line drawing.

A path is a sequence of (x, y) points. Units are whatever the drawing uses;
the default tolerances were chosen for drawing units of about 1/12 mm on paper.
Nothing is traced from images and short lines are not deleted wholesale.
"""
import math

import numpy as np


def path_length(path):
    return float(np.hypot(*np.diff(np.asarray(path, float), axis=0).T).sum())


def dedupe(paths, tol=0.6):
    """Keep one of several copies of the same curve (coincident edges, front and back faces)."""
    seen, out = {}, []
    for q in sorted((np.asarray(p, float) for p in paths), key=path_length, reverse=True):
        a, b = q[0], q[-1]
        m = q[len(q) // 2] if len(q) > 2 else (a + b) / 2
        length = path_length(q)
        cell = tuple(np.floor(((a + b) / 2) / 3).astype(int))
        if any(_same_curve(a, b, m, length, other, tol) for other in _neighbours(seen, cell)):
            continue
        seen.setdefault(cell, []).append((a, b, m, length))
        out.append(q)
    return out


def _neighbours(cells, cell):
    for dx in (-1, 0, 1):
        for dy in (-1, 0, 1):
            yield from cells.get((cell[0] + dx, cell[1] + dy), ())


def _same_curve(a, b, m, length, other, tol):
    a2, b2, m2, length2 = other
    ends = min(np.hypot(*(a - a2)) + np.hypot(*(b - b2)), np.hypot(*(a - b2)) + np.hypot(*(b - a2)))
    return abs(length - length2) < 2 * tol and np.hypot(*(m - m2)) < 1.5 * tol and ends < 2 * tol


def merge_straight(paths, tol=0.6, occupied=None, angle_tol=0.004, min_run=12, join_gap=0.05, min_piece=0.8):
    """Merge collinear, overlapping straight runs into single lines.

    Paths of up to six points whose segments are all longer than ``min_run`` are split into
    straight runs; other paths are treated as curves and only deduplicated.
    ``occupied`` is a list shared between calls: parts already drawn by a stronger line class
    are cut away, and the new lines are appended to it in place.
    """
    curves, runs = [], []
    for q in paths:
        q = np.asarray(q, float)
        if len(q) == 2:
            runs.append((q[0], q[1]))
        elif len(q) <= 6 and all(np.hypot(*(q[i + 1] - q[i])) > min_run for i in range(len(q) - 1)):
            runs += [(q[i], q[i + 1]) for i in range(len(q) - 1)]
        else:
            curves.append(q)

    items = []  # angle, offset, start, end, direction, normal
    for a, b in runs:
        v = b - a
        if math.hypot(*v) < 1e-6:
            continue
        angle = math.atan2(v[1], v[0]) % math.pi
        if angle > math.pi - 1e-3:
            angle -= math.pi
        d = np.array([math.cos(angle), math.sin(angle)])
        n = np.array([-d[1], d[0]])
        s = sorted((float(a @ d), float(b @ d)))
        items.append([angle, float(((a + b) / 2) @ n), s[0], s[1], d, n])
    items.sort(key=lambda t: -(t[3] - t[2]))

    def same_line(i, j):
        if abs(i[0] - j[0]) > angle_tol:
            return False
        mid = i[4] * (i[2] + i[3]) / 2 + i[5] * i[1]
        return abs(float(mid @ j[5]) - j[1]) < tol

    def span_on(i, ref):
        """interval of line i measured along line ref"""
        p0 = i[4] * i[2] + i[5] * i[1]
        p1 = i[4] * i[3] + i[5] * i[1]
        return sorted((float(p0 @ ref[4]), float(p1 @ ref[4])))

    groups = []
    for it in items:
        for g in groups:
            if same_line(it, g[0]):
                r = g[0]
                g.append([r[0], r[1], *span_on(it, r), r[4], r[5]])
                break
        else:
            groups.append([it])

    out, drawn = [], []
    for g in groups:
        r = g[0]
        spans = sorted((x[2], x[3]) for x in g)
        merged = [list(spans[0])]
        for a, b in spans[1:]:
            if a <= merged[-1][1] + join_gap:
                merged[-1][1] = max(merged[-1][1], b)
            else:
                merged.append([a, b])
        cuts = [span_on(o, r) for o in (occupied or ()) if same_line(r, o)]
        for a, b in merged:
            pieces = [(a, b)]
            for c0, c1 in cuts:
                pieces = [t for x, y in pieces for t in ((x, min(y, c0)), (max(x, c1), y)) if t[1] - t[0] > min_piece]
            for x, y in pieces:
                out.append(np.array([r[4] * x + r[5] * r[1], r[4] * y + r[5] * r[1]]))
                drawn.append([r[0], r[1], x, y, r[4], r[5]])
    if occupied is not None:
        occupied += drawn
    return out + dedupe(curves, tol)


def chain(paths, tol=0.4, cosmin=0.80):
    """Join end-to-end pieces so that, for example, an arch becomes one continuous path.

    At a junction the piece that continues most smoothly is used; turns sharper than
    ``cosmin`` (cosine of the turning angle) are never joined.
    """
    pieces = [np.asarray(p, float) for p in paths]

    def key(q):
        return tuple(np.round(np.asarray(q) / tol).astype(int))

    ends = {}
    for i, p in enumerate(pieces):
        for e in (0, -1):
            ends.setdefault(key(p[e]), []).append((i, e))

    def near(q):
        k = key(q)
        for dx in (0, -1, 1):
            for dy in (0, -1, 1):
                yield from ends.get((k[0] + dx, k[1] + dy), ())

    used, out = [False] * len(pieces), []
    for i in range(len(pieces)):
        if used[i]:
            continue
        used[i] = True
        cur = pieces[i]
        for _ in range(2):  # extend one end, turn round, extend the other
            while True:
                t, best = cur[-1] - cur[-2], None
                for j, e in near(cur[-1]):
                    if used[j]:
                        continue
                    q = pieces[j] if e == 0 else pieces[j][::-1]
                    v = q[1] - q[0]
                    c = float(t @ v / (np.linalg.norm(t) * np.linalg.norm(v) + 1e-9))
                    if c > cosmin and (best is None or c > best[0]):
                        best = (c, j, q)
                if best is None:
                    break
                used[best[1]] = True
                cur = np.vstack([cur, best[2][1:]])
            cur = cur[::-1]
        out.append(cur)
    return out


def close_ring(ring):
    """Repeat the first point at the end if the loop is still open."""
    ring = np.asarray(ring, float)
    return ring if np.hypot(*(ring[0] - ring[-1])) < 1e-6 else np.vstack([ring, ring[:1]])


def long_side(ring, turn=55):
    """Longer continuous side of a slim closed strip, such as an arch frame.

    Corners are points where the direction changes by more than ``turn`` degrees.
    """
    ring = np.asarray(ring, float)
    if np.hypot(*(ring[0] - ring[-1])) < 1e-6:
        ring = ring[:-1]
    v = np.roll(ring, -1, 0) - ring
    ring = ring[np.hypot(*v.T) > 1e-6]
    n = len(ring)
    v = np.roll(ring, -1, 0) - ring
    angle = np.degrees(np.arctan2(v[:, 1], v[:, 0]))
    change = np.abs((angle - np.roll(angle, 1) + 180) % 360 - 180)
    corners = [i for i in range(n) if change[i] > turn]
    if len(corners) < 2:
        return close_ring(ring)
    sides = []
    for i, a in enumerate(corners):
        b = corners[(i + 1) % len(corners)]
        sides.append(ring[[(a + j) % n for j in range(((b - a) % n) + 1)]])
    return max(sides, key=path_length)

"""Shared line sampling. A line has 2 points (straight) or 4 points (cubic Bezier), in image pixels."""
import math

import numpy as np


def polygon_length(points):
    return sum(math.dist(points[k], points[k + 1]) for k in range(len(points) - 1))


def sample(points, count):
    p = np.asarray(points, float)
    t = np.linspace(0, 1, count)[:, None]
    if len(p) == 2:
        return p[0] + (p[1] - p[0]) * t
    if len(p) != 4:
        raise ValueError("a line needs 2 or 4 points")
    u = 1 - t
    return u**3 * p[0] + 3 * u * u * t * p[1] + 3 * u * t**2 * p[2] + t**3 * p[3]

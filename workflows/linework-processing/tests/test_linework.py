import math
import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import linework as lw


def arc(r, a0, a1, n=9):
    return [(r * math.cos(t), r * math.sin(t)) for t in np.linspace(a0, a1, n)]


def test_dedupe_keeps_one_copy_in_either_direction():
    line = [(0, 0), (100, 0)]
    assert len(lw.dedupe([line, line[::-1], [(0, 50), (80, 50)]])) == 2


def test_dedupe_keeps_close_parallel_lines():
    assert len(lw.dedupe([[(0, 0), (100, 0)], [(0, 3), (100, 3)]])) == 2


def test_merge_joins_overlapping_runs():
    out = lw.merge_straight([[(0, 0), (100, 0)], [(50, 0), (150, 0)]])
    assert len(out) == 1
    assert sorted(out[0][:, 0].round(6)) == [0, 150]


def test_merge_keeps_a_real_gap():
    assert len(lw.merge_straight([[(0, 0), (40, 0)], [(60, 0), (100, 0)]])) == 2


def test_occupied_parts_are_not_drawn_twice():
    occupied = []
    lw.merge_straight([[(0, 0), (60, 0)]], occupied=occupied)
    out = lw.merge_straight([[(0, 0), (100, 0)]], occupied=occupied)
    assert len(out) == 1
    assert sorted(out[0][:, 0].round(6)) == [60, 100]


def test_chain_joins_an_arch_into_one_path():
    parts = [arc(50, 0, math.pi / 3), arc(50, math.pi / 3, 2 * math.pi / 3)[::-1], arc(50, 2 * math.pi / 3, math.pi)]
    out = lw.chain(parts)
    assert len(out) == 1
    assert abs(lw.path_length(out[0]) - 50 * math.pi) < 0.5


def test_chain_does_not_turn_a_corner():
    assert len(lw.chain([[(0, 0), (10, 0)], [(10, 0), (10, 10)]])) == 2


def test_long_side_of_an_arch_frame():
    ring = arc(50, 0, math.pi, 40) + arc(46, math.pi, 0, 40)
    assert abs(lw.path_length(lw.long_side(ring)) - 50 * math.pi) < 0.5

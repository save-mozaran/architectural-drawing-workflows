import json
import sys
from pathlib import Path

import cv2
import numpy as np
import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import alignment_check
import continuity_audit
import pdf_scale_check

W, H = 640, 400
BOXES = [(80, 80, 180, 170), (260, 90, 380, 190), (460, 220, 580, 330), (120, 240, 230, 340)]


def box_lines(dx=0, dy=0):
    out = []
    for x0, y0, x1, y1 in BOXES:
        c = [(x0, y0), (x1, y0), (x1, y1), (x0, y1), (x0, y0)]
        out += [{"points": [[c[i][0] + dx, c[i][1] + dy], [c[i + 1][0] + dx, c[i + 1][1] + dy]], "layer": "Frame", "class": "frame"} for i in range(4)]
    return out


def normal_pass():
    img = np.full((H, W, 3), (255, 128, 128), np.uint8)
    for i, (x0, y0, x1, y1) in enumerate(BOXES):
        img[y0:y1, x0:x1] = [(128, 255, 128), (128, 128, 255)][i % 2]
    return img


def test_alignment_of_exact_lines():
    s = alignment_check.check(box_lines(), normal_pass(), grid=(2, 2))["summary"]
    assert s["points_valid"] == 4
    assert s["max_px"] < 0.5


@pytest.mark.parametrize("shift", [(3, 0), (0, -4), (3, -4)])
def test_alignment_reports_a_known_shift(shift):
    r = alignment_check.check(box_lines(*shift), normal_pass(), grid=(2, 2))
    ok = [p for p in r["points"] if p["ok"]]
    assert ok
    for p in ok:  # offset from the lines back to the image
        assert abs(p["dx"] + shift[0]) < 0.5 and abs(p["dy"] + shift[1]) < 0.5


def test_alignment_can_leave_a_layer_out():
    lines = box_lines() + [{"points": [[0, 0], [600, 390]], "layer": "Glass::Joint"}]
    assert alignment_check.check(lines, normal_pass(), grid=(2, 2), exclude_layers=["Glass"])["summary"]["lines_excluded"] == 1


def test_continuity_finds_only_the_unexplained_loss():
    source = box_lines()
    r = continuity_audit.audit(source, source[2:], source[1:2], (W, H))  # line 0 lost, line 1 excluded on purpose
    assert len(r["pieces"]) == 1
    assert (r["pieces"][0]["x"], r["pieces"][0]["y"]) == (130, 80)
    assert 90 < r["unexplained_px"]["frame"] <= 101


def test_continuity_is_clean_when_nothing_is_lost():
    curve = [{"points": [[50, 300], [90, 200], [150, 200], [190, 300]], "class": "arch"}]
    assert continuity_audit.audit(curve, curve, [], (W, H))["pieces"] == []


def test_continuity_counts_only_the_part_inside_the_image():
    line = [{"points": [[W - 100, 50], [W + 300, 50]], "class": "frame"}]
    assert abs(continuity_audit.audit(line, line, [], (W, H))["total_px"]["frame"] - 100) <= 1


def write_drawing(folder, factor=1.0):
    """an invented plan: 1 SVG unit = 50 mm in the model, placed at 1:200 on an A3 page"""
    from reportlab.pdfgen.canvas import Canvas
    pts = [(100, 100), (900, 100), (900, 500), (620, 500), (620, 380), (300, 380), (300, 500), (100, 500), (100, 100)]
    (folder / "plan.svg").write_text('<svg xmlns="http://www.w3.org/2000/svg"><g id="WALLS"><polyline points="%s"/></g></svg>' % " ".join(f"{x},{y}" for x, y in pts))
    pt, k = 72 / 25.4, 50 / 200 * factor
    c = Canvas(str(folder / "sheet.pdf"), pagesize=(420 * pt, 297 * pt))
    p = c.beginPath()
    for i, (x, y) in enumerate(pts):
        q = ((30 + k * x) * pt, (297 - 40 - k * y) * pt)
        p.moveTo(*q) if i == 0 else p.lineTo(*q)
    c.drawPath(p)
    c.save()
    config = {"pdf": "sheet.pdf", "drawings": [{"id": "plan", "page": 1, "svg": "plan.svg", "groups": ["WALLS"], "x": 30, "y": 40, "crop": [0, 0, 1000, 600], "margin": 0, "model_mm_per_unit": 50, "denominator": 200}]}
    (folder / "config.json").write_text(json.dumps(config))
    return config


def test_pdf_scale_of_a_correct_sheet(tmp_path):
    r = pdf_scale_check.check(write_drawing(tmp_path), tmp_path)[0]
    assert r["ok"] and r["found"] == 1.0
    assert abs(r["scale_x"] - 200) < 0.05 and abs(r["scale_y"] - 200) < 0.05


def test_pdf_scale_rejects_a_reduced_sheet(tmp_path):
    assert not pdf_scale_check.check(write_drawing(tmp_path, 0.97), tmp_path)[0]["ok"]


def test_pdf_scale_rejects_a_missing_drawing(tmp_path):
    config = write_drawing(tmp_path)
    from reportlab.pdfgen.canvas import Canvas
    c = Canvas(str(tmp_path / "sheet.pdf"))
    c.drawString(50, 50, "no drawing")
    c.save()
    assert not pdf_scale_check.check(config, tmp_path)[0]["ok"]

"""Create the fictional drawings and image used by scripts/project/content.jsxinc.

    pip install reportlab pillow
    python make_example_links.py
"""
import random
from pathlib import Path

from PIL import Image, ImageDraw
from reportlab.pdfgen.canvas import Canvas

ROOT = Path(__file__).resolve().parents[1] / "Links"
MM = 72 / 25.4


def drawing(name, w, h, draw):
    c = Canvas(str(ROOT / "Drawings" / name), pagesize=(w * MM, h * MM), pageCompression=1)
    c.scale(MM, MM)
    draw(c, w, h)
    c.save()


def hatch(c, w, y0, y1, count=400):
    """irregular ground hatch; gives the file enough content for the export size checks"""
    r = random.Random(1)
    c.setLineWidth(0.08)
    for _ in range(count):
        x, y = r.uniform(0, w - 4), r.uniform(y0, y1)
        c.line(x, y, x + r.uniform(1, 4), min(y1, y + r.uniform(0, 1.5)))


def plan(c, w, h):
    hatch(c, w, 0, 12)
    c.setLineWidth(0.1)
    for i in range(1, 48):  # floor grid
        c.line(i * w / 48, 0, i * w / 48, h)
    for i in range(1, 28):
        c.line(0, i * h / 28, w, i * h / 28)
    c.setLineWidth(1.5)
    c.rect(1, 1, w - 2, h - 2)
    c.line(w / 3, 1, w / 3, h * 0.6)


def section(c, w, h):
    hatch(c, w, 0, 10)
    c.setLineWidth(0.8)
    c.line(0, 10, w, 10)
    c.setLineWidth(0.4)
    for i in range(11):
        x = 10 + i * (w - 20) / 10
        c.line(x, 10, x, 60)
        if i < 10:
            x2 = x + (w - 20) / 10
            c.line(x, 60, (x + x2) / 2, 78)
            c.line((x + x2) / 2, 78, x2, 60)


def main():
    for d in ("Drawings", "Renderings"):
        (ROOT / d).mkdir(parents=True, exist_ok=True)
    drawing("plan_1-200.pdf", 240, 140, plan)
    drawing("section_1-100.pdf", 300, 90, section)
    im = Image.new("RGB", (3200, 1800), (236, 238, 240))
    d = ImageDraw.Draw(im)
    d.rectangle((0, 1300, 3200, 1800), fill=(205, 208, 211))
    for i in range(8):
        d.polygon([(400 + i * 300, 900), (550 + i * 300, 650), (700 + i * 300, 900), (700 + i * 300, 1300), (400 + i * 300, 1300)], fill=(150, 178, 202), outline=(30, 100, 160), width=8)
    im.save(ROOT / "Renderings" / "example_image.png")
    print("written to", ROOT)


if __name__ == "__main__":
    main()

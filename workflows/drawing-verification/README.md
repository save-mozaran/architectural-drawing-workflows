English · [한국어](./README.ko.md)

# Drawing verification

Three checks for drawings made from a 3D model. They measure and report; they never move or change a line.

| Script | Question it answers |
|---|---|
| `alignment_check.py` | How far do the vector lines lie from the edges in the render? |
| `continuity_audit.py` | Did a line disappear during clean-up without a recorded reason? |
| `pdf_scale_check.py` | Does the drawing in the exported PDF really have the stated scale? |

## Use

```
pip install -r requirements.txt
python alignment_check.py lines.json normal.png result.json --grid 8,5 --exclude-layer Glass
python continuity_audit.py source.json kept.json excluded.json result.json --size 3840,2160
python pdf_scale_check.py config.json
```

**Line files** are lists in pixel coordinates. Two points are a straight line, four points a cubic Bézier curve.

```json
[{ "points": [[80, 80], [180, 80]], "layer": "Frame", "class": "frame", "behind_glass": false }]
```

**Scale config:** `crop` is the visible part of the SVG in its own units. `x` and `y` give the top left corner of the drawing on the page in mm. The check exits with an error if a drawing is missing or its scale is wrong.

```json
{ "pdf": "sheet.pdf", "tolerance": 0.001,
  "drawings": [{ "id": "plan", "page": 1, "svg": "plan.svg", "groups": ["WALLS"], "x": 30, "y": 40,
                 "crop": [0, 0, 1000, 600], "margin": 0, "model_mm_per_unit": 50, "denominator": 200 }] }
```

## Reading the results

- **Alignment:** a high value is a place to look at, not proof of an error. The measurement slips where the pass shows no edge or where similar parallel lines repeat. Glass joints often leave no edge; exclude their layer.
- **Continuity:** close parallel lines that were merged can appear as small losses.
- **Scale:** only `points` of polylines and polygons are read from the SVG. SVG paths and transforms are not supported.

## Tests

`python -m pytest tests` runs 11 tests on simple invented shapes. They include known shifts, a removed line, a page printed at 97% and a missing drawing. Tested with Python 3.13 on Linux, with the versions in `requirements.txt`.

On the project data, the alignment of one render and the continuity of two renders matched the original scripts exactly. The scale check read five drawings of the final portfolio within 0.01% of their stated scale. It uses pdfplumber; the original project script used PyMuPDF. The project data is not included.

## Attribution

Architectural design, workflow direction and evaluation criteria by Hyojeong Choi. Scripts developed with AI assistance using Claude. Validation performed through automated tests and user-supervised execution.

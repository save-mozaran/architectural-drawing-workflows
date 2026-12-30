English · [한국어](./README.ko.md)

# Linework processing

Cleans up 2D lines taken from a hidden-line drawing, such as Rhino's Make2D. Lines are only removed when the same line is drawn twice. Nothing is traced from images.

| Function | Use |
|---|---|
| `dedupe` | Keeps one of several copies of the same curve, in either direction |
| `merge_straight` | Turns overlapping collinear lines into one. With `occupied`, parts already drawn by a stronger line class are left out |
| `chain` | Joins pieces that continue smoothly, so an arch becomes one path |
| `long_side` | Returns the longer side of a slim closed strip, such as an arch frame |
| `close_ring` | Closes an open loop |

## Use

```
pip install -r requirements.txt
```

```python
import linework as lw

paths = [[(0, 0), (100, 0)], [(50, 0), (150, 0)]]
lines = lw.merge_straight(paths)   # one line from 0 to 150
```

The default tolerances were chosen for SVG drawings with about 12 units per millimetre. For other units, pass your own values.

## Tests

`python -m pytest tests` runs 8 tests on simple invented shapes. Tested with Python 3.13 and numpy 2.5.3 on Linux.

On two project drawings and five sets of random paths, the results matched the original project script exactly. That data is not included.

**Limits:** a path with fewer than 7 points and only long segments is treated as straight runs. Very coarse curves can therefore be split.

## Attribution

Architectural design, workflow direction and evaluation criteria by Hyojeong Choi. Scripts developed with AI assistance using Claude. Validation performed through automated tests and user-supervised execution.

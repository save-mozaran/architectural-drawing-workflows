English · [한국어](./README.ko.md)

# Architectural drawing workflows

Scripts and working notes from architectural drawing, visualisation and layout production. Each page states what was run and checked, and what was not.

## Case study

| Case | About |
|---|---|
| [Janowiec Castle, Firlej Wing](./case-studies/janowiec-castle/README.md) | From a Rhino model to checked drawings and an A3 portfolio: linework, fill errors, scale checks, InDesign scripting |

## Workflows

| Workflow | About | Tested with |
|---|---|---|
| [Linework processing](./workflows/linework-processing/README.md) | Removes duplicates, merges overlapping lines and joins pieces of curves | Automated tests |
| [Drawing verification](./workflows/drawing-verification/README.md) | Measures line alignment, lost lines and the printed scale of PDF drawings | Automated tests |
| [InDesign portfolio](./workflows/indesign-portfolio/README.md) | Builds, exports, packages and checks a document from a content file | Mock tests, and one run of the example in InDesign 2026 |

## Attribution

Architectural design, workflow direction and evaluation criteria by Hyojeong Choi. Scripts developed with AI assistance using Claude. Validation performed through automated tests and user-supervised execution.

## Licence

| Part | Terms |
|---|---|
| Code, tests and guides in `workflows/` | [MIT](./LICENSE) |
| `case-studies/`: architectural design, images, drawings and text | [© Hyojeong Choi. All rights reserved](./case-studies/LICENSE.md). Not covered by the MIT License |

Fonts and libraries are not included. They keep their own licences.

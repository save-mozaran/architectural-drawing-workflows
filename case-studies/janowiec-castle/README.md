English · [한국어](./README.ko.md)

# Janowiec Castle, Firlej Wing: from model to checked portfolio

A design study for a light protective structure over the ruin of the Firlej Wing in Janowiec, Poland. The design is finished. This page is about the production behind the drawings: how lines were taken from the Rhino model, how mistakes were found, and what was measured before the A3 portfolio was released.

![Portfolio page with two sections and an elevation](./figures/portfolio-page-04.png)

*Page 4 of the portfolio. All lines come from the model; none are traced from images.*

> This project is a conceptual architectural study based on a reconstructed model rather than a measured survey. The model's horizontal dimensions are estimated to be 1.6–1.9 times those of the existing castle. Dimensions and scale bars refer to the design model. Terrain and surrounding structures are reconstructed.

## 1. Workflow

```mermaid
flowchart TD
    M["Rhino model"] --> H["Hidden-line drawing<br/>(engine behind Make2D)"]
    H --> L["Line clean-up"]
    M --> D["D5 renders and passes"]
    L --> G["Diagrams and plans<br/>(SVG, PDF)"]
    L --> P["Render + vector lines<br/>(Photoshop)"]
    D --> P
    D -. "measuring only" .-> V["Alignment check"]
    L --> V
    G --> E["Instagram, LinkedIn,<br/>A3 portfolio"]
    P --> E
    E --> C["Checks on the exported files"]
```

| Stage | What was done | In this repository |
|---|---|---|
| Line extraction | Rhino's `HiddenLineDrawing` with the render camera, or with a cutting plane for plans. Clear glass was calculated separately so it did not hide the structure behind it | Described only |
| Line clean-up | Duplicate removal, merging, joining of arches | [linework-processing](../../workflows/linework-processing/README.md) |
| Render and lines | Vector lines placed over D5 renders as PDF Smart Objects. Render passes were used to measure lines, never to draw them | Described only |
| Checks | Alignment, lost lines, printed scale | [drawing-verification](../../workflows/drawing-verification/README.md) |
| Social media images | One script per post, with positions chosen by hand. Not a general tool, and nothing was posted automatically | Described only |
| Portfolio | InDesign document built from a content file, then exported, packaged and reopened | [indesign-portfolio](../../workflows/indesign-portfolio/README.md) |
| Asset register | One table with separate columns for design approval and permission to publish. Originals kept their status; edited copies were registered on their own | Described only |

## 2. Verified results

Measured in December 2026 on the project files.

| Check | Result |
|---|---|
| Camera match, HLD coordinates to render pixels | Largest difference 2.2 × 10⁻¹¹ px on 200 test points (R06) |
| Lines against render edges, final version of 8 of the 9 renders, 3840 px wide | Mean per render 0.64–1.81 px. Single points up to 9.52 px |
| Lines lost without a recorded reason | Under 1% of the line length in each render. Measured before the last update of the renders |
| Drawing scale in the final PDFs, 8 drawings | Within 0.01% of the stated scale |
| Final InDesign document and its package | 8 pages, 26 links, 0 missing fonts, 0 overset texts, 0 preflight errors with the default profile |
| Smaller PDF | 3.8 MB instead of 8.4 MB, with the same number of vector lines and words |

In the version before the last update, twelve of the points above 2 px were viewed at 400%. In all twelve the line lay on the real edge. The measurement had slipped, because the render pass shows no edge there or because similar parallel lines repeat.

**Repeated on 31 December 2026 with the archived files**
- Alignment of R06 and lost lines of R04 and R05: same values as the records.
- Fill correction: 3 of 4 files identical. See the first case below for the fourth.
- The public versions of the linework and verification scripts gave the same results as the originals on the project data that was compared.

## 3. Failures and fixes

### White gaps in the ruin
![Before and after the fill correction](./figures/fill-gap-before-after.png)

*Left: the wall top is missing its fill. Right: corrected.*

Some wall tops were empty in the finished diagrams. The fill step had treated faces with a colour close to the background as background. Comparing the fill with the model's mask showed where a face existed but no fill did. Only those pixels were filled: 3,754 in two diagrams, 10,982 and 53,043 in the others, and none outside the model. Eleven outlines drawn around the false gaps were removed.

For the fourth file, the script reproduces 52,278 of the 53,043 pixels. The last 765 and a small change of grey were done in a step that was not saved.

### A script that reported no errors, and a wrong PDF
| Run | What happened | Change |
|---|---|---|
| 1 | Stopped: InDesign did not load the font placed beside the document | Font installed, and the search widened to InDesign's font list |
| 2 | Finished with 0 problems. In the PDF, page 2 lay on page 1, images on page 8 had moved and the drawings were missing | New spreads, positions checked against each page, a test export for every drawing |
| 3 | Correct after viewing all 8 pages | Approved |

The exact cause of the missing drawings in run 2 was not established. Two changes were made together, so it is unknown which one solved it. **Since then, a run counts as finished only after the exported PDF has been viewed.**

### A check that could never fail
A test for lines hidden by terrain always returned zero. The depth model already contained the terrain, so terrain was compared with itself. The corrected test found hidden lines in renders that had been reported as clean.

### A camera note that was wrong
The shot list named two-point perspective for several renders. The images did not match it. Comparing three projection formulas with the render passes showed plain perspective in every case checked, so the measured result was used instead of the note.

### Arches with small breaks
The duplicate filter had removed short curve pieces that only looked like duplicates. Density rules now judge the whole curve instead of single pieces, and a separate audit looks for lines that vanish without a reason.

## 4. Not verified, and limits

- Other computers, other projects and other versions of Rhino or InDesign. InDesign was run on one Windows PC with InDesign 2026 (21.6), Korean edition.
- The cleaned InDesign scripts in this repository with real project content. They have run once in InDesign, with a fictional four-page example.
- The alignment of the final R05 render. Its previous version had a mean of 0.61 px; the check was not repeated after the update.
- Rhino extraction was not repeated for this page.
- Printing. The portfolio was made for screens, without bleed or CMYK.
- Image quality after Instagram's own compression.
- Structure and light transmission. Colour density in the diagrams shows design intent only.
- Why the model is larger than the castle.

Not included here: the Rhino model, D5 files, render passes, extracted model data and historical images whose rights are not confirmed.

## Attribution

Architectural design, workflow direction and evaluation criteria by Hyojeong Choi. Scripts developed with AI assistance using Claude. Validation performed through automated tests and user-supervised execution.

Design, images, drawings and text: © Hyojeong Choi. [All rights reserved](../LICENSE.md). The MIT License does not apply to this page.

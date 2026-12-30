English · [한국어](./README.ko.md)

# InDesign portfolio

Two InDesign scripts that build a document from a content file, then export, package and check it. Every run writes to a new folder, so nothing is overwritten.

> **Status:** on 31 December 2026 both scripts ran the example without errors in InDesign 2026 (21.6), Korean edition, on one Windows PC. The PDFs were then viewed and measured. Other versions and computers have not been tested.

| Script | What it does |
|---|---|
| `RUN_Build.jsx` | Checks links and fonts, creates styles, grid and pages, tests that each drawing survives export, writes INDD, IDML, PDF and a package |
| `RUN_Finalise.jsx` | Copies an approved build, hides the review layer, exports a high-quality and a smaller PDF, packages the document, then opens the packaged file and checks its links, fonts and text |

| File | Contents |
|---|---|
| `scripts/common/layout_config.jsxinc` | Page size, grid, colours, layers, styles |
| `scripts/common/indesign_helpers.jsxinc` | Logging, placing, checking, exporting |
| `scripts/project/content.jsxinc` | Everything on the pages. The example is a fictional pavilion |
| `scripts/project/finalise_settings.jsxinc` | Source folder, names, PDF settings |

## Run the example

1. Create the example files:
   ```
   pip install reportlab pillow
   python example/make_example_links.py
   ```
2. Get [Inter](https://github.com/rsms/inter) and install Regular, SemiBold and Bold. Also copy the three OTF files into a new `Fonts` folder beside `scripts`. The font is not included.
3. In InDesign, open the Scripts panel, right-click **User** and show the folder. Copy the whole `indesign-portfolio` folder into it.
4. In the panel, double-click `indesign-portfolio/scripts/RUN_Build.jsx`. The result is in `indesign-portfolio/Build_R01`.
5. View the exported PDF. If it is right, close the document and double-click `RUN_Finalise.jsx`. The result is in `Final_R01`.

Each result folder has a `RUN_LOG.txt` with the stage where a problem occurred, and a `RUN_RESULT.json`. Both contain local file paths; do not share them without checking. The package folder contains copies of fonts from your computer, so do not publish it either.

In the example, both final PDFs have the same size. Its image is already below 200 ppi, so there is nothing to reduce.

## Checks

The scripts report missing links and fonts, overset text, items outside their page, drawings that are not at 100%, drawings lost on export, and package links that point outside the package.

**View the PDF after every run.** In the original project, one run reported no problems although the drawings were missing. The export test was added after that.

## Tests

```
cd tests
npm install
npm test
```

6 tests with an imitation of InDesign: a complete run, a second run, a missing link, a missing font, drawings lost on export, and links outside the package. They check the logic, not the layout. Tested with Node 22 on Linux.

## Attribution

Architectural design, workflow direction and evaluation criteria by Hyojeong Choi. Scripts developed with AI assistance using Claude. Validation performed through automated tests and user-supervised execution.

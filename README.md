# RIO classifier (version 1.0)

A guided tool for classifying empirical estimates of reproductive isolation (RI) with the
Reproductive Isolation Ontology (RIO; Walker et al. 2026, *Evolution Letters* 10(5): 441–455,
https://doi.org/10.1093/evlett/qrag023). Users answer short questions instead of searching the
RIO tables; the tool assigns the component, direction and context codes, calculates RI4
(Sobel & Chen 2014), and keeps a database of coded estimates with study metadata, ready for
comparative work.

Built on RIO v1.02 (27 Nov 2026), downloaded from the Speciation Network resources page:
https://speciation-network.pages.ist.ac.at/resources/

Developed by Arif Maulana, with assistance from Claude (Anthropic). Contact: am75@sanger.ac.uk.
An independent tool, not an official RIO product.

## How to cite

Maulana, A. (2026). *RIO classifier* (version 1.0) [software]. Developed with assistance from
Claude (Anthropic). Please also cite Walker et al. (2026) for the ontology.

## Using it

Open `rio_classifier.html` in any modern browser. Nothing to install, and it works offline.

- Your data are saved in that browser only (on that computer), so use *Back up now* regularly;
  it downloads a CSV of all estimates. To restore it or move to another computer or browser,
  load that CSV with *Import CSV*.
- With an internet connection, it can also look up DOIs (Crossref), taxon names (GBIF and the
  Catalogue of Life), sample locations on a map (Esri basemaps, OpenStreetMap Nominatim for place
  names, Open-Meteo for elevation) and show reference photos of taxa (iNaturalist; display only,
  never saved). Without a connection, everything else still works.

Features:
- Guided questions for the three RIO domains, with the RIO definitions, notes, glossary,
  quick-start guide, figures and all 41 worked examples built in.
- RI4 from C/H or U/S values, choice-test counts (exact binomial CI) or two proportions
  (bootstrap CI).
- Study metadata: taxonomy (matched against GBIF and the Catalogue of Life), lineage type, habitat or host, sample origin,
  how the pair differs (geography, divergence time, genetic distance, ecology), and where the raw data are
  (`data_availability`, `data_link`).
- Practice mode for opening worked examples without touching your own data.
- Coder names on every estimate; importing several people's CSVs skips duplicates, and
  *Compare coders* reports agreement and lists disagreements.
- Exploratory plots for a quick visual look at the data: RI dot plot,
  asymmetry between directions, and coverage of barriers or taxa, for one study or all, with
  choice of grouping and colour; downloadable as SVG and PNG. Groups get colours from a fixed
  "Mid Century Modern" order (most distinct first, up to 28) plus a marker shape; click groups
  in the legend to highlight them. `rio_plots.R` recreates the same plots in R as a starting
  point for your own figures.

## Files

| File | What it is |
|---|---|
| `rio_classifier.html` | The finished tool (built; do not edit by hand) |
| `app.html` | Page source: layout, styles and interface code |
| `rio_core.js` | Classification logic: question trees, direction lookup, RI calculation, CIs |
| `plots.js` | The plots |
| `rio_terms.json` | RIO terms, notes, glossary, quick-start text and worked examples, extracted from the workbook |
| `rio_components.csv`, `rio_contexts.csv`, `rio_directions.csv` | The same RIO tables as plain CSV |
| `countries.js` | ISO 3166-1 countries and territories with neutral short names, plus Kosovo |
| `figs/` | Figure 3, S1 and S2 from the RIO workbook (CC BY 4.0) |
| `extract.py` | Reads the RIO workbook into `rio_terms.json` and the CSVs |
| `build.py` | Combines the files above into `rio_classifier.html` |
| `test.js`, `test_s1.json` | Automated checks |
| `examples/diekei_inputs.py` | Re-computes C, H and bootstrap 95% CIs for the *H. diekei* practice example from the authors' public data (github.com/diekei/2026_EE_diekei_dicliptera_speciation): `python3 examples/diekei_inputs.py <repo folder> out.json` (needs numpy) |
| `rio_plots.R` | Recreates the three plots in R (ggplot2) from an exported CSV |
| `LICENSE` | MIT licence for the code; RIO content stays under CC BY 4.0 |

## For maintainers: updating the tool

Not needed for using the tool. Requirements: Python 3 with `openpyxl` for `extract.py`
(`pip install openpyxl`); Node.js for `test.js`. `build.py` needs only standard Python.

```bash
# 1. After a new RIO workbook release: re-extract the terms
#    (file name, output folder, version label)
python3 extract.py RIO.v.1.02.xlsx . "RIO v1.02 (27 Nov 2026; Walker et al. 2026)"

# 2. After editing app.html, rio_core.js, plots.js or countries.js: rebuild the page
python3 build.py

# 3. Check nothing broke
node test.js
```

- **Wording of a question or option:** edit `componentNode` / `contextNode` in `rio_core.js`.
- **A new RIO term:** re-extract (step 1), then add an option for it in the question tree in
  `rio_core.js`. The tests fail until every RIO code can be reached by the questions.
- **Metadata fields and dropdowns:** `META_LIN` / `META_PAIR` in `app.html`.
- **Version number:** `TOOL_VERSION` in `app.html` (also written into every CSV export).

The tests check that every RIO term is reachable through the questions, that all 41 worked
examples in Table S1 open and are coded correctly, that the RI formulas and confidence intervals
reproduce published values, and the plot helper functions.

## Notes

- RI4 = 1 − 2H/(H + C) for interaction and individual-based estimates; RI4 = 1 − S/(S + U) for
  co-occurrence estimates, as given in RIO Table S1.
- RIO Table S5b lists the no-direction "Isolation" row as D0001; this tool uses D0000, as
  Tables S5a and S5c do.
- The question wording is this tool's reading of the RIO definitions, not an official decision
  tree from the RIO authors.
- Guide text, worked examples, figures and glossary are reused from the RIO workbook and paper
  under CC BY 4.0.

## Licence

Code: MIT (see `LICENSE`). RIO content: CC BY 4.0, © the RIO authors.

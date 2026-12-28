# Machine Unlearning as an Auditable System Capability

Companion site and data for the evidence synthesis

> Gaurab Chhetri, Shamyo Brotee, Amir Rafe, Anandi Dutta, and Subasish Das. *Machine Unlearning as an Auditable System Capability: An Evidence Synthesis Across Intent, Mechanism, Guarantee, and Context.* Texas State University. Manuscript under review, 2026.

**Live site:** https://pozapas.github.io/machine-unlearning-imgc/

The paper codes 132 machine unlearning studies on four axes, IMGC:

| Axis | Question | Example codes |
|---|---|---|
| **I**ntent | What is removed | record/sample, user/client, class, concept/style |
| **M**echanism | How the model is changed | partitioned retraining, gradient manipulation, distillation |
| **G**uarantee | What is proved or measured about the result | exact, certified/distributional, DP-bounded, approximate, no formal guarantee |
| **C**ontext | Where the method operates | centralized, federated, graph, LLM/foundation-model |

![The 132 coded studies as squares, colored by guarantee tier](assets/img/social.png)

Every code is stored with the quotation and the location in the source study that support it. On the site you can:

- filter the four axes against each other and see which studies remain
- browse the evidence-gap map, open any study, and download the current selection as CSV
- read which evidence each guarantee tier reports, and jump from a count to its studies
- classify a method with the paper's decision tree
- follow the audit of a released unlearned model, the stress tests and the survey comparison

The data files in [`data/`](data/) are the tables of the paper's supplementary material.

## Repository layout

```
index.html               the site (static, no build step)
assets/
  css/style.css          styles
  js/main.js             interactions and charts (plain ES5)
  fonts/                 Archivo and Geist Mono, self-hosted (woff2)
  vendor/                GSAP 3.13 core, ScrollTrigger and SplitText
  img/                   favicon and social preview image
data/
  studies.js             the 132 coded studies, with quotations (loaded by the site)
  surveys.js             the survey comparison (loaded by the site)
  paper.js               text, tables and figure captions taken from the paper
  studies.csv            coded studies, one row per study (generated)
  studies.json           coded studies with quotations and locations (generated)
  surveys.csv            survey comparison codes (generated)
figures/                 the paper's figures as PNG
scripts/
  export-data.mjs        regenerates the CSV and JSON files from data/*.js
  check.mjs              consistency checks on the data and the paper's numbers
docs/CODEBOOK.md         column definitions for the data files
```

## Using the data

The CSV and JSON files are plain exports of `data/studies.js` and `data/surveys.js`. [`docs/CODEBOOK.md`](docs/CODEBOOK.md) defines every column and code value. In short:

- `data/studies.csv` has one row per study: bibliographic fields, the four IMGC codes, and 0/1 flags for the verification evidence (`ver_*`), access assumptions (`acc_*`) and evaluation strength (`eval_*`).
- `data/studies.json` has the same studies with the supporting quotation and location for each IMGC code.
- `data/surveys.csv` has one row per survey with a full, partial or absent code for each of the 13 comparison criteria.

Quotations are reproduced verbatim from the coded studies, including their original typography and any extraction artefacts.

## Running the site locally

The site is static. Serve the repository root with any web server, for example:

```sh
python3 -m http.server 8000
# then open http://localhost:8000
```

Opening `index.html` directly from disk also works, but some browsers block the self-hosted fonts over `file://`.

## Scripts

Both scripts need Node.js 18 or later and have no dependencies.

```sh
node scripts/export-data.mjs   # rewrite data/studies.csv, studies.json and surveys.csv
node scripts/check.mjs         # validate the data and the numbers quoted from the paper
```

`check.mjs` confirms that every study has all its codes, that the counts quoted in `data/paper.js` and in the site's headlines match the coded data, that the survey totals add up, and that every figure and export file exists. It runs on every push through [GitHub Actions](.github/workflows/check.yml). Run `export-data.mjs` after editing `data/studies.js` or `data/surveys.js`, then commit the regenerated files.

## Deployment

GitHub Pages serves the `main` branch from the repository root. `.nojekyll` turns off Jekyll processing, so the files are served exactly as committed.

## Citation

```bibtex
@unpublished{chhetri2026unlearning,
  title  = {Machine Unlearning as an Auditable System Capability:
            An Evidence Synthesis Across Intent, Mechanism,
            Guarantee, and Context},
  author = {Chhetri, Gaurab and Brotee, Shamyo and Rafe, Amir
            and Dutta, Anandi and Das, Subasish},
  note   = {Manuscript under review},
  year   = {2026}
}
```

GitHub also reads [`CITATION.cff`](CITATION.cff) for its "Cite this repository" button.

## License

Code is released under the MIT License and the data and figures under CC BY 4.0. See [`LICENSE`](LICENSE). Quotations from the coded studies remain the work of their authors and are reproduced for scholarly commentary.

### Third-party components

| Component | Use | License |
|---|---|---|
| [GSAP](https://gsap.com) 3.13 (core, ScrollTrigger, SplitText) | headline and scroll animation | [GSAP Standard License](https://gsap.com/standard-license), free for this use |
| [Phosphor Icons](https://phosphoricons.com) | inline icons | MIT |
| [Archivo](https://github.com/Omnibus-Type/Archivo) | display and text type | SIL Open Font License 1.1 |
| [Geist Mono](https://github.com/vercel/geist-font) | source locations and BibTeX | SIL Open Font License 1.1 |

The tier colors follow the Okabe-Ito palette, which is color-blind safe, and match the paper's figures.

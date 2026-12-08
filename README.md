# Micro Utilities

Micro-utilities for productivity: a collection of free, browser-based tools for text, data, time, measurements, Unicode and more.

- **Writing and text** — Markdown Editor, Text Counter, Text Diff, Unicode Inspector
- **Data and web** — CSV Table Viewer, JSON Beautifier & Validator, Regex Tester, URL Parser
- **Time and measurements** — Meeting Planner, Week Number Calculator, Timestamp Converter, Unit Converter
- **LaTeX** — Formula Studio, Table Studio, Diagram Studio

## Run locally

Open [index.html](index.html), or serve the folder with `python3 -m http.server 8000` and open `http://localhost:8000`. The utilities use plain HTML, CSS, and JavaScript with no build step.

## Deploy to GitHub Pages

The [GitHub Pages workflow](.github/workflows/deploy-pages.yml) deploys the site from the repository root whenever a commit is pushed to `main`. Set **Settings → Pages → Build and deployment → Source** to **GitHub Actions** once, then the site is published at <https://karapant.github.io/micro-utilities/>.

Use **Browser bookmark** in the directory bar for your browser’s bookmark instructions. Meeting Planner uses [Open-Meteo and GeoNames](https://open-meteo.com/en/docs/geocoding-api) for place searches. Its public API is subject to [Open-Meteo’s terms](https://open-meteo.com/en/terms).

## License

Project code is under the [MIT License](LICENSE). Bundled dependencies and data retain their own notices.

- [JSZip](csv-table-viewer/vendor/JSZip-LICENSE.markdown) (MIT option) and [pako](csv-table-viewer/vendor/pako-LICENSE.txt)
- KaTeX in [Formula Studio](equationEditor/vendor/katex/LICENSE.txt) and the [Markdown Editor](markdown-editor/vendor/KaTeX-LICENSE.txt), plus [markdown-it](markdown-editor/vendor/markdown-it-LICENSE.txt)
- [Unicode Character Database](unicode-inspector/vendor/UNICODE-LICENSE.txt) and [public-domain IANA time-zone data](https://www.iana.org/time-zones)

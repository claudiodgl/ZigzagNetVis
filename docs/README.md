# ZigzagNetVis — backend-free web demo

This folder is a **static, frontend-only** version of the ZigzagNetVis system,
designed to be served by **GitHub Pages**. It has **no backend**: everything the
page draws is either baked into static JSON ahead of time or computed live in the
browser. The original `Demo.ipynb` notebook and the `Networks/` datasets are not
modified by this demo.

**Live:** https://raphaeltinarrage.github.io/ZigzagNetVis/

It faithfully reproduces the interactions of the original (server-based) prototype,
cross-checked against the reference implementation `jeanrobertop/zigzagNetVis`:

- **Colored barcode** — a streamgraph of the temporal graph's connected components
  over time, colored by node category. Computed with zigzag persistent homology and
  **precomputed** into `data/<dataset>/barcode_r<resolution>.json` (areas + flows +
  per-component node membership).
- **Double-click the barcode** → opens **three** node-link diagrams and drops three
  timestamp markers: **t(2)** (black, taller) at the click and **t(1)/t(3)** (red) at
  **t ± 10**. Drag a marker (or type a value + *Ok*) to move it and refresh that
  diagram. Each sliding-window graph is sliced from the raw edge list and laid out
  with `d3-force`, **live in the browser**, with zoom/pan.
- **Selection (coordinated across all three views + legend)**:
  - *Select by label* — click a legend chip, a bar, or a node to isolate a category;
    <kbd>Ctrl</kbd>+click adds to the selection.
  - *Select by conn. component* — click a bar or node to isolate its whole connected
    component; non-selected elements fade.
  - *See flows under interaction* — when a component is selected, its **merge/split
    flows** (and the components they link to) are revealed.
- **Scroll** to zoom, **drag** to pan, **right-click** to reset, on the barcode and
  the node-link diagrams.

## Layout

```
docs/
├── index.html        # page shell + toolbar
├── css/style.css
├── js/
│   ├── main.js       # app state, data loading, wiring
│   ├── barcode.js    # colored barcode, merge/split flows, timestamp markers, zoom
│   ├── snapshots.js  # the three node-link diagrams (d3-force, zoom/pan)
│   ├── selection.js  # coordinated label / component selection across views
│   ├── graph.js      # client-side graph slicing + connected components
│   ├── legend.js     # category legend
│   └── util.js
└── data/<dataset>/   # baked JSON (meta.json + barcode_r*.json)
```

Only [`d3`](https://d3js.org/) is loaded, from a CDN. There is no build step.

## Rebuilding the baked data

The JSON under `data/` is produced by [`../tools/gen_data.py`](../tools/gen_data.py),
which runs the **reference backend** (`jeanrobertop/zigzagNetVis`) offline so the
static data is identical to what the original server produced (colored areas, the
merge/split `arrows`, and per-component node membership). Only
`numpy`/`scipy`/`networkx`/`pandas`/`matplotlib` are needed — `gudhi` is stubbed
because it is used solely for an optional sanity-check.

```bash
pip install numpy scipy networkx pandas matplotlib
python tools/gen_data.py /path/to/jeanrobertop_zigzag/webserver
```

Edit the `DATASETS` table at the top of `gen_data.py` to add datasets / resolutions.

## Running locally

```bash
cd docs
python -m http.server 8000
# open http://localhost:8000
```

## Deploying to GitHub Pages

1. Push this repository to GitHub.
2. **Settings → Pages → Build and deployment → Source: _Deploy from a branch_.**
3. Branch: `main` (or `master`), folder: **`/docs`**. Save.
4. The site goes live at `https://<owner>.github.io/<repo>/` within a minute or two —
   for this repository, **https://raphaeltinarrage.github.io/ZigzagNetVis/**
   (update the link in the READMEs if you host it under a different account/repo).

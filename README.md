# ZigzagNetVis

**ZigzagNetVis** suggests potentially relevant **temporal resolutions** for analyzing a
temporal graph — resolutions that lead to substantial topological changes in its
structure — using **zigzag persistent homology** from Topological Data Analysis. It
introduces the **colored barcode**, a timeline visualization that tracks the graph's
connected components over time, colored by node category.

### ▶️ [Try it live — claudiodgl.github.io/ZigzagNetVis](https://claudiodgl.github.io/ZigzagNetVis/)

No install required — this is a **backend-free build** that runs entirely in your
browser on three bundled networks (**Primary School**, **Hospital**, **High School**).
Pick a network and the precomputed analysis loads instantly.

> R. Tinarrage, J. R. Ponciano, C. D. G. Linhares, A. J. M. Traina, J. Poco.
> **ZigzagNetVis: Suggesting Temporal Resolutions for Graph Visualization Using
> Zigzag Persistence.**
> *IEEE Transactions on Visualization and Computer Graphics*, vol. 31, 2025.
> [DOI:10.1109/TVCG.2025.3528197](https://doi.org/10.1109/TVCG.2025.3528197)
> · [arXiv:2304.03828](https://arxiv.org/abs/2304.03828)

---

## Highlights

- **Colored barcode** — a bottom-based streamgraph of the temporal graph's connected
  components over time, colored by node category, computed with zigzag persistent
  homology.
- **Node-link timeslices** — double-click the barcode to drop three timestamp markers
  (t(2) black in the middle, t(1)/t(3) red at t&nbsp;±&nbsp;10) and open three
  node-link diagrams; drag a marker (or type a value + *Ok*) to inspect another
  timeslice. Each graph is laid out with a force-directed layout, with zoom &amp; pan.
- **Coordinated selection** — select by **label** (a whole category) or by **connected
  component**, from the legend, a bar, or a node; the barcode, node-link diagrams and
  legend highlight together. <kbd>Ctrl</kbd>+click adds to the selection.
- **Merge / split flows** — *See flows under interaction* reveals how the selected
  connected component merges with and splits from others over time.

## Demo

[**▶️ Open the live app**](https://claudiodgl.github.io/ZigzagNetVis/) — or watch the
walkthrough below (double-click the barcode to open the node-link diagrams → drag a
marker → select a class → select a connected component to reveal its merge/split
flows):

![ZigzagNetVis — interactive demo](img/demo.gif)

### About the live demo

ZigzagNetVis is normally a web app whose Python backend computes the zigzag-persistence
barcode and the merge/split flows on demand. For this in-browser showcase those results
are **precomputed** for the three bundled networks and shipped as static JSON, and the
frontend is served as a static site on **GitHub Pages** (see [`docs/`](docs/)). The
node-link diagrams are sliced and laid out **live in the browser**. Because the barcode
is precomputed, the demo exposes a fixed set of resolutions per network; to run the
full system on your own networks, see the original repository and the paper.

The static data is baked by [`tools/gen_data.py`](tools/gen_data.py), which runs the
reference backend offline so the demo's barcodes and flows match the original exactly.

## Published paper

The system was published in 2025 in the IEEE Transactions on Visualization and Computer
Graphics (TVCG) journal.

* R. Tinarrage, J. R. Ponciano, C. D. G. Linhares, A. J. M. Traina and J. Poco,
  "ZigzagNetVis: Suggesting Temporal Resolutions for Graph Visualization Using Zigzag
  Persistence," in *IEEE Transactions on Visualization and Computer Graphics*,
  doi: [10.1109/TVCG.2025.3528197](https://doi.org/10.1109/TVCG.2025.3528197).

* ```bibtex
  @ARTICLE{10844578,
    author={Tinarrage, Rapha\"el and Ponciano, Jean R. and Linhares, Claudio D. G. and Traina, Agma J. M. and Poco, Jorge},
    journal={IEEE Transactions on Visualization and Computer Graphics},
    title={ZigzagNetVis: Suggesting Temporal Resolutions for Graph Visualization Using Zigzag Persistence},
    year={2025},
    volume={31},
    pages={1-18},
    doi={10.1109/TVCG.2025.3528197}}
  ```

## Original repository

This is a static, frontend-only demo derived from the authors' repository —
[github.com/raphaeltinarrage/ZigzagNetVis](https://github.com/raphaeltinarrage/ZigzagNetVis)
(paper code + Jupyter notebook). The bundled networks come from the
[SocioPatterns](http://www.sociopatterns.org/) project.

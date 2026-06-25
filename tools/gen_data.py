"""
gen_data.py -- Bake the colored barcode + flows (merge/split arrows) + component
elements for the backend-free web demo, by running the *reference* ZigzagNetVis
backend (jeanrobertop/zigzagNetVis) offline.

This guarantees the static data is identical to what the original server produced:
  * fill_data        -- colored barcode areas (x, y0, y1, label, barcodeId)
  * arrows           -- merge/split events [comp_source, comp_target, timestamp]
  * barcode_elements -- per-component node membership over time
plus per-dataset meta (categories, colors, node->category, temporal edges).

The reference backend only needs numpy/networkx/pandas/matplotlib for this path
(gudhi is used solely for an optional sanity-check, so we stub it out).

Usage:
    python tools/gen_data.py <path-to-reference>/webserver
"""

import os
import sys
import json
import types

# ---- locate the reference backend ----
REF = sys.argv[1] if len(sys.argv) > 1 else \
    r"C:/Users/TestAnvändare/.local/bin/jeanrobertop_zigzag/webserver"
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUTDIR = os.path.join(ROOT, "docs", "data")

# stub gudhi (only used by the sanity-check / suggestion path)
sys.modules["gudhi"] = types.ModuleType("gudhi")
sys.modules["gudhi"].bottleneck_distance = lambda *a, **k: 0
wass = types.ModuleType("gudhi.wasserstein")
wass.wasserstein_distance = lambda *a, **k: (0, [])
sys.modules["gudhi.wasserstein"] = wass
# stub joblib (imported by model.py but unused on the barcode path)
joblib = types.ModuleType("joblib")
joblib.load = lambda *a, **k: None
sys.modules["joblib"] = joblib

sys.path.insert(0, REF)
os.chdir(REF)  # the backend reads ../datasets/ relative to webserver/

import settings  # noqa: E402
from graph import Graph  # noqa: E402
from model import Model  # noqa: E402

# d3.schemeCategory10 (+ black + extras), matching the frontend's color scale
SCHEME10 = ['#1f77b4', '#ff7f0e', '#2ca02c', '#d62728', '#9467bd',
            '#8c564b', '#e377c2', '#7f7f7f', '#bcbd22', '#17becf']
SHORT = {"Teachers": "Tch"}

# dataset key -> (dat file, metadata file, Tmax cap, [resolutions], default res)
DATASETS = {
    "primaryschool": ("primarySchool", "schoolClasses", 1600, [76, 154], 76),
    "hospital":      ("hospital", "hospital_dept_list", 2000, [40, 100], 40),
    "highschool":    ("HighSchool", "HighSchoolClasses", 2000, [46, 100], 46),
}

SMALL_BARS_HEIGHT = 3   # min component size (in nodes) for a bar to be drawn
SMALL_BARS_LENGTH = 20  # min bar lifetime to be drawn
MIN_NODES_NL = 10       # min connected-component size shown in node-link diagrams


def bottom_pack(fill_data, gap=10):
    """Re-stack the colored barcode so it is genuinely *bottom-based*: each
    connected component is translated vertically to the lowest free position,
    processed most-persistent-first so the long-lived components anchor the
    baseline (instead of the reference backend's greedy birth-order packing,
    which scatters big components into the vertical middle = 'centered' look).
    Flows are re-derived from these y's in the frontend, so they follow along."""
    import collections
    comps = collections.defaultdict(list)
    for f in fill_data:
        comps[f["barcodeId"]].append(f)

    items = []
    for bid, fills in comps.items():
        env = {}
        for f in fills:
            xs, y0, y1 = f["x"], f["y0"], f["y1"]
            for i in range(len(xs)):
                xx = int(xs[i]); lo = float(y0[i]); hi = float(y1[i])
                if xx in env:
                    if lo < env[xx][0]: env[xx][0] = lo
                    if hi > env[xx][1]: env[xx][1] = hi
                else:
                    env[xx] = [lo, hi]
        base = min(v[0] for v in env.values())
        xs = list(env)
        items.append({"fills": fills, "env": env, "base": base,
                      "life": max(xs) - min(xs),
                      "size": max(v[1] - v[0] for v in env.values())})

    # longest-lived (then tallest) first -> they take the bottom slots
    items.sort(key=lambda c: (-c["life"], -c["size"]))

    occ = collections.defaultdict(list)  # x -> list of [lo, hi] occupied bands
    for c in items:
        env, base = c["env"], c["base"]
        rel = {x: (env[x][0] - base, env[x][1] - base) for x in env}
        B = 0.0
        for _ in range(5000):
            bumped = False
            for x, (rlo, rhi) in rel.items():
                lo, hi = B + rlo, B + rhi
                for olo, ohi in occ[x]:
                    if not (hi + gap <= olo or lo >= ohi + gap):
                        nb = ohi + gap - rlo
                        if nb > B:
                            B = nb; bumped = True
            if not bumped:
                break
        for x, (rlo, rhi) in rel.items():
            occ[x].append([B + rlo, B + rhi])
        off = B - base
        for f in c["fills"]:
            f["y0"] = [v + off for v in f["y0"]]
            f["y1"] = [v + off for v in f["y1"]]
    return fill_data


def category_order(meta_df):
    """Categories in first-appearance order (matches d3.nest in the frontend)."""
    seen = []
    for c in meta_df.category:
        if c not in seen:
            seen.append(c)
    return seen


def color_map(categories):
    colors = {}
    palette = list(SCHEME10)
    if len(categories) > 10:
        palette = palette + ['#000000']
    for i, c in enumerate(categories):
        colors[c] = palette[i] if i < len(palette) else '#%06x' % ((i * 2654435761) & 0xFFFFFF)
    return colors


def bake(key, datfile, metafile, tmax_cap, resolutions, default_res):
    print(f"== {key} ({datfile}, cap={tmax_cap}) ==")
    settings.init()
    settings.oGraph = Graph('', datfile, metafile)

    # cap the temporal range (the backend uses Tmax = max(Times))
    settings.Times = sorted({int(t) for t in settings.Times if t <= tmax_cap})
    Tmax = settings.Times[-1]

    meta_df = settings.oGraph.getNodeMetadataDf()
    cats = category_order(meta_df)
    colors = color_map(cats)
    labels = {int(r.nodeId): r.category for r in meta_df.itertuples()}

    # temporal edges for client-side node-link slicing
    df = settings.oGraph.getDfGraph()
    edges = [[int(a), int(b), int(t)] for a, b, t in
             zip(df.node_id1, df.node_id2, df.t) if t <= tmax_cap and a != b]

    outdir = os.path.join(OUTDIR, key)
    os.makedirs(outdir, exist_ok=True)

    model = Model()
    ok = []
    for res in resolutions:
        settings.SaveBarcodes = {}
        try:
            raw = json.loads(model.getBarCodeInformationToPlot(
                resolution=res, small_bars_height=SMALL_BARS_HEIGHT,
                small_bars_length=SMALL_BARS_LENGTH))[0]
        except Exception as e:
            print(f"   resolution {res} skipped ({type(e).__name__}: {e})")
            continue

        bottom_pack(raw["fill_data"])  # genuine bottom-based ordering
        fills = []
        for fd in raw["fill_data"]:
            fills.append({
                "x": [int(v) for v in fd["x"]],
                "y0": [round(float(v), 2) for v in fd["y0"]],
                "y1": [round(float(v), 2) for v in fd["y1"]],
                "label": fd["label"],
                "bar": int(fd["barcodeId"]),
            })
        arrows = [[int(a), int(b), int(t)] for a, b, t in raw["arrows"]]

        # barcode_elements: list indexed by barcodeId -> {timestamp: [nodeIds]}
        # keep only components that are actually drawn (referenced by a fill)
        drawn = {f["bar"] for f in fills} | {a for ar in arrows for a in ar[:2]}
        be = {}
        for i, comp in enumerate(raw["barcode_elements"]):
            if i in drawn:
                be[str(i)] = {str(t): [int(n) for n in comp[t]] for t in comp}

        data = {"resolution": res, "tmax": Tmax, "fills": fills,
                "arrows": arrows, "elements": be}
        path = os.path.join(outdir, f"barcode_r{res}.json")
        with open(path, "w") as f:
            json.dump(data, f, separators=(",", ":"))
        kb = os.path.getsize(path) / 1024
        ok.append(res)
        print(f"   barcode_r{res}.json: {len(fills)} fills, {len(arrows)} arrows, "
              f"{len(be)} comps ({kb:.0f} KB)")

    if not ok:
        raise RuntimeError(f"no resolution succeeded for {key}")
    default = default_res if default_res in ok else ok[0]

    meta = {
        "name": datfile,
        "tmax": Tmax,
        "nNodes": len(settings.Vertices),
        "categories": cats,
        "short": {c: SHORT.get(c, c) for c in cats},
        "colors": colors,
        "labels": {str(k): v for k, v in labels.items()},
        "resolutions": ok,
        "defaultResolution": default,
        "minNodesNL": MIN_NODES_NL,
        "edges": edges,
    }
    with open(os.path.join(outdir, "meta.json"), "w") as f:
        json.dump(meta, f, separators=(",", ":"))
    print(f"   meta.json ({len(edges)} edges, {len(cats)} categories, res={ok})")


if __name__ == "__main__":
    os.makedirs(OUTDIR, exist_ok=True)
    only = None
    if len(sys.argv) > 2:
        only = sys.argv[2]
    for key, (datf, metf, cap, res, dres) in DATASETS.items():
        if only and key != only:
            continue
        bake(key, datf, metf, cap, res, dres)
    print("Done.")

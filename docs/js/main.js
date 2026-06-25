// main.js -- app bootstrap & state. Wires the barcode, the three node-link
// diagrams, the legend, the selection engine and the toolbar controls. Everything
// is static: data is fetched from docs/data/<dataset>/ and there is no backend.

import { Barcode } from "./barcode.js";
import { Snapshots } from "./snapshots.js";
import { Selection } from "./selection.js";
import { buildLegend } from "./legend.js";
import { makeTooltip } from "./util.js";

const DATASETS = [
  { key: "primaryschool", title: "Primary school" },
  { key: "hospital", title: "Hospital" },
  { key: "highschool", title: "High school" },
];

const state = {
  datasetKey: DATASETS[0].key,
  meta: null,
  resolution: null,
  data: null,                 // current barcode_r<res>.json
  mode: "label",              // "label" | "component"
  seeFlows: true,
};

const tooltip = makeTooltip(document.getElementById("tooltip"));
let barcode, snapshots, selection;

init();

async function init() {
  selection = new Selection({
    getSeeFlows: () => state.seeFlows,
    getData: () => state.data,
    getNLTimes: () => barcode.getMarkerTimes(),
  });

  barcode = new Barcode(document.getElementById("barcode"), {
    selection,
    tooltip,
    getMode: () => state.mode,
    onOpenNL: (times) => { snapshots.open(times); selection.reapply(); },
    onMarkerMove: (k, time) => { snapshots.setTime(k, time); selection.reapply(); },
  });

  snapshots = new Snapshots({
    paneEl: document.getElementById("nl-pane"),
    selection,
    getMode: () => state.mode,
    getData: () => state.data,
    getState: () => ({
      edges: state.meta.edges,
      labels: state.meta.labels,
      colors: catColors(),
      resolution: state.resolution,
      minNodes: state.meta.minNodesNL || 1,
    }),
    onEditTime: (k, time) => { barcode.setMarkerTime(k, time); snapshots.setTime(k, time); selection.reapply(); },
    tooltip,
  });

  // toolbar controls
  for (const r of document.querySelectorAll('input[name="selmode"]')) {
    r.addEventListener("change", (e) => { if (e.target.checked) { state.mode = e.target.value; selection.clear(); } });
  }
  document.getElementById("see_flows_checkbox").addEventListener("change", (e) => {
    state.seeFlows = e.target.checked;
    if (!state.seeFlows) window.d3.selectAll(".flow").style("opacity", 0);
    selection.reapply();
  });

  const dsSel = document.getElementById("dataset-select");
  for (const d of DATASETS) {
    const o = document.createElement("option"); o.value = d.key; o.textContent = d.title; dsSel.appendChild(o);
  }
  dsSel.value = state.datasetKey;
  dsSel.addEventListener("change", () => loadDataset(dsSel.value));

  document.getElementById("resolution-select").addEventListener("change", (e) => setResolution(+e.target.value));
  document.getElementById("reset-btn").addEventListener("click", reset);

  const help = document.getElementById("help-panel");
  document.getElementById("help-toggle").addEventListener("click", () => help.hidden = false);
  document.getElementById("help-close").addEventListener("click", () => help.hidden = true);
  help.addEventListener("click", (e) => { if (e.target === help) help.hidden = true; });

  await loadDataset(state.datasetKey);
  document.getElementById("loading").classList.add("hidden");
}

// the node-link color scale is keyed by raw category (same map the barcode uses)
function catColors() { return state.meta.colors; }

async function loadDataset(key) {
  state.datasetKey = key;
  reset();
  state.meta = await fetchJSON(`data/${key}/meta.json`);

  buildLegend(document.getElementById("legend"), state.meta, {
    onPick: (label, additive) => { if (state.mode === "label") selection.pickLabel(label, additive); },
  });

  const resSel = document.getElementById("resolution-select");
  resSel.innerHTML = "";
  for (const r of state.meta.resolutions) {
    const o = document.createElement("option"); o.value = r; o.textContent = r; resSel.appendChild(o);
  }
  resSel.value = state.meta.defaultResolution;
  await setResolution(state.meta.defaultResolution);
}

async function setResolution(r) {
  state.resolution = r;
  document.getElementById("resolution-select").value = r;
  snapshots.close();
  state.data = await fetchJSON(`data/${state.datasetKey}/barcode_r${r}.json`);
  barcode.setData(state.data, state.meta);
  selection.clear();
}

function reset() {
  if (snapshots) snapshots.close();
  if (barcode) barcode.clearMarkers();
  if (selection) selection.clear();
}

async function fetchJSON(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Failed to load ${url}: ${res.status}`);
  return res.json();
}

// selection.js -- coordinated selection across the three views (barcode, node-link
// diagrams, legend), ported from the reference frontend's selectNodes(). Selection
// is expressed by toggling element opacity via shared classes:
//   barcode fill : .fill .barLab_<label> .barComp_<barId>
//   node circle  : .nlnode .nodeLab_<label>   (+ data-id, data-t)
//   legend chip  : .chip .chipLab_<label>
//   flow path    : .flow .flowLab_<label> .flowComp_<srcId> .flowComp_<dstId>
//
// Two modes (radio): "label" selects everything of a category; "component" selects
// a whole connected component. Ctrl+click adds labels. Hover gives a transient
// preview that never overrides an active (clicked) selection.

import { safe } from "./util.js";

const d3 = window.d3;
const DIM = 0.18;

export class Selection {
  constructor({ getSeeFlows, getData, getNLTimes }) {
    this.getSeeFlows = getSeeFlows;
    this.getData = getData;       // () => { fills, arrows, elements }
    this.getNLTimes = getNLTimes; // () => [t1, t2, t3]
    this.labels = new Set();
    this.component = null;
  }

  get active() { return this.labels.size > 0 || this.component != null; }

  // --- clicks (persistent) ---
  pickLabel(label, additive) {
    this.component = null;
    if (!additive) this.labels.clear();
    if (this.labels.has(label)) this.labels.delete(label);
    else this.labels.add(label);
    if (this.labels.size === 0) { this.clear(); return; }
    this._renderLabels(this.labels);
  }

  pickComponent(barId) {
    this.labels.clear();
    this.component = (this.component === barId) ? null : barId;
    if (this.component == null) { this.clear(); return; }
    this._renderComponent(barId);
  }

  reapply() {
    if (this.labels.size) this._renderLabels(this.labels);
    else if (this.component != null) this._renderComponent(this.component);
    else this._reset();
  }

  clear() {
    this.labels.clear();
    this.component = null;
    this._reset();
  }

  // --- hover (transient, never overrides an active selection) ---
  previewLabel(label) { if (!this.active) this._renderLabels([label]); }
  previewComponent(barId) { if (!this.active) this._renderComponent(barId); }
  previewEnd() { if (!this.active) this._reset(); }

  // --- internals ---
  _reset() {
    d3.selectAll(".fill").style("opacity", 1);
    d3.selectAll(".nlnode").style("opacity", 1);
    d3.selectAll(".nl-edge").style("opacity", 1);
    d3.selectAll(".chip").style("opacity", 1);
    d3.selectAll(".flow").style("opacity", 0);
  }

  _dimAll() {
    d3.selectAll(".fill").style("opacity", DIM);
    d3.selectAll(".nlnode").style("opacity", DIM);
    d3.selectAll(".chip").style("opacity", DIM);
    d3.selectAll(".flow").style("opacity", 0);
  }

  _renderLabels(labels) {
    const seeFlows = this.getSeeFlows();
    this._dimAll();
    for (const label of labels) {
      const L = safe(label);
      d3.selectAll(".barLab_" + L).style("opacity", 1);
      d3.selectAll(".nodeLab_" + L).style("opacity", 1);
      d3.selectAll(".chipLab_" + L).style("opacity", 1);
      if (seeFlows) d3.selectAll(".flowLab_" + L).style("opacity", 1);
    }
  }

  _renderComponent(barId) {
    const seeFlows = this.getSeeFlows();
    const data = this.getData();
    this._dimAll();

    d3.selectAll(".barComp_" + barId).style("opacity", 1);

    const labelsHere = new Set(data.fills.filter((f) => f.bar === barId).map((f) => f.label));
    for (const lab of labelsHere) d3.selectAll(".chipLab_" + safe(lab)).style("opacity", 1);

    const linked = new Set();
    if (seeFlows) {
      d3.selectAll(".flowComp_" + barId).style("opacity", 1);
      for (const [s, t] of data.arrows) {
        if (s === barId && t !== barId) linked.add(t);
        if (t === barId && s !== barId) linked.add(s);
      }
      for (const c of linked) {
        d3.selectAll(".barComp_" + c).style("opacity", 1);
        const labs = new Set(data.fills.filter((f) => f.bar === c).map((f) => f.label));
        for (const lab of labs) d3.selectAll(".chipLab_" + safe(lab)).style("opacity", 1);
      }
    }

    // node-links: highlight member nodes of the component(s) at the marker times
    const times = this.getNLTimes();
    for (const c of [barId, ...linked]) {
      const elems = data.elements[c];
      if (!elems) continue;
      for (const t of times) {
        const ids = elems[t];
        if (!ids) continue;
        for (const id of ids) {
          d3.selectAll(`.nlnode[data-id='${id}'][data-t='${t}']`).style("opacity", 1);
        }
      }
    }
  }
}

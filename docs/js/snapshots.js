// snapshots.js -- the three node-link diagrams (NL1/NL2/NL3) driven by the three
// barcode markers. Each panel slices a sliding-window graph at its timestamp
// (client-side, components >= minNodesNL), lays it out with d3-force, and supports
// zoom/pan. Nodes carry shared classes so the Selection engine can highlight them.

import { sliceGraph } from "./graph.js";
import { safe } from "./util.js";

const d3 = window.d3;

export class Snapshots {
  constructor({ paneEl, selection, getMode, getState, getData, onEditTime, tooltip }) {
    this.paneEl = paneEl;
    this.selection = selection;
    this.getMode = getMode;
    this.getState = getState;   // () => { edges, labels, colors, resolution, minNodes }
    this.getData = getData;     // () => { elements }
    this.onEditTime = onEditTime;
    this.tooltip = tooltip;
    this.times = [0, 0, 0];

    // wire the per-card inputs / Ok buttons / close
    this.cards = [...paneEl.querySelectorAll(".nl-card")];
    for (const card of this.cards) {
      const k = +card.dataset.k - 1;
      const input = card.querySelector(".nl-time");
      const commit = () => this.onEditTime(k, Math.max(0, Math.round(+input.value) || 0));
      card.querySelector(".nl-ok").addEventListener("click", commit);
      input.addEventListener("keydown", (e) => { if (e.key === "Enter") commit(); });
    }
    paneEl.querySelector("#nl-close").addEventListener("click", () => this.close());
  }

  get isOpen() { return this.paneEl.classList.contains("open"); }

  open(times) {
    this.paneEl.classList.add("open");
    this.times = [...times];
    for (let k = 0; k < 3; k++) this._draw(k, times[k]);
  }

  setTime(k, time) {
    if (!this.isOpen) return;
    this.times[k] = time;
    this._draw(k, time);
  }

  close() {
    this.paneEl.classList.remove("open");
    for (const c of this.cards) c.querySelector(".nl-canvas").innerHTML = "";
    this.selection.clear();
  }

  _draw(k, time) {
    const st = this.getState();
    const card = this.cards[k];
    card.querySelector(".nl-time").value = time;
    const divId = "NL" + (k + 1);
    const host = document.getElementById(divId);
    host.innerHTML = "";

    const rect = host.getBoundingClientRect();
    const W = Math.max(160, rect.width), H = Math.max(120, rect.height);

    const g = sliceGraph(st.edges, time, st.resolution, st.minNodes);
    const nodes = g.nodes.map((id) => ({ id, cat: st.labels[id] || "?" }));
    const links = g.links.map((l) => ({ ...l }));

    const svg = d3.select(host).append("svg").attr("viewBox", [0, 0, W, H]);
    const root = svg.append("g");
    const gEdges = root.append("g");
    const gNodes = root.append("g");

    const sim = d3.forceSimulation(nodes)
      .force("link", d3.forceLink(links).id((d) => d.id).distance(20).strength(.7))
      .force("charge", d3.forceManyBody().strength(-34))
      .force("center", d3.forceCenter(W / 2, H / 2))
      .force("collide", d3.forceCollide(6))
      .stop();
    const iters = Math.ceil(Math.log(sim.alphaMin()) / Math.log(1 - sim.alphaDecay()));
    for (let i = 0; i < Math.min(iters, 300); i++) sim.tick();

    gEdges.selectAll("line").data(links).join("line").attr("class", "nl-edge")
      .attr("x1", (d) => d.source.x).attr("y1", (d) => d.source.y)
      .attr("x2", (d) => d.target.x).attr("y2", (d) => d.target.y);

    const self = this;
    gNodes.selectAll("circle").data(nodes).join("circle")
      .attr("class", (d) => "nlnode nodeLab_" + safe(d.cat))
      .attr("data-id", (d) => d.id)
      .attr("data-t", time)
      .attr("r", 6)
      .attr("cx", (d) => d.x).attr("cy", (d) => d.y)
      .attr("fill", (d) => st.colors[d.cat] || "#999")
      .on("mousemove", (e, d) => self.tooltip.show(
        `Node id: ${d.id}<br><span class="tt-sub">Category: ${d.cat}</span>`, e))
      .on("mouseover", (e, d) => {
        if (self.getMode() === "component") self._previewComponent(d.id, time);
        else self.selection.previewLabel(d.cat);
      })
      .on("mouseleave", () => { self.tooltip.hide(); self.selection.previewEnd(); })
      .on("click", (e, d) => {
        if (self.getMode() === "component") self._pickComponent(d.id, time);
        else self.selection.pickLabel(d.cat, e.ctrlKey || e.metaKey);
      });

    // zoom / pan
    const zoom = d3.zoom().scaleExtent([0.2, 6]).on("zoom", (e) => root.attr("transform", e.transform));
    svg.call(zoom);
    svg.on("contextmenu", (e) => {
      e.preventDefault();
      self.selection.clear();
      svg.transition().duration(300).call(zoom.transform, d3.zoomIdentity);
    });
    this._fit(svg, root, zoom, W, H);
  }

  _componentOfNode(nodeId, time) {
    const elements = this.getData().elements;
    const ts = String(time);
    for (const barId in elements) {
      const ids = elements[barId][ts];
      if (ids && ids.includes(nodeId)) return +barId;
    }
    return null;
  }

  _previewComponent(nodeId, time) {
    const c = this._componentOfNode(nodeId, time);
    if (c != null) this.selection.previewComponent(c);
  }
  _pickComponent(nodeId, time) {
    const c = this._componentOfNode(nodeId, time);
    if (c != null) this.selection.pickComponent(c);
  }

  _fit(svg, root, zoom, W, H) {
    const node = root.node();
    const b = node.getBBox();
    if (!b.width || !b.height) return;
    const scale = 0.9 / Math.max(b.width / W, b.height / H);
    if (scale >= 1) return; // already fits
    const tx = W / 2 - scale * (b.x + b.width / 2);
    const ty = H / 2 - scale * (b.y + b.height / 2);
    svg.call(zoom.transform, d3.zoomIdentity.translate(tx, ty).scale(scale));
  }
}

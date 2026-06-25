// barcode.js -- the colored zigzag-persistence barcode. Ported from the reference
// frontend (firstView.js): colored areas per (component,label), merge/split flows
// from the precomputed arrows, three draggable timestamp markers placed on
// double-click (t(2) black & taller in the middle, t(1)/t(3) red at t-10/t+10),
// zoom/pan, and hover/click selection coordinated through the Selection engine.

import { safe, clamp } from "./util.js";

const d3 = window.d3;
const MARGIN = { top: 46, right: 24, bottom: 36, left: 24 };
const RED = "#c0392b";
const BLACK = "#383737";
const FLAG_W = 96;

export class Barcode {
  constructor(container, { selection, getMode, onOpenNL, onMarkerMove, tooltip }) {
    this.container = container;
    this.selection = selection;
    this.getMode = getMode;
    this.onOpenNL = onOpenNL;       // (times[3]) => void
    this.onMarkerMove = onMarkerMove; // (k, time) => void  (k = 0..2)
    this.tooltip = tooltip;
    this.data = null;
    this.meta = null;
    this.markerTimes = null;        // [t1,t2,t3] or null

    this.svg = d3.select(container).append("svg");
    this.gOuter = this.svg.append("g");
    this.gZoom = this.gOuter.append("g").attr("class", "zoom-layer");
    this.bg = this.gZoom.append("rect").attr("class", "bg")
      .attr("fill", "#fff").attr("fill-opacity", 0)
      .on("dblclick", (e) => this._placeMarkers(e));
    this.gFills = this.gZoom.append("g");
    this.gFlows = this.gZoom.append("g");
    this.gMarkers = this.gZoom.append("g");
    this.gAxis = this.gOuter.append("g").attr("class", "xaxis");

    window.addEventListener("resize", () => this.render());
  }

  setData(data, meta) {
    this.data = data;
    this.meta = meta;
    this.markerTimes = null;
    let ymax = 1;
    for (const f of data.fills) for (const v of f.y1) if (v > ymax) ymax = v;
    this.ymax = ymax;
    this.render();
  }

  getMarkerTimes() { return this.markerTimes ? [...this.markerTimes] : [0, 0, 0]; }

  _dims() {
    const r = this.container.getBoundingClientRect();
    return { w: Math.max(360, r.width), h: Math.max(240, r.height) };
  }

  render() {
    if (!this.data) return;
    const { w, h } = this._dims();
    const iw = w - MARGIN.left - MARGIN.right;
    const ih = h - MARGIN.top - MARGIN.bottom;
    this.svg.attr("width", w).attr("height", h);
    this.gOuter.attr("transform", `translate(${MARGIN.left},${MARGIN.top})`);
    this._iw = iw; this._ih = ih;

    const x = d3.scaleLinear().domain([0, this.meta.tmax]).range([0, iw]);
    const y = d3.scaleLinear().domain([0, this.ymax * 1.06]).range([ih, 0]);
    this.x = x; this.y = y;

    this.bg.attr("x", 0).attr("y", -MARGIN.top).attr("width", iw).attr("height", ih + MARGIN.top);
    this._drawFills();
    this._drawFlows();
    this._drawAxis();
    this._setupZoom();
    this.gMarkers.selectAll("*").remove();
    this.markerTimes = null;
  }

  _drawFills() {
    const { x, y } = this;
    const colors = this.meta.colors;
    const area = d3.area().x((d) => x(d.x)).y0((d) => y(d.y0)).y1((d) => y(d.y1));
    const self = this;

    const sel = this.gFills.selectAll("path.fill").data(this.data.fills);
    sel.join("path")
      .attr("class", (d) => `fill barLab_${safe(d.label)} barComp_${d.bar}`)
      .attr("fill", (d) => colors[d.label] || "#999")
      .attr("d", (d) => area(d.x.map((xx, i) => ({ x: xx, y0: d.y0[i], y1: d.y1[i] }))))
      .on("mouseover", function (e, d) {
        const m = self.getMode();
        if (m === "component") self.selection.previewComponent(d.bar);
        else self.selection.previewLabel(d.label);
      })
      .on("mouseleave", () => self.selection.previewEnd())
      .on("click", function (e, d) {
        const m = self.getMode();
        const add = e.ctrlKey || e.metaKey;
        if (m === "component") self.selection.pickComponent(d.bar);
        else self.selection.pickLabel(d.label, add);
      })
      .on("dblclick", (e) => this._placeMarkers(e));
  }

  _drawFlows() {
    const { x, y } = this;
    this.gFlows.selectAll("*").remove();
    const colors = this.meta.colors;
    const line = d3.line().x((d) => x(d.x)).y((d) => y(d.y));
    const area2 = d3.area().x0((d) => x(d.x0)).x1((d) => x(d.x1)).y0((d) => y(d.y0)).y1((d) => y(d.y1));

    // index fills by component
    const byBar = new Map();
    for (const f of this.data.fills) {
      if (!byBar.has(f.bar)) byBar.set(f.bar, []);
      byBar.get(f.bar).push(f);
    }
    const g = this.gFlows;

    for (const [origin, dest, t] of this.data.arrows) {
      const refFills = byBar.get(origin) || [];
      const destFills = byBar.get(dest) || [];
      for (const ref of refFills) {
        const refX = ref.x;
        if (!refX.includes(t)) continue;            // ref occurrence must contain t
        const label = ref.label;
        for (const an of destFills) {
          if (an.label !== label) continue;
          let index = an.x.indexOf(t + 2);
          if (index === -1) index = an.x.indexOf(t + 1);
          if (index === -1) index = an.x.indexOf(t);
          if (index === -1) continue;

          let im1 = refX.indexOf(t - 1);
          if (im1 === -1) im1 = refX.indexOf(t);
          if (im1 === -1) continue;

          const cls = `flow flowLab_${safe(label)} flowComp_${origin} flowComp_${dest}`;
          const color = colors[label] || "#999";
          const height = an.y1[index] - an.y0[index];
          const fator = height < 14 ? height / 7 : 2;
          const refY0 = ref.y0[im1], refY1 = ref.y1[im1];
          const anX = an.x[index], anY0 = an.y0[index], anY1 = an.y1[index];

          // bottom stroke + first fill segment
          let pts, fillInfo = [];
          if (refY0 > anY1) { // descending
            pts = [{ x: t - fator, y: refY0 }, { x: t - fator, y: anY0 }, { x: anX, y: anY0 }];
            fillInfo.push({ x0: t - fator, x1: t, y0: anY0, y1: anY0 });
          } else {            // ascending
            pts = [{ x: t, y: refY1 }, { x: t + fator, y: refY1 }, { x: t + fator, y: anY1 }];
            fillInfo.push({ x0: t - fator, x1: t - fator, y0: refY0, y1: anY1 });
          }
          g.append("path").attr("class", cls).attr("fill", "none").attr("d", line(pts)).style("opacity", 0);

          // top stroke + second fill segment
          if (refY0 > anY1) { // descending
            pts = [{ x: t, y: refY1 }, { x: t + (fator > 1 ? fator : 1) + fator, y: refY1 }, { x: anX, y: anY1 }];
            if (fator > 1) {
              fillInfo.push({ x0: t - fator, x1: t + fator, y0: refY1, y1: anY0 });
              fillInfo.push({ x0: t + fator, x1: t + fator, y0: refY1, y1: anY0 });
            }
          } else {            // ascending
            const anP = index + 1 < an.x.length ? index + 1 : index;
            pts = [{ x: t - fator, y: refY1 }, { x: t - fator, y: an.y1[anP] }, { x: an.x[anP], y: an.y1[anP] }];
            fillInfo.push({ x0: t, x1: t, y0: refY0, y1: anY1 });
            fillInfo.push({ x0: t + fator, x1: t + fator, y0: refY0, y1: anY1 });
          }
          g.append("path").attr("class", cls).attr("fill", "none")
            .attr("stroke", fator > 1 ? "none" : color).attr("stroke-width", 1.5)
            .attr("d", line(pts)).style("opacity", 0);
          g.append("path").attr("class", cls + " flowFill").attr("fill", color)
            .attr("d", area2(fillInfo)).style("opacity", 0);
        }
      }
    }
  }

  _drawAxis() {
    const axis = d3.axisBottom(this.x).ticks(Math.min(16, Math.round(this._iw / 90)))
      .tickFormat((d) => (d === 0 ? "time = 0" : d)).tickSizeOuter(0);
    this.axis = axis;
    this.gAxis.attr("transform", `translate(0,${this._ih})`).call(axis);
  }

  _setupZoom() {
    const self = this;
    const zoom = d3.zoom().scaleExtent([0.5, 30])
      .on("zoom", (e) => {
        self.gZoom.attr("transform", e.transform);
        self.gAxis.call(self.axis.scale(e.transform.rescaleX(self.x)));
      });
    this.zoom = zoom;
    this.svg.call(zoom).on("dblclick.zoom", null);
    this.svg.on("contextmenu", (e) => {
      e.preventDefault();
      self.selection.clear();
      self.svg.transition().duration(400).call(zoom.transform, d3.zoomIdentity);
    });
  }

  // ---- timestamp markers ----
  _placeMarkers(event) {
    const x = this.x;
    const mx = d3.pointer(event, this.gFills.node())[0];
    const c = Math.round(x.invert(mx));
    const tmax = this.meta.tmax;
    const times = [clamp(c - 10, 0, tmax), clamp(c, 0, tmax), clamp(c + 10, 0, tmax)];
    this.markerTimes = times;
    this._renderMarkers();
    this.onOpenNL(times);
  }

  setMarkerTime(k, time) {
    if (!this.markerTimes) return;
    this.markerTimes[k] = clamp(Math.round(time), 0, this.meta.tmax);
    this._renderMarkers();
  }

  clearMarkers() {
    this.markerTimes = null;
    this.gMarkers.selectAll("*").remove();
  }

  _renderMarkers() {
    const { x } = this;
    const ih = this._ih;
    const self = this;
    const data = this.markerTimes ? this.markerTimes.map((t, i) => ({ i, t })) : [];

    const drag = d3.drag()
      .on("start", function () { d3.select(this).classed("dragging", true); })
      .on("drag", function (e, d) {
        const t = clamp(Math.round(x.invert(d3.pointer(e, self.gFills.node())[0])), 0, self.meta.tmax);
        self.markerTimes[d.i] = t;
        self._positionMarker(d3.select(this), d.i, t);
      })
      .on("end", function (e, d) {
        d3.select(this).classed("dragging", false);
        self.onMarkerMove(d.i, self.markerTimes[d.i]);
      });

    const g = this.gMarkers.selectAll("g.marker").data(data, (d) => d.i);
    const enter = g.enter().append("g").attr("class", "marker").call(drag);
    enter.append("line").attr("class", "marker-hit").attr("stroke", "transparent").attr("stroke-width", 12);
    enter.append("line").attr("class", "marker-line");
    const flag = enter.append("g").attr("class", "marker-flag");
    flag.append("rect").attr("rx", 2).attr("height", 22);
    flag.append("text");
    g.exit().remove();
    enter.merge(g).each(function (d) {
      self._positionMarker(d3.select(this), d.i, d.t);
    });
  }

  _positionMarker(sel, i, t) {
    const { x } = this;
    const ih = this._ih;
    const index = x(t);
    const mid = i === 1;
    const color = mid ? BLACK : RED;
    const top = mid ? -34 : -16;             // middle flag sits higher (taller marker)
    const rectX = i === 0 ? index - FLAG_W : i === 1 ? index - FLAG_W / 2 : index;
    const textX = i === 0 ? index - FLAG_W / 2 : i === 1 ? index : index + FLAG_W / 2;

    sel.selectAll("line").attr("x1", index).attr("x2", index).attr("y1", top).attr("y2", ih + 12);
    sel.select("line.marker-line").attr("stroke", color);
    sel.select(".marker-flag rect")
      .attr("x", rectX).attr("y", top).attr("width", FLAG_W).attr("fill", color);
    sel.select(".marker-flag text")
      .attr("x", textX).attr("y", top + 15).attr("text-anchor", "middle")
      .text(`t (${i + 1}) = ${t}`);
  }
}

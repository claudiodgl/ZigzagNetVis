// graph.js -- client-side temporal-graph slicing & connected components.
// Replaces the backend's GetGraphsToPlot for the node-link snapshots: given the
// raw temporal edge list, slice a sliding-window graph at a chosen time and keep
// only connected components of at least `minNodes` nodes.

export function sliceGraph(edges, tCenter, w, minNodes = 1) {
  const lo = tCenter - w / 2;
  const hi = tCenter + w / 2;
  const seen = new Set();
  const links = [];
  const nodeSet = new Set();
  for (let i = 0; i < edges.length; i++) {
    const t = edges[i][2];
    if (t < lo || t > hi) continue;
    const a = edges[i][0], b = edges[i][1];
    if (a === b) continue;
    const key = a < b ? a + "_" + b : b + "_" + a;
    if (seen.has(key)) continue;
    seen.add(key);
    links.push({ source: a, target: b });
    nodeSet.add(a); nodeSet.add(b);
  }
  let nodes = [...nodeSet];
  if (minNodes > 1) {
    const keep = componentsAtLeast(nodes, links, minNodes);
    nodes = nodes.filter((n) => keep.has(n));
    return { nodes, links: links.filter((l) => keep.has(l.source) && keep.has(l.target)) };
  }
  return { nodes, links };
}

function adjacency(nodes, links) {
  const adj = new Map();
  for (const n of nodes) adj.set(idOf(n), []);
  for (const l of links) {
    const s = idOf(l.source), t = idOf(l.target);
    if (!adj.has(s)) adj.set(s, []);
    if (!adj.has(t)) adj.set(t, []);
    adj.get(s).push(t); adj.get(t).push(s);
  }
  return adj;
}

const idOf = (n) => (typeof n === "object" ? n.id : n);

// Set of node ids that live in a connected component of size >= minNodes.
function componentsAtLeast(nodes, links, minNodes) {
  const adj = adjacency(nodes, links);
  const visited = new Set();
  const keep = new Set();
  for (const start of adj.keys()) {
    if (visited.has(start)) continue;
    const comp = [];
    const stack = [start];
    visited.add(start);
    while (stack.length) {
      const v = stack.pop();
      comp.push(v);
      for (const u of adj.get(v) || []) if (!visited.has(u)) { visited.add(u); stack.push(u); }
    }
    if (comp.length >= minNodes) for (const v of comp) keep.add(v);
  }
  return keep;
}

export function componentOf(nodes, links, startId) {
  const adj = adjacency(nodes, links);
  const comp = new Set([startId]);
  const stack = [startId];
  while (stack.length) {
    const v = stack.pop();
    for (const u of adj.get(v) || []) if (!comp.has(u)) { comp.add(u); stack.push(u); }
  }
  return comp;
}

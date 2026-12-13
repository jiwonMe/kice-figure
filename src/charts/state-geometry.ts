import type {DiagramPoint} from "../graphics/diagram-types.js";
import type {StateAnchor, StatePathMark} from "./state-types.js";
import {directedCurve} from "../drawing/directed-curve.js";

export function stateLayout(m: StatePathMark) {
  const {fontSize: fs = 26, xUnit = 1, yUnit = 1} = m;
  const ids = new Map(m.points.map((p, i) => [p.id, i]));
  if (ids.size !== m.points.length) throw new TypeError("Duplicate state ID");
  if (new Set(m.paths.map((p) => p.id)).size !== m.paths.length) throw new TypeError("Duplicate process ID");
  function owner(id: string, axis: "x" | "y") {
    const seen = new Set<string>();
    let key = id;
    while (true) {
      if (seen.has(key)) throw new TypeError("Circular state link on " + axis + " at " + id);
      seen.add(key);
      const i = ids.get(key);
      if (i === undefined) throw new TypeError("Unknown state: " + key);
      const value = m.points[i][axis];
      if (typeof value === "number") return {i, value, id: key};
      key = value;
    }
  }
  const points = m.points.map((point) => {
    const x = owner(point.id, "x"),
      y = owner(point.id, "y");
    const p = {x: x.value * xUnit, y: -y.value * yUnit};
    return {point, p, x, y, footX: {x: p.x, y: 0}, footY: {x: 0, y: p.y}};
  });
  function anchor(a: StateAnchor): DiagramPoint {
    if (typeof a === "object" && "x" in a) return a;
    const id = typeof a === "string" ? a : a.state;
    const item = points[ids.get(id) ?? -1];
    if (!item) throw new TypeError("Unknown state: " + id);
    return typeof a === "string" ? item.p : a.axis === "x" ? item.footX : item.footY;
  }
  const paths = m.paths.map((c) => {
    if (c.from === c.to) throw new TypeError("A process needs distinct states");
    return directedCurve(c, anchor(c.from), anchor(c.to), fs);
  });
  const guides = (m.guides ?? []).map((guide) => ({guide, a: anchor(guide.from), b: anchor(guide.to)}));
  const axes = (["x", "y"] as const).map((key) => {
    const horizontal = key === "x",
      axis = horizontal ? m.xAxis : m.yAxis;
    const coord = (t: number) => (horizontal ? {x: t, y: 0} : {x: 0, y: -t});
    const tip = coord(axis.length),
      gap = axis.breakAt !== undefined ? coord(axis.breakAt) : undefined;
    return {key, axis, horizontal, coord, tip, gap};
  });
  return {axes, points, paths, guides, anchor, owner, fs, xUnit, yUnit};
}

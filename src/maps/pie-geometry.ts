import {radialPoint, radialLayout} from "../charts/radial-geometry.js";
import {labelBox} from "../graphics/diagram-label.js";
import type {RadialDiagramMark, RadialSlice, RadialLabel} from "../charts/radial-types.js";
import {keyLayout} from "../diagrams/key-geometry.js";
import type {SymbolLegendMark} from "../diagrams/key-types.js";
import {withTextOrigin} from "../print/text-source.js";
import {pieHole, pieFont, pieStroke, type PinPie, type PieStyle} from "./pin-pie.js";
import type {MapBox} from "./map-labels.js";

export function pieKey(s?: PieStyle) {
  const l = s?.legend;
  if (!l || !s) return;
  const fs = l.fontSize ?? pieFont(s) * 1.17;
  const sw = pieStroke(s);
  const mark: SymbolLegendMark = {
    type: "symbolLegend",
    x: l.x,
    y: l.y,
    fontSize: fs,
    separator: "",
    spacing: l.spacing ?? fs * 0.42,
    indent: fs * 1.04,
    strokeWidth: sw,
    frame: {fill: "white", paddingX: fs * 0.4, paddingY: fs * 0.48, strokeWidth: sw},
    entries: s.series.map((q, i) =>
      withTextOrigin(q, {
        id: "C" + i,
        symbol: "swatch" as const,
        text: q.text,
        size: fs * 1.35,
        height: fs * 0.82,
        fill: q.fill,
        pattern: q.pattern,
        strokeWidth: sw,
      }),
    ),
  };
  const {box, rows} = keyLayout(mark);
  return {mark, rows, box: {...box, x: box.x + l.x, y: box.y + l.y}};
}

export function chartRadius(s: PieStyle, p: PinPie) {
  return p.radius ?? s.radius;
}
/** Include manually displaced slice labels outside the neatline. */
export function pieBounds(s: PieStyle, p: PinPie, at: {x: number; y: number}) {
  return pieFootprint(s, p, at).box;
}
export function pieFootprint(s: PieStyle, p: PinPie, at: {x: number; y: number}) {
  const {arcs, center, fs, radius: r} = pieLayout(s, p, at.x, at.y);
  const labels: MapBox[] = [];
  let x = -r,
    y = -r,
    right = r,
    bottom = r;
  for (const q of arcs) {
    if (!q.label?.text) continue;
    const b = labelBox(q.label, q.anchor, fs);
    labels.push({x: center.x + b.x - b.width / 2, y: center.y + b.y - b.height / 2, width: b.width, height: b.height});
    x = Math.min(x, b.x - b.width / 2);
    y = Math.min(y, b.y - b.height / 2);
    right = Math.max(right, b.x + b.width / 2);
    bottom = Math.max(bottom, b.y + b.height / 2);
  }
  const box = {x: center.x + x, y: center.y + y, width: right - x, height: bottom - y};
  return {box, center, r, labels};
}

export function pieLayout(s: PieStyle, p: PinPie, x: number, y: number) {
  const radius = chartRadius(s, p);
  const fs = (pieFont(s) * radius) / s.radius,
    sw = pieStroke(s);
  const hole = pieHole(s);
  const sum = p.slices.reduce((t, q) => t + q.value, 0);
  const max = Math.max(...p.slices.map((v) => v.value));
  const unit = p.slices.findIndex((v) => v.value === max);
  const indices: number[] = [];
  const taken: {x: number; y: number}[] = [];
  let cursor = p.start ?? 0;
  const slices: RadialSlice[] = [];
  for (const [i, q] of p.slices.entries()) {
    if (!q.value) continue;
    const share = q.value / sum;
    const span = share * 360;
    const at = q.at ?? 0.5;
    const angle = cursor + span * at;
    cursor += span;
    const {fill, pattern} = s.series[i];
    // Tiny slices cannot hold a number. Move the callout outward and
    // avoid the previous ones without changing its attachment angle.
    const small = share < 0.066;
    const depth = q.depth ?? (small ? 0.83 : 0.53);
    const anchor = radialPoint(radius * (hole + (1 - hole) * depth), angle);
    const outer = radialPoint(radius + fs * 0.94, angle);
    const manual = q.dx != null || q.dy != null;
    let dx = q.dx ?? 0,
      dy = q.dy ?? 0;
    if (!manual && small) {
      const ux = outer.y > 0 ? 1 : -1,
        uy = outer.x > 0 ? 1 : -1;
      for (let j = 0; j < 16; j++) {
        const pt = {x: outer.x + ux * j * fs * 0.64, y: outer.y + uy * j * fs * 0.36};
        if (taken.some((t) => Math.abs(pt.x - t.x) < fs * 1.89 && Math.abs(pt.y - t.y) < fs * 1.07)) continue;
        dx = pt.x - anchor.x;
        dy = pt.y - anchor.y;
        break;
      }
    }
    if (small || manual) taken.push({x: anchor.x + dx, y: anchor.y + dy});
    const percent = (share * 100).toFixed(s.decimals ?? 1) + (i === unit ? "\n(%)" : "");
    const text = q.text ?? (s.display === "value" ? String(q.value) : percent);
    const leader = q.leader ?? (small || Math.hypot(dx, dy) > 0.43 * radius);
    const label: RadialLabel | undefined =
      s.display === "none"
        ? undefined
        : withTextOrigin(q, {
            text,
            dx,
            dy,
            at,
            depth,
            leading: fs * 1.11,
            leader,
            elbow: q.elbow,
            ...(!leader && (pattern || !["#ffffff", "#fff", "white"].includes(fill)) && {haloWidth: fs * 0.17}),
          });
    indices.push(i);
    slices.push({value: q.value, fill, pattern, label});
  }
  const center =
    hole && p.center
      ? withTextOrigin(p.center, {
          ...p.center,
          fontSize: p.center.fontSize ?? fs,
          leading: p.center.leading ?? fs * 1.07,
        })
      : undefined;
  const mark: RadialDiagramMark = {
    type: "radialDiagram",
    x: x + p.dx,
    y: y + p.dy,
    radius,
    fontSize: fs,
    strokeWidth: sw,
    hole,
    start: p.start,
    bands: [{slices}],
    center,
  };
  const arcs = radialLayout(mark).bands[0].slices.map((a, j) => ({...a, index: indices[j]}));
  return {mark, arcs, fs, sw, radius, hole, sum, center: {x: mark.x, y: mark.y}};
}

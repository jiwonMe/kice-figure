import {DiagramPainter} from "../graphics/diagram.js";
import {paintTraceFill} from "./signal-shading.js";
import {curvePath} from "../graphics/cubic.js";
import {polyline} from "../graphics/projected.js";
import type {DiagramPoint as Point} from "../graphics/diagram-types.js";
import {seriesMarker} from "./series-key.js";
import type {SignalTrace} from "./signal-types.js";
import type {signalLayout} from "./signal-geometry.js";
import {insideWindow, type SignalWindow} from "./signal-window.js";

export function tracePoint(p: DiagramPainter, q: Point, t: SignalTrace, dot?: number, dotFill?: string) {
  const s = t.kind === "curve" ? t : undefined;
  const radius = dot ?? s?.dot ?? 0;
  if (!radius) return;
  const stroke = t.stroke ?? "black";
  const fill = dotFill ?? s?.markerFill ?? stroke;
  const width = s?.markerWidth ?? (fill === stroke && !s?.markerStroke ? 0 : Math.min(1, radius * 0.22));
  seriesMarker(
    p,
    q.x,
    q.y,
    {radius, marker: s?.marker ?? "circle", fill, stroke: s?.markerStroke ?? stroke, strokeWidth: width},
    width,
  );
}
const xy = (p: Point) => p.x + "," + p.y;
function connector(p: DiagramPainter, {v, connector: c}: SignalWindow, sw: number) {
  if (!c) return;
  const {a, b, control: q, length} = c;
  const line = "M" + xy(a) + "Q" + xy(q) + " " + xy(b);
  if (v.connector === "line" || length < 5 * sw) return p.path(line, sw);
  // Taper the arrow from a fine tip at the source and align the head to
  // the terminal tangent. Scaling the window never enlarges the linework.
  const h = Math.min(length * 0.25, sw * 8.2),
    d = Math.hypot(b.x - q.x, b.y - q.y);
  const ux = (b.x - q.x) / d,
    uy = (b.y - q.y) / d;
  const end = (u: number, w: number) => xy({x: b.x - h * (u * ux + w * uy), y: b.y - h * (u * uy - w * ux)});
  p.path(
    "M" +
      xy(a) +
      "Q" +
      xy(q) +
      " " +
      end(0.92, 0.27) +
      "L" +
      end(1, 0.6) +
      "L" +
      xy(b) +
      "L" +
      end(1, -0.6) +
      "L" +
      end(0.92, -0.27) +
      "Q" +
      xy(q) +
      " " +
      xy(a) +
      "Z",
    0,
    "#303030",
  );
}
type Layout = ReturnType<typeof signalLayout>;
export function paintInset(p: DiagramPainter, layout: Layout, window: SignalWindow) {
  const {
    v,
    source,
    target: {x, y, width, height},
    kx,
    ky,
    local,
    knot,
  } = window;
  const sw = v.strokeWidth ?? layout.fs * 0.061;
  if (!v.hideSource) p.rect(source.x, source.y, source.width, source.height, sw);
  connector(p, window, sw);
  p.rect(x, y, width, height, 0, "white");
  const layer = new DiagramPainter(p.strokeWidth);
  for (const b of layout.bands) {
    const a = local(b);
    layer.rect(a.x, a.y, b.width * kx, b.height * ky, 0, b.band.fill ?? "#dadada");
  }
  // Re-evaluate Bézier handles in the magnified coordinate system. Clip
  // whole paths so segments with both end points outside are still shown.
  const traces = layout.traces.map((t) => {
    const parts = t.branches.map((b) => {
      const points = b.points.map(knot);
      return {points, d: curvePath(points)};
    });
    const s = t.series;
    if (s.fill) {
      const base = local(t.transform.project(0, s.baseline ?? t.transform.y0)).y;
      paintTraceFill(layer, s, parts, base, t.transform.y.unit, window.target);
    }
    return {t, d: parts.map((b) => b.d).join("")};
  });
  if (!v.hideAxes)
    for (const a of layout.axes) {
      if (a.aux || a.axis.hidden) continue;
      layer.path(polyline(local(a.source), local(a.tip)), a.axis.strokeWidth ?? sw);
    }
  for (const {t, d} of traces) {
    const s = t.series;
    if (s.kind !== "curve" || !s.markersOnly)
      layer.path(d, s.strokeWidth ?? p.strokeWidth, undefined, s.stroke ?? "black", "butt", s.dash);
    for (const [i, {point, knot: k}] of t.points.entries()) {
      if (i && k.breakBefore && k.breakDash)
        layer.path(
          polyline(local(t.points[i - 1].point), local(point)),
          k.breakWidth ?? 0.92,
          undefined,
          "black",
          undefined,
          k.breakDash,
        );
      if (insideWindow(point, source)) tracePoint(layer, local(point), s, k.dot, k.dotFill);
    }
  }
  // The clipping path is in the parent coordinates. A literal path also
  // lets the editor measure only the ink inside this window, even though a
  // browser's native SVG getBBox includes curves beyond the clip.
  const path = "M" + [x, y] + "h" + width + "v" + height + "h" + -width + "Z";
  p.marks.push({
    type: "group",
    clip: {path: {signal: JSON.stringify(path)}},
    encode: {update: {x: {value: x}, y: {value: y}}},
    marks: layer.marks,
  });
  p.rect(x, y, width, height, sw);
}

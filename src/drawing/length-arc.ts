import type {DiagramPoint as Point, DiagramGuide} from "../graphics/diagram-types.js";
import {diagramTextSize} from "../graphics/diagram-text.js";
import {between} from "../graphics/diagram-vector.js";
import {arcRoute, distance} from "../graphics/routed-path.js";
import {closestPoint, closeTo, type Edge} from "../graphics/snap/edges.js";
import type {Boundary} from "../graphics/snap/pick.js";

type Guide = DiagramGuide<unknown>;
const round = (v: number) => Math.round(v * 1000) / 1000;
/** The sign of `bend`. Automatic arcs bulge to the left of travel, or to the right when inverted. */
const sideOf = (g: Pick<Guide, "bend" | "invert">) => ((g.bend ?? (g.invert ? 1 : -1)) > 0 ? 1 : -1);

/** The stretch of a path hidden by its label, refined to the edge of the box. */
function covering(length: number, covered: (along: number) => boolean, step: number) {
  const n = Math.max(8, Math.ceil(length / step));
  const hits = Array.from({length: n + 1}, (_, i) => (i * length) / n).filter(covered);
  if (!hits.length) return;
  const edge = (inside: number, outside: number) => {
    for (let i = 0; i < 24; i++) {
      const mid = (inside + outside) / 2;
      if (covered(mid)) inside = mid;
      else outside = mid;
    }
    return outside;
  };
  const first = hits[0],
    last = hits.at(-1)!;
  return {
    start: first > 0 ? edge(first, first - length / n) : 0,
    end: last < length ? edge(last, last + length / n) : length,
  };
}

/** The dashed arc that exam figures use to state the length of a side: a true
 * circular arc through both ends, broken around an upright label at its peak.
 * A side too short for the gap keeps a whole arc and carries the label beyond
 * it. Without `bend`, the height follows the label and the side. */
export function lengthArc(g: Guide, a: Point, b: Point, size: number) {
  const fs = g.fontSize ?? size,
    chord = distance(a, b),
    gap = fs * 0.15;
  const nx = chord ? (a.y - b.y) / chord : 0,
    ny = chord ? (b.x - a.x) / chord : 1;
  const ink = g.label ? diagramTextSize(g.label, fs) : {width: 0, height: 0};
  // Half of the label measured away from the side, and its footprint along it.
  const across = (Math.abs(nx) * ink.width + Math.abs(ny) * ink.height) / 2,
    along = Math.abs(ny) * ink.width + Math.abs(nx) * ink.height + 2 * gap;
  const low = Math.min(chord * 0.14, fs * 1.4),
    seat = Math.max(low, across + fs * 0.28),
    side = sideOf(g);
  const broken =
    !!g.label &&
    chord >= along * 2.6 &&
    (g.bend === undefined ? seat <= chord * 0.3 : Math.abs(g.bend) > across + fs * 0.1);
  const bend = g.bend ?? side * (broken ? seat : Math.max(low, fs * 0.26));
  const middle = between(a, b),
    lift = broken || !g.label ? bend : bend + side * (across + fs * 0.25);
  // The label's own offset starts here, so an untouched label stays on the arc.
  const tag = {x: middle.x + nx * lift, y: middle.y + ny * lift};
  const label = {x: tag.x + (g.dx ?? 0), y: tag.y + (g.dy ?? 0)};
  const route = arcRoute(a, b, bend),
    {length} = route;
  const covered = (s: number) => {
    const q = route.point(s);
    return Math.abs(q.x - label.x) < ink.width / 2 + gap && Math.abs(q.y - label.y) < ink.height / 2 + gap;
  };
  const cut = g.label ? covering(length, covered, fs / 6) : undefined;
  // Both pieces are drawn from the measured ends towards the label, which
  // puts a full dash on each vertex.
  const pieces = (
    cut
      ? [
          {length: cut.start, d: route.path(0, cut.start)},
          {length: length - cut.end, d: arcRoute(b, a, -bend).path(0, length - cut.end)},
        ]
      : [{length, d: route.path(0, length)}]
  ).filter((q) => q.length > fs * 0.03);
  return {bend, side, route, pieces, tag, label, across, broken};
}

/** Stretch a dash pattern slightly so a stroke starts and ends on a full dash. */
export function fitDash(dash: number[], length: number) {
  const [on, off] = dash;
  if (dash.length !== 2 || length < on + off) return dash;
  const count = Math.max(1, Math.round((length - on) / (on + off)));
  const k = length / (count * (on + off) + on);
  return [round(on * k), round(off * k)];
}

/** Give up a manual height without changing the side of the arc. */
export function settleArc<G extends Pick<Guide, "bend" | "invert">>(g: G) {
  const {bend: _bend, invert: _invert, ...rest} = g;
  return {...rest, ...(sideOf(g) > 0 && {invert: true})};
}
/** Mirror the arc in its side. Swapping the two ends needs the same change to stay put. */
export function flipArc<G extends Pick<Guide, "bend" | "invert">>(g: G) {
  return g.bend ? {...g, bend: -g.bend} : settleArc({...g, bend: -sideOf(g)});
}

const stretch = ({a, b, arc}: Edge) => {
  if (!arc) return {length: distance(a, b), mid: between(a, b)};
  const {center, radius, start, sweep} = arc,
    length = Math.abs(sweep) * radius;
  if (Math.abs(sweep) > Math.PI * 1.99) return {length, mid: center};
  const t = start + sweep / 2;
  return {length, mid: {x: center.x + radius * Math.cos(t), y: center.y + radius * Math.sin(t)}};
};
/** Which side of a→b leaves the measured figure, as the sign of `bend`. Every
 * outline meeting either end pushes the arc away from its own bulk, so this
 * works for one closed polygon and for separately drawn sides. A free segment
 * bulges upwards, or to the left when it is vertical. */
export function outerSide(a: Point, b: Point, outlines: Boundary[], reach: number) {
  const chord = distance(a, b);
  if (chord < 1e-6) return -1;
  const nx = (a.y - b.y) / chord,
    ny = (b.x - a.x) / chord;
  const meets = (e: Edge, p: Point) => closeTo(e, p, reach) && distance(closestPoint(e, p), p) <= reach;
  let push = 0;
  for (const {kind, edges} of outlines) {
    if (kind === "border" || kind === "guide" || kind === "axis") continue;
    if (!edges.some((e) => meets(e, a) || meets(e, b))) continue;
    let sum = 0,
      total = 0;
    for (const e of edges) {
      const {length, mid} = stretch(e);
      sum += length * ((mid.x - a.x) * nx + (mid.y - a.y) * ny);
      total += length;
    }
    if (total) push += Math.max(-1, Math.min(1, sum / total / chord));
  }
  if (Math.abs(push) > 0.02) return push > 0 ? -1 : 1;
  return (Math.abs(ny) > 1e-3 ? ny : nx) > 0 ? -1 : 1;
}

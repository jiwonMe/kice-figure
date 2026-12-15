import type {DiagramPoint as Vec} from "../diagram-types.js";
import {type Edge, closestPoint, closeTo, crossings} from "./edges.js";

export type Boundary = {
  id: string;
  label: string;
  kind: "line" | "shape" | "border" | "axis" | "point" | "guide";
  edges: Edge[];
  vertices?: Vec[];
  /** Optional display outline, e.g. one continuous plot through many samples. */
  path?: string;
};
export type Contact = {target: Boundary; edge?: Edge};
export type Snap = {
  at: Vec;
  kind: Boundary["kind"] | "intersection" | "vertex";
  contacts: Contact[];
  distance: number;
};
export type Travel = {edges: Edge[]; target?: Boundary};
type Options = {
  touch?: boolean;
  previous?: Snap;
  travel?: Travel;
  acceptCrossing?: (a: Boundary, b: Boundary) => boolean;
};

const distance = (p: Vec, q: Vec) => Math.hypot(q.x - p.x, q.y - p.y);
type EdgeHit = {target: Boundary; edge: Edge; at: Vec; d: number};
function project(edges: Edge[], p: Vec) {
  let best = Infinity;
  let point: Vec | undefined;
  for (const e of edges) {
    if (!closeTo(e, p, best)) continue;
    const q = closestPoint(e, p),
      d = distance(q, p);
    if (d < best) {
      best = d;
      point = q;
    }
  }
  return point;
}
const sharedEndpoint = (a: Edge, b: Edge, p: Vec) =>
  Math.min(distance(a.a, p), distance(a.b, p)) < 1e-5 && Math.min(distance(b.a, p), distance(b.b, p)) < 1e-5;

/** Project in the active point's reachable set first. A point constrained
 * to a segment can catch a crossing, but cannot be pulled off the segment
 * by a nearby parallel line. All thresholds are CSS pixels. */
export function findSnap(targets: Boundary[], query: Vec, zoom: number, options: Options = {}): Snap | undefined {
  const {travel, previous, touch} = options;
  const p = travel ? project(travel.edges, query) : query;
  if (!p || !Number.isFinite(zoom) || zoom <= 0) return;
  const reach = (touch ? 13 : 9.5) / zoom;
  let best: Snap | undefined,
    score = Infinity;
  const nearby: EdgeHit[] = [];
  const tracks = travel?.edges.filter((e) => closeTo(e, p, reach) && distance(closestPoint(e, p), p) <= reach);
  const offer = (at: Vec, kind: Snap["kind"], contacts: Contact[]) => {
    const d = distance(p, at) * zoom;
    const prior =
      previous &&
      previous.kind === kind &&
      previous.contacts.length === contacts.length &&
      contacts.every(({target}) => previous.contacts.some((c) => c.target.id === target.id));
    const priority = kind === "intersection" ? 2 : kind === "vertex" || kind === "point" ? 1 : 0;
    const limit = (priority === 2 ? 7.5 : priority ? 6.5 : 5.5) + (touch ? 3.5 : 0) + (prior ? 2 : 0);
    if (d > limit) return;
    const value = d - priority * 10 - (prior ? 1.2 : 0);
    if (value >= score - 1e-7) return;
    score = value;
    best = {at, kind, contacts, distance: d};
  };
  for (const target of targets) {
    if (target === travel?.target) continue;
    for (const v of target.vertices ?? []) {
      if (distance(v, p) > reach) continue;
      if (tracks && !tracks.some((e) => distance(v, closestPoint(e, v)) * zoom < 0.05)) continue;
      offer(v, target.kind === "point" ? "point" : "vertex", [{target}]);
    }
    for (const edge of target.edges) {
      if (!closeTo(edge, p, reach)) continue;
      const at = closestPoint(edge, p),
        d = distance(at, p);
      if (d > reach) continue;
      if (!tracks) offer(at, target.kind, [{target, edge}]);
      nearby.push({target, edge, at, d});
    }
  }
  // Resolve only local pairs. Thousands of samples elsewhere in a graph
  // have no bearing on a crossing within the attraction radius.
  if (nearby.length > 128) nearby.sort((a, b) => a.d - b.d).splice(128);
  for (let i = 0; i < nearby.length; i++) {
    const {target, edge} = nearby[i];
    if (tracks) {
      for (const other of tracks) {
        for (const at of crossings(other, edge)) {
          const parent = travel?.target;
          if (
            parent &&
            (parent.edges === travel?.edges ||
              parent.edges.some((e) => distance(at, closestPoint(e, at)) * zoom < 0.05))
          )
            offer(at, "intersection", [
              {target: parent, edge: other},
              {target, edge},
            ]);
          else offer(at, target.kind, [{target, edge}]);
        }
      }
    }
    // On a named path, both the cue and the candidate must include the
    // path the point is travelling on. A nearby third curve can round to
    // almost the same pixel without sharing this exact crossing.
    if (travel && travel.target?.edges === travel.edges) continue;
    for (let j = 0; j < i; j++) {
      const prior = nearby[j];
      if (options.acceptCrossing && !options.acceptCrossing(prior.target, target)) continue;
      for (const at of crossings(prior.edge, edge)) {
        if (target === prior.target && sharedEndpoint(prior.edge, edge, at)) continue;
        if (distance(at, p) > reach) continue;
        if (tracks && !tracks.some((e) => distance(at, closestPoint(e, at)) * zoom < 0.05)) continue;
        offer(at, "intersection", [
          {target: prior.target, edge: prior.edge},
          {target, edge},
        ]);
      }
    }
  }
  return best;
}

import type {
  CircuitComponent,
  CircuitInline,
  CircuitMark,
  CircuitPoint,
  CircuitTwoTerminal,
  CircuitWire
} from "./circuit-types.js";

/** Construct the standard zigzag in the local frame of a wire or a conducting rail. */
export function resistorBends<T>(point: (x: number, y: number) => T, span: number, amplitude: number, turns: number) {
  return Array.from({length: 2 * turns}, (_, i) =>
    point(span * ((i + 0.5) / (2 * turns) - 0.5), (i % 2 ? 1 : -1) * amplitude)
  );
}

export function isTwoTerminal(c: CircuitComponent): c is CircuitTwoTerminal {
  if (!("from" in c)) return false;
  switch (c.kind) {
    case "resistor":
    case "variableResistor":
    case "inductor":
    case "battery":
    case "capacitor":
    case "switch":
    case "box":
    case "pnJunction":
    case "acSource":
    case "ammeter":
    case "voltmeter":
    case "galvanometer":
      return true;
    default:
      return false;
  }
}

/** Keep all bends, including coincident ones, so segment indices survive a node move. */
export function wirePoints(
  mark: CircuitMark,
  wire: CircuitWire,
  lookup?: (id: string) => CircuitPoint
): CircuitPoint[] {
  const node =
    lookup ??
    ((id: string) => {
      const point = mark.nodes.find((n) => n.id === id);
      if (!point) throw new TypeError("Unknown circuit node: " + id);
      return point;
    });
  const a = node(wire.from),
    b = node(wire.to),
    r = wire.route;
  if (wire.from === wire.to) throw new RangeError(wire.id + " needs distinct terminals");
  if (!r) return [a, b];
  if ("via" in r) return [a, ...r.via.map(node), b];
  if ("viaX" in r) return [a, {x: r.viaX, y: a.y}, {x: r.viaX, y: b.y}, b];
  if ("viaY" in r) return [a, {x: a.x, y: r.viaY}, {x: b.x, y: r.viaY}, b];
  return [a, r.mode === "horizontalFirst" ? {x: b.x, y: a.y} : {x: a.x, y: b.y}, b];
}

export const distance = (a: CircuitPoint, b: CircuitPoint) => Math.hypot(b.x - a.x, b.y - a.y);

/** A viaX/viaY detour uses its middle leg. Other routes default to the first longest leg. */
export function placementSegment(points: CircuitPoint[], wire: CircuitWire, placement?: {segment?: number}): number {
  let index = placement?.segment;
  if (index === undefined) {
    if (wire.route && ("viaX" in wire.route || "viaY" in wire.route)) index = 1;
    else {
      let longest = 0;
      for (let i = 0; i + 1 < points.length; i++) {
        const length = distance(points[i], points[i + 1]);
        if (length > longest) {
          longest = length;
          index = i;
        }
      }
    }
  }
  if (
    index === undefined ||
    !Number.isInteger(index) ||
    index < 0 ||
    index + 1 >= points.length ||
    !distance(points[index], points[index + 1])
  ) {
    throw new RangeError(wire.id + " needs a nonempty placement segment");
  }
  return index;
}

/** Distance between lead endpoints, measured along the host segment. */
export function componentSpan(c: CircuitInline | CircuitTwoTerminal): number {
  switch (c.kind) {
    case "resistor":
    case "variableResistor":
    case "switch":
      return c.length ?? 42;
    case "inductor":
      return c.length ?? 50;
    case "box":
    case "pnJunction":
      return c.length ?? 62;
    case "battery":
      return (c.gap ?? 9) * (2 * (c.cells ?? 1) - 1);
    case "capacitor":
      return c.gap ?? 12;
    case "acSource":
    case "ammeter":
    case "voltmeter":
    case "galvanometer":
      return 2 * (c.radius ?? 16);
    default:
      throw new TypeError("Unknown circuit component");
  }
}

/** Sorted breaks in a single wire. Start and end are pixels from the start of each leg. */
export function inlinePlacements(points: CircuitPoint[], wire: CircuitWire, parts: CircuitInline[]) {
  const epsilon = 1e-8;
  const cuts = parts.map((part) => {
    if (part.wire !== wire.id) throw new TypeError(part.id + " does not belong to wire " + wire.id);
    const segment = placementSegment(points, wire, part.placement);
    const length = distance(points[segment], points[segment + 1]);
    const at = part.placement?.at ?? 0.5;
    const span = componentSpan(part);
    const start = at * length - span / 2,
      end = at * length + span / 2;
    if (!Number.isFinite(start) || !Number.isFinite(end) || span <= 0 || start < -epsilon || end > length + epsilon) {
      throw new RangeError(part.id + " is outside placement segment " + segment + " of wire " + wire.id);
    }
    return {part, segment, start, end};
  });
  cuts.sort((a, b) => a.segment - b.segment || a.start - b.start);
  for (let i = 1; i < cuts.length; i++) {
    const a = cuts[i - 1],
      b = cuts[i];
    if (a.segment === b.segment && b.start < a.end - epsilon) {
      throw new RangeError(a.part.id + " and " + b.part.id + " overlap on wire " + wire.id);
    }
  }
  return cuts;
}

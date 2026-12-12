import {drawExtra as drawApparatus} from "./circuit-apparatus.js";
import {drawExtra as drawPhototube} from "./circuit-photo.js";
import {drawExtra as drawSemiconductor} from "./circuit-semiconductor.js";
import type {GroupMark} from "vega";
import {CircuitPainter, coord, polyline} from "./circuit-painter.js";
import {
  componentSpan,
  distance,
  inlinePlacements,
  isTwoTerminal,
  placementSegment,
  wirePoints
} from "./circuit-geometry.js";
import type {
  CircuitInline,
  CircuitMark,
  CircuitPoint,
  CircuitSelector,
  CircuitSupply,
  CircuitTwoTerminal,
  CircuitWire
} from "./circuit-types.js";

function supply(c: CircuitSupply, p: CircuitPainter) {
  const a = p.node(c.from),
    b = p.node(c.to);
  if (a === b) throw new RangeError(c.id + " needs distinct terminals");
  const x = (a.x + b.x) / 2,
    y = (a.y + b.y) / 2 + c.offset,
    size = c.fontSize ?? 22;
  p.rect(x - c.width / 2, y - c.height / 2, c.width, c.height);
  p.text(x, y + (c.textOffset ?? -c.height * 0.15), c.text ?? "전원 장치", {fontSize: size});
  for (const key of ["from", "to"] as const) {
    const n = p.node(c[key]);
    p.circle(n.x, n.y, c.radius ?? 4.5, p.strokeWidth, "white");
    if (c.polarity) p.text(n.x, n.y - size * 0.72, c.polarity === key ? "+" : "−", {fontSize: size});
  }
}

function selector(c: CircuitSelector, p: CircuitPainter) {
  const a = p.node(c.ports.common),
    keys = Object.values(c.ports);
  if (new Set(keys).size !== keys.length) throw new RangeError(c.id + " needs distinct contacts");
  const angle = ((c.angle ?? 0) * Math.PI) / 180;
  const length = c.bladeLength ?? distance(a, p.node(c.ports.a));
  if (c.selected && !c.ports[c.selected]) throw new RangeError(c.id + " selects a missing contact");
  const b = c.selected
    ? p.node(c.ports[c.selected]!)
    : {x: a.x + length * Math.cos(angle), y: a.y + length * Math.sin(angle)};
  p.line(a.x, a.y, b.x, b.y, c.lineWidth ?? 3);
  for (const id of keys) {
    const q = p.node(id);
    p.circle(q.x, q.y, c.radius ?? 4.5, p.strokeWidth, "white");
  }
}

type Device = CircuitInline | CircuitTwoTerminal;
type Local = (x: number, y?: number) => CircuitPoint;

function capacitor(c: Device & {kind: "capacitor"}, p: CircuitPainter, pt: Local) {
  const {gap = 12, plateLength = 38, dielectric: d, dimension: dim} = c;
  const a = gap / 2,
    b = plateLength / 2;
  function layer(x: number, y: number, w: number, h: number, fill: string) {
    p.path(polyline([pt(x, y), pt(x + w, y), pt(x + w, y + h), pt(x, y + h)]) + "Z", 0, fill);
  }
  if (c.fill) layer(-a, -b, gap, plateLength, c.fill);
  if (d) {
    const across = d.anchor === "left" || d.anchor === "right";
    const w = across ? d.coverage * gap : gap,
      h = across ? plateLength : d.coverage * plateLength;
    layer(d.anchor === "right" ? a - w : -a, d.anchor === "top" ? -b : b - h, w, h, d.fill);
  }
  for (const x of [-a, a]) p.path(polyline([pt(x, -b), pt(x, b)]), c.lineWidth ?? 3);
  if (dim) {
    const side = dim.side === "top" ? -1 : 1;
    const y = side * (b + (dim.offset ?? 11)),
      width = dim.strokeWidth ?? 0.85,
      ext = dim.extension ?? 9;
    const end = a - (dim.inset ?? 0);
    if (end <= 0) throw new RangeError(c.id + " dimension inset exceeds plate gap");
    for (const x of [-end, end]) p.path(polyline([pt(x, y - ext), pt(x, y + ext)]), width);
    p.arrow(pt(-end, y), pt(end, y), width, Math.min(11, end * 0.85), Math.min(6, end * 0.55), true);
    const label = pt(0, y + side * (dim.labelPosition === "inside" ? -1 : 1) * (dim.labelGap ?? 18));
    p.text(label.x, label.y, dim.text, {fontSize: dim.fontSize});
  }
}

function localFrame(points: CircuitPoint[], index: number, part: Device): Local {
  const a = points[index],
    b = points[index + 1],
    length = distance(a, b),
    ux = (b.x - a.x) / length,
    uy = (b.y - a.y) / length;
  const at = part.placement?.at ?? 0.5;
  return (x, y = 0) => ({
    x: a.x + ux * (at * length + x) - uy * y,
    y: a.y + uy * (at * length + x) + ux * y
  });
}

/** Emit each conductor exactly once. Preserve elbow joins between successive breaks. */
function drawWire(mark: CircuitMark, wire: CircuitWire, parts: CircuitInline[], p: CircuitPainter) {
  const points = wirePoints(mark, wire, p.node);
  const width = wire.strokeWidth ?? p.strokeWidth;
  if (!parts.length) {
    p.lead(points, width);
    return [];
  }
  const devices: {part: CircuitInline; pt: Local; width: number}[] = [];
  let tail = points[0],
    next = 1;
  function lead(end: CircuitPoint, stop: number) {
    if (stop > next || distance(tail, end) > 1e-8) p.lead([tail, ...points.slice(next, stop), end], width);
  }
  for (const {part, segment} of inlinePlacements(points, wire, parts)) {
    const pt = localFrame(points, segment, part);
    const half = componentSpan(part) / 2;
    lead(pt(-half), segment + 1);
    tail = pt(half);
    next = segment + 1;
    devices.push({part, pt, width: part.strokeWidth ?? width});
  }
  lead(points[points.length - 1], points.length - 1);
  return devices;
}

function standalone(mark: CircuitMark, c: CircuitTwoTerminal, p: CircuitPainter) {
  const points = wirePoints(mark, c, p.node);
  const index = placementSegment(points, c, c.placement);
  const pt = localFrame(points, index, c);
  const half = componentSpan(c) / 2;
  p.lead([...points.slice(0, index + 1), pt(-half)]);
  p.lead([pt(half), ...points.slice(index + 1)]);
  drawDevice(c, p, pt);
}

function drawDevice(c: Device, p: CircuitPainter, pt: Local) {
  const span = componentSpan(c);
  const line = (x: number, y: number, xx: number, yy: number, w?: number) =>
    p.path(polyline([pt(x, y), pt(xx, yy)]), w);
  const center = pt(0);
  switch (c.kind) {
    case "resistor":
    case "variableResistor": {
      const {amplitude = 8, turns = 3} = c;
      const zig = Array.from({length: 2 * turns}, (_, i) =>
        pt(span * ((i + 0.5) / (2 * turns) - 0.5), (i % 2 ? 1 : -1) * (c.flip ? -1 : 1) * amplitude)
      );
      p.conductor(polyline([pt(-span / 2), ...zig, pt(span / 2)]), c.lineWidth ?? p.strokeWidth * 1.47);
      if (c.kind === "variableResistor")
        p.arrow(pt(-span * 0.31, amplitude * 2.2), pt(span * 0.34, -amplitude * 2.4), 2, 12, 9);
      break;
    }
    case "battery": {
      const {gap = 9, cells = 1, plateLength = 38, shortLength = plateLength * 0.52} = c;
      for (let i = 0; i < cells * 2; i++) {
        const x = i * gap - span / 2,
          short = i % 2 === (c.positive === "to" ? 0 : 1);
        const r = (short ? shortLength : plateLength) / 2;
        line(x, -r, x, r, short ? (c.lineWidth ?? 3.8) : (c.longWidth ?? p.strokeWidth));
      }
      break;
    }
    case "capacitor":
      capacitor(c, p, pt);
      break;
    case "inductor": {
      const {amplitude = 11, turns = 3} = c;
      const h = amplitude * (c.flip ? -1 : 1),
        pitch = span / (turns + 1.6),
        half = pitch * 0.8;
      const v = (x: number, y: number) => coord(pt(x, y));
      let d = "M" + v(-span / 2, 0);
      for (let i = 0; i <= turns; i++) {
        const x = -span / 2 + half + i * pitch;
        d += "C" + [v(x - half, -1.33 * h), v(x + half, -1.33 * h), v(x + half, 0)].join(" ");
        if (i < turns)
          d += "C" + [v(x + half, 1.33 * h), v(x + pitch - half, 1.33 * h), v(x + pitch - half, 0)].join(" ");
      }
      p.conductor(d, c.lineWidth ?? 2);
      break;
    }
    case "switch": {
      const {radius = 4.5} = c;
      const closed = c.state === "closed";
      // A closed blade may rest against the rim of the far contact in print.
      const rest = c.rest === "near" ? -1 : c.rest === "far" ? 1 : 0;
      const theta = closed
        ? rest * Math.atan2(radius + (c.lineWidth ?? 2.5) / 2, span)
        : ((c.angle ?? -27) * Math.PI) / 180;
      const arm = closed ? span / Math.cos(theta) + Math.abs(rest) * radius * 0.42 : (c.bladeLength ?? span);
      line(-span / 2, 0, arm * Math.cos(theta) - span / 2, arm * Math.sin(theta), c.lineWidth ?? 2.5);
      for (const x of [-span / 2, span / 2]) {
        const q = pt(x);
        p.circle(q.x, q.y, radius, p.strokeWidth, "white");
      }
      break;
    }
    case "box":
    case "pnJunction": {
      const {thickness = 32, lineWidth = p.strokeWidth} = c;
      const n = c.sections ?? c.regions?.length ?? (c.kind === "pnJunction" ? 2 : 1);
      if (c.regions && n !== c.regions.length) throw new RangeError(c.id + " region count must match sections");
      const r = span / 2,
        h = thickness / 2;
      p.path(polyline([pt(-r, -h), pt(r, -h), pt(r, h), pt(-r, h)]) + "Z", lineWidth, c.fill);
      for (let i = 1; i < n; i++) line((span * i) / n - r, -h, (span * i) / n - r, h, lineWidth);
      c.regions?.forEach((text, i) => {
        const pos = pt((span * (i + 0.5)) / n - r);
        const fontSize = c.fontSize ?? thickness * 0.76;
        const rise = /^[a-z]+$/.test(text) ? 0.11 * fontSize : 0;
        p.text(pos.x, pos.y - rise, text, {fontSize});
      });
      break;
    }
    case "acSource":
    case "ammeter":
    case "voltmeter":
    case "galvanometer": {
      const r = c.radius ?? 16;
      const {x, y} = center;
      p.circle(x, y, r, p.strokeWidth, "white");
      if (c.kind === "acSource") {
        const s = r * 0.395,
          height = c.amplitude ?? s;
        p.path(
          `M${x - 2 * s},${y}a${s},${height} 0 0 1 ${2 * s},0a${s},${height} 0 0 0 ${2 * s},0`,
          c.lineWidth ?? p.strokeWidth * 0.88
        );
      } else {
        const mode = c.mode ?? "plain";
        const mark = {ammeter: "A", voltmeter: "V", galvanometer: "G"}[c.kind];
        p.text(x, y - (mode === "plain" ? 0 : 0.16 * r), mark, {fontSize: c.fontSize ?? 1.5 * r});
        if (mode === "dc") p.line(x - r * 0.52, y + r * 0.56, x + r * 0.52, y + r * 0.56);
        if (mode === "ac")
          p.path(
            `M${x - 0.53 * r},${y + 0.59 * r}q${r * 0.26},${-0.2 * r} ${r * 0.53},0t${r * 0.53},0`,
            p.strokeWidth * 0.85
          );
      }
      break;
    }
    default:
      throw new TypeError("Unknown circuit component");
  }
  for (const t of c.labels ?? []) p.text(center.x + t.dx, center.y + t.dy, t.text, t);
  if (c.label) {
    const style = typeof c.label === "string" ? {text: c.label} : c.label;
    p.text(center.x + (style.dx ?? 0), center.y + (style.dy ?? -25), style.text, style);
  }
}

export function circuit(mark: CircuitMark): GroupMark {
  const nodes = new Map(mark.nodes.map((n) => [n.id, n]));
  const ids = new Set<string>();
  for (const item of [...mark.nodes, ...(mark.wires ?? []), ...mark.components]) {
    if (ids.has(item.id)) throw new TypeError("Duplicate circuit id: " + item.id);
    ids.add(item.id);
  }
  const width = mark.strokeWidth ?? 1.5;
  const p = new CircuitPainter((id) => {
    const node = nodes.get(id);
    if (!node) throw new TypeError("Unknown circuit node: " + id);
    return node;
  }, width);
  const wires = mark.wires ?? [];
  const attached = new Map(wires.map((w) => [w.id, [] as CircuitInline[]]));
  for (const c of mark.components) {
    if (!("wire" in c)) continue;
    if ("from" in c || "to" in c || "route" in c)
      throw new TypeError(c.id + " inherits its terminals and route from its wire");
    const parts = attached.get(c.wire);
    if (!parts) throw new TypeError("Unknown circuit wire: " + c.wire);
    parts.push(c);
  }
  const devices = wires.flatMap((wire) => drawWire(mark, wire, attached.get(wire.id)!, p));
  for (const {part, pt, width} of devices) {
    p.strokeWidth = width;
    drawDevice(part, p, pt);
  }
  for (const c of mark.components) {
    if ("wire" in c) continue;
    p.strokeWidth = c.strokeWidth ?? width;
    if (isTwoTerminal(c)) {
      standalone(mark, c, p);
      continue;
    }
    switch (c.kind) {
      case "selector":
        selector(c, p);
        break;
      case "powerSupply":
        supply(c, p);
        break;
      case "phototube":
        drawPhototube(c, p);
        break;
      case "transistor":
      case "concealed":
      case "oscilloscope":
      case "ledModule":
      case "piezoIgniter":
      case "loopAntenna":
      case "indicatorLed":
        drawSemiconductor(c, p);
        break;
      default:
        drawApparatus(c, p);
    }
  }
  for (const n of nodes.values()) {
    if (n.contact) p.circle(n.x, n.y, n.contact, width, "white");
    if (n.dot) p.circle(n.x, n.y, n.dot, 0, "black");
  }
  for (const note of mark.annotations ?? []) {
    if (!("kind" in note)) p.text(note.x, note.y, note.text, note);
    else if (note.kind === "arrow")
      p.arrow(note, {x: note.x2, y: note.y2}, note.strokeWidth ?? width, note.headLength, note.headWidth, note.double);
    else
      p.marks.push({
        type: "rule",
        encode: {
          update: {
            x: {value: note.x},
            y: {value: note.y},
            x2: {value: note.x2},
            y2: {value: note.y2},
            stroke: {value: "black"},
            strokeWidth: {value: note.strokeWidth ?? width},
            ...(note.dash && {strokeDash: {value: note.dash}})
          }
        }
      });
  }
  return {
    type: "group",
    ...(mark.name && {name: mark.name}),
    encode: {
      update: {
        x: {value: mark.x ?? 0},
        y: {value: mark.y ?? 0},
        ...(mark.width && {width: {value: mark.width}}),
        ...(mark.height && {height: {value: mark.height}})
      }
    },
    marks: [...p.wireJoins(), ...p.marks]
  };
}

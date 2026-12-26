import { t } from "../i18n/index.js";
import type {CircuitInline, CircuitMark, CircuitPoint, CircuitWire} from "./circuit-types.js";
import {componentSpan, distance, placementSegment, wirePoints} from "./circuit-geometry.js";
import {freeSpan, type WireHit} from "./circuit-edit.js";

type Kind = CircuitInline["kind"];
export const circuitParts: Record<Kind, [string, string]> = {
  resistor: ["저항", "R"],
  capacitor: ["축전기", "C"],
  pnJunction: ["다이오드", "D"],
  battery: ["전지", "V"],
  switch: ["스위치", "S"],
  inductor: ["코일", "L"],
  ammeter: ["전류계", "A"],
  voltmeter: ["전압계", "VM"],
  galvanometer: ["검류계", "G"],
  variableResistor: ["가변 저항", "VR"],
  acSource: ["교류 전원", "AC"],
  box: ["소자 상자", "X"]
};

function nextId(mark: CircuitMark, kind: Kind) {
  const prefix = circuitParts[kind][1];
  const used = new Set([...mark.nodes, ...mark.components, ...(mark.wires ?? [])].map((item) => item.id));
  let i = 1;
  while (used.has(prefix + i)) i++;
  return prefix + i;
}

function wireFor(mark: CircuitMark, id: string): CircuitWire {
  const wire = mark.wires?.find((w) => w.id === id) ?? mark.components.find((c) => c.id === id);
  if (!wire || !("from" in wire)) throw Error(t('도선을 찾을 수 없습니다.'));
  return wire;
}

// Start with print dimensions. A second diode in the same figure inherits the
// first one's outline, never its polarity, region text, or identifier.
export function partTemplate(mark: CircuitMark, kind: Kind, wire: string, scale = 1): CircuitInline {
  const id = nextId(mark, kind);
  const size = (n: number) => Math.round(n * scale * 1000) / 1000;
  switch (kind) {
    case "resistor":
    case "variableResistor":
    case "inductor":
      return {
        id,
        wire,
        kind,
        length: size(kind === "inductor" ? 50 : 42),
        amplitude: size(kind === "inductor" ? 11 : 8),
        turns: 3,
        lineWidth: size(2.2)
      };
    case "capacitor":
      return {id, wire, kind, gap: size(12), plateLength: size(36), lineWidth: size(3)};
    case "battery":
      return {
        id,
        wire,
        kind,
        gap: size(9),
        plateLength: size(34),
        shortLength: size(17),
        positive: "from",
        cells: 1,
        lineWidth: size(3.8),
        longWidth: size(1.8)
      };
    case "switch":
      return {id, wire, kind, length: size(42), radius: size(4), angle: -25, state: "open", lineWidth: size(2.7)};
    case "pnJunction":
    case "box": {
      const example = mark.components.find((c) => c.kind === kind);
      const body = example?.kind === "pnJunction" || example?.kind === "box" ? example : undefined;
      const length = size(body?.length ?? 64),
        thickness = size(body?.thickness ?? 34);
      return {
        id,
        wire,
        kind,
        length,
        thickness,
        lineWidth: body?.lineWidth ?? mark.strokeWidth ?? 1.5,
        ...(kind === "pnJunction" && {regions: ["", ""], fontSize: size(body?.fontSize ?? 26)})
      };
    }
    case "acSource":
      return {id, wire, kind, radius: size(17), amplitude: size(6.5)};
    case "ammeter":
    case "voltmeter":
    case "galvanometer":
      return {id, wire, kind, radius: size(17), fontSize: size(24), mode: "plain"};
  }
}

export function partsAt(mark: CircuitMark, hit: WireHit) {
  const room = freeSpan(mark, hit);
  const points = wirePoints(mark, wireFor(mark, hit.wire));
  const a = points[hit.segment],
    b = points[hit.segment + 1];
  const vertical = Math.abs(b.x - a.x) < Math.abs(b.y - a.y);
  const choices: CircuitInline[] = [];
  for (const kind of Object.keys(circuitParts) as Kind[]) {
    const template = partTemplate(mark, kind, hit.wire);
    // Centre the body at the click. Leave lead clearance at elbows and adjacent devices.
    const scale = Math.min(1, (room - 4) / (componentSpan(template) + (kind === "switch" ? 8 : 0)));
    if (scale < 0.45) continue;
    const part = scale === 1 ? template : partTemplate(mark, kind, hit.wire, scale);
    if (part.kind === "pnJunction") {
      const offset = Math.round(((part.thickness ?? 34) / 2 + 18 * scale) * 1000) / 1000;
      part.label = {
        text: "D_" + part.id.slice(1),
        dx: vertical ? offset : 0,
        dy: vertical ? 0 : -offset,
        fontSize: Math.round(28 * scale)
      };
    }
    choices.push(part);
  }
  return choices;
}

// Inverse of the renderer's local frame, also for vertical and diagonal components.
export function partBounds(mark: CircuitMark) {
  return mark.components.flatMap((part, index) => {
    if (!("wire" in part)) return [];
    const wire = wireFor(mark, part.wire);
    const points = wirePoints(mark, wire);
    const segment = placementSegment(points, wire, part.placement);
    const a = points[segment],
      b = points[segment + 1];
    const len = distance(a, b),
      at = part.placement?.at ?? 0.5;
    const x = a.x + (b.x - a.x) * at,
      y = a.y + (b.y - a.y) * at;
    const ux = (b.x - a.x) / len,
      uy = (b.y - a.y) / len;
    const rx = componentSpan(part) / 2;
    const ry =
      part.kind === "box" || part.kind === "pnJunction"
        ? (part.thickness ?? 32) / 2
        : part.kind === "battery" || part.kind === "capacitor"
          ? (part.plateLength ?? 38) / 2
          : part.kind === "switch"
            ? Math.max(6, Math.abs(Math.sin(((part.angle ?? -27) * Math.PI) / 180) * 2 * rx))
            : part.kind === "inductor" || part.kind === "resistor" || part.kind === "variableResistor"
              ? (part.amplitude ?? 10)
              : rx;
    return [
      {
        id: part.id,
        index,
        x,
        y,
        rx,
        ry,
        project: (dx: number, dy: number) => at + (ux * dx + uy * dy) / len,
        angle: (Math.atan2(uy, ux) * 180) / Math.PI,
        contains(p: CircuitPoint, margin: number) {
          const dx = p.x - x,
            dy = p.y - y;
          return Math.abs(ux * dx + uy * dy) <= rx + margin && Math.abs(ux * dy - uy * dx) <= ry + margin;
        }
      }
    ];
  });
}

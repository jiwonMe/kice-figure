import { t as tr } from "../../i18n/index.js";
import type {Path} from "../../workspace/figure-path.js";
import type {RailCircuitMark, RailTrack} from "./rail-types.js";
import type {DiagramPoint} from "../../graphics/diagram-types.js";
import {nextId, scienceSheet} from "../../science-edit.js";
import {railLayout} from "./rail-geometry.js";
import {degrees} from "../../earth/orbit-geometry.js";
import {directionOf} from "../../graphics/diagram-vector.js";

export function railPart(m: RailCircuitMark, key: string) {
  if (key === "track") return {kind: key, i: 0} as const;
  if (key === "resistor" && m.resistor) return {kind: key, i: 0} as const;
  if (key.startsWith("rods:")) {
    const i = m.rods.findIndex((r) => r.id === key.slice(5));
    if (i !== -1) return {kind: "rods", i} as const;
  }
  if (key.startsWith("measures:")) {
    const i = Number(key.slice(9));
    if (m.measures?.[i]) return {kind: "measures", i} as const;
  }
}
export function removeRailPart(m: RailCircuitMark, key: string) {
  const part = railPart(m, key);
  if (!part || part.kind === "track") return m;
  if (part.kind === "resistor") {
    const next = {...m};
    delete next.resistor;
    return next;
  }
  if (part.kind === "measures") return {...m, measures: m.measures?.filter((_, i) => i !== part.i)};
  return m.rods.length < 2 ? m : {...m, rods: m.rods.filter((_, i) => i !== part.i)};
}
export function addRod(m: RailCircuitMark) {
  const at = [0, 1, ...m.rods.map((r) => r.at)].sort((a, b) => a - b);
  let i = 1;
  for (let j = 2; j < at.length; j++) if (at[j] - at[j - 1] > at[i] - at[i - 1]) i = j;
  const id = nextId(m.rods, "P"),
    spec = {id, at: (at[i - 1] + at[i]) / 2, label: {text: id}};
  return {next: {...m, rods: [...m.rods, spec]}, key: "rods:" + id};
}

export function changeTrack(m: RailCircuitMark, kind: RailTrack["kind"]) {
  if (kind === m.track.kind) return m;
  const {track: t} = m;
  if (t.kind === "linear") {
    const innerRadius = t.length * 0.14;
    return {
      ...m,
      x: m.x + t.length / 2,
      y: m.y + innerRadius,
      track: {kind: "radial" as const, innerRadius, sweep: 168},
    };
  }
  const length = t.innerRadius / 0.14;
  return {...m, x: m.x - length / 2, y: m.y - t.innerRadius, track: {kind: "linear" as const, length}};
}

/** Follow the original grab point. A drag across 0° must not jump to the other terminal. */
export function moveOnRail(
  t: RailTrack,
  at: number,
  origin: DiagramPoint,
  dx: number,
  dy: number,
  shift = false,
  inset = 0,
) {
  let value = at;
  if (t.kind === "linear") {
    value += dx / t.length;
    if (shift) value = Math.round(value * 10) / 10;
  } else {
    const c = {x: 0, y: 0},
      p = {x: origin.x + dx, y: origin.y + dy};
    if (Math.hypot(p.x, p.y) < 1e-6) return at;
    const delta = degrees(directionOf(c, p) - directionOf(c, origin) + 180) - 180;
    // Resolve turns over 180° using the permitted sweep when the shorter turn
    // would place the rod beyond a stop.
    let next = at * t.sweep + delta;
    if (next < 0 && next + 360 <= t.sweep) next += 360;
    if (next > t.sweep && next >= 360) next -= 360;
    value = (shift ? Math.round(next / 15) * 15 : next) / t.sweep;
  }
  return Math.max(inset, Math.min(1 - inset, +value.toFixed(6)));
}

export function railSheet(m: RailCircuitMark, base: Path) {
  return scienceSheet(
    m.rods,
    [...base, "rods"],
    [
      {key: "id", name: "막대", locked: true},
      {key: "at", name: "위치 (0–1)", numeric: true},
      {key: "thickness", name: "굵기", numeric: true, optional: true},
      {key: "overhang", name: "여분", numeric: true, optional: true},
    ],
    (rods) => {
      if (rods.some((r) => (r.thickness ?? 1) <= 0 || (r.overhang ?? 0) < 0))
        throw Error(tr('굵기는 양수, 여분은 0 이상이어야 합니다.'));
      if (rods.some((r) => r.at < 0 || r.at > 1)) throw Error(tr('막대 위치는 0과 1 사이로 입력하세요.'));
      railLayout({...m, rods});
    },
  );
}
export function makeRailCircuit(x: number, y: number, k = 1): RailCircuitMark {
  return {
    type: "railCircuit",
    x: x - 179 * k,
    y: y + 69 * k,
    track: {kind: "linear", length: 358 * k},
    gap: 84 * k,
    fontSize: 21 * k,
    strokeWidth: 2 * k,
    step: {at: 0.5, gap: 155 * k, square: 10 * k, probe: {at: 0.5, label: {text: "p"}}},
    rods: [0.2, 0.8].map((at, i) => ({
      id: i ? "B" : "A",
      at,
      square: 10 * k,
      label: {text: i ? "B" : "A", dy: 15 * k},
      labelAt: 0,
      velocity: {reverse: !i, length: 32 * k, strokeWidth: 2 * k, label: {text: "*v*"}},
    })),
    measures: [
      {at: 0.33, label: {text: "*l*"}},
      {at: 0.66, label: {text: "2*l*"}},
    ],
    resistor: {length: 32 * k, label: {text: "저항", fontSize: 17 * k}},
  };
}

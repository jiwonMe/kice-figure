import { t as tr } from "../i18n/index.js";
import type {
  ApparatusAnchor,
  ApparatusCable,
  ApparatusKind,
  ApparatusSceneMark,
  ApparatusUnit,
  Hanger,
} from "./apparatus-types.js";
import type {CurveKnot} from "../graphics/cubic.js";
import {splitSegment} from "../graphics/cubic.js";
import type {Path} from "../workspace/figure-path.js";
import type {Sheet} from "../workspace/sheet.js";
import {nextId, scienceSheet} from "../science-edit.js";
import {apparatusLayout} from "./apparatus-geometry.js";
import {between} from "../graphics/diagram-vector.js";

export function apparatusPart(m: ApparatusSceneMark, key: string) {
  if (key === "scene") return {kind: "scene", i: 0, j: 0} as const;
  for (const kind of ["units", "cables"] as const) {
    if (!key.startsWith(kind + ":")) continue;
    const i = m[kind]?.findIndex((p) => p.id === key.slice(kind.length + 1)) ?? -1;
    if (i >= 0) return {kind, i, j: 0} as const;
  }
  const match = /^(guides|angles):(\d+)$/.exec(key);
  if (match) {
    const kind = match[1] as "guides" | "angles",
      i = Number(match[2]);
    if (m[kind]?.[i]) return {kind, i, j: 0} as const;
  }
  const point = /^knots:(\d+):(\d+)$/.exec(key);
  if (point) {
    const i = Number(point[1]),
      j = Number(point[2]),
      c = m.cables?.[i];
    if (c && j < (c.knots?.length ?? 0) + 2) return {kind: "knots", i, j} as const;
  }
}

export function validSupports(m: ApparatusSceneMark, i: number) {
  const blocked = new Set([m.units[i].id]);
  for (let before = -1; before !== blocked.size; ) {
    before = blocked.size;
    for (const u of m.units) if (u.support && blocked.has(u.support)) blocked.add(u.id);
  }
  return m.units.filter((u) => !blocked.has(u.id));
}
/** Retain world placement when changing the support or switching from sitting to hanging. */
export function mountUnit(m: ApparatusSceneMark, i: number, id: string, center = false, at?: Hanger) {
  const layout = apparatusLayout(m);
  if (id && !validSupports(m, i).some((p) => p.id === id)) throw Error("Invalid support: " + id);
  const q = layout.units[i],
    next = structuredClone(m),
    u = next.units[i];
  if (id) u.support = id;
  else delete u.support;
  if (at && id) u.hang = {...u.hang, at};
  else delete u.hang;
  const p = id ? layout.frame(id).pins[u.hang?.at ?? "seat"] : {x: 0, y: 0};
  const a = u.hang ? (u.kind === "load" ? q.pins.seat : q.pins.top) : q.base;
  u.x = center && id ? 0 : a.x - p.x;
  u.y = center && id ? 0 : a.y - p.y;
  apparatusLayout(next);
  return next;
}

export function companionIndex(m: ApparatusSceneMark, i: number) {
  const u = m.units[i];
  if (!u.hang || u.hang.at === "hook" || !m.units.find((p) => p.id === u.support)?.coupled) return -1;
  const peer = u.hang.at === "leftRope" ? "rightRope" : "leftRope";
  return m.units.findIndex((q) => q.support === u.support && q.hang?.at === peer);
}

export function moveUnit(m: ApparatusSceneMark, i: number, x: number, y: number) {
  const j = companionIndex(m, i),
    t = m.units[i],
    units = m.units.slice();
  if (t.hang) y = Math.max(0, y);
  if (j >= 0) {
    const total = t.y + units[j].y;
    y = Math.min(y, total);
    units[j] = {...units[j], y: +(total - y).toFixed(8)};
  }
  units[i] = {...t, x, y};
  return units;
}

export function apparatusSheet(m: ApparatusSceneMark, base: Path): Sheet {
  const sheet = scienceSheet(
    m.units,
    [...base, "units"],
    [
      {key: "id", name: "장치", locked: true},
      {key: "support", name: "받침", optional: true},
      {key: "x", name: "X", numeric: true},
      {key: "y", name: "Y", numeric: true},
      {key: "width", name: "너비", numeric: true},
      {key: "height", name: "높이", numeric: true},
    ],
  );
  return {
    ...sheet,
    write(start, matrix) {
      const changes = sheet.write(start, matrix),
        units = changes[0][1] as ApparatusUnit[];
      for (const [i, u] of units.entries()) {
        if (u.kind === "metalSphere" && u.height < u.width) throw Error(tr('도체구의 전체 높이는 지름 이상이어야 합니다.'));
        if (u.width <= 0 || u.height <= 0) throw Error(tr('너비와 높이는 양수로 입력하세요.'));
        if (!u.support && u.hang) {
          const q = apparatusLayout(m).units[i].base;
          delete u.hang;
          u.x = q.x;
          u.y = q.y;
        }
        const a = m.units[i],
          j = companionIndex(m, i);
        if (j < 0 || j < i || a.support !== u.support || units[j].support !== u.support) continue;
        const b = m.units[j],
          v = units[j];
        const total = a.y + b.y;
        if (a.y !== u.y && b.y !== v.y && Math.abs(u.y + v.y - total) > 1e-7)
          throw Error(tr('연동한 도르래의 양쪽 실 길이 합이 달라집니다.'));
        if (a.y === u.y) u.y = +(total - v.y).toFixed(8);
        else v.y = +(total - u.y).toFixed(8);
      }
      if (units.some((u) => u.hang && u.y < 0)) throw Error(tr('매단 물체의 거리는 0 이상이어야 합니다.'));
      apparatusLayout({...m, units});
      return changes;
    },
  };
}

export function storeCable(cable: ApparatusCable, points: CurveKnot[]) {
  const start = points[0],
    end = points.at(-1)!;
  const next = {...cable};
  if (start.out) next.out = start.out;
  else delete next.out;
  if (end.in) next.in = end.in;
  else delete next.in;
  if (points.length === 2) delete next.knots;
  else
    next.knots = points.slice(1, -1).map((k, j) => {
      const p = between(start, end, (j + 1) / (points.length - 1));
      return {...k, x: k.x - p.x, y: k.y - p.y};
    });
  return next;
}

export function splitCable(m: ApparatusSceneMark, i: number, j: number, t = 0.5) {
  const next = structuredClone(m);
  const {knots} = apparatusLayout(m).cables[i];
  next.cables![i] = storeCable(next.cables![i], splitSegment(knots, j, t));
  return {next, key: "knots:" + i + ":" + (j + 1)};
}

export function removeApparatusPart(m: ApparatusSceneMark, key: string) {
  const part = apparatusPart(m, key);
  if (!part) return m;
  const {kind, i, j} = part,
    next = structuredClone(m);
  if (kind === "units" && m.units.length > 1) {
    const layout = apparatusLayout(m),
      {id} = m.units[i];
    const detach = (a: ApparatusAnchor) => {
      const hit =
        typeof a === "string" ? a === id : "unit" in a ? a.unit === id : "between" in a && a.between.includes(id);
      return hit ? layout.anchor(a) : a;
    };
    for (const [k, u] of next.units.entries())
      if (u.support === id) {
        delete u.support;
        delete u.hang;
        Object.assign(u, layout.units[k].base);
      }
    for (const g of [...(next.guides ?? []), ...(next.angles ?? []), ...(next.cables ?? [])]) {
      g.from = detach(g.from);
      g.to = detach(g.to);
      if ("vertex" in g) g.vertex = detach(g.vertex);
    }
    next.units.splice(i, 1);
  } else if (kind === "knots") {
    const {knots} = apparatusLayout(m).cables[i];
    if (!j || j === knots.length - 1) return m;
    next.cables![i] = storeCable(
      next.cables![i],
      knots.filter((_, k) => k !== j),
    );
  } else if (kind === "cables" || kind === "guides" || kind === "angles") next[kind]!.splice(i, 1);
  else return m;
  return next;
}

export const deviceNames: Record<ApparatusKind, string> = {
  bench: "실험대",
  cart: "수레",
  speaker: "스피커",
  microphone: "마이크",
  meter: "소음 측정기",
  sensor: "운동 센서",
  laptop: "노트북",
  rail: "레일",
  gate: "측정 게이트",
  block: "직육면체",
  load: "물체",
  ceiling: "천장",
  floor: "수평면",
  scale: "전자저울",
  chargingRod: "대전 막대",
  metalSphere: "도체구",
  stand: "스탠드",
  springScale: "용수철저울",
  pulley: "도르래",
  magnet: "자석",
  cylinder: "원기둥",
  solenoid: "솔레노이드",
};
type UnitPreset = Omit<ApparatusUnit, "id" | "kind" | "x" | "y" | "support">;
export const apparatusPresets: Record<ApparatusKind, UnitPreset> = {
  bench: {width: 250, height: 10, depth: {x: -30, y: -36}, legs: 28},
  cart: {width: 67, height: 26, depth: {x: 12, y: -9}, stops: true},
  speaker: {width: 34, height: 57, depth: {x: -15, y: -12}},
  sensor: {width: 15, height: 58, depth: {x: 19, y: -13}, face: "side", grille: true},
  microphone: {width: 55, height: 44, angle: 156},
  meter: {width: 13, height: 54, angle: 65},
  laptop: {width: 74, height: 49, depth: {x: 25, y: -21}, display: "wave"},
  rail: {width: 246, height: 5, depth: {x: 11, y: -13}},
  gate: {width: 10, height: 52, depth: {x: 16, y: -21}},
  block: {width: 33, height: 34, depth: {x: 14, y: -13}},
  chargingRod: {width: 107, height: 12, angle: 70, fill: "#ccc", charge: {sign: "negative", count: 10}},
  metalSphere: {width: 40, height: 106, label: {text: "A"}},
  solenoid: {width: 137, height: 71, coil: {turns: 6}, strokeWidth: 2.2},
  scale: {width: 135, height: 49, scale: {reading: {text: "2 N"}, buttons: 1}},
  stand: {width: 116, height: 201},
  springScale: {width: 20, height: 68},
  ceiling: {width: 154, height: 10, fill: "#ddd"},
  floor: {width: 196, height: 12},
  pulley: {width: 46, height: 54, coupled: true},
  load: {width: 49, height: 41},
  magnet: {width: 69, height: 49, magnet: {first: "N", symbols: true}},
  cylinder: {width: 56, height: 48, cylinder: {first: "#999", hidden: true}},
};
export function apparatusPreset(kind: ApparatusKind, id: string, scale = 1): ApparatusUnit {
  const p = structuredClone(apparatusPresets[kind]);
  const d = p.depth;
  return {
    kind,
    id,
    x: 0,
    y: 0,
    ...p,
    width: p.width * scale,
    height: p.height * scale,
    ...(d && {depth: {x: d.x * scale, y: d.y * scale}}),
    ...(p.legs && {legs: p.legs * scale}),
    ...(p.strokeWidth && {strokeWidth: p.strokeWidth * scale}),
  };
}
export function addApparatusPart(
  m: ApparatusSceneMark,
  kind: ApparatusKind | "cables" | "guides" | "angles",
  source?: string,
) {
  const next = structuredClone(m),
    layout = apparatusLayout(m);
  const id = source ?? m.units[0].id,
    other = m.units.find((u) => u.id !== id)?.id;
  const q = layout.frame(id).pins.target,
    dx = layout.fs * 4;
  const to = other ?? {x: q.x + dx, y: q.y};
  if (kind === "guides") {
    const guides = (next.guides ??= []);
    guides.push({from: id, to, dash: [5, 3]});
    return {next, key: kind + ":" + (guides.length - 1)};
  }
  if (kind === "angles") {
    const angles = (next.angles ??= []);
    angles.push({vertex: id, from: to, to: {x: q.x, y: q.y - dx}, radius: layout.fs * 0.85, square: true});
    return {next, key: kind + ":" + (angles.length - 1)};
  }
  if (kind === "cables") {
    const cables = (next.cables ??= []),
      name = nextId(cables, "lead");
    cables.push({
      id: name,
      from: {unit: id, pin: "jack"},
      to: other ? {unit: other, pin: "jack"} : to,
      out: {x: 0, y: dx * 0.46},
      in: {x: 0, y: dx * 0.46},
    });
    return {next, key: kind + ":" + name};
  }
  const key = nextId(m.units, kind),
    scale = layout.fs / 23;
  const preset = apparatusPreset(kind, key, scale);
  const parent = source ? layout.frame(source).unit : undefined;
  const attached =
    parent &&
    [
      "bench",
      "cart",
      "rail",
      "block",
      "scale",
      "floor",
      "stand",
      "springScale",
      "ceiling",
      "pulley",
      "load",
      "magnet",
      "cylinder",
      "chargingRod",
    ].includes(parent.kind);
  const hangs = parent && ["stand", "springScale", "ceiling", "pulley", "chargingRod"].includes(parent.kind);
  const busy = (side: Hanger) => m.units.some((u) => u.support === source && u.hang?.at === side);
  const at: Hanger =
    parent?.kind !== "pulley" ? "hook" : !busy("leftRope") ? "leftRope" : !busy("rightRope") ? "rightRope" : "hook";
  if (hangs) preset.hang = {at};
  if (hangs && kind === "metalSphere") preset.height = preset.width;
  const pos = layout.frame(id).base;
  next.units.push({
    ...preset,
    x: attached ? 0 : pos.x + dx,
    y: hangs ? (kind === "pulley" ? 0 : layout.fs * 1.45) : attached ? 0 : pos.y,
    ...(source && attached && {support: source}),
  });
  return {next, key: "units:" + key};
}

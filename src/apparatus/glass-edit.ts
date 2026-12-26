import { t as tr } from "../i18n/index.js";
import type {GlasswareMark, GlassContainer, GlassKind} from "./glass-types.js";
import {glassLayout, flaskKind, type GlassFrame} from "./glass-geometry.js";
import {naturalPart, removeNaturalPart} from "../earth/natural-edit.js";
import {particlePart, removeParticlePart} from "../chemistry/particle-edit.js";
import {scienceSheet, nextId} from "../science-edit.js";
import type {Path} from "../workspace/figure-path.js";

export function glassPreset(kind: GlassKind, id: string, x: number, y: number, k = 1): GlassContainer {
  const [width, height, depth] = {
    beaker: [111, 127, 18],
    cylinder: [120, 140, 16],
    calorimeter: [108, 121, 18.5],
    tube: [38, 131, 6],
    dish: [115, 24, 38],
    bulb: [115, 115, 3.6],
    cone: [118, 105, 5],
  }[kind];
  return {kind, id, x, y, width: width * k, height: height * k, depth: depth * k, level: 0.6};
}
export function makeGlass(x: number, y: number, k = 1): GlasswareMark {
  return {
    type: "glassware",
    x,
    y,
    fontSize: 20 * k,
    strokeWidth: 1.35 * k,
    vessels: [
      {...glassPreset("beaker", "A", -99 * k, -66 * k, k), level: 0.62, caption: {text: "A"}},
      {
        ...glassPreset("cylinder", "B", 75 * k, -79 * k, k),
        level: 0.78,
        bed: {level: 0.38, texture: "grains"},
        measure: {part: "bed", offset: 25 * k, label: {text: "*h*"}},
        caption: {text: "B"},
      },
    ],
  };
}
export function makeCalorimeter(x: number, y: number, k = 1): GlasswareMark {
  const q = glassPreset("calorimeter", "A", -25 * k, -33 * k, k);
  q.level = 0.65;
  q.thermal = {probeLabel: {text: "온도계", leader: true}, cupLabel: {text: "단열컵", leader: true}};
  q.liquid = {text: "수용액", leader: true, dx: 71 * k};
  return {type: "glassware", x, y, fontSize: 22 * k, strokeWidth: 0.9 * k, vessels: [q]};
}
export function makeTitration(x: number, y: number, k = 1): GlasswareMark {
  const q = glassPreset("cone", "A", 5 * k, 8 * k, k);
  q.neck = 29 * k;
  q.height = 83 * k;
  q.level = 0.24;
  q.stopper = "open";
  q.burette = {
    height: 126 * k,
    lift: 21 * k,
    width: 13 * k,
    tip: 26 * k,
    divisions: 32,
    level: 0.67,
    drops: 3,
    stand: {offset: -91 * k, baseWidth: 225 * k, baseDepth: 47 * k, diameter: 6 * k},
    solution: {text: "용액", leader: true, dx: 58 * k, dy: -19 * k},
    valveLabel: {text: "꼭지", dx: 56 * k},
  };
  return {type: "glassware", x, y, fontSize: 19 * k, strokeWidth: 1.16 * k, vessels: [q]};
}
export function glassPart(m: GlasswareMark, key: string) {
  if (key === "diagram") return {kind: key, i: 0} as const;
  const nested = /^contents:(\d+):(.+)$/.exec(key);
  if (nested) {
    const i = +nested[1],
      inner = nested[2],
      item = m.vessels[i]?.contents?.mark;
    if (item && (item.type === "particleScene" ? particlePart(item, inner) : naturalPart(item, inner)))
      return {kind: "contents", i, inner} as const;
    return;
  }
  const match = /^(vessels|bridges):(\d+)$/.exec(key);
  if (!match) return;
  const i = Number(match[2]);
  if (match[1] === "vessels" && m.vessels[i]) return {kind: "vessels", i} as const;
  if (match[1] === "bridges" && m.bridges?.[i]) return {kind: "bridges", i} as const;
}
export function removeGlassPart(m: GlasswareMark, key: string) {
  const part = glassPart(m, key);
  if (!part || part.kind === "diagram") return m;
  if (part.kind === "contents") {
    const source = m.vessels[part.i].contents!.mark;
    const child =
      source.type === "particleScene" ? removeParticlePart(source, part.inner) : removeNaturalPart(source, part.inner);
    return setContents(m, part.i, child);
  }
  if (part.kind === "bridges") return {...m, bridges: m.bridges!.filter((_, i) => i !== part.i)};
  if (m.vessels.length <= 1) return m;
  const id = m.vessels[part.i].id;
  return {
    ...m,
    vessels: m.vessels.filter((_, i) => i !== part.i),
    ...(m.bridges ? {bridges: m.bridges.filter((q) => q.from !== id && q.to !== id)} : {}),
  };
}
type Contents = NonNullable<GlassContainer["contents"]>;
export function setContents(
  m: GlasswareMark,
  i: number,
  mark: Contents["mark"],
  anchor: Contents["anchor"] = m.vessels[i].contents?.anchor ?? "center",
) {
  return {...m, vessels: m.vessels.map((q, j) => (j === i ? {...q, contents: {anchor, mark}} : q))};
}
export function pinContents(m: GlasswareMark, i: number, anchor: Contents["anchor"]) {
  const prev = m.vessels[i].contents!.mark;
  const shifted = setContents(m, i, prev, anchor);
  const dy = glassLayout(m).vessels[i].anchor.y - glassLayout(shifted).vessels[i].anchor.y;
  return setContents(m, i, {...prev, y: prev.y + dy}, anchor);
}
export function addGlass(m: GlasswareMark, kind: GlassKind, copy?: number) {
  const {vessels, fs} = glassLayout(m),
    k = fs / 20;
  const right = vessels.reduce((a, b) => (a.x + a.r > b.x + b.r ? a : b));
  const id = nextId(m.vessels, "V");
  const q = copy === undefined ? glassPreset(kind, id, 0, right.y, k) : {...structuredClone(m.vessels[copy]), id};
  q.x = right.x + right.r + q.width / 2 + fs * 2;
  return {key: "vessels:" + vessels.length, next: {...m, vessels: [...m.vessels, q]}};
}
export function changeGlassKind(m: GlasswareMark, i: number, kind: GlassKind) {
  const prev = m.vessels[i];
  if (prev.kind === kind) return m;
  const {vessels, fs} = glassLayout(m),
    t = vessels[i];
  const proto = glassPreset(kind, prev.id, prev.x, prev.y, fs / 20);
  const q = {...prev, ...proto, level: prev.level};
  delete q.wall;
  delete q.neck;
  delete q.neckWidth;
  q.y = t.bottom - q.height - (flaskKind(kind) ? q.width * 0.36 : 0);
  if (kind === "calorimeter") delete q.burette;
  else delete q.thermal;
  if (flaskKind(kind) || kind === "calorimeter") {
    if (q.contents?.anchor === "bed") q.contents = pinContents(m, i, "base").vessels[i].contents;
    delete q.bed;
    delete q.addition;
    if (q.measure?.part === "bed") delete q.measure;
  }
  return {...m, vessels: m.vessels.map((v, j) => (j === i ? q : v))};
}
export function glassSheet(m: GlasswareMark, base: Path) {
  return scienceSheet(
    m.vessels,
    [...base, "vessels"],
    [
      {key: "id", name: "용기", locked: true},
      {key: "kind", name: "종류", locked: true},
      {key: "x", name: "중심 X", numeric: true},
      {key: "y", name: "입구 Y", numeric: true},
      {key: "width", name: "지름", numeric: true},
      {key: "height", name: "높이", numeric: true},
      {key: "depth", name: "타원 반경", numeric: true, optional: true},
      {key: "level", name: "수위 비율", numeric: true, optional: true},
    ],
    (vessels) => {
      for (const q of vessels) {
        if (q.width <= 0 || q.height <= 0 || (q.depth !== undefined && q.depth <= 0))
          throw Error(tr('치수는 양수로 입력하세요.'));
        if (q.kind === "bulb") q.height = q.width;
        if (q.level !== undefined && (q.level < 0 || q.level > 1))
          throw Error(tr('수위는 0부터 1까지의 비율로 입력하세요.'));
      }
    },
  );
}

export function dragGlassLevel(t: GlassFrame, others: GlassFrame[], bed: boolean, dy: number, snap = 0) {
  const target = (bed ? t.floor : t.surface) + dy;
  let y = target,
    best = snap;
  for (const q of others) {
    if (q === t || !(bed ? q.q.bed : q.q.level !== undefined)) continue;
    const v = bed ? q.floor : q.surface;
    if (Math.abs(v - target) < best && v >= t.top && v <= t.bottom) {
      y = v;
      best = Math.abs(v - target);
    }
  }
  return Math.min(1, Math.max(0, +((t.bottom - y) / t.h).toFixed(6)));
}

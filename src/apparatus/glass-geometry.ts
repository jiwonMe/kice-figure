import { t as tr } from "../i18n/index.js";
import type {GlassBurette, GlassContainer, GlasswareMark} from "./glass-types.js";
import type {OffsetLabel} from "../graphics/diagram-label.js";
import type {DiagramPoint} from "../graphics/diagram-types.js";
import {ellipse, polygon} from "../graphics/projected.js";
import {flaskFrame} from "./manometer-geometry.js";

export const glassNames = {
  cylinder: "원통",
  calorimeter: "열량계",
  beaker: "비커",
  dish: "접시",
  tube: "시험관",
  bulb: "둥근 플라스크",
  cone: "삼각 플라스크",
};
export const glassTextures = {grains: "자갈", pores: "공극", sand: "모래", solid: "단색"};
export const flaskKind = (kind: GlassContainer["kind"]) => kind === "bulb" || kind === "cone";
/** Project the front half of the wall and the entire top ellipse. */
export function roundWall(x: number, y: number, r: number, d: number, base: number, b = d) {
  const face =
    "M" +
    [x - r, y] +
    "V" +
    base +
    "A" +
    [r, b, 0, 0, 0, x + r, base] +
    "V" +
    y +
    "A" +
    [r, d, 0, 0, 1, x - r, y] +
    "Z";
  const outline =
    "M" +
    [x - r, y] +
    "V" +
    base +
    "A" +
    [r, b, 0, 0, 0, x + r, base] +
    "V" +
    y +
    "A" +
    [r, d, 0, 0, 0, x - r, y] +
    "Z";
  const top = ellipse({x, y}, r, d);
  return {top, face, outline};
}

export function buretteFrame(s: GlassBurette, x: number, y: number, ground: number, w: number) {
  const {height: h, width, level = 0.68, divisions = 40} = s;
  const cx = x + (s.offset ?? 0),
    tap = y - s.lift,
    top = tap - h;
  const end = tap + (s.tip ?? width * 1.64),
    r = width / 2;
  const taper = Math.min(width * 1.32, h * 0.32),
    low = tap - taper;
  const line = low - level * (low - top),
    side = s.side === "right" ? 1 : -1;
  const valveWidth = s.valveWidth ?? Math.min(w * 0.76, r * 6.46);
  const v = s.stand,
    stand = v && {
      center: x + (v.baseOffset ?? -w * 0.09),
      gap: v.baseGap ?? w * 0.09,
      x: cx + v.offset,
      y: top + (v.at ?? 0.45) * (low - top),
      at: v.at ?? 0.45,
      width: v.baseWidth ?? w * 2.5,
      depth: v.baseDepth ?? w * 0.46,
      diameter: v.diameter ?? w * 0.09,
      base: ground,
    };
  const d =
    "M" +
    [cx - r, top] +
    "V" +
    low +
    "Q" +
    [cx - r, low + taper * 0.5, cx, low + taper * 0.72] +
    "Q" +
    [cx + r, low + taper * 0.5, cx + r, low] +
    "V" +
    top;
  return {s, cx, top, tap, low, taper, end, h, r, level, line, divisions, side, stand, d, valveWidth};
}

export function glassFrame(q: GlassContainer, fs: number, sw: number) {
  const {x, y, width: w, kind, level = 0} = q,
    r = w / 2,
    bulb = kind === "bulb",
    cone = kind === "cone",
    flask = flaskKind(kind);
  if (q.bed && flask) throw Error("A sediment bed requires a straight-sided vessel");
  if (q.measure?.part === "bed" && !q.bed) throw Error("The dimension must refer to an existing bed");
  const insulated = kind === "calorimeter";
  if (insulated && (q.bed || q.addition || q.burette))
    throw Error(tr('열량계의 뚜껑과 함께 퇴적층, 첨가물, 뷰렛은 사용할 수 없습니다.'));
  if (!insulated && q.thermal) throw Error(tr('온도계와 젓개는 열량계에 설치해 주세요.'));
  const beaker = kind === "beaker",
    tube = kind === "tube",
    dish = kind === "dish";
  const neck = flask ? (q.neck ?? w * 0.36) : 0,
    nr = flask ? Math.min(q.neckWidth ?? w * 0.257, w * 0.86) / 2 : r;
  const wall = Math.min(q.wall ?? w * (insulated ? 0.058 : dish ? 0.018 : flask ? 0.032 : 0.022), r * 0.4, nr * 0.78);
  const h = bulb ? w : q.height,
    top = y + neck,
    bottom = top + h,
    cy = (top + bottom) * 0.5;
  const depth = Math.min(q.depth ?? (flask ? nr * 0.21 : r * (dish ? 0.695 : 0.306)), nr * 0.98);
  const base = bulb ? 0 : cone ? (depth * r) / nr : tube ? r : depth + (q.bed ? wall * 0.3 : 0);
  const ri = r - wall,
    di = flask ? (depth * ri) / r : Math.max(depth * 0.61, depth - wall * (beaker ? 1.38 : 0.77));
  const bi = flask || tube ? (base * ri) / r : di,
    stroke = q.strokeWidth ?? sw;
  const profile = flask
    ? flaskFrame({
        id: q.id,
        x,
        y: cy,
        kind: bulb ? "bulb" : "cone",
        width: w,
        height: h,
        level,
        neck: neck + w * (cone ? 0.189 : 0.241),
        neckWidth: nr * 2,
      })
    : undefined;
  const outline = cone
    ? "M" +
      [x - nr, y] +
      "V" +
      top +
      "L" +
      [x - r, bottom] +
      "A" +
      [r, base, 0, 0, 0, x + r, bottom] +
      "L" +
      [x + nr, top] +
      "V" +
      y +
      "Z"
    : (profile?.outline ?? roundWall(x, y, r, depth, bottom + (insulated ? wall : 0), base).outline);
  const rim = nr + (beaker ? w * 0.058 : flask || tube ? w * 0.018 : 0),
    spout = beaker ? (q.spout ?? "left") : "none";
  const surface = bottom - h * level,
    sediment = q.bed?.level ?? 0,
    floor = bottom - h * sediment;
  const liquidRadius = bulb
    ? ri * Math.sqrt(4 * level * (1 - level))
    : cone
      ? ri * (1 - level) + (nr - wall) * level
      : ri;
  const liquidDepth = Math.min(
    liquidRadius * 0.8,
    bulb ? (depth * liquidRadius) / ri : cone ? (base * liquidRadius) / r : di,
  );
  const bedSize = q.bed?.size ?? w * 0.078;
  const liquid = insulated && q.liquid?.leader
    ? {x: x + ri * 0.79, y: surface + (bottom - surface) * 0.77}
    : {x, y: (surface + Math.max(surface, floor)) * 0.5};
  const gas = {x, y: (top + Math.min(surface, floor)) * 0.5};
  const anchor = {x, y: {center: cy, bed: floor, surface, base: bottom}[q.contents?.anchor ?? "center"]};
  const bed = {x, y: (floor + bottom) * 0.5},
    caption = {x, y: bottom + base + (insulated ? wall : 0)};
  const m = q.measure,
    s = m ? Math.sign(m.offset) || 1 : 1;
  const measure = m && {
    x: x + s * r + m.offset,
    y: ((m.part === "bed" ? floor : surface) + bottom) * 0.5,
    high: m.part === "bed" ? floor : surface,
    low: bottom,
    side: s,
    labelOffset: s * (m.label?.fontSize ?? fs) * 0.71,
  };
  const a = q.addition;
  const addition = a && {x, y: y - a.lift, w: a.width, h: a.width * 0.38};
  const burette = q.burette && buretteFrame(q.burette, x, y, bottom + base, w);
  const cap = flask ? (q.stopper ?? "glass") : "open";
  const labels: {path: string[]; at: DiagramPoint; title: string; value?: OffsetLabel; dx: number; dy: number}[] = [
    {path: ["gas"], at: gas, title: "위쪽 표기", value: q.gas, dx: 0, dy: 0},
    {path: ["liquid"], at: liquid, title: "액체 표기", value: q.liquid, dx: 0, dy: 0},
    {path: ["caption"], at: caption, title: "용기 이름", value: q.caption, dx: 0, dy: fs * 0.83},
  ];
  if (burette) {
    const b = burette;
    labels.push(
      {
        path: ["burette", "label"],
        at: {x: b.cx - b.r, y: b.low},
        title: "뷰렛 표기",
        value: b.s.label,
        dx: -fs * 1.89,
        dy: 0,
      },
      {
        path: ["burette", "valveLabel"],
        at: {x: b.cx, y: b.tap},
        title: "꼭지 표기",
        value: b.s.valveLabel,
        dx: -fs * 1.81,
        dy: 0,
      },
      {
        path: ["burette", "solution"],
        at: {x: b.cx, y: (b.line + b.low) * 0.5},
        title: "뷰렛 용액",
        value: b.s.solution,
        dx: fs * 2.1,
        dy: 0,
      },
    );
  }
  if (q.bed) labels.push({path: ["bed", "label"], at: bed, title: "퇴적층 표기", value: q.bed.label, dx: 0, dy: 0});
  if (addition)
    labels.push({
      path: ["addition", "label"],
      at: addition,
      title: "첨가물 표기",
      value: a?.label,
      dx: 0,
      dy: -addition.h * 0.6 - fs * 1.05,
    });
  if (measure)
    labels.push({
      path: ["measure", "label"],
      at: measure,
      title: "높이 표기",
      value: m?.label,
      dx: measure.labelOffset,
      dy: 0,
    });
  const kit = q.thermal;
  const thermal = insulated ? thermalFrame(q, ri, h, surface, wall) : undefined;
  if (thermal) {
    const {probe, stirrer} = thermal;
    if (probe)
      labels.push({
        path: ["thermal", "probeLabel"],
        at: {x: probe.x - probe.r, y: probe.top + probe.r * 4},
        title: "온도계 표기",
        value: kit?.probeLabel,
        dx: -fs * 1.56,
        dy: -fs * 1.53,
      });
    if (stirrer)
      labels.push({
        path: ["thermal", "stirrerLabel"],
        at: {x: stirrer.x + stirrer.r * 1.45, y: stirrer.top + stirrer.r * 4},
        title: "젓개 표기",
        value: kit?.stirrerLabel,
        dx: fs * 1.86,
        dy: -fs * 0.52,
      });
    labels.push({
      path: ["thermal", "cupLabel"],
      at: {x: x + r - wall * 0.56, y: y + h * 0.447},
      title: "단열컵 표기",
      value: kit?.cupLabel,
      dx: fs * 2.5,
      dy: 0,
    });
  }
  return {
    thermal,
    q,
    x,
    y,
    w,
    r,
    h,
    cy,
    bulb,
    cone,
    flask,
    beaker,
    tube,
    dish,
    wall,
    neck,
    nr,
    top,
    bottom,
    depth,
    base,
    ri,
    di,
    bi,
    stroke,
    profile,
    outline,
    rim,
    spout,
    surface,
    floor,
    sediment,
    level,
    liquidRadius,
    liquidDepth,
    anchor,
    bedSize,
    gas,
    liquid,
    bed,
    caption,
    measure,
    addition,
    burette,
    cap,
    labels,
  };
}
export type GlassFrame = ReturnType<typeof glassFrame>;

export function glassLayout(m: GlasswareMark) {
  const fs = m.fontSize ?? 22,
    sw = m.strokeWidth ?? 1.26;
  const vessels = m.vessels.map((q) => glassFrame(q, fs, sw));
  const lookup = new Map(vessels.map((t) => [t.q.id, t]));
  if (!vessels.length || lookup.size !== vessels.length) throw Error("Distinct vessel identifiers are required");
  const bridges = (m.bridges ?? []).map((q, i) => {
    const a = lookup.get(q.from),
      b = lookup.get(q.to);
    if (!a || !b || a === b) throw Error("Connect two different vessels");
    const sign = Math.sign(b.x - a.x) || 1;
    const top = Math.max(a.top, b.top),
      bottom = Math.min(a.bottom, b.bottom);
    const from = a.x + a.r * sign,
      to = b.x - b.r * sign;
    const y = bottom - (bottom - top) * (q.at ?? 0.18),
      x = from + (to - from) * (q.tap ?? 0.5);
    const bore = q.bore ?? Math.min(a.w, b.w) * 0.13,
      delta = {x: x + (q.differenceOffset ?? 0), y: (a.surface + b.surface) * 0.5};
    const d = polygon(
      {x: from, y: y - bore / 2},
      {x: to, y: y - bore / 2},
      {x: to, y: y + bore / 2},
      {x: from, y: y + bore / 2},
    );
    return {i, q, x, y, bore, delta, a, b, sign, from, to, d, top, bottom};
  });
  return {vessels, bridges, fs, sw};
}
function thermalFrame(q: GlassContainer, ri: number, h: number, surface: number, wall: number) {
  const kit = q.thermal;
  const stem = (stir: boolean) => {
    const offset = stir ? (kit?.stirrerOffset ?? 0.55) : (kit?.probeOffset ?? -0.55);
    const depth = stir ? (kit?.stirrerDepth ?? 0.936) : (kit?.probeDepth ?? 0.805);
    const lift = stir ? (kit?.stirrerLift ?? 0.37) : (kit?.probeLift ?? 0.43);
    const x = q.x + offset * ri,
      top = q.y - lift * h,
      bottom = q.y + depth * h;
    const r = Math.min(ri * 0.063, (q.y - top) * 0.15, (bottom - q.y) * 0.11);
    const column = kit?.column ?? 0.28;
    const low = bottom - r * 1.6,
      high = top + r * 2.2;
    return {
      x,
      top,
      bottom,
      r,
      offset,
      depth,
      lift,
      column,
      low,
      high,
      reading: low - (low - high) * column,
      immersed: (q.level ?? 0) > 0 && bottom > surface,
    };
  };
  const probe = kit?.probe === false ? undefined : stem(false);
  const stirrer = kit?.stirrer === false ? undefined : stem(true);
  return {probe, stirrer, lid: Math.min(q.width * 0.122, h * 0.16), base: q.y + h + wall};
}

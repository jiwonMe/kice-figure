import { t } from "../../i18n/index.js";
import type {TrajectoryMark as Motion, TrajectoryPoint, TrajectoryArc, TrajectorySymbol} from "./trajectory-types.js";
import type {DiagramPoint as Point} from "../../graphics/diagram-types.js";
import type {Path} from "../../workspace/figure-path.js";
import {address, type Sheet} from "../../workspace/sheet.js";
import {nextId} from "../../science-edit.js";
import {distanceToTime, sweepFromBend, trajectoryArc, timeValue, trajectoryLayout} from "./trajectory-geometry.js";

const round = (v: number) => +v.toFixed(4);
export const symbolNames: Record<TrajectorySymbol, string> = {
  ball: "공",
  outline: "빈 원",
  ghost: "점선 원",
  direction: "진행 방향",
  dot: "위치점",
  none: "표시 없음",
};
export function draftTrajectory(
  x: number,
  y: number,
  dx: number,
  dy: number,
  fs: number,
  sw: number,
  stroke?: string,
): Motion {
  if (Math.hypot(dx, dy) < 3) {
    dx = fs * 12;
    dy = 0;
    x -= dx / 2;
    y += fs * 1.6;
  }
  const rise = round(Math.max(Math.abs(dx) * 0.26, Math.abs(dy) * 0.27));
  return {
    type: "trajectory",
    x,
    y,
    name: "포물선",
    fontSize: fs,
    strokeWidth: sw,
    arcs: [{id: "A", start: {x: 0, y: 0}, end: {x: dx, y: dy}, rise, ...(stroke && {stroke})}],
  };
}

/** Drag a chord. The bend grip edits the signed sweep without moving its ends. */
export function draftCircular(
  x: number,
  y: number,
  dx: number,
  dy: number,
  fs: number,
  sw: number,
  stroke: string,
  sweep: number,
  dashed: boolean,
): Motion {
  const mark = draftTrajectory(x, y, dx, dy, fs, sw, stroke);
  mark.name = "원호";
  mark.arcs[0] = {...mark.arcs[0], mode: "circular", rise: 0, sweep, line: dashed ? "dashed" : "solid"};
  return mark;
}

export function makeTrajectory(x: number, y: number, unit = 1): Motion {
  const m = draftTrajectory(x - 169 * unit, y + 53 * unit, 338 * unit, 0, 22 * unit, 1.24 * unit);
  m.arcs[0].rise = 116 * unit;
  m.points = [
    {
      arc: "A",
      at: 0,
      kind: "ball",
      label: {text: "A"},
      vector: {length: 42 * unit, label: {text: "v_0", dx: -24 * unit, dy: -12 * unit}},
    },
    {arc: "A", at: "peak", kind: "dot", label: {text: "P"}},
    {arc: "A", at: 1, kind: "ghost", label: {text: "B"}},
  ];
  return m;
}
export function trajectoryPart(m: Motion, key: string) {
  if (key === "motion") return {kind: "motion", i: 0, j: -1} as const;
  if (key.startsWith("arcs:")) {
    const i = m.arcs.findIndex((s) => s.id === key.slice(5));
    if (i >= 0) return {kind: "arcs", i, j: -1} as const;
  }
  const match = key.match(/^(points|vectors):(\d+)$/);
  if (!match) return;
  const j = +match[2],
    p = m.points?.[j];
  if (!p || (match[1] === "vectors" && !p.vector)) return;
  const i = m.arcs.findIndex((s) => s.id === p.arc);
  if (i >= 0) return {kind: match[1] as "points" | "vectors", i, j};
}
export function removeTrajectoryPart(m: Motion, key: string): Motion {
  const part = trajectoryPart(m, key);
  if (!part || part.kind === "motion") return m;
  const {i, j, kind} = part;
  if (kind === "arcs") {
    if (m.arcs.length === 1) return m;
    return {
      ...m,
      arcs: m.arcs.filter((_, k) => k !== i),
      ...(m.points && {points: m.points.filter((p) => p.arc !== m.arcs[i].id)}),
    };
  }
  const points = m.points!.slice();
  if (kind === "points") points.splice(j, 1);
  else {
    points[j] = {...points[j]};
    delete points[j].vector;
  }
  return {...m, points};
}
export function setArcMode(a: TrajectoryArc, mode: NonNullable<TrajectoryArc["mode"]>): TrajectoryArc {
  const current = trajectoryArc(a);
  if (mode === "circular") {
    if (a.mode === mode) return a;
    const dx = a.end.x - a.start.x,
      dy = a.end.y - a.start.y;
    const bend = (-dy * current.sway - dx * current.rise) / (Math.hypot(dx, dy) || 1);
    const sweep = sweepFromBend(a.start, a.end, bend);
    return {...a, mode, sweep: Math.abs(sweep) < 1 ? -180 : sweep, rise: 0, sway: 0};
  }
  const {sweep: _, ...rest} = a;
  const {rise, sway} = trajectoryArc({...rest, mode, rise: current.rise, sway: current.sway});
  return {...rest, mode, rise, sway};
}
/** Coincident endpoints form a junction. Control-drag moves just this branch. */
export function moveArcEndpoint(m: Motion, index: number, side: "start" | "end", p: Point, detach = false) {
  const origin = m.arcs[index][side];
  const arcs = m.arcs.map((arc, i) => {
    const move = (key: "start" | "end") =>
      i === index ? side === key : !detach && Math.hypot(origin.x - arc[key].x, origin.y - arc[key].y) < 1e-5;
    const start = move("start") ? p : arc.start,
      end = move("end") ? p : arc.end;
    return start === arc.start && end === arc.end ? arc : {...arc, start, end};
  });
  return {...m, arcs};
}
export type TrajectoryPlacement = TrajectorySymbol | "vector";

function styleFrom(point: TrajectoryPoint | undefined) {
  if (!point) return {};
  const {radius, strokeWidth, dash, fill, center} = point;
  return {
    ...(radius !== undefined && {radius}),
    ...(strokeWidth !== undefined && {strokeWidth}),
    ...(dash && {dash: dash.slice()}),
    ...(fill !== undefined && {fill}),
    ...(center !== undefined && {center}),
  };
}
function lastStyle(m: Motion, kind: TrajectorySymbol) {
  return styleFrom(
    m.points
      ?.slice()
      .reverse()
      .find((q) => (q.kind ?? "dot") === kind),
  );
}
export function applyPointStyle(m: Motion, index: number) {
  const source = m.points?.[index];
  if (!source || source.kind === "none") return m;
  return {
    ...m,
    points: m.points?.map((p) => {
      if ((p.kind ?? "dot") !== (source.kind ?? "dot") || p === source) return p;
      const {radius, strokeWidth, dash, fill, center, ...rest} = p;
      return {...rest, ...styleFrom(source)};
    }),
  };
}
export function addTimePoint(
  m: Motion,
  arc: string,
  at: TrajectoryPoint["at"],
  kind: TrajectoryPlacement,
  backwards = false,
) {
  const points = m.points?.slice() ?? [];
  const active = trajectoryArc(m.arcs.find((a) => a.id === arc)!);
  const num = (v: TrajectoryPoint["at"]) => (v === "peak" ? active.peak : v);
  // A direction marker can pass through an occupied time without
  // replacing a body, its formatting or its attached velocity arrow.
  let j = points.findIndex(
    (p) =>
      (kind === "vector" || (kind === "direction") === (p.kind === "direction")) &&
      p.arc === arc &&
      Math.abs(num(at) - num(p.at)) < 1e-6,
  );
  if (j < 0) {
    j = points.length;
    points.push(kind === "vector" ? {arc, at, kind: "none"} : {arc, at, kind, ...lastStyle(m, kind)});
  }
  const point = points[j];
  if (kind === "vector")
    points[j] = {
      ...point,
      vector: {
        ...point.vector,
        length: (backwards ? -1 : 1) * Math.abs(point.vector?.length || 1.65 * (m.fontSize ?? 22)),
      },
    };
  else {
    points[j] = {...point, kind, at};
    if (kind === "direction" && backwards) points[j].reverse = true;
    else delete points[j].reverse;
    if (point.kind !== kind) {
      delete points[j].fill;
      delete points[j].dash;
      delete points[j].radius;
      delete points[j].center;
      delete points[j].strokeWidth;
      if (kind === "dot" || kind === "none") delete points[j].contact;
    }
  }
  return {mark: {...m, points}, key: (kind === "vector" ? "vectors:" : "points:") + j};
}

export function sampleTimes(
  m: Motion,
  id: string,
  intervals: number,
  kind: TrajectorySymbol = "ghost",
  spacing: "time" | "distance" = "time",
) {
  if (!Number.isInteger(intervals) || intervals < 1 || intervals > 60) throw Error(t('구간 수는 1~60 사이의 정수입니다.'));
  const {curves, points} = trajectoryLayout(m);
  const curve = curves.find((c) => c.arc.id === id);
  if (!curve) throw Error(t('표시할 경로를 선택하세요.'));
  const asTime = spacing === "distance" ? distanceToTime(curve) : (v: number) => v;
  const occupied = points.filter((q) => q.kind !== "none" && (q.kind === "direction") === (kind === "direction"));
  const added: TrajectoryPoint[] = [];
  const style = lastStyle(m, kind);
  for (let i = 0; i <= intervals; i++) {
    const at = timeValue(asTime(i / intervals));
    const pos = curve.at(at);
    // Two consecutive paths share one endpoint and should only print one symbol.
    const taken = occupied.some((q) =>
      q.curve === curve
        ? Math.abs(q.time - at) < 1e-6
        : (i === 0 || i === intervals) &&
          (q.time === 0 || q.time === 1) &&
          Math.hypot(pos.x - q.pin.x, pos.y - q.pin.y) < 1e-5,
    );
    if (!taken) added.push({arc: id, at, kind, ...style});
  }
  return {...m, points: [...(m.points ?? []), ...added]};
}

export type SegmentShape = "free" | "straight" | "circular";
export function continueTrajectory(
  m: Motion,
  source: TrajectoryArc,
  start: Point,
  end: Point,
  shape: SegmentShape,
  reverse = false,
): TrajectoryArc {
  const draft = draftTrajectory(
    start.x,
    start.y,
    end.x - start.x,
    end.y - start.y,
    m.fontSize ?? 22,
    m.strokeWidth ?? 1.15,
  ).arcs[0];
  const {line, stroke, strokeWidth, dash} = source;
  return {
    id: draft.id,
    start,
    end,
    mode: shape,
    rise: shape === "free" ? draft.rise * (reverse ? -1 : 1) : 0,
    ...(line && line !== "hidden" && {line}),
    ...(stroke && {stroke}),
    ...(strokeWidth && {strokeWidth}),
    ...(dash && {dash: dash.slice()}),
    ...(shape === "circular" && {
      sweep: (reverse ? -1 : 1) * (source.mode === "circular" && source.sweep ? source.sweep : -90),
    }),
  };
}

export function addArc(m: Motion, a: Omit<TrajectoryArc, "id">) {
  const id = nextId(m.arcs, "P");
  return {key: "arcs:" + id, mark: {...m, arcs: [...m.arcs, {...a, id}]}};
}
export function trajectorySheet(m: Motion, base: Path): Sheet {
  return {
    headers: ["경로", "시간 (%)", "표기", "속도 길이", "속도 표기"],
    rows: (m.points ?? []).map((p) =>
      [
        p.arc,
        p.at === "peak" ? "최고점" : round(p.at * 100),
        p.label?.text,
        p.vector?.length,
        p.vector?.label?.text,
      ].map((value) => ({value})),
    ),
    append: () => [[base, {...m, points: [...(m.points ?? []), {arc: m.arcs[0].id, at: 0.5, kind: "dot"}]}]],
    removeRow: (i) => [[base, removeTrajectoryPart(m, "points:" + i)]],
    write({row, col}, matrix) {
      const points = structuredClone(m.points ?? []);
      matrix.forEach((fields, j) => {
        const i = j + row;
        const p = points[i] ?? (points[i] = {arc: m.arcs[0].id, at: 0.5, kind: "dot"});
        fields.forEach((text, k) => {
          const c = k + col,
            num = Number(text.trim().replaceAll("−", "-"));
          const invalid = (v: string) => {
            throw Error(address(i, c) + " " + v);
          };
          if (c === 0) {
            if (!m.arcs.some((a) => a.id === text)) invalid(t('경로 이름을 확인하세요.'));
            p.arc = text;
          } else if (c === 1) {
            if (text === "최고점") p.at = "peak";
            else if (text.trim() && Number.isFinite(num) && num >= 0 && num <= 100) p.at = num / 100;
            else invalid(t('0~100 사이의 수나 최고점을 입력하세요.'));
          } else if (c === 2) {
            if (text) p.label = {...p.label, text};
            else delete p.label;
          } else if (c === 3) {
            if (!text.trim()) delete p.vector;
            else if (!Number.isFinite(num) || !num) invalid(t('0 이외의 길이를 입력하세요.'));
            else p.vector = {...p.vector, length: num};
          } else if (c === 4) {
            if (text) {
              p.vector ??= {length: 1.65 * (m.fontSize ?? 22)};
              p.vector.label = {...p.vector.label, text};
            } else if (p.vector) delete p.vector.label;
          } else invalid(t('열 수를 확인하세요.'));
        });
      });
      return [[base, {...m, points}]];
    },
  };
}

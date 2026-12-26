import { t as tr } from "../i18n/index.js";
import {stateLayout} from "./state-geometry.js";
import type {StatePathMark, StatePoint} from "./state-types.js";
import type {DirectedCurve} from "../drawing/directed-curve.js";
import type {Path} from "../workspace/figure-path.js";
import {address, display, type Sheet} from "../workspace/sheet.js";
import {splitSegment} from "../graphics/cubic.js";
import {nextId} from "../science-edit.js";

export function statePart(m: StatePathMark, key: string) {
  if (key === "xAxis" || key === "yAxis" || key === "origin") return {kind: key, i: 0} as const;
  for (const kind of ["points", "paths"] as const) {
    if (!key.startsWith(kind + ":")) continue;
    const i = m[kind].findIndex((p) => p.id === key.slice(kind.length + 1));
    if (i >= 0) return {kind, i} as const;
  }
  if (/^guides:\d+$/.test(key)) {
    const i = Number(key.slice(7));
    if (m.guides?.[i]) return {kind: "guides", i} as const;
  }
}

export function removeStatePart(m: StatePathMark, key: string) {
  const part = statePart(m, key);
  if (!part) return m;
  const next = structuredClone(m),
    {kind, i} = part;
  if (kind === "paths") next.paths.splice(i, 1);
  else if (kind === "guides") next.guides!.splice(i, 1);
  else if (kind === "points" && m.points.length > 1) {
    const layout = stateLayout(m),
      {id} = next.points.splice(i, 1)[0];
    next.paths = next.paths.filter((c) => c.from !== id && c.to !== id);
    for (const p of next.points)
      for (const axis of ["x", "y"] as const) {
        if (p[axis] === id) p[axis] = m.points[i][axis];
      }
    for (const g of next.guides ?? [])
      for (const k of ["from", "to"] as const) {
        const a = g[k];
        if (a === id || (typeof a === "object" && "state" in a && a.state === id)) g[k] = layout.anchor(a);
      }
  } else return m;
  return next;
}

export function validStateLinks(m: StatePathMark, i: number, axis: "x" | "y") {
  const blocked = new Set([m.points[i].id]);
  // Dependencies are per coordinate. Sharing x in one direction and y in the other is legal.
  for (let before = -1; before !== blocked.size; ) {
    before = blocked.size;
    for (const p of m.points) if (typeof p[axis] === "string" && blocked.has(p[axis])) blocked.add(p.id);
  }
  return m.points.filter((p) => !blocked.has(p.id));
}

function pointId(points: StatePoint[]) {
  for (const id of "ABCDEFGHIJKLMNOPQRSTUVWXYZ") if (!points.some((p) => p.id === id)) return id;
  return nextId(points, "S");
}
export function addStatePart(m: StatePathMark, kind: "points" | "paths" | "guides", start?: string) {
  const next = structuredClone(m),
    {points, xAxis, yAxis} = next;
  const {xUnit, yUnit, points: placed, fs} = stateLayout(m);
  const from = start ?? points.at(-1)!.id;
  if (kind === "points") {
    const id = pointId(points);
    // Start in unused space in the plot, including when the original has no tick scale.
    let best = -1,
      x = 0,
      y = 0;
    for (let a = 1; a <= 6; a++)
      for (let b = 1; b <= 6; b++) {
        const px = (xAxis.length * a) / 7,
          py = (yAxis.length * b) / 7;
        const distance = Math.min(...placed.map((p) => Math.hypot(p.p.x - px, p.p.y + py)));
        if (distance > best) {
          best = distance;
          x = px / xUnit;
          y = py / yUnit;
        }
      }
    points.push({id, x, y, label: {text: id}});
    return {next, key: "points:" + id};
  }
  if (kind === "guides") {
    const list = (next.guides ??= []);
    list.push({
      kind: "dimension",
      from: {x: 0, y: 0},
      to: {state: from, axis: "x"},
      axis: "x",
      baseline: fs * 2.4,
      label: "*V*",
    });
    return {next, key: "guides:" + (list.length - 1)};
  }
  const others = points.filter((p) => p.id !== from);
  const to = others.find((p) => !m.paths.some((c) => c.from === from && c.to === p.id)) ?? others[0];
  if (!to) throw Error("A process needs at least two states");
  const id = nextId(m.paths, "p");
  next.paths.push({id, from, to: to.id});
  return {next, key: "paths:" + id};
}

export function splitProcess(m: StatePathMark, i: number, t = 0.5) {
  const {xUnit, yUnit, paths, points} = stateLayout(m);
  const {curve: c, segment: s, at} = paths[i];
  const [start, mid, end] = splitSegment([s.a, s.b], 0, t);
  const id = pointId(m.points),
    next = structuredClone(m);
  const a = points.find((p) => p.point.id === c.from)!,
    b = points.find((p) => p.point.id === c.to)!;
  const linked = (axis: "x" | "y", v: number) =>
    a[axis].id === b[axis].id && Math.abs(v - a[axis].value) < 1e-8 ? a[axis].id : v;
  next.points.push({id, x: linked("x", mid.x / xUnit), y: linked("y", -mid.y / yUnit), label: {text: id}});
  const {out: _, in: _incoming, label, labelAt, ...rest} = c;
  const first: DirectedCurve = {...rest, to: id, at: 0.5};
  const second: DirectedCurve = {...rest, id: nextId(m.paths, "p"), from: id, at: 0.5};
  if (start.out) {
    first.out = start.out;
    first.in = mid.in;
    second.out = mid.out;
    second.in = end.in;
  }
  if (label) {
    const u = labelAt ?? at;
    const target = u < t ? first : second;
    target.label = {...label};
    target.labelAt = u < t ? u / t : (u - t) / (1 - t);
  }
  next.paths.splice(i, 1, first, second);
  return {next, key: "points:" + id};
}

export function stateSheet(m: StatePathMark, base: Path): Sheet {
  const {points} = stateLayout(m);
  const rows = points.map(({point: p, x, y}) => [
    {value: p.id, locked: true},
    {value: p.label?.text},
    {value: x.value},
    {value: y.value},
    {value: p.dot},
  ]);
  return {
    headers: [tr("상태"), tr("표기"), "X", "Y", tr("반지름")],
    rows,
    write({row, col}, matrix) {
      const next = structuredClone(m.points);
      const changed = new Map<string, number>();
      matrix.forEach((line, j) =>
        line.forEach((raw, i) => {
          const r = row + j,
            k = col + i,
            cell = rows[r]?.[k],
            at = address(r, k);
          if (!cell) throw Error(tr('{0} 범위를 벗어났습니다.', at));
          if (display(cell.value) === raw) return;
          const p = next[r];
          if (k === 0) throw Error(tr('{0} 상태 ID는 바꿀 수 없습니다.', at));
          if (k === 1) {
            if (raw) p.label = {...p.label, text: raw};
            else delete p.label;
            return;
          }
          if (k === 4 && !raw) {
            delete p.dot;
            return;
          }
          const v = Number(raw);
          if (!raw.trim() || !Number.isFinite(v)) throw Error(tr('{0} 숫자를 입력하세요.', at));
          if (k === 4) {
            if (v < 0) throw Error(tr('{0} 반지름은 0 이상이어야 합니다.', at));
            p.dot = v;
            return;
          }
          const axis = k === 2 ? "x" : "y",
            owner = points[r][axis].i,
            key = owner + axis;
          if (changed.has(key) && changed.get(key) !== v)
            throw Error(tr('{0} 같은 축에 연결된 상태의 값이 서로 다릅니다.', at));
          changed.set(key, v);
          next[owner][axis] = v;
        }),
      );
      return [[[...base, "points"], next]];
    },
  };
}

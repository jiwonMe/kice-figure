import { t as tr } from "../i18n/index.js";
import type {ManometerMark, PressureFlask, TubeAnchor, TubeSide, UTube} from "./manometer-types.js";
import {manometerLayout, tubeDimensions} from "./manometer-geometry.js";
import {scienceSheet, nextId} from "../science-edit.js";
import type {Path} from "../workspace/figure-path.js";
import type {Sheet} from "../workspace/sheet.js";

export function manometerPart(m: ManometerMark, key: string) {
  if (key === "scene") return {kind: "scene", i: 0} as const;
  for (const kind of ["tubes", "flasks", "bridges", "left", "right"] as const) {
    if (!key.startsWith(kind + ":")) continue;
    const list = kind === "left" || kind === "right" ? m.tubes : m[kind];
    const i = list?.findIndex((q) => q.id === key.slice(kind.length + 1)) ?? -1;
    if (i >= 0) return {kind, i} as const;
  }
  if (/^guides:\d+$/.test(key) && m.guides?.[+key.slice(7)]) return {kind: "guides", i: +key.slice(7)} as const;
}

export function removeManometerPart(m: ManometerMark, key: string) {
  const part = manometerPart(m, key);
  if (!part) return m;
  const {kind, i} = part,
    next = structuredClone(m);
  if (kind === "guides" || kind === "bridges") next[kind]!.splice(i, 1);
  else if (kind === "left" || kind === "right") {
    const arm = next.tubes[i][kind];
    if (!arm.link) return m;
    delete arm.link;
  } else if (kind === "tubes" || kind === "flasks") {
    if (kind === "tubes" && m.tubes.length < 2) return m;
    const id = next[kind]![i].id;
    const {anchor} = manometerLayout(m);
    const freeze = (q: TubeAnchor) =>
      q === id || (typeof q === "object" && "tube" in q && q.tube === id) ? anchor(q) : q;
    for (const g of next.guides ?? []) {
      g.from = freeze(g.from);
      g.to = freeze(g.to);
    }
    if (kind === "flasks") {
      for (const t of next.tubes) for (const a of [t.left, t.right]) if (a.link?.flask === id) delete a.link;
      if (next.bridges) next.bridges = next.bridges.filter((b) => b.from !== id && b.to !== id);
    }
    next[kind]!.splice(i, 1);
  } else return m;
  return next;
}
export const otherSide = (side: TubeSide) => (side === "left" ? "right" : "left");

// Avoid a tiny floating residue at an end stop when both levels have decimal places.
const heightAt = (v: number, limit: number) => Math.max(0, Math.min(limit, +v.toFixed(10)));

export function levelRange(t: UTube, side: TubeSide) {
  const u = t[side],
    v = t[otherSide(side)];
  if (!t.coupled) return {lo: 0, hi: u.height};
  const total = u.level + v.level;
  return {lo: heightAt(total - v.height, u.height), hi: heightAt(total, u.height)};
}
export function setTubeLevel(t: UTube, side: TubeSide, value: number) {
  const other = otherSide(side),
    {lo, hi} = levelRange(t, side);
  const level = Math.max(lo, Math.min(hi, value));
  const next = {...t, [side]: {...t[side], level}};
  if (t.coupled) next[other] = {...t[other], level: heightAt(t.left.level + t.right.level - level, t[other].height)};
  return next;
}
export function addManometerPart(
  m: ManometerMark,
  kind: "tubes" | "membrane" | "guides" | "bridges" | PressureFlask["kind"],
  i = 0,
) {
  const next = structuredClone(m),
    all = [...m.tubes, ...(m.flasks ?? [])],
    fs = m.fontSize ?? 26.7;
  const src = next.tubes[i] ?? next.tubes[0];
  const {x, y, span} = src;
  if (kind === "guides") {
    const guides = (next.guides ??= []);
    guides.push({
      kind: "dimension",
      from: {tube: src.id, at: "left"},
      to: {tube: src.id, at: "right"},
      label: "*h*",
      axis: "y",
      baseline: x,
      dx: -fs * 0.59,
      dash: [5, 3],
    });
    return {next, key: "guides:" + (guides.length - 1)};
  }
  if (kind === "bridges") {
    const list = (next.bridges ??= []),
      id = nextId(list, "K");
    if (!m.flasks || m.flasks.length < 2) throw Error("A bridge needs two distinct flasks");
    list.push({id, from: m.flasks[0].id, to: m.flasks[1].id, width: fs * 0.35, label: {text: "꼭지"}});
    return {next, key: "bridges:" + id};
  }
  if (kind === "tubes" || kind === "membrane") {
    const t = structuredClone(src),
      id = nextId(all, "U");
    t.id = id;
    t.x += span + fs * 2;
    delete t.left.link;
    delete t.right.link;
    if (kind === "membrane") {
      t.membrane = fs * 0.12;
      t.bore = Math.min(t.span * 0.31, (t.drop ?? t.span * 0.5) * 0.75);
      t.left.end = t.right.end = "rim";
      t.left.surface = t.right.surface = "ellipse";
      t.fill = "#d9d9d9";
      t.label = {text: "반투막"};
      t.coupled = false;
    }
    next.tubes.push(t);
    return {next, key: "tubes:" + id};
  }
  const flasks = (next.flasks ??= []),
    id = nextId(all, "F");
  const w = fs * 3.56;
  const sign = flasks.length % 2 ? -1 : 1;
  const left = flasks.filter((f) => Math.sign(f.x - x) === sign).length;
  flasks.push({
    id,
    kind,
    x: x + sign * (span / 2 + fs * 3.1 + left * (w + fs * 2)),
    y,
    width: w,
    gas: {text: id},
    ...(kind !== "round" && {level: 0.31, liquid: {text: "액체"}}),
  });
  return {next, key: "flasks:" + id};
}

export function manometerSheet(m: ManometerMark, base: Path): Sheet {
  const rows = m.tubes.map((t) => ({
    id: t.id,
    x: t.x,
    y: t.y,
    span: t.span,
    bore: t.bore,
    left: t.left.level,
    right: t.right.level,
  }));
  const sheet = scienceSheet(rows, base, [
    {key: "id", name: "관", locked: true},
    {key: "x", name: "X", numeric: true},
    {key: "y", name: "Y", numeric: true},
    {key: "span", name: "간격", numeric: true},
    {key: "bore", name: "굵기", numeric: true},
    {key: "left", name: "왼쪽 액면", numeric: true},
    {key: "right", name: "오른쪽 액면", numeric: true},
  ]);
  return {
    ...sheet,
    write(start, matrix) {
      const values = sheet.write(start, matrix)[0][1] as typeof rows;
      const tubes = values.map(({x, y, span, bore, left, right}, i) => {
        const t = m.tubes[i],
          a = t.left.level,
          b = t.right.level;
        const fail = (msg: string) => Error(t.id + " · " + msg);
        if (bore <= 0) throw fail(tr('관의 굵기는 0보다 커야 합니다.'));
        if (t.coupled) {
          if (a !== left && b !== right && Math.abs(left + right - a - b) > 0.000001)
            throw fail(tr('연동된 액면 높이의 합이 달라집니다.'));
          if (a === left) left = +(a + (b - right)).toFixed(10);
          else right = +(b + (a - left)).toFixed(10);
        }
        const next = {...t, x, y, span, bore, left: {...t.left, level: left}, right: {...t.right, level: right}};
        try {
          tubeDimensions(next);
        } catch {
          throw fail(tr('액면 높이와 관의 굵기, 간격을 확인하세요.'));
        }
        return next;
      });
      return [[[...base, "tubes"], tubes]];
    },
  };
}

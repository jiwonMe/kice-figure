import { t } from "../i18n/index.js";
import type {FigureSpec} from "../types.js";
import type {SignalPlotMark, SignalKnot, SignalTick} from "./signal-types.js";

type Axis = "x" | "y";
const field = {x: "linkX", y: "linkY"} as const;
type Member = {
  key: string;
  scale: string;
  point: SignalKnot | SignalTick;
  coord: Axis | "at";
  slot: "linkX" | "linkY" | "link";
};

// Each scale is its own coordinate system. A temperature on the right axis
// must never be interpreted as a distance on the left axis.
function members(m: SignalPlotMark, axis: Axis, selected?: ReadonlySet<string>) {
  const items: Member[] = [];
  for (const s of m.series) {
    if (s.kind !== "curve") continue;
    const scale = (axis === "x" ? s.xScale : s.yScale) ?? "";
    s.knots.forEach((point, j) => {
      if (!point[field[axis]] && !selected) return;
      const key = "knots:" + s.id + ":" + j;
      if (point[field[axis]] || selected?.has(key)) items.push({key, scale, point, slot: field[axis], coord: axis});
    });
  }
  function ticks(scale: string, key: string, values?: SignalTick[]) {
    values?.forEach((point, j) => {
      if (point.link || selected?.has(key + j)) items.push({key: key + j, scale, point, slot: "link", coord: "at"});
    });
  }
  ticks("", "ticks:" + axis + "Axis:", m[axis === "x" ? "xAxis" : "yAxis"].ticks);
  m.aux?.forEach((a, j) => {
    if (a.axis === axis) ticks(a.id, "ticks:aux:" + j + ":", a.ticks);
  });
  return items;
}

const value = (q: Member) => (q.coord === "at" ? (q.point as SignalTick).at : (q.point as SignalKnot)[q.coord]);
const name = (q: Member) => (q.slot === "link" ? (q.point as SignalTick).link : (q.point as SignalKnot)[q.slot]);
function assign(q: Member, n: number) {
  if (q.coord === "at") (q.point as SignalTick).at = n;
  else (q.point as SignalKnot)[q.coord] = n;
}
function attach(q: Member, id?: string) {
  if (q.slot === "link") {
    const p = q.point as SignalTick;
    if (id) p.link = id;
    else delete p.link;
  } else {
    const p = q.point as SignalKnot;
    if (id) p[q.slot] = id;
    else delete p[q.slot];
  }
}
function groups(items: Member[]) {
  const found = new Map<string, Member[]>();
  for (const q of items) {
    if (!name(q)) continue;
    const id = JSON.stringify([q.scale, name(q)]);
    const group = found.get(id);
    if (group) group.push(q);
    else found.set(id, [q]);
  }
  return found;
}
const axes = ["x", "y"] as const;
const conflict = (axis: Axis) =>
  Error(
    t('연결한 점의 {0}값이 서로 다릅니다. 한 곳만 수정하거나 연결을 풀어 주세요.', (axis === "x" ? t('가로') : t('세로'))),
  );

/** Coordinate edits from the inspector, clipboard, direct manipulation and
 * assistant all use the same resolution rule. Never use paint order as a tiebreaker. */
export function syncPlotLinks(m: SignalPlotMark, before?: SignalPlotMark) {
  let out: SignalPlotMark | undefined;
  for (const axis of axes) {
    const links = groups(members(m, axis));
    let old: ReturnType<typeof groups> | undefined;
    let changed: ReturnType<typeof groups> | undefined;
    for (const [id, group] of links) {
      if (group.length < 2) continue;
      const values = new Set(group.map(value));
      if (values.size === 1) continue;
      if (!before) throw conflict(axis);
      old ??= groups(members(before, axis));
      const previous = old.get(id);
      if (!previous) throw conflict(axis);
      values.delete(value(previous[0]));
      if (values.size !== 1) throw conflict(axis);
      out ??= structuredClone(m);
      changed ??= groups(members(out, axis));
      const [v] = values;
      for (const q of changed.get(id)!) assign(q, v);
    }
  }
  return out ?? m;
}

export function syncChartEdits(before: FigureSpec, draft: FigureSpec): FigureSpec {
  type Marks = NonNullable<FigureSpec["marks"]>;
  function visit(marks: Marks, old: Marks): Marks {
    let changed: Marks | undefined;
    for (const [i, m] of marks.entries()) {
      const prev = old[i];
      if (prev === m) continue;
      if (m.type === "signalPlot" && prev?.type === "signalPlot") {
        const next = syncPlotLinks(m, prev);
        if (next !== m) (changed ??= marks.slice())[i] = next;
      } else if (m.type === "group" && prev?.type === "group" && m.marks) {
        const children = visit(m.marks, prev.marks ?? []);
        if (children !== m.marks) (changed ??= marks.slice())[i] = {...m, marks: children};
      }
    }
    return changed ?? marks;
  }
  if (!draft.marks || !before.marks) return draft;
  const marks = visit(draft.marks, before.marks);
  return marks === draft.marks ? draft : {...draft, marks};
}

export type LinkAction = "x" | "y" | "both" | "detach" | "detachX" | "detachY";
export function plotLinkSelection(m: SignalPlotMark, keys: string[]) {
  if (!keys.length || m.dataView === "monthlyRain" || !keys.every((k) => /^(knots|ticks):/.test(k))) return;
  const selected = new Set(keys);
  function info(axis: Axis) {
    const all = members(m, axis, selected);
    const subset = all.filter((q) => selected.has(q.key));
    const names = new Set(subset.map(name).filter(Boolean));
    const ready =
      subset.length === selected.size && subset.length > 1 && subset.every((q) => q.scale === subset[0].scale);
    const same = ready && names.size === 1 && subset.every((q) => name(q));
    const linked = groups(subset);
    const peers = all.filter((q) => selected.has(q.key) || linked.has(JSON.stringify([q.scale, name(q)])));
    return {ready, same, linked: names.size > 0, count: peers.length};
  }
  const x = info("x"),
    y = info("y");
  if (!x.linked && !y.linked && !x.ready && !y.ready) return;
  function change(action: LinkAction) {
    const out = structuredClone(m);
    for (const axis of axes) {
      if (
        action !== axis &&
        action !== "both" &&
        action !== "detach" &&
        action !== (axis === "x" ? "detachX" : "detachY")
      )
        continue;
      const all = members(out, axis, selected);
      const subset = all.filter((q) => selected.has(q.key));
      if (!subset.length) continue;
      if (action.startsWith("detach")) {
        const affected = groups(subset);
        for (const q of subset) attach(q);
        for (const [key, group] of groups(all)) if (group.length === 1 && affected.has(key)) attach(group[0]);
        continue;
      }
      if (!(axis === "x" ? x : y).ready) throw Error(t('같은 축의 점을 두 개 이상 선택해 주세요.'));
      const anchor = subset.find((q) => q.key === keys[0])!;
      const v = value(anchor);
      const chosen = new Set(subset.map(name).filter(Boolean));
      const taken = new Set(all.map(name));
      let n = 1;
      while (taken.has(axis + n)) n++;
      const id = name(anchor) ?? chosen.values().next().value ?? axis + n;
      for (const q of all)
        if (q.scale === anchor.scale && (selected.has(q.key) || chosen.has(name(q)))) {
          attach(q, id);
          assign(q, v);
        }
    }
    return out;
  }
  return {x, y, change};
}

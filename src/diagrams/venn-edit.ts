import { t as tr } from "../i18n/index.js";
import {encloseSets} from "./venn-universe.js";
import type {SetDiagramMark, DiagramSet, DiagramRegion} from "../types.js";
import {regionAnchor} from "./set-diagram.js";
import {address, type Sheet} from "../workspace/sheet.js";
import type {Path} from "../workspace/figure-path.js";

export function vennPart(m: SetDiagramMark, key: string) {
  if (key === "diagram" || (key === "legend" && m.legend) || (key === "universe" && m.universe))
    return {kind: key, i: 0, j: 0} as const;
  const [kind, a, b] = key.split(":"),
    i = +a,
    j = +b;
  if (kind === "set" && m.sets[i]) return {kind, i, j: 0} as const;
  if (kind === "region" && m.regions[i]) return {kind, i, j: 0} as const;
  if (kind === "note" && m.regions[i]?.notes?.[j]) return {kind, i, j} as const;
}
export function removeVennPart(m: SetDiagramMark, key: string) {
  const q = vennPart(m, key);
  if (!q || q.kind === "diagram") return m;
  const {kind, i, j} = q,
    next = structuredClone(m);
  if (kind === "set") {
    if (m.sets.length === 1) return m;
    next.sets.splice(i, 1);
    next.regions = next.regions.filter((r) => !r.members.includes(m.sets[i].name));
  } else if (kind === "region") next.regions.splice(i, 1);
  else if (kind === "note") next.regions[i].notes!.splice(j, 1);
  else if (kind === "universe") {
    if (m.regions.some((r) => !r.members.length)) return m;
    delete next.universe;
  } else delete next.legend;
  return next;
}
/** Resolve names by index, once, so swapping names during a paste does not merge regions. */
export function replaceSets(m: SetDiagramMark, sets: DiagramSet[]) {
  if (
    sets.length !== m.sets.length ||
    sets.some((s) => !s.name.trim()) ||
    new Set(sets.map((s) => s.name)).size !== sets.length
  )
    throw Error(tr('집합마다 서로 다른 이름을 입력하세요.'));
  const map = new Map(m.sets.map((s, i) => [s.name, sets[i].name]));
  return {...m, sets, regions: m.regions.map((r) => ({...r, members: r.members.map((k) => map.get(k) ?? k)}))};
}
export function addSet(m: SetDiagramMark) {
  const {sets} = m,
    first = sets[0],
    names = new Set(sets.map((s) => s.name));
  let k = 0,
    name = "A";
  while (names.has(name)) name = ++k > 25 ? "집합 " + (k + 1) : String.fromCharCode(65 + k);
  const x = sets.reduce((x, s) => x + s.x, 0) / sets.length;
  const y = sets.reduce((y, s) => y + s.y, 0) / sets.length;
  const turn = (sets.length - 2) * 2.4;
  const extra = {
    name,
    rx: first.rx,
    ry: first.ry,
    x: x + first.rx * (sets.length === 1 ? 1.1 : Math.sin(turn)),
    y: y - first.ry * (sets.length === 1 ? 0 : Math.cos(turn) * 1.12),
  };
  return {next: {...m, sets: [...sets, extra]}, key: "set:" + sets.length};
}
export function addRegion(m: SetDiagramMark, i = 0) {
  const s = m.sets[i];
  const available = (members: string[]) =>
    !m.regions.some((r) => r.members.length === members.length && members.every((k) => r.members.includes(k)));
  const options = [
    [s.name],
    ...m.sets.filter((t) => t !== s).map((t) => [s.name, t.name]),
    m.sets.map((t) => t.name),
    ...m.sets.map((t) => [t.name]),
  ];
  const members = options.find((a) => available(a) && regionAnchor(m.sets, {members: a})) ?? [s.name];
  const r: DiagramRegion = {members, angles: [], notes: [{text: "내용"}]};
  return {next: {...m, regions: [...m.regions, r]}, key: "region:" + m.regions.length};
}
export function vennSheet(m: SetDiagramMark, base: Path): Sheet {
  const fields = ["name", "x", "y", "rx", "ry", "titleAngle"] as const;
  return {
    headers: ["이름", "중심 X", "중심 Y", "가로 반지름", "세로 반지름", "이름 각도"],
    rows: m.sets.map((s) => fields.map((k) => ({value: s[k] ?? 0}))),
    write({row, col}, matrix) {
      const sets = structuredClone(m.sets);
      matrix.forEach((line, j) =>
        line.forEach((raw, k) => {
          const x = col + k,
            y = row + j,
            where = address(y, x),
            field = fields[x],
            s = sets[y];
          if (!s || !field) throw Error(tr('{0} 범위를 확인하세요.', where));
          if (field === "name") s.name = raw.trim();
          else {
            if (!raw.trim() || !Number.isFinite(+raw) || ((field === "rx" || field === "ry") && +raw <= 0))
              throw Error(tr('{0} 수치를 확인하세요.', where));
            s[field] = +raw;
          }
        }),
      );
      return [[base, replaceSets(m, sets)]];
    },
    append: () => [[base, addSet(m).next]],
    removeRow: m.sets.length > 1 ? (i) => [[base, removeVennPart(m, "set:" + i)]] : undefined,
  };
}

export type VennInk = "right" | "left" | "cross" | "label" | "erase";

export function paintRegion(m: SetDiagramMark, members: string[], ink: VennInk) {
  if (!members.length && !m.universe) return;
  const present = m.regions.findIndex(
    (r) => r.members.length === members.length && r.members.every((n) => members.includes(n)),
  );
  if (present < 0 && ink === "erase") return;
  const regions = m.regions.slice();
  const i = present < 0 ? regions.length : present;
  const region: DiagramRegion = present < 0 ? {members, angles: []} : {...regions[i]};
  if (ink === "label") {
    if (!region.label) {
      const used = new Set([...m.sets.map((s) => s.name), ...regions.map((r) => r.label)]);
      const latin = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
      const korean = "㉠㉡㉢㉣㉤㉥㉦㉧㉨㉩㉪㉫㉬㉭";
      const order = m.sets.some((s) => /^[A-Z]$/.test(s.name)) ? korean + latin : latin + korean;
      let n = 1;
      while (used.has(String(n))) n++;
      region.label = Array.from(order).find((v) => !used.has(v)) ?? String(n);
    }
  } else {
    region.angles = ink === "cross" ? [45, -45] : ink === "left" ? [-45] : ink === "right" ? [45] : [];
    if (ink === "erase" && !region.label && !region.description && !region.notes?.length) {
      regions.splice(i, 1);
      return {key: "diagram", next: {...m, regions}};
    }
  }
  regions[i] = region;
  return {key: "region:" + i, next: {...m, regions}};
}

/** Reposition circles without dropping the names and membership data. */
export function arrangeSets(m: SetDiagramMark) {
  const {sets} = m,
    n = sets.length;
  if (n < 2) return m;
  const center = (axis: "x" | "y") => sets.reduce((sum, s) => sum + s[axis], 0) / n;
  const x = center("x"),
    y = center("y");
  const r = sets.reduce((sum, s) => sum + (s.rx + s.ry) / 2, 0) / n;
  const d = r * (n === 2 ? 0.61 : n === 3 ? 0.72 : 0.64);
  const turn = n === 2 ? -Math.PI / 2 : n === 4 ? -Math.PI / 4 : 0;
  const circles = sets.map((s, i) => {
    const a = (2 * Math.PI * i) / n + turn;
    return {
      ...s,
      x: x + Math.sin(a) * d,
      y: y - Math.cos(a) * d,
      rx: r,
      ry: r,
      titleAngle: Math.round((a * 180) / Math.PI),
    };
  });
  const next = {...m, sets: circles};
  if (m.universe) next.universe = {...encloseSets(next), cornerRadius: m.universe.cornerRadius};
  return next;
}

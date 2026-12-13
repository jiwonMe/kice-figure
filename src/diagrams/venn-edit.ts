import type {SetDiagramMark, DiagramSet, DiagramRegion} from "../types.js";
import {regionAnchor} from "./set-diagram.js";
import {address, type Sheet} from "../workspace/sheet.js";
import type {Path} from "../workspace/figure-path.js";

export function vennPart(m: SetDiagramMark, key: string) {
  if (key === "diagram" || (key === "legend" && m.legend)) return {kind: key, i: 0, j: 0} as const;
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
  else delete next.legend;
  return next;
}
/** Resolve names by index, once, so swapping names during a paste does not merge regions. */
export function replaceSets(m: SetDiagramMark, sets: DiagramSet[]) {
  if (
    sets.length !== m.sets.length ||
    sets.some((s) => !s.name.trim()) ||
    new Set(sets.map((s) => s.name)).size !== sets.length
  )
    throw Error("집합마다 서로 다른 이름을 입력하세요.");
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
          if (!s || !field) throw Error(where + " 범위를 확인하세요.");
          if (field === "name") s.name = raw.trim();
          else {
            if (!raw.trim() || !Number.isFinite(+raw) || ((field === "rx" || field === "ry") && +raw <= 0))
              throw Error(where + " 수치를 확인하세요.");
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

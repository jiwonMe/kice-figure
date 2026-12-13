import {cladeLayout} from "./living-geometry.js";
import type {Clade, CladogramMark, LocusTrackMark, SarcomereMark} from "./living-types.js";
import {address, columnName, type Sheet} from "../workspace/sheet.js";
import type {Path} from "../workspace/figure-path.js";

export type LivingMark = CladogramMark | SarcomereMark | LocusTrackMark;
export function livingPart(m: LivingMark, key: string) {
  if (key === "diagram") return {kind: key, i: 0} as const;
  if (m.type === "sarcomere" && ["thin", "thick", "length", "labels"].includes(key)) return {kind: key, i: 0};
  if (m.type === "cladogram") {
    const site = cladeLayout(m).sites.find((s) => "node:" + s.key === key);
    if (site) return {kind: "node", i: site.from, site};
  }
  if (m.type === "locusTrack") {
    const found = /^(rows|sites):(\d+)$/.exec(key);
    if (found) {
      const i = +found[2],
        kind = found[1] as "rows" | "sites";
      if (m[kind][i]) return {kind, i};
    }
    if (key === "promoter") return {kind: key, i: 0} as const;
  }
}

function changeNode(value: Clade, path: string, replace: (q: Clade) => Clade): Clade {
  if (!path) return replace(value);
  if (typeof value === "string") throw RangeError("Invalid branch");
  const pair: [Clade, Clade] = [...value],
    k = path[0] === "0" ? 0 : 1;
  pair[k] = changeNode(pair[k], path.slice(1), replace);
  return pair;
}
function withTree(m: CladogramMark, path: string, replace: (q: Clade) => Clade): CladogramMark {
  const tree = changeNode(m.tree, path, replace);
  return typeof tree === "string" ? m : {...m, tree};
}
export function splitClade(m: CladogramMark, path: string) {
  const names = new Set(cladeLayout(m).tips.map((q) => q.value));
  let i = 0;
  while (names.has(columnName(i))) i++;
  return withTree(m, path, (q) => [q, columnName(i)]);
}
export function flipClade(m: CladogramMark, path: string) {
  return withTree(m, path, (q) => (typeof q === "string" ? q : [q[1], q[0]]));
}
export function moveCladeLabel(m: CladogramMark, from: number, to: number) {
  const {tips} = cladeLayout(m);
  if (from === to || !tips[from] || !tips[to]) return m;
  const names = tips.map((q) => q.value);
  names.splice(to, 0, ...names.splice(from, 1));
  let i = 0;
  const apply = (q: Clade): Clade => (typeof q === "string" ? names[i++] : [apply(q[0]), apply(q[1])]);
  return withTree(m, "", apply);
}
export function renameLocus(m: LocusTrackMark, i: number, v: string) {
  const old = m.sites[i],
    name = v.trim();
  if (!old || !name || m.sites.includes(name)) return m;
  const swap = (s: string) => (s === old ? name : s);
  return {...m, sites: m.sites.map(swap), rows: m.rows.map((q) => ({...q, sites: q.sites.map(swap)}))};
}
export function toggleLocus(m: LocusTrackMark, i: number, j: number) {
  const row = m.rows[i],
    name = m.sites[j];
  if (!row || !name) return m;
  const sites = m.sites.filter((s) => (s === name ? !row.sites.includes(s) : row.sites.includes(s)));
  const rows = m.rows.slice();
  rows[i] = {...row, sites};
  return {...m, rows};
}

export type LocusEdge = "start" | "width" | "pitch" | "promoter" | "end";
export function locusBounds(m: LocusTrackMark, key: LocusEdge) {
  const n = m.sites.length - 1,
    {start, width, pitch} = m.siteLayout,
    {start: left, end: right} = m.promoter;
  const min = Math.min(0.004, width, right - left, 1 - right);
  switch (key) {
    case "start":
      return {v: start, lo: 0, hi: left - width - pitch * n};
    case "pitch":
      return {v: pitch, lo: n ? width : 0, hi: n ? (left - start - width) / n : 1};
    case "width":
      return {v: width, lo: min, hi: Math.min(n ? pitch : 1, left - start - pitch * n)};
    case "promoter":
      return {v: left, lo: start + pitch * n + width, hi: right - min};
    case "end":
      return {v: right, lo: left + min, hi: 1 - min};
  }
}
export function editLocusEdge(m: LocusTrackMark, key: LocusEdge, v: number) {
  const {lo, hi} = locusBounds(m, key);
  const value = Math.max(lo, Math.min(hi, +v.toFixed(6)));
  if (key === "promoter" || key === "end")
    return {...m, promoter: {...m.promoter, [key === "promoter" ? "start" : "end"]: value}};
  return {...m, siteLayout: {...m.siteLayout, [key]: value}};
}

export function addLocus(m: LocusTrackMark, kind: "sites" | "rows", copy?: number) {
  let i = 0;
  if (kind === "rows") {
    while (m.rows.some((q) => q.gene === columnName(i).toLowerCase())) i++;
    const sites = copy === undefined ? [] : m.rows[copy].sites.slice();
    return {...m, rows: [...m.rows, {gene: columnName(i).toLowerCase(), sites}]};
  }
  while (m.sites.includes(columnName(i))) i++;
  const name = columnName(i),
    {start, pitch, width} = m.siteLayout;
  const p = Math.max(width, pitch || width * 1.42);
  // Keep the promoter and the leading margin fixed. Compress the array as a
  // whole only once the new column would overlap the promoter.
  const f = Math.min(1, (m.promoter.start - start) / (m.sites.length * p + width));
  return {
    ...m,
    sites: [...m.sites, name],
    siteLayout: {start, pitch: p * f, width: width * f},
    rows: m.rows.map((q) => ({...q, sites: [...q.sites, name]})),
  };
}

export function removeLivingPart<T extends LivingMark>(m: T, key: string): T {
  const part = livingPart(m, key);
  if (!part) return m;
  if (m.type === "locusTrack") {
    const {kind, i} = part;
    if (kind === "rows" && m.rows.length > 1) return {...m, rows: m.rows.filter((_, j) => i !== j)};
    if (kind === "sites" && m.sites.length > 1) {
      const name = m.sites[i];
      return {
        ...m,
        sites: m.sites.filter((s) => s !== name),
        rows: m.rows.map((q) => ({...q, sites: q.sites.filter((s) => s !== name)})),
      };
    }
  }
  if (m.type === "cladogram" && part.site?.key) {
    const path = part.site.key;
    return withTree(m, path.slice(0, -1), (q) => (typeof q === "string" ? q : q[path.endsWith("0") ? 1 : 0])) as T;
  }
  return m;
}

export function locusSheet(m: LocusTrackMark, path: Path): Sheet {
  return {
    headers: ["유전자", ...m.sites],
    rows: m.rows.map((q) => [{value: q.gene}, ...m.sites.map((s) => ({value: +q.sites.includes(s)}))]),
    write({row, col}, matrix) {
      const rows = structuredClone(m.rows);
      matrix.forEach((line, j) =>
        line.forEach((v, k) => {
          const x = col + k,
            y = row + j,
            q = rows[y];
          if (!q || x > m.sites.length) throw Error(address(y, x) + " 범위를 벗어났습니다.");
          if (!x) {
            if (!v.trim()) throw Error(address(y, x) + " 유전자 이름을 입력하세요.");
            q.gene = v.trim();
          } else {
            if (!["", "0", "1"].includes(v.trim())) throw Error(address(y, x) + " 1 또는 0을 입력하세요.");
            q.sites = m.sites.filter((s, i) => (x === i + 1 ? v.trim() === "1" : q.sites.includes(s)));
          }
        }),
      );
      return [[[...path, "rows"], rows]];
    },
  };
}

export function cladeSheet(m: CladogramMark, path: Path): Sheet {
  const {tips} = cladeLayout(m);
  return {
    headers: ["말단 이름"],
    rows: tips.map((q) => [{value: q.value as string}]),
    write({row, col}, matrix) {
      let next = m;
      matrix.forEach((line, j) =>
        line.forEach((name, i) => {
          const q = tips[row + j];
          if (!q || i + col) throw Error(address(row + j, i + col) + " 범위를 벗어났습니다.");
          if (!name.trim()) throw Error(address(row + j, 0) + " 말단 이름을 입력하세요.");
          next = withTree(next, q.key, () => name.trim());
        }),
      );
      return [[[...path, "tree"], next.tree]];
    },
  };
}
export function makeLocus(x: number, y: number, k = 1): LocusTrackMark {
  return {
    type: "locusTrack",
    x: x - 212 * k,
    y: y - 58 * k,
    width: 424 * k,
    rowHeight: 32 * k,
    rowGap: 10 * k,
    strokeWidth: 1.25 * k,
    fontSize: 20 * k,
    sites: ["A", "B", "C", "D"],
    siteLayout: {start: 0.042, pitch: 0.123, width: 0.082},
    promoter: {start: 0.54, end: 0.754},
    rows: [
      {sites: ["A", "B", "D"], gene: "a"},
      {sites: ["B", "C"], gene: "b"},
      {sites: ["A", "C", "D"], gene: "c"},
    ],
  };
}
export function makeSarcomere(x: number, y: number, k = 1): SarcomereMark {
  return {
    type: "sarcomere",
    x: x - 145 * k,
    y: y - 49 * k,
    width: 290 * k,
    height: 98 * k,
    rows: 5,
    thin: 0.413,
    thick: 0.66,
    fontSize: 23 * k,
    thinWidth: 1.5 * k,
    thickWidth: 4.5 * k,
    midlineWidth: 1.5 * k,
    zWidth: 4.5 * k,
  };
}
export function makeClade(x: number, y: number, k = 1): CladogramMark {
  return {
    type: "cladogram",
    x: x - 130 * k,
    y: y - 58 * k,
    width: 260 * k,
    height: 102 * k,
    stem: 42 * k,
    tree: [
      ["A", "B"],
      ["C", ["D", "E"]],
    ],
    fontSize: 24 * k,
    strokeWidth: 1.45 * k,
  };
}

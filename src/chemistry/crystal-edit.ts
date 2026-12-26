import { t as tr } from "../i18n/index.js";
import type {CellPoint, CrystalSite, CrystalCellMark, CrystalSection} from "./crystal-types.js";
import type {Path} from "../workspace/figure-path.js";
import type {DiagramPoint as Point} from "../graphics/diagram-types.js";
import {cellAxes, cellDelta, cellPoints, siteVector} from "./crystal-geometry.js";
import {address, type Sheet} from "../workspace/sheet.js";

export const cellKinds = ["simple", "body", "face", "ionic", "linear", "pair", "empty"] as const;
export type CellKind = (typeof cellKinds)[number];

export function crystalSites(kind: CellKind, r: number): CrystalSite[] {
  const atom: CrystalSite = {at: "corners", radius: r, tone: "silver"};
  switch (kind) {
    case "simple":
      return [atom];
    case "body":
      return [{...atom, at: "bcc"}];
    case "face":
      return [{...atom, at: "fcc"}];
    case "ionic":
      return [
        {...atom, at: "fcc", tone: "light"},
        {at: "octahedral", radius: r * 0.63, tone: "dark"},
      ];
    case "linear":
    case "pair": {
      const radius = r * (kind === "linear" ? 0.79 : 0.63),
        x = radius * (kind === "linear" ? 0.88 : 0.32),
        y = radius * (kind === "linear" ? 1.05 : 0.57);
      return [
        {
          at: "fcc",
          radius,
          tone: kind === "linear" ? "dark" : "silver",
          molecule: kind,
          vector: {x, y},
          vectors: [...Array(8).fill(null), {x: y, y: x}, {x: y, y: x}, {x, y: -x}, {x, y: -x}, {x, y: -y}, {x, y: -y}],
        },
      ];
    }
    case "empty":
      return [];
  }
}
export function makeCrystal(x: number, y: number, k = 1, kind: CellKind = "face"): CrystalCellMark {
  return {
    type: "crystalCell",
    x: x - 86 * k,
    y: y - 50 * k,
    a: {x: 140 * k, y: 0},
    b: {x: 0, y: 144 * k},
    c: {x: 52 * k, y: -43 * k},
    strokeWidth: 1.2 * k,
    fontSize: 24 * k,
    sites: crystalSites(kind, 10 * k),
    grid: kind === "ionic",
    dimensions: [{from: [0, 0, 0], to: [0, 1, 0], offset: 26 * k, gap: 16 * k, label: {text: "*a*"}}],
  };
}
export function crystalPart(
  m: CrystalCellMark,
  key: string,
): {kind: "axis" | "diagram" | "sites" | "sections" | "dimensions" | "labels"; i: number; j: number} | undefined {
  if (key === "diagram") return {kind: key, i: 0, j: 0} as const;
  const [kind, a, b] = key.split(":");
  const i = Number(a),
    j = Number(b ?? 0);
  if (kind === "axis" && cellAxes[i]) return {kind, i, j};
  if (kind === "sites" && m.sites?.[i] && cellPoints(m.sites[i])[j]) return {kind, i, j};
  if ((kind === "sections" || kind === "dimensions" || kind === "labels") && m[kind]?.[i]) return {kind, i, j};
}
export function removeCrystalPart(m: CrystalCellMark, key: string) {
  const q = crystalPart(m, key);
  if (!q || q.kind === "axis" || q.kind === "diagram") return m;
  const {kind, i, j} = q;
  const next = structuredClone(m);
  if (kind === "sites") {
    const s = next.sites![i];
    const at = cellPoints(s);
    if (at.length > 1) {
      at.splice(j, 1);
      s.at = at;
      s.vectors?.splice(j, 1);
      return next;
    }
  }
  next[kind]!.splice(i, 1);
  return next;
}
export function setCrystalPoint(s: CrystalSite, j: number, point: CellPoint) {
  const at = cellPoints(s);
  at[j] = point;
  return {...s, at};
}
export function setCrystalVector(s: CrystalSite, j: number, v: Point) {
  const vectors = s.vectors?.slice() ?? [];
  while (vectors.length <= j) vectors.push(null);
  vectors[j] = v;
  return {...s, vectors};
}
const tidy = (n: number) => Math.round(n * 10000) / 10000;
export function moveCrystalPoint(m: CrystalCellMark, at: CellPoint, x: number, y: number, snap = false): CellPoint {
  const [du, dv] = cellDelta(m, x, y);
  const round = (n: number) => (snap ? Math.round(n * 2) / 2 : tidy(n));
  return [round(at[0] + du), round(at[1] + dv), at[2]];
}
export function moveCrystalSection(m: CrystalCellMark, q: CrystalSection, x: number, y: number, snap = false) {
  const p = q.points[0],
    moved = moveCrystalPoint(m, p, x, y, snap);
  const du = moved[0] - p[0],
    dv = moved[1] - p[1];
  return q.points.map(([u, v, w]): CellPoint => [tidy(u + du), tidy(v + dv), w]);
}
/** Drag an axis with Shift to preserve the original projection angle. */
export function dragCellAxis(p: Point, dx: number, dy: number, lock = false) {
  const n = p.x * p.x + p.y * p.y;
  const f = n && lock ? Math.max(0.01, 1 + (p.x * dx + p.y * dy) / n) : undefined;
  return f !== undefined ? {x: tidy(p.x * f), y: tidy(p.y * f)} : {x: tidy(p.x + dx), y: tidy(p.y + dy)};
}

export function cellSheet(m: CrystalCellMark, path: Path, i: number): Sheet {
  const s = m.sites![i];
  const pts = cellPoints(s);
  return {
    headers: ["a", "b", "c", ...(s.molecule ? ["방향 X", "방향 Y"] : [])],
    rows: pts.map((t, k) => {
      const v = siteVector(s, k);
      return [...t, ...(s.molecule ? [v.x, v.y] : [])].map((value) => ({value}));
    }),
    write({row, col}, matrix) {
      let v = s;
      matrix.forEach((line, k) =>
        line.forEach((raw, h) => {
          const j = row + k,
            x = col + h;
          if (!pts[j] || x >= (s.molecule ? 5 : 3) || !raw.trim() || !Number.isFinite(+raw))
            throw Error(tr('{0} 위치와 방향은 숫자로 입력하세요.', address(j, x)));
          if (x < 3) {
            const p = cellPoints(v)[j];
            p[x] = +raw;
            v = setCrystalPoint(v, j, p);
          } else v = setCrystalVector(v, j, {...siteVector(v, j), [x === 3 ? "x" : "y"]: +raw});
        }),
      );
      return [[[...path, "sites", i], v]];
    },
    append: () => [
      [
        [...path, "sites", i, "at"],
        [...pts, [0.5, 0.5, 0.5]],
      ],
    ],
    removeRow: pts.length > 1 ? (j) => [[path, removeCrystalPart(m, "sites:" + i + ":" + j)]] : undefined,
  };
}

import { t } from "../i18n/index.js";
import type {SedimentSurfaceMark as Surface, SurfaceKind} from "./sediment-surface-types.js";
import {surfaceLayout, dishSites, sideView} from "./sediment-surface-geometry.js";
import {fix, limit, point} from "./sediment-block-geometry.js";
import type {DiagramPoint as Point} from "../graphics/diagram-types.js";
import type {Path} from "../workspace/figure-path.js";
import {address, type Sheet} from "../workspace/sheet.js";

export type View = SurfaceKind | "top" | "pair";
export const profilePresets: Record<View, string> = {
  top: "위에서",
  dish: "옆에서",
  pair: "위·옆 비교",
  cracks: "건열 지표",
  ripples: "연흔 지표",
};
export function currentView(m: Surface): View {
  if (m.kind !== "dish") return m.kind;
  return m.profile ? "pair" : surfaceLayout(m).depth > 1 ? "dish" : "top";
}
export function makeSedimentSurface(cx: number, cy: number, k = 1, view: View = "dish"): Surface {
  const m: Surface = {
    type: "sedimentSurface",
    x: cx - 106 * k,
    y: cy - 106 * k,
    width: 212 * k,
    height: 212 * k,
    kind: "dish",
    fontSize: 18 * k,
    strokeWidth: 1.3 * k,
    seed: 49,
  };
  return setSurfaceView(m, view);
}
export function setSurfaceView(m: Surface, view: View): Surface {
  const g = surfaceLayout(m),
    side = sideView(m, g);
  const cx = m.x + (side ? side.x + g.w : g.w) * 0.5;
  const cy = m.y + g.h * 0.5;
  const material = view === "cracks" || view === "ripples" ? view : "dish";
  const q: Surface = {...m, kind: material};
  delete q.profile;
  if (q.kind !== m.kind) {
    delete q.spacing;
    delete q.size;
    delete q.angle;
    delete q.phase;
  }
  if (view === "pair") q.profile = m.profile ?? {gap: g.fs * 1.6};
  q.height = view === "dish" ? fix(g.w * 0.47) : material === "dish" ? g.w : fix(g.w * 0.71);
  q.opening = view === "dish" ? 0.27 : 1;
  if (material !== "dish") delete q.opening;
  const pair = sideView(q);
  q.x = cx - (pair ? pair.x + g.w : g.w) * 0.5;
  q.y = cy - q.height * 0.5;
  return q;
}
export function moveSite(m: Surface, i: number, dx: number, dy: number, axis = false) {
  const g = surfaceLayout(m),
    sites = (m.sites ?? dishSites(g)).slice();
  const p = g.project(sites[i]);
  const next = g.from(
    point(p.x + (axis && Math.abs(dx) < Math.abs(dy) ? 0 : dx), p.y + (axis && Math.abs(dx) >= Math.abs(dy) ? 0 : dy)),
  );
  sites[i] = point(limit(fix(next.x), 0, 1), limit(fix(next.y), 0, 1));
  return sites;
}
export function sedimentSurfacePart(m: Surface, key: string) {
  if (key === "surface" || key === "light" || key === "rim" || (key === "caption" && m.caption))
    return {kind: key, i: 0} as const;
  if (key.startsWith("site:") && m.kind === "dish") {
    const i = Number(key.slice(5));
    if ((m.sites ?? dishSites(surfaceLayout(m)))[i]) return {kind: "site", i} as const;
  }
}
export function removeSedimentSurfacePart(m: Surface, key: string) {
  const part = sedimentSurfacePart(m, key),
    q = {...m};
  if (part?.kind === "caption") delete q.caption;
  if (part?.kind === "site") {
    const sites = m.sites ?? dishSites(surfaceLayout(m));
    if (sites.length > 2) q.sites = sites.filter((_, i) => i !== part.i);
  }
  return q;
}
export function addSite(sites: Point[]) {
  if (sites.length >= 144) throw RangeError(t('한 용기에 144개의 조각까지 배치할 수 있습니다.'));
  // Split the largest open area rather than adding coincident handles.
  let at = point(0.5, 0.5),
    best = -1;
  for (let x = 1; x < 14; x++)
    for (let y = 1; y < 14; y++) {
      const u = x / 14,
        v = y / 14;
      if (Math.hypot(u - 0.5, v - 0.5) > 0.43) continue;
      const d = Math.min(...sites.map((p) => (p.x - u) ** 2 + (p.y - v) ** 2));
      if (d > best) {
        best = d;
        at = point(fix(u), fix(v));
      }
    }
  return [...sites, at];
}
export function siteSheet(m: Surface, base: Path): Sheet {
  const sites = m.sites ?? dishSites(surfaceLayout(m));
  const changes = (q: Point[]) => [[[...base, "sites"], q]] as ReturnType<Sheet["write"]>;
  return {
    headers: [t("가로 (%)"), t("세로 (%)")],
    rows: sites.map((p) => [{value: fix(p.x * 100)}, {value: fix(p.y * 100)}]),
    append: () => changes(addSite(sites)),
    removeRow: (i) => changes(sites.length > 2 ? sites.filter((_, k) => k !== i) : sites),
    write: ({row, col}, rows) => {
      let points = structuredClone(sites);
      if (row + rows.length > 144 || rows.some((r) => r.length + col > 2))
        throw Error(t('조각 위치는 두 열, 144행 이내로 입력하세요.'));
      while (points.length < row + rows.length) points = addSite(points);
      rows.forEach((r, i) =>
        r.forEach((s, j) => {
          const text = s.trim().replace(/[%％]$/, "");
          const value = Number(text);
          if (!text || !Number.isFinite(value) || value < 0 || value > 100)
            throw Error(t('{0}에 0~100 범위의 값을 입력하세요.', address(row + i, col + j)));
          points[row + i][j + col ? "y" : "x"] = value / 100;
        }),
      );
      return changes(points);
    },
  };
}

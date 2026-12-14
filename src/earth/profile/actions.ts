import type {DiagramPoint as Point} from "../../graphics/diagram-types.js";
import {
  type ProfileEdit,
  profilePart,
  siteKey,
  levelKey,
  slopeKey,
  shapeSlope,
  toggleWind,
  toggleMeasure,
} from "./parts.js";
import {type TerrainProfileMark as Profile, maxSites, maxLevels} from "./types.js";
import {addLevel, moveSites} from "./edit.js";
import {splitSlope, plantSite} from "./topology.js";
import {profileGeometry, elevationAt, levelY, clamp} from "./geometry.js";
import {addWind, automaticWind} from "./wind-edit.js";

export function selectedSites(m: Profile, keys: string[]) {
  const parts = keys.map((k) => profilePart(m, k));
  return parts.every((q) => q && q.i >= 0 && (q.kind === "site" || q.kind === "measure" || q.kind === "text"))
    ? parts.map((p) => p!.i)
    : [];
}
export function insertSite(m: Profile, p: Point, show = true): ProfileEdit | undefined {
  const next = plantSite(m, p, show);
  if (next === m) return;
  return {next, key: siteKey(next.points.findIndex((s) => !m.points.some((q) => q.id === s.id)))};
}
export function cutAt(m: Profile, i: number, at?: Point): ProfileEdit | undefined {
  const s = profileGeometry(m).slopes[i];
  if (!s) return;
  const t = at ? s.ruler.nearest(at).t : 0.5;
  const next = splitSlope(m, i, t);
  if (next !== m) return {next, key: siteKey(i + 1)};
}
export function matchHeights(m: Profile, indices: number[]): Profile {
  const target = m.points[indices.at(-1)!];
  if (!target) return m;
  return {...m, points: m.points.map((p, j) => (indices.includes(j) ? {...p, elevation: target.elevation} : p))};
}
export function spaceSites(m: Profile, indices: number[]): Profile {
  const ids = [...new Set(indices)].sort((a, b) => a - b);
  if (ids.length < 3) return m;
  const first = m.points[ids[0]].at,
    last = m.points[ids[ids.length - 1]].at;
  const points = m.points.slice();
  for (const [i, j] of ids.entries())
    if (i && i + 1 < ids.length) points[j] = {...points[j], at: first + ((last - first) * i) / (ids.length - 1)};
  if (points.some((p, i) => i > 0 && p.at <= points[i - 1].at)) return m;
  return {...m, points};
}
export function profileActions(m: Profile, keys: string[], p?: Point) {
  const rows: {
    icon:
      | "site"
      | "equal"
      | "space"
      | "level"
      | "height"
      | "drop"
      | "wind"
      | "flip"
      | "curve"
      | "line"
      | "auto"
      | "move"
      | "tag"
      | "detach";
    title: string;
    run: () => ProfileEdit;
  }[] = [];
  const part = keys.length === 1 ? profilePart(m, keys[0]) : undefined;
  const indices = selectedSites(m, keys),
    first = indices[0];
  const sites = (next: Profile) => ({next, keys: indices.map(siteKey)});
  const selected = (next: Profile) => ({next, keys});
  if (indices.length) {
    if (indices.length > 1) {
      rows.push({icon: "equal", title: "마지막 지점에 고도 맞추기", run: () => sites(matchHeights(m, indices))});
      if (spaceSites(m, indices) !== m)
        rows.push({icon: "space", title: "가로 간격 같게", run: () => sites(spaceSites(m, indices))});
    }
    if (p && indices.length === 1 && part?.kind === "site") {
      const q = m.points[first];
      rows.push({
        icon: "move",
        title: "여기로 지점 이동",
        run: () => sites(moveSites(m, [q.id], p.x - q.at * m.width, p.y - levelY(m, q.elevation))),
      });
    }
    const names = indices.every((i) => m.points[i].label);
    rows.push({
      icon: "tag",
      title: names ? "지점 이름 지우기" : "지점 이름 붙이기",
      run: () =>
        sites({
          ...m,
          points: m.points.map((q, j) => {
            if (!indices.includes(j)) return q;
            if (!names) return {...q, label: q.label ?? {text: q.id}};
            const {label, ...rest} = q;
            return rest;
          }),
        }),
    });
    if ((m.levels?.length ?? 0) < maxLevels && indices.some((i) => !m.levels?.some((l) => l.site === m.points[i].id)))
      rows.push({
        icon: "level",
        title: "지점에 고도선 연결",
        run: () => sites(indices.reduce((a, i) => addLevel(a, m.points[i].id), m)),
      });
    const above = indices.filter((i) => m.points[i].elevation > (m.datum ?? 0));
    if (above.length) {
      for (const kind of ["drop", "dimension"] as const) {
        const label = kind === "drop" ? "수선" : "높이 치수선";
        rows.push({
          icon: kind === "drop" ? "drop" : "height",
          title: label + (above.every((i) => m.points[i].measure?.kind === kind) ? " 지우기" : " 긋기"),
          run: () => sites(toggleMeasure(m, above, kind)),
        });
      }
    }
  } else if (part?.kind === "slope") {
    const i = part.i;
    if (m.points.length < maxSites)
      rows.push({icon: "site", title: "경사면에 점 추가", run: () => cutAt(m, i, p) ?? cutAt(m, i) ?? selected(m)});
    rows.push({icon: "line", title: "직선으로 잇기", run: () => ({next: shapeSlope(m, i, true), key: slopeKey(i)})});
    rows.push({
      icon: "curve",
      title: "부드러운 곡선으로 잇기",
      run: () => ({next: shapeSlope(m, i, false), key: slopeKey(i)}),
    });
    if (addWind(m, i) !== m)
      rows.push({icon: "wind", title: "이 구간에 바람 추가", run: () => selected(addWind(m, i))});
  } else if (part?.kind === "level") {
    const level = m.levels![part.i];
    if (level.site) {
      const {site, ...rest} = level;
      rows.push({
        icon: "detach",
        title: "지점과 분리하고 고도 고정",
        run: () =>
          selected({
            ...m,
            levels: m.levels!.map((l) =>
              l !== level ? l : {...rest, elevation: m.points.find((q) => q.id === site)!.elevation},
            ),
          }),
      });
    }
  } else if (p && !keys.length) {
    const site = insertSite(m, p);
    if (site) rows.push({icon: "site", title: "여기에 단면 지점 추가", run: () => site});
    if ((m.levels?.length ?? 0) < maxLevels)
      rows.push({
        icon: "level",
        title: "이 높이에 고도선 추가",
        run: () => ({
          next: addLevel(m, clamp(elevationAt(m, p.y), m.datum ?? 0, m.ceiling)),
          key: levelKey(m.levels?.length ?? 0),
        }),
      });
  }
  if (!indices.length) {
    rows.push({icon: "flip", title: m.wind ? "풍향 반전" : "바람 표시", run: () => selected(toggleWind(m))});
    if (m.wind && m.points.some((s) => s.arrows))
      rows.push({icon: "auto", title: "바람 자동 배치로 복원", run: () => ({next: automaticWind(m)})});
  }
  return rows;
}

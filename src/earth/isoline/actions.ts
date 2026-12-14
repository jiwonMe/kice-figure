import {
  addStudyArea,
  combineStudyLabels,
  duplicateStudyAreas,
  externalLabel,
  isoArea,
  splitStudyLabels,
} from "./areas.js";
import {mapDistance} from "./survey.js";
import {fieldLayout, fieldLine} from "./layout.js";
import {
  isoLine,
  isoSite,
  isolinePart,
  changeKnot,
  replaceSite,
  addContourSite,
  insertContourPoint,
  duplicateContours,
  addContourValue,
  siteLocation,
  type FieldEdit,
} from "./edit.js";
import type {IsolineMapMark as Field} from "./types.js";
import type {DiagramPoint as Point} from "../../graphics/diagram-types.js";

export const hatchDefaults = (m: Field) => ({length: (m.fontSize ?? 20) * 0.38, spacing: (m.fontSize ?? 20) * 0.6});
export const dashDefaults = (m: Field) => [(m.fontSize ?? 20) * 0.38, (m.fontSize ?? 20) * 0.2];

export function setNorth(m: Field, on: boolean): FieldEdit {
  const next = {...m};
  if (!on) {
    delete next.north;
    return {next, key: ""};
  }
  const h = Math.min((m.fontSize ?? 20) * 2, m.height * 0.27, m.width * 0.28);
  next.north = {x: m.width - h * 0.48, y: h * 0.81, height: h, boxed: true};
  return {next, key: "isoNorth"};
}
export function setScale(m: Field, on: boolean): FieldEdit {
  const next = {...m};
  if (!on) {
    delete next.scaleBar;
    return {next, key: ""};
  }
  const fs = Math.min((m.fontSize ?? 20) * 0.83, m.width * 0.1);
  next.scaleBar = {
    x: m.width * 0.6,
    y: m.height - fs * 0.55,
    width: m.width * 0.24,
    fontSize: fs,
    text: "1 km",
    boxed: true,
    strokeWidth: fs * 0.12,
  };
  if (m.grid?.geo) Object.assign(next.scaleBar, mapDistance(m, next.scaleBar.width, true));
  return {next, key: "isoScale"};
}
export function bindContourSite(m: Field, i: number, id?: string): Field {
  const g = fieldLayout(m),
    site = g.sites[i];
  const q = id ? g.lines.find((l) => l.q.id === id) : undefined;
  const position = q ? {line: q.q.id, at: q.ruler.nearest(site).at} : siteLocation(g, site, id === "*" ? Infinity : 0);
  return replaceSite(m, i, {...site.s, position});
}

export function contourActions(m: Field, keys: string[], at?: Point) {
  const cmds: {
    text: string;
    icon: "copy" | "site" | "node" | "label" | "dash" | "release" | "bind" | "close" | "smooth" | "hatch" | "area";
    run: () => FieldEdit;
  }[] = [];
  const add = (icon: (typeof cmds)[number]["icon"], text: string, run: () => FieldEdit) => cmds.push({icon, text, run});
  const selected = keys.map((k) => isolinePart(m, k)).filter((p) => p != null);
  const first = selected[0],
    key = keys.at(-1) ?? "";
  if (!first) {
    if (at) add("area", "여기에 비교 구역 추가", () => addStudyArea(m, at));
    if (at) add("site", "여기에 관측점 추가", () => addContourSite(m, at));
    return cmds;
  }
  if (selected.every((p) => p.kind === "isoArea")) {
    const areas = m.areas!,
      indices = selected.map((p) => p.i);
    const owners = new Set(selected.map((p) => p.area.share ?? p.area.id));
    const joined = areas.some((a) => a.share && owners.has(a.share));
    if (owners.size > 1) add("bind", "이름표 하나로 연결", () => combineStudyLabels(m, indices));
    if (joined)
      add("release", "구역 이름표 분리", () => ({next: {...m, areas: splitStudyLabels(areas, indices)}, key}));
    if (owners.size === 1) {
      const i = areas.findIndex((a) => owners.has(a.id)),
        a = areas[i];
      const ring = fieldLayout(m).study.rings[i];
      const out = ring.dock({x: a.x + (a.label?.dx ?? 0), y: a.y + (a.label?.dy ?? 0)});
      add("label", out ? "이름표를 가운데로" : "바깥에 지시선 달기", () => {
        const label = {
          ...a.label,
          text: a.label?.text || a.id,
          ...(out ? {dx: 0, dy: 0} : externalLabel(m, a)),
          leader: true,
        };
        delete label.joint;
        return {next: {...m, areas: areas.map((v, k) => (i === k ? {...a, label} : v))}, key: isoArea(i)};
      });
    }
    add("copy", "비교 구역 복제", () => duplicateStudyAreas(m, indices));
    const solid = !selected.every((p) => p.area.solid);
    add("dash", solid ? "구역을 실선으로" : "구역을 점선으로", () => ({
      next: {...m, areas: areas.map((a, i) => (indices.includes(i) ? {...a, solid} : a))},
      key,
    }));
    return cmds;
  }
  if (selected.every((p) => p.kind === "isoSite")) {
    const release = selected.some((p) => "line" in p.s.position);
    if (release || m.lines.length > 0)
      add(release ? "release" : "bind", release ? "등치선에서 분리" : "가까운 등치선에 연결", () => {
        let next = m;
        for (const p of selected) next = bindContourSite(next, p.i, release ? undefined : "*");
        return {next, key: isoSite(first.kind === "isoSite" ? first.i : 0)};
      });
  }
  if (!("q" in first)) return cmds;
  const {q, i} = first;
  const grouped = selected.filter((p) => "q" in p);
  const indices = [...new Set(grouped.map((p) => p.i))];
  if (grouped.length === 1) {
    const point = () =>
      first.kind === "isoLabel" ? fieldLine(m, q).labels[first.j].at : at ? fieldLine(m, q).ruler.nearest(at).at : 0.5;
    if (first.kind === "isoNode") {
      const smooth = !!fieldLine(m, q).knots[first.j]?.smooth;
      add("smooth", smooth ? "모서리로 바꾸기" : "부드러운 점으로 바꾸기", () => ({
        next: changeKnot(m, i, first.j, !smooth),
        key,
      }));
    } else if (first.kind === "iso") add("node", "여기에 제어점 추가", () => insertContourPoint(m, i, point()));
    if (first.kind !== "isoLabel")
      add("label", q.value ? "이 위치에 수치 표시" : "선에 수치 추가", () => addContourValue(m, i, point()));
    add("site", "선 위에 관측점 추가", () => addContourSite(m, {line: q.id, at: point()}));
  }
  if (grouped.every((p) => p.kind === "iso")) {
    add("copy", "수치 간격만큼 올려 복제", () => duplicateContours(m, indices));
    const dash = grouped.every((p) => p.q.dash),
      hatch = grouped.every((p) => p.q.hachures);
    add("dash", dash ? "실선으로 바꾸기" : "파선으로 바꾸기", () => ({
      next: {
        ...m,
        lines: m.lines.map((v, k) => (indices.includes(k) ? {...v, dash: dash ? undefined : dashDefaults(m)} : v)),
      },
      key,
    }));
    if (grouped.every((p) => p.q.closed))
      add("hatch", hatch ? "함몰지 빗금 제거" : "함몰지 빗금 추가", () => ({
        next: {
          ...m,
          lines: m.lines.map((v, k) =>
            indices.includes(k) ? {...v, hachures: hatch ? undefined : hatchDefaults(m)} : v,
          ),
        },
        key,
      }));
    if (grouped.length === 1 && q.knots.length > 2)
      add("close", q.closed ? "선 열기" : "선 닫기", () => ({
        next: {...m, lines: m.lines.map((v, k) => (i === k ? {...v, closed: !q.closed} : v))},
        key: isoLine(i),
      }));
  }
  return cmds;
}

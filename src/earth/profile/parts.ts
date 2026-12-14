import {type TerrainProfileMark as Profile} from "./types.js";
import {profileGeometry, linear, smooth} from "./geometry.js";
import {flowGeometry} from "./flow.js";
import {profileLabels} from "./layout.js";
import {patchSite} from "./edit.js";
import {removeSites} from "./topology.js";
import {clearWind} from "./wind-edit.js";

export const siteKey = (i: number) => "pfSite:" + i;
export const slopeKey = (i: number) => "pfSlope:" + i;
export const levelKey = (i: number) => "pfLevel:" + i;
export const windKey = (i: number) => "pfWind:" + i;
export const measureKey = (i: number) => "pfMeasure:" + i;
export const textKey = (path: (string | number)[]) => "pfText:" + path.join("/");
export const winds = (m: Profile, g = profileGeometry(m)) => flowGeometry(m, g).sort((a, b) => a.from - b.from);
export type ProfileEdit = {next: Profile; key?: string; keys?: string[]};

export function profilePart(m: Profile, key?: string) {
  if (!key?.startsWith("pf")) return;
  const [kind, index] = key.split(":");
  if (kind === "pfText") {
    const caption = profileLabels(m).find((n) => textKey(n.path) === key);
    if (caption)
      return {
        kind: "text" as const,
        caption,
        path: caption.path,
        i: caption.path[0] === "points" ? Number(caption.path[1]) : -1,
      };
    return;
  }
  const i = Number(index);
  if (!Number.isInteger(i) || i < 0) return;
  if (kind === "pfSite" && m.points[i]) return {kind: "site" as const, i, path: ["points", i]};
  if (kind === "pfMeasure" && m.points[i]?.measure)
    return {kind: "measure" as const, i, path: ["points", i, "measure"]};
  if (kind === "pfSlope" && m.points[i + 1]) return {kind: "slope" as const, i, path: ["points", i]};
  if (kind === "pfLevel" && m.levels?.[i]) return {kind: "level" as const, i, path: ["levels", i]};
  if (kind === "pfWind" && m.wind) {
    const arrow = winds(m)[i];
    if (arrow)
      return {
        kind: "wind" as const,
        i,
        arrow,
        path: ["points", arrow.i, "arrows", arrow.j],
      };
  }
}
export function removeProfilePart(m: Profile, key: string) {
  const part = profilePart(m, key);
  if (!part) return;
  const {i} = part;
  switch (part.kind) {
    case "site":
      return removeSites(m, [m.points[i].id]);
    case "level":
      return {...m, levels: m.levels?.filter((_, j) => i !== j)};
    case "measure":
      return patchSite(m, i, {measure: undefined});
    case "wind":
      return clearWind(m, part.arrow.i, part.arrow.j);
    case "text": {
      const p = structuredClone(m);
      let item: Record<string, unknown> = p as unknown as Record<string, unknown>;
      const path = part.path;
      for (const k of path.slice(0, -1)) item = item[k] as Record<string, unknown>;
      delete item[path[path.length - 1]];
      return p;
    }
    case "slope":
      return;
  }
}
export function shapeSlope(m: Profile, i: number, straight: boolean): Profile {
  if (!m.points[i] || !m.points[i + 1]) return m;
  const handle = straight ? linear : smooth;
  return patchSite(patchSite(m, i, {outgoing: {...handle}}), i + 1, {incoming: {...handle}});
}
export function toggleMeasure(m: Profile, ids: number[], kind: "drop" | "dimension"): Profile {
  const on = ids.some((i) => m.points[i].measure?.kind !== kind);
  return {
    ...m,
    points: m.points.map((p, i) => {
      if (!ids.includes(i) || p.elevation <= (m.datum ?? 0)) return p;
      if (!on) return {...p, measure: undefined};
      return {
        ...p,
        measure: {...p.measure, kind, square: kind === "drop", label: p.measure?.label ?? {text: "{높이}"}},
      };
    }),
  };
}
export function toggleWind(m: Profile): Profile {
  return {...m, wind: {...m.wind, direction: m.wind?.direction === "right" ? "left" : "right"}};
}

import {at} from "../../workspace/figure-path.js";
import type {SeismicMapMark as MapMark, SeismicSectionMark as Section, SeismicStation as Station} from "./types.js";
import type {DiagramPoint} from "../../graphics/diagram-types.js";
import {stationLimit} from "./types.js";
import {mapCaptions, sectionCaptions} from "./layout.js";
import {newStation, removeStation, round} from "./edit.js";
import {quantity, study} from "./geometry.js";

export type Plate = MapMark | Section;
export type SelectionEdit = {next: Plate; key?: string; keys?: string[]};
export const siteKey = (i: number) => "quakeSite:" + i;
export const rimKey = (i: number) => "quakeRim:" + i;
export const cardKey = (i: number) => "quakeCard:" + i;
export const captionKey = (path: (string | number)[]) => "quakeText:" + path.join(".");
/** Only resolve paths that the active diagram actually produced. */
export function seismicPath(m: Plate, key?: string) {
  if (!key?.startsWith("quake")) return;
  const [kind, k] = key.split(":");
  if (kind === "quakeText") {
    const captions = m.type === "seismicMap" ? mapCaptions(m) : sectionCaptions(m);
    return captions.find((c) => captionKey(c.path) === key)?.path;
  }
  if (m.type === "seismicSection") {
    switch (kind) {
      case "quakeSource":
        return ["distance"];
      case "quakeHouse":
        return ["stationX"];
      case "quakeProjection":
      case "quakeDip":
        return ["angle"];
      case "quakeDepth":
        return ["depthLabel"];
      case "quakeMeasure":
        if (m.measure) return ["measure"];
    }
    return;
  }
  const i = Number(k),
    s = m.stations[i];
  if (kind === "quakeSite" && s) return ["stations", i];
  if (kind === "quakeCard" && s?.card) return ["stations", i, "card"];
  if (kind === "quakeRim" && s?.distance) return ["stations", i, "distance"];
  if (kind === "quakeMeasure" && s?.measure) return ["stations", i, "measure"];
  if (kind === "quakePoint" && m.construction) return ["construction"];
  if (kind === "quakeFoot" && m.construction?.foot) return ["construction", "foot"];
  if (kind === "quakePair" && m.candidates) return ["candidates"];
  if (kind === "quakeNorth" && m.north) return ["north"];
  if (kind === "quakeBar" && m.scaleBar) return ["scaleBar"];
}
export function stationOf(m: MapMark, key?: string) {
  const path = seismicPath(m, key);
  return path?.[0] === "stations" ? Number(path[1]) : -1;
}
export function replaceStation(m: MapMark, i: number, s: Station) {
  return {...m, stations: m.stations.map((a, k) => (i === k ? s : a))};
}
export function clearDistance(m: MapMark, i: number) {
  const s = {...m.stations[i]};
  const linked = m.construction?.stations.includes(s.id);
  if (s.card)
    s.card = {...s.card, text: quantity(s.card.text, s.distance, undefined, linked ? study(m)?.depth : undefined)};
  delete s.distance;
  delete s.bearing;
  delete s.measure;
  delete s.ringLabel;
  const next = replaceStation(m, i, s);
  if (linked) delete next.construction;
  return next;
}
export const baseDistance = (m: MapMark) => round(Math.max(0.01, (Math.min(m.width, m.height) * 0.27) / m.kmScale));
export function addStation(m: MapMark, at?: DiagramPoint, km?: number, bearing?: number) {
  if (m.stations.length >= stationLimit) return;
  const s = newStation(m, at);
  if (km) {
    s.distance = km;
    s.bearing = bearing ?? 45;
  }
  return {next: {...m, stations: [...m.stations, s]}, key: siteKey(m.stations.length)};
}
export function copyStations(m: MapMark, indices: number[]) {
  if (!indices.length || m.stations.length + indices.length > stationLimit) return;
  const stations = m.stations.slice();
  const keys: string[] = [];
  for (const i of indices) {
    const source = m.stations[i];
    if (!source) return;
    const d = (m.fontSize ?? 21) * 1.35;
    const s = newStation({...m, stations}, {x: source.x + d, y: source.y + d});
    const label = source.label?.text === source.id ? {...source.label, text: s.id} : source.label;
    keys.push(siteKey(stations.length));
    stations.push(structuredClone({...source, id: s.id, x: s.x, y: s.y, label}));
  }
  return {next: {...m, stations}, keys};
}
export function toggleCard(m: MapMark, i: number) {
  const s = {...m.stations[i]},
    fs = m.fontSize ?? 21;
  if (s.card) delete s.card;
  else {
    const w = fs * 9.1;
    s.card = {
      text: s.distance ? "진원 거리 {거리} km" : "관측 정보",
      width: round(w),
      connector: "wedge",
      align: "center",
      fontSize: round(fs * 0.9),
      dx: round(Math.max(w / 2 - s.x, Math.min(0, m.width - s.x - w / 2))),
      dy: round((s.y > m.height * 0.5 ? -1 : 1) * fs * 3.5),
    };
  }
  return replaceStation(m, i, s);
}
export function pairAt(m: MapMark, i: number) {
  const fs = m.fontSize ?? 21;
  return {
    ...m,
    candidates: {
      ...m.candidates,
      station: m.stations[i].id,
      distance: m.candidates?.distance ?? baseDistance(m),
      labels:
        m.candidates?.labels ??
        ["ㄱ", "ㄴ"].map((text) => ({text, fontSize: round(fs * 0.84), circle: round(fs * 0.54)})),
      notes: m.candidates?.notes ?? [0, 1].map(() => ({text: "{거리} km"})),
    },
  };
}
export function removeSeismicPart(m: Plate, key: string) {
  const path = seismicPath(m, key);
  if (!path) return;
  if (m.type === "seismicMap") {
    if (key.startsWith("quakeSite:")) return removeStation(m, m.stations[Number(path[1])].id);
    if (key.startsWith("quakeRim:")) return clearDistance(m, Number(path[1]));
  }
  if (m.type === "seismicSection" && ["distance", "stationX", "angle"].includes(String(path[0]))) return;
  const next = structuredClone(m);
  const parent = at(next, path.slice(0, -1));
  const last = path.at(-1)!;
  if (Array.isArray(parent)) parent[Number(last)] = {text: ""};
  else delete parent[last];
  return next;
}

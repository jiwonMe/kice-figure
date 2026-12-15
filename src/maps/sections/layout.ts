import {geoDistance} from "d3-geo";
import {fitElevation, makeElevationProfile, type ElevationInk} from "../../charts/elevation/profile.js";
import type {FigureGroupMark} from "../../types.js";
import {earthKm} from "../world-distance.js";
import {fitPrintedMap} from "../fit-paper.js";
import type {MapObject} from "../map-places.js";
import type {MapPoint} from "../map-edit.js";
import type {MapBox} from "../map-labels.js";
import type {MapRoute} from "../world-types.js";
import {routeSites} from "../routes/path.js";
import {pinProjector} from "../pin-coordinates.js";

export type SectionSelection = {from: number; to: number; route?: number; distance: number};
export type SectionOptions = {
  points: MapPoint[];
  filledStart: boolean;
  mode: ElevationInk;
  place: "top" | "right" | "bottom";
  reverse: boolean;
  guides: boolean;
};

export function sectionSelection(map: MapObject, pins: number[], road?: number): SectionSelection | undefined {
  const paths = map.routes ?? [];
  const route =
    road !== undefined && road >= 0
      ? road
      : pins.length === 2
        ? paths.findIndex((r) => pins.includes(r.from) && pins.includes(r.to))
        : -1;
  const r = paths[route];
  if (!r && pins.length !== 2) return;
  let from = r?.from ?? pins[0],
    to = r?.to ?? pins[1];
  const p = map.pins?.[from],
    q = map.pins?.[to];
  if (!p || !q || p === q) return;
  const project = pinProjector(map);
  const a = project([p.lon, p.lat]),
    b = project([q.lon, q.lat]);
  const visible = ([x, y]: number[]) => x >= 0 && x <= map.width && y >= 0 && y <= map.height;
  if (!visible(a) || !visible(b)) return;
  if (!r && a[0] > b[0]) [from, to] = [to, from];
  const sites = routeSites(map, r ?? {from, to});
  let km = 0;
  for (const [i, site] of sites.entries()) {
    if (!i) continue;
    const prev = sites[i - 1];
    km += earthKm * geoDistance([prev.lon, prev.lat], [site.lon, site.lat]);
  }
  if (!(km > 0 && Number.isFinite(km))) return;
  return {from, to, route: r ? route : undefined, distance: +km.toPrecision(4)};
}

export function sectionSheet(
  source: MapObject,
  sel: SectionSelection,
  options: SectionOptions,
  box: MapBox,
  paths: (MapPoint & {id: string})[] = [],
) {
  const {width, height} = box;
  const {guides, place, points, mode, filledStart, reverse} = options;
  const side = place === "right";
  const gap = Math.min(width, height) * 0.035;
  const h = height - 2 * gap,
    w = width - 2 * gap;
  const mapBox = {x: gap, y: gap, height: h, width: w},
    plotBox = {...mapBox};
  if (side) {
    mapBox.width = (w - gap) * 0.44;
    plotBox.x += mapBox.width + gap;
    plotBox.width = w - gap - mapBox.width;
  } else {
    plotBox.height = (h - gap) * 0.46;
    mapBox.height = h - gap - plotBox.height;
    if (place === "top") mapBox.y += plotBox.height + gap;
    else plotBox.y += mapBox.height + gap;
  }
  const fs = Math.min(plotBox.width / 25, plotBox.height / (side ? 15 : 11.5));
  const map = fitPrintedMap(source, mapBox, paths);
  const from = reverse ? sel.to : sel.from,
    to = reverse ? sel.from : sel.to;
  const pins = map.pins!;
  const ids = new Set(pins.map((p) => p.anchorId));
  function mark(index: number, filled: boolean) {
    const p = pins[index];
    let i = 1;
    if (!p.anchorId) {
      while (ids.has("section-" + i)) i++;
      p.anchorId = "section-" + i;
      ids.add(p.anchorId);
    }
    // A statistical symbol must keep its original fill and area.
    if (!p.windRose && !p.pie && !p.area && p.value == null && p.band == null) {
      p.symbol = filled ? "dot" : "ring";
      p.radius = fs * 0.182;
      p.strokeWidth = fs * 0.084;
      p.fill = filled ? "black" : "white";
    }
    return p.anchorId;
  }
  const first = mark(from, filledStart),
    last = mark(to, false);
  if (sel.route === undefined) {
    const r: MapRoute = {from, to, mode: "straight", strokeWidth: fs * 0.07};
    (map.routes ??= []).push(r);
  }
  const plot = makeElevationProfile(0, 0, fs / 17.5, points, mode, filledStart);
  const x = plot.xAxis,
    y = plot.yAxis;
  x.unit = (plotBox.width - fs * 6.1) / x.max;
  y.unit = (plotBox.height - fs * 4.25) / (y.max - (y.min ?? 0));
  plot.x = plotBox.x + fs * 4.4;
  plot.y = plotBox.y + fs * 1.72 + y.max * y.unit;
  plot.transect = {from: first, to: last, hidden: !guides, strokeWidth: fs * 0.046, dash: [fs * 0.25, fs * 0.14]};
  const profile = fitElevation(plot);
  const group: FigureGroupMark = {
    type: "group",
    name: "지도와 지형 단면도",
    encode: {update: {x: {value: box.x}, y: {value: box.y}}},
    marks: [map, profile],
  };
  return {width, height, map, profile, group};
}

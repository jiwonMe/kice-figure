import type {WorldMapMark, MapEnlargement, MapPin} from "./world-types.js";
import {mapProjection, locationAt, onGlobe} from "./world-projection.js";
import {coordinateGrid} from "./coordinate-grid.js";
import {worldBarLayout} from "./world-distance.js";
import {withTextOrigin} from "../print/text-source.js";

export type DetailBox = {x: number; y: number; width: number; height: number};
export type DetailPoint = {x: number; y: number};
export type InsetHandle = "detailWindow" | "detailCorner" | "detailSource" | "detailZoom" | "detailPan";
export const middle = ({x, y, width, height}: DetailBox) => ({x: x + width / 2, y: y + height / 2});
const round = (x: number) => +x.toFixed(6);
const limit = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const inside = (b: DetailBox, p: DetailPoint) =>
  p.x >= b.x && p.y >= b.y && p.x <= b.x + b.width && p.y <= b.y + b.height;
export const detailAt = (m: WorldMapMark, p: DetailPoint) =>
  coordinateGrid(m) ? -1 : (m.enlargements?.findLastIndex((q) => onGlobe(m, q.lon, q.lat) && inside(q, p)) ?? -1);

export function sourceBox(m: WorldMapMark, q: MapEnlargement) {
  const [u, v] = mapProjection(m)([q.lon, q.lat])!;
  const width = q.width / q.zoom,
    height = q.height / q.zoom;
  return {x: u - width / 2, y: v - height / 2, width, height};
}
export function visibleSource(m: WorldMapMark, q: MapEnlargement) {
  const b = sourceBox(m, q);
  if (!onGlobe(m, q.lon, q.lat) || !isFinite(b.x + b.y)) return;
  const x = Math.max(0, b.x),
    y = Math.max(0, b.y);
  const width = Math.min(m.width, b.x + b.width) - x,
    height = Math.min(m.height, b.y + b.height) - y;
  return width > 0.01 && height > 0.01 ? {x, y, width, height} : undefined;
}
// Both views use precisely the same projection. A translation and a single
// scale are sufficient even for a conic or a polar view.
export function fromDetail(m: WorldMapMark, q: MapEnlargement, p: DetailPoint) {
  const b = sourceBox(m, q);
  return {x: b.x + (p.x - q.x) / q.zoom, y: b.y + (p.y - q.y) / q.zoom};
}
export function mapPosition(m: WorldMapMark, p: DetailPoint) {
  const i = detailAt(m, p),
    q = m.enlargements?.[i];
  return q ? fromDetail(m, q, p) : p;
}

function dot(pin: MapPin, radius?: number): MapPin {
  return withTextOrigin(pin, {
    ...pin,
    label: "",
    leader: false,
    card: undefined,
    readout: undefined,
    ...(radius != null && !pin.area && {radius}),
  });
}
export function overviewMap(m: WorldMapMark): WorldMapMark {
  if (!m.enlargements?.length || coordinateGrid(m)) return m;
  const project = mapProjection(m);
  const parts = m.enlargements.filter((q) => onGlobe(m, q.lon, q.lat)).map((q) => ({q, b: sourceBox(m, q)}));
  const pins = m.pins?.map((p) => {
    const [x, y] = project([p.lon, p.lat])!;
    const part = parts.find(({b}) => inside(b, {x, y}));
    if (!part) return p;
    const q = part.q;
    // Retain the original index, since routes reference pins by index.
    if (q.overviewPins === false)
      return withTextOrigin(p, {lon: p.lon, lat: p.lat, label: "", symbol: "none" as const});
    if ((q.labels ?? "detail") === "detail") return dot(p, q.overviewRadius);
    return q.overviewRadius != null && !p.area ? withTextOrigin(p, {...p, radius: q.overviewRadius}) : p;
  });
  return {...m, enlargements: undefined, pins};
}

export function detailMap(m: WorldMapMark, q: MapEnlargement): WorldMapMark {
  const c = middle(sourceBox(m, q));
  const {width, height, zoom} = q;
  return {
    ...m,
    name: undefined,
    x: 0,
    y: 0,
    width,
    height,
    offsetX: (m.width / 2 + (m.offsetX ?? 0) - c.x) * zoom,
    scale: m.scale * zoom,
    equator: height / 2 + (m.equator - c.y) * zoom,
    enlargements: undefined,
    coordinateGrid: undefined,
    graticules: undefined,
    grid: undefined,
    equatorLabel: false,
    scaleBar: q.scaleBar,
    frame: false,
    classes: m.classes ? {...m.classes, legend: undefined} : undefined,
    pinScale: m.pinScale ? {...m.pinScale, legend: undefined} : undefined,
    pins: q.labels === "overview" ? m.pins?.map((p) => dot(p)) : m.pins,
  };
}

/** The external tangents bound both rectangles. They stay clear of the
 * small source window even if the enlargement is taller or offset. */
export function detailLinks(source: DetailBox, rect: DetailBox) {
  const corners = ({x, y, width: w, height: h}: DetailBox) => [
    {x, y},
    {x: x + w, y},
    {x: x + w, y: y + h},
    {x, y: y + h},
  ];
  const a = middle(source),
    b = middle(rect);
  if (
    Math.abs(a.x - b.x) < (source.width + rect.width) / 2 + 0.01 &&
    Math.abs(a.y - b.y) < (source.height + rect.height) / 2 + 0.01
  )
    return [];
  const from = corners(source),
    to = corners(rect),
    both = [...from, ...to];
  const result = [];
  for (const sign of [1, -1]) {
    let link;
    let length = Infinity;
    for (const p of from)
      for (const q of to) {
        const u = q.x - p.x,
          v = q.y - p.y;
        const d = u * u + v * v;
        if (d >= length || !both.every((t) => sign * (u * (t.y - p.y) - v * (t.x - p.x)) >= -1e-7)) continue;
        link = {x: p.x, y: p.y, x2: q.x, y2: q.y};
        length = d;
      }
    if (link) result.push(link);
  }
  return result;
}

export function changeDetail(m: WorldMapMark, index: number, patch: Partial<MapEnlargement>): WorldMapMark {
  const q = m.enlargements?.[index];
  if (!q) return m;
  const next = {...q, ...patch};
  if (q.scaleBar && !("scaleBar" in patch) && (q.width !== next.width || q.height !== next.height)) {
    next.scaleBar = {
      ...q.scaleBar,
      x: round((q.scaleBar.x * next.width) / q.width),
      y: round((q.scaleBar.y * next.height) / q.height),
    };
  }
  return {...m, enlargements: m.enlargements!.with(index, next)};
}
export function removeDetail(m: WorldMapMark, index: number): WorldMapMark {
  const rest = m.enlargements?.filter((_, i) => i !== index);
  return {...m, enlargements: rest?.length ? rest : undefined};
}
const overlap = (a: DetailBox, b: DetailBox, gap = 0) =>
  a.x < b.x + b.width + gap && a.x + a.width + gap > b.x && a.y < b.y + b.height + gap && a.y + a.height + gap > b.y;

export function detailPlacement(m: WorldMapMark, q: DetailBox, place: "right" | "below" | "inside", index: number) {
  const gap = Math.min(m.width, m.height) * 0.07;
  const others = (m.enlargements ?? []).filter((_, i) => i !== index);
  if (place !== "inside") {
    const below = place === "below";
    const p = {
      x: below ? (m.width - q.width) / 2 : m.width + gap,
      y: below ? m.height + gap : (m.height - q.height) / 2,
      width: q.width,
      height: q.height,
    };
    // Repeating the same shortcut for several panels must not cover the first.
    const step = below ? "x" : "y",
      span = below ? "width" : "height";
    for (const o of [...others].sort((a, b) => a[step] - b[step])) {
      if (overlap(p, o, gap / 2)) p[step] = o[step] + o[span] + gap;
    }
    return {x: round(p.x), y: round(p.y)};
  }
  const target = m.enlargements?.[index];
  const anchor = middle(target ? sourceBox(m, target) : q);
  const corners = [
    {x: gap, y: gap},
    {x: m.width - q.width - gap, y: gap},
    {x: gap, y: m.height - q.height - gap},
    {x: m.width - q.width - gap, y: m.height - q.height - gap},
  ];
  const reserved: DetailBox[] = [...others];
  const bar = worldBarLayout(m)?.rect;
  if (bar) reserved.push(bar);
  const score = (p: DetailPoint) => {
    const panel = {...q, ...p},
      other = middle(panel);
    const d = Math.hypot(other.x - anchor.x, other.y - anchor.y);
    return d - reserved.filter((u) => overlap(u, panel, gap / 2)).length * (m.width + m.height);
  };
  const p = corners.sort((a, b) => score(b) - score(a))[0];
  return {x: round(p.x), y: round(p.y)};
}
export function addDetail(m: WorldMapMark, b: DetailBox): WorldMapMark {
  const n = m.enlargements?.length ?? 0;
  if (n >= 8 || coordinateGrid(m)) return m;
  const center = middle(b),
    ll = locationAt(m, center.x, center.y);
  if (!ll) return m;
  const w = Math.max(Math.min(b.width, m.width * 0.8), m.width * 0.032);
  const h = Math.max(Math.min(b.height, m.height * 0.8), m.height * 0.056);
  const zoom = limit(Math.min((m.width * 0.42) / w, (m.height * 0.46) / h), 1.12, 32);
  const width = round(w * zoom),
    height = round(h * zoom);
  const rect = {x: center.x - width / 2, y: center.y - height / 2, width, height};
  const inside = detailPlacement(m, rect, "inside", n);
  const panel = {...rect, ...inside};
  const source = {x: center.x - w / 2, y: center.y - h / 2, width: w, height: h};
  const bar = worldBarLayout(m)?.rect;
  const place =
    overlap(panel, source) || (bar && overlap(panel, bar)) || m.enlargements?.some((other) => overlap(panel, other))
      ? detailPlacement(m, rect, "right", n)
      : inside;
  const q: MapEnlargement = {...place, width, height, lon: round(ll[0]), lat: round(ll[1]), zoom: round(zoom)};
  return {...m, enlargements: [...(m.enlargements ?? []), q]};
}

function focusPoint(m: WorldMapMark, index: number, target: DetailPoint, zoom: number) {
  const ll = locationAt(m, limit(target.x, 0, m.width), limit(target.y, 0, m.height));
  return ll ? changeDetail(m, index, {lon: round(ll[0]), lat: round(ll[1]), zoom: round(zoom)}) : m;
}
export function zoomDetail(m: WorldMapMark, index: number, factor: number, at?: DetailPoint) {
  const q = m.enlargements?.[index];
  if (!q) return m;
  const zoom = limit(q.zoom * factor, 1, 512);
  if (!at) return changeDetail(m, index, {zoom: round(zoom)});
  const p = fromDetail(m, q, at),
    c = middle(q);
  return focusPoint(m, index, {x: p.x - (at.x - c.x) / zoom, y: p.y - (at.y - c.y) / zoom}, zoom);
}
export function dragDetail(m: WorldMapMark, index: number, part: InsetHandle, dx: number, dy: number, shift = false) {
  const q = m.enlargements?.[index];
  if (!q) return m;
  if (part === "detailCorner") {
    if (shift)
      return changeDetail(m, index, {
        width: round(Math.max(8, q.width + dx)),
        height: round(Math.max(8, q.height + dy)),
      });
    const k = limit(
      1 + (dx * q.width + dy * q.height) / (q.width ** 2 + q.height ** 2),
      Math.max(1 / q.zoom, 8 / Math.min(q.width, q.height)),
      512 / q.zoom,
    );
    return changeDetail(m, index, {width: round(q.width * k), height: round(q.height * k), zoom: round(q.zoom * k)});
  }
  const box = sourceBox(m, q);
  if (part === "detailZoom") {
    const k = 1 + (2 * (dx * box.width + dy * box.height)) / (box.width ** 2 + box.height ** 2);
    return zoomDetail(m, index, 1 / Math.max(0.001, k));
  }
  if (shift) {
    if (Math.abs(dx) > Math.abs(dy)) dy = 0;
    else dx = 0;
  }
  if (part === "detailWindow") return changeDetail(m, index, {x: round(q.x + dx), y: round(q.y + dy)});
  const c = middle(box),
    k = part === "detailPan" ? -1 / q.zoom : 1;
  return focusPoint(m, index, {x: c.x + dx * k, y: c.y + dy * k}, q.zoom);
}

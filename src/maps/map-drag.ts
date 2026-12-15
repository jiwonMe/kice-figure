import {adjustTitleGap} from "../diagrams/card-layout.js";
import {categoryKey} from "./categories/key.js";
import {dragLens} from "./lens/edit.js";
import {lensPart, type LensPart} from "./lens/model.js";
import {districtLink, districtDock} from "./district-view.js";
import {dragWorldBar} from "./world-distance.js";
import {dragWind, type WindPart} from "./wind/drag.js";
import {dragPie} from "./pie-drag.js";
import type {PiePart} from "./pie-controls.js";
import {detailMap, changeDetail, dragDetail, type InsetHandle} from "./world-enlargement.js";
import {movePlaces} from "./place-label.js";
import {moveReadout} from "./pin-readout.js";
import {shiftGraticule} from "./graticule-edit.js";
import {pinLegendLayout} from "./pin-legend.js";
import {resizePins} from "./pin-grips.js";
import {resizePinScale} from "./pin-scale.js";
import {type MapObject} from "./map-places.js";
import {groundPoint, mapRound, moveMap, roundDistance, type MapPoint} from "./map-edit.js";
import {moveTip} from "./map-landings.js";
import {bareLeader, hubCaption, leaderJoint} from "./map-leader.js";
import {moveDock} from "../diagrams/card-dock.js";
import {mapCardLayout} from "./coordinate-label.js";
import {rowsOf, fontOf} from "./map-edit.js";
import {changeLabels, nudgeLabels, pinIndex, type MapBox} from "./map-labels.js";
import {gaugePatch, type RouteGauge} from "./routes/stroke-control.js";
import {moveSites, setRoute} from "./routes/edit.js";
import {routeGrip} from "./map-routes.js";
import {pinProjector} from "./pin-coordinates.js";
import {koreaLayout} from "./korea-map.js";
export type MapPart =
  | LensPart
  | InsetHandle
  | WindPart
  | PiePart
  | "readout"
  | "placeLabel"
  | "graticule"
  | "graticuleLabel"
  | "graticuleAngle"
  | "graticuleFrom"
  | "graticuleTo"
  | "region"
  | "pan"
  | "label"
  | "leaderTip"
  | "leaderJoint"
  | "hubLabel"
  | "cardDock"
  | "cardTitleGap"
  | "cardWidth"
  | "cardBadge"
  | "bend"
  | RouteGauge
  | "zone"
  | "zoneEdge"
  | "zoneNode"
  | "zoneInk"
  | "waypoint"
  | "point"
  | "rx"
  | "ry"
  | "rotate"
  | "district"
  | "districtDock"
  | "districtBend"
  | "inset"
  | "corner"
  | "scale"
  | "km"
  | "categoryLegend"
  | "categorySize"
  | "legend"
  | "pinLegend"
  | "pinRadius"
  | "pinSize"
  | "pinCore"
  | "road"
  | "background";
export type MapTarget = {
  part: MapPart;
  id: string;
  tip?: number;
  sites?: number[];
  normal?: MapPoint;
  scale?: number;
  shape?: string;
  detail?: number;
  lensRegion?: string;
};
export function marquee(a: MapPoint, b: MapPoint): MapBox {
  return {x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), width: Math.abs(b.x - a.x), height: Math.abs(b.y - a.y)};
}
export function inBox(p: MapPoint, b: MapBox) {
  return p.x >= b.x && p.y >= b.y && p.x <= b.x + b.width && p.y <= b.y + b.height;
}
const clamp = (value: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, value));
// Always derive a sample from the drag origin. Projection rounding therefore
// cannot accumulate over the many pointer events of one gesture.
export function dragMap(
  m: MapObject,
  hit: MapTarget,
  a: MapPoint,
  b: MapPoint,
  ids: string[],
  shift = false,
  alt = false,
): MapObject {
  const {id, part} = hit;
  if (m.type === "koreaMap" && lensPart(part)) return dragLens(m, Number(id), part, a, b, shift, alt);
  if (part.startsWith("wind")) return dragWind(m, hit, a, b, ids, shift, alt);
  if (part.startsWith("pie")) return dragPie(m, hit, a, b, ids, shift, alt);
  if (
    m.type === "worldMap" &&
    (part === "graticule" ||
      part === "graticuleLabel" ||
      part === "graticuleAngle" ||
      part === "graticuleFrom" ||
      part === "graticuleTo")
  )
    return shiftGraticule(m, Number(id), part, a, b, shift, alt);
  let dx = b.x - a.x,
    dy = b.y - a.y;
  if (
    m.type === "worldMap" &&
    (part === "detailWindow" ||
      part === "detailCorner" ||
      part === "detailRound" ||
      part === "detailSource" ||
      part === "detailZoom" ||
      part === "detailPan")
  )
    return dragDetail(m, Number(id), part, dx, dy, shift);
  if (part === "placeLabel") return movePlaces(m, ids.includes(id) ? ids : [id], dx, dy, shift, alt);
  if (part === "readout") {
    if (!m.pins?.[pinIndex(id)]?.readout) return m;
    const targets = ids.includes(id) ? ids : [id];
    return {
      ...m,
      pins: m.pins.map((pin, i) => (targets.includes("pin:" + i) ? moveReadout(pin, dx, dy, shift, alt) : pin)),
    };
  }
  if (part === "pinSize" || part === "pinCore") {
    const delta = hit.normal ? dx * hit.normal.x + dy * hit.normal.y : part === "pinSize" ? dx : dy;
    return resizePins(m, ids.includes(id) ? ids : [id], part, delta, hit.scale ?? 1, shift, alt);
  }
  if (part === "pinRadius" && m.pinScale) {
    const pin = m.pins?.[pinIndex(id)];
    if (!pin) return m;
    const pinScale = resizePinScale(m.pinScale, pin, dx, shift);
    if (pinScale.mode === "area" && m.pins) {
      const max = Math.max(0, ...m.pins.map((t) => t.value ?? 0));
      if (pinScale.referenceRadius * Math.sqrt(Math.max(1, max / pinScale.referenceValue)) > 32768) return m;
    }
    return {...m, pinScale};
  }
  if (part === "routeWidth" || part === "trackGap") {
    const r = m.routes?.[Number(id)];
    if (!r || !hit.normal) return m;
    return setRoute(m, Number(id), {
      ...r,
      ...gaugePatch(r, part, hit.normal, {x: dx, y: dy}, hit.scale ?? 1, shift, alt),
    });
  }
  if (m.type === "koreaMap" && m.districtView) {
    const q = m.districtView;
    if (part === "districtDock") {
      const end = districtLink(m, q)?.arrow?.end;
      if (!end) return m;
      const dock = districtDock(q, {x: end.x + dx, y: end.y + dy});
      return {...m, districtView: {...q, dock: shift ? {...dock, at: 0.5} : dock}};
    }
    if (part === "districtBend") {
      const a = districtLink(m, q)?.arrow;
      if (!a) return m;
      const bend = clamp((q.bend ?? 0.16) + (dy * a.dx - dx * a.dy) / (a.dx ** 2 + a.dy ** 2), -1, 1);
      return {...m, districtView: {...q, bend: shift ? 0 : mapRound(bend)}};
    }
    if (part === "district") {
      const regions = q.regions?.map((r) =>
        r.id === id && r.label ? {...r, dx: mapRound((r.dx ?? 0) + dx), dy: mapRound((r.dy ?? 0) + dy)} : r,
      );
      return {...m, districtView: {...q, regions}};
    }
  }
  if (
    shift &&
    !["corner", "rotate", "rx", "ry", "bend", "cardBadge", "cardDock", "cardTitleGap", "leaderJoint"].includes(part)
  ) {
    if (Math.abs(dx) > Math.abs(dy)) dy = 0;
    else dx = 0;
  }
  if (part === "pan") return moveMap(m, a, {x: a.x + dx, y: a.y + dy});
  if (part === "leaderTip") {
    const row = rowsOf(m).find((q) => q.id === id);
    if (!row?.leader || row.card || !hit.shape || hit.tip === undefined) return m;
    if (row.leaderStyle !== "fork" && (row.radius || hit.tip !== 0)) return m;
    const leaderTips = moveTip(
      hit.shape,
      row.leaderTips,
      hit.tip,
      {x: dx, y: dy},
      alt,
      row.leaderStyle !== "fork" && !row.leaderTips?.[0] ? a : undefined,
    );
    return changeLabels(m, [id], () => ({leaderTips}));
  }
  if (part === "hubLabel") {
    const row = rowsOf(m).find((q) => q.id === id);
    const caption = row && hubCaption(row, fontOf(m));
    if (!caption || !row?.leaderHub) return m;
    const hub: typeof row.leaderHub = {...row.leaderHub, dx: mapRound(caption.dx + dx), dy: mapRound(caption.dy + dy)};
    if (alt) {
      delete hub.dx;
      delete hub.dy;
    }
    return changeLabels(m, [id], () => ({leaderHub: hub}));
  }
  if (part === "leaderJoint") {
    const row = rowsOf(m).find((q) => q.id === id);
    if (row && bareLeader(row)) {
      if (shift) {
        if (Math.abs(dx) > Math.abs(dy)) dy = 0;
        else dx = 0;
      }
      return nudgeLabels(m, [id], dx, dy, false, alt);
    }
    const joint = row && leaderJoint(row, {x: 0, y: 0}, fontOf(m));
    if (!joint) return m;
    const raw = joint.run + dx * joint.dir.x + dy * joint.dir.y;
    const step = joint.limit / 4;
    const run = clamp(shift ? Math.round(raw / step) * step : raw, 0, joint.limit);
    return changeLabels(m, [id], () => ({leaderRun: alt ? undefined : mapRound(run)}));
  }
  if (part === "cardTitleGap" || part === "cardWidth" || part === "cardBadge" || part === "cardDock") {
    const q = pinIndex(id) >= 0 ? m.pins?.[pinIndex(id)] : rowsOf(m).find((q) => q.id === id);
    if (!q?.card) return m;
    const c = q.card,
      fs = q.fontSize ?? fontOf(m);
    if (part === "cardTitleGap") return changeLabels(m, [id], () => ({card: adjustTitleGap(c, fs, dy, shift, alt)}));
    const {width, height, badge} = mapCardLayout(c, q.label ?? "", fs, "lon" in q ? q : undefined);
    if (part === "cardDock") {
      const tip = {x: -(q.dx ?? 0), y: -(q.dy ?? ("lon" in q ? -18 : 0))};
      const attachment = alt ? undefined : moveDock(c, {width, height, fs}, tip, dx, dy, shift);
      return changeLabels(m, [id], () => ({card: {...c, attachment}}));
    }
    if (part === "cardBadge" && badge)
      return changeLabels(m, [id], () => ({
        card: {
          ...c,
          badgeX: mapRound(shift ? (dx + badge.x > 0 ? width : 0) : badge.x + width / 2 + dx),
          badgeY: mapRound(shift ? (dy + badge.y > 0 ? height : 0) : badge.y + height / 2 + dy),
        },
      }));
    const w = mapRound(Math.max(fs * 2, width + dx * (alt ? 2 : 1)));
    return changeLabels(m, [id], () => ({
      card: {...c, width: w},
      dx: mapRound((q.dx ?? 0) + (alt ? 0 : (w - width) / 2)),
    }));
  }
  if (part === "label") return nudgeLabels(m, ids.includes(id) ? ids : [id], dx, dy, !alt);
  const move = (p: MapPoint) => ({x: mapRound(p.x + dx), y: mapRound(p.y + dy)});
  if (part === "pinLegend" && m.pinScale?.legend) {
    const k = pinLegendLayout(m)!;
    return {...m, pinScale: {...m.pinScale, legend: {...m.pinScale.legend, ...move(k)}}};
  }
  if ((part === "categoryLegend" || part === "categorySize") && m.categories?.legend) {
    const l = m.categories.legend;
    if (part === "categoryLegend") return {...m, categories: {...m.categories, legend: {...l, ...move(l)}}};
    const key = categoryKey(m);
    if (!key) return m;
    const {width: w, height: h} = key.box;
    const fs = key.layout.fs;
    const raw = fs * (1 + (dx * w + dy * h) / (w * w + h * h));
    const fontSize = mapRound(clamp(shift ? Math.round(raw) : raw, 1, 300));
    const legend = {...l, fontSize};
    for (const k of ["spacing", "swatchWidth", "swatchHeight"] as const)
      if (l[k] != null) legend[k] = mapRound((l[k] * fontSize) / fs);
    return {...m, categories: {...m.categories, legend}};
  }
  if (part === "legend" && m.classes?.legend) {
    const l = m.classes.legend;
    return {...m, classes: {...m.classes, legend: {...l, ...move(l)}}};
  }
  if (m.type === "worldMap" && (part === "scale" || part === "km")) {
    const i = hit.detail;
    const q = i == null ? undefined : m.enlargements?.[i];
    if (i != null && !q) return m;
    const view = q ? detailMap(m, q) : m;
    const scaleBar = dragWorldBar(view, part, dx, dy, alt);
    if (!scaleBar || scaleBar === view.scaleBar) return m;
    return i == null ? {...m, scaleBar} : changeDetail(m, i, {scaleBar});
  }
  if (m.type === "koreaMap" && ["scale", "km", "corner", "inset"].includes(part)) {
    if (part === "scale" && m.scaleBar) return {...m, scaleBar: {...m.scaleBar, ...move(m.scaleBar)}};
    if (part === "km" && m.scaleBar) {
      const km = Math.max(0.001, m.scaleBar.km + dx / koreaLayout(m).scale);
      return {...m, scaleBar: {...m.scaleBar, km: alt ? mapRound(km) : roundDistance(km)}};
    }
    const index = m.insets?.findIndex((q) => q.area === id) ?? -1;
    const item = id === "district" ? m.districtView : m.insets?.[index];
    if (!item) return m;
    const scale = Math.max(0.1, 1 + (dx * item.width + dy * item.height) / (item.width ** 2 + item.height ** 2));
    const width = Math.max(1, mapRound(shift ? item.width + dx : item.width * scale));
    const height = Math.max(1, mapRound(shift ? item.height + dy : item.height * scale));
    if (part === "corner" || part === "inset") {
      if (id === "district" && m.districtView) {
        const x = clamp(item.x + dx, 0, Math.max(0, m.width - item.width));
        const y = clamp(item.y + dy, 0, Math.max(0, m.height - item.height));
        const k = Math.min(1, (m.width - item.x) / width, (m.height - item.y) / height);
        const size = {width: Math.max(1, width * k), height: Math.max(1, height * k)};
        return {...m, districtView: {...m.districtView, ...(part === "inset" ? {x, y} : size)}};
      }
      if (index >= 0 && m.insets)
        return {
          ...m,
          insets: m.insets.with(index, {...m.insets[index], ...(part === "inset" ? move(item) : {width, height})}),
        };
    }
    return m;
  }
  if (!m.pins) return m;
  if (part === "waypoint" && hit.tip != null) {
    const points = hit.sites?.includes(hit.tip) ? hit.sites : [hit.tip];
    return moveSites(m, {route: Number(id), points}, {x: dx, y: dy}, shift);
  }
  if (part === "bend" && m.routes) {
    const index = Number(id),
      route = m.routes[index];
    const grip = route && routeGrip(m, route);
    if (!grip) return m;
    const delta = grip.bend + dx * grip.normal.x + dy * grip.normal.y;
    const bend = shift ? Math.round(delta / 5) * 5 : mapRound(delta);
    const straight = alt || Math.abs(bend) < 0.35;
    return {
      ...m,
      routes: m.routes.with(index, {
        ...route,
        mode: straight ? "straight" : "curve",
        bend: straight ? undefined : bend,
      }),
    };
  }
  const old = m.pins[pinIndex(id)];
  if (!old) return m;
  const project = pinProjector(m);
  if (part === "point") {
    const panel = m.type === "worldMap" && hit.detail != null ? m.enlargements?.[hit.detail] : undefined;
    const factor = panel?.zoom ?? 1;
    const pins = m.pins.map((pin, i) => {
      if (pin !== old && (!ids.includes(id) || !ids.includes("pin:" + i))) return pin;
      const [x, y] = project([pin.lon, pin.lat])!;
      if (!Number.isFinite(x + y)) return pin;
      const ll = groundPoint(m, {
        x: panel ? x + dx / factor : clamp(x + dx, 0, m.width),
        y: panel ? y + dy / factor : clamp(y + dy, 0, m.height),
      });
      return ll ? {...pin, ...ll} : pin;
    });
    return {...m, pins};
  }
  if (old.area && ["rotate", "rx", "ry"].includes(part)) {
    const detail = m.type === "worldMap" && hit.detail != null ? m.enlargements?.[hit.detail] : undefined;
    const [u, v] =
      detail && m.type === "worldMap"
        ? pinProjector(detailMap(m, detail))([old.lon, old.lat])!
        : project([old.lon, old.lat])!;
    const x = u + (detail?.x ?? 0),
      y = v + (detail?.y ?? 0);
    const deg = (old.area.angle ?? 0) + (part === "ry" ? 90 : 0);
    const angle = (deg * Math.PI) / 180;
    const delta = dx * Math.cos(angle) + dy * Math.sin(angle);
    const next =
      (old.area.angle ?? 0) + ((Math.atan2(b.y - y, b.x - x) - Math.atan2(a.y - y, a.x - x)) * 180) / Math.PI;
    const rotation = (((((shift ? Math.round(next / 15) * 15 : next) + 540) % 360) + 360) % 360) - 180;
    const area =
      part === "rotate"
        ? {...old.area, angle: mapRound(rotation)}
        : {...old.area, [part]: mapRound(Math.max(0.1, old.area[part === "rx" ? "rx" : "ry"] + delta))};
    return {...m, pins: m.pins.with(pinIndex(id), {...old, area})};
  }
  return m;
}

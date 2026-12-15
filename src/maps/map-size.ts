import {scaleBoundary, worldInk} from "./boundaries/lines.js";
import {trackWidth} from "../graphics/route-stroke.js";
import {scalePinUnits} from "./pin-scale.js";
import {scaleWind} from "./wind/model.js";
import {scalePies} from "./pin-pie.js";
import {scaledCard} from "./map-cards.js";
import type {MapObject} from "./map-places.js";

// Only paper lengths change when sizing a finished plate. Countries, projected
// ground coordinates, class limits, observed data and real distances must stay
// identical. This module has no atlas imports so group sizing can use it too.
export function scaleMap<T extends MapObject>(source: T, factor: number): T {
  if (!(factor > 0 && Number.isFinite(factor))) throw RangeError("Invalid map scale");
  const m = structuredClone(source);
  const px = (n: number) => Math.round(n * factor * 1e6) / 1e6;
  function place(q: {x: number; y: number}) {
    q.x = px(q.x);
    q.y = px(q.y);
  }
  m.width = px(m.width);
  m.height = px(m.height);
  m.strokeWidth = px(m.strokeWidth ?? (m.type === "worldMap" ? 0.65 : 0.7));
  m.fontSize = px(m.fontSize ?? (m.type === "worldMap" ? 24 : 18));
  if (m.pinScale) scalePinUnits(m.pinScale, px);
  scalePies(m, px);
  scaleWind(m, px);
  const legend = m.classes?.legend;
  if (legend) {
    place(legend);
    legend.fontSize = px(legend.fontSize ?? 13);
  }
  function scalePattern(pat: import("../graphics/diagram-pattern.js").InkPattern) {
    pat.size ??= 1;
    for (const prop of ["spacing", "pitch", "size", "length", "phase", "offset"] as const)
      if (pat[prop] != null) pat[prop] = px(pat[prop]);
    return pat;
  }
  if (m.categories) {
    for (const group of m.categories.groups) if (group.pattern) group.pattern = scalePattern({...group.pattern});
    const key = m.categories.legend;
    if (key) {
      place(key);
      for (const k of ["fontSize", "spacing", "swatchWidth", "swatchHeight"] as const)
        if (key[k] != null) key[k] = px(key[k]);
    }
  }
  for (const z of m.zones ?? []) {
    if (z.stroke || z.strokeWidth != null) z.strokeWidth = px(z.strokeWidth ?? 1);
    if (z.feather) z.feather = px(z.feather);
    if (z.dash) z.dash = z.dash.map(px);
    if (z.pattern) z.pattern = scalePattern({...z.pattern});
  }
  for (const r of m.type === "worldMap"
    ? [...(m.countries ?? []), ...(m.divisions?.regions ?? [])]
    : [...(m.regions ?? []), ...(m.districtView?.regions ?? [])]) {
    for (const key of ["dx", "dy", "radius", "fontSize", "haloWidth", "leaderWidth", "leaderRun"] as const)
      if (r[key] != null) r[key] = px(r[key]);
    if (r.leaderHub) {
      place(r.leaderHub);
      for (const key of ["dx", "dy"] as const) if (r.leaderHub[key] != null) r.leaderHub[key] = px(r.leaderHub[key]);
    }
    if (r.card) r.card = scaledCard(r.card, px);
    if (r.pattern) r.pattern = scalePattern({...r.pattern});
    if ((r.leader || r.card) && r.leaderWidth === undefined) r.leaderWidth = px(0.85);
  }
  function scaleBar(bar: MapObject["scaleBar"]) {
    if (bar) {
      place(bar);
      bar.fontSize = px(bar.fontSize ?? 15);
      bar.strokeWidth = px(bar.strokeWidth ?? 1.15);
    }
  }
  scaleBar(m.scaleBar);
  if (m.type === "koreaMap") {
    for (const q of m.lenses ?? []) {
      place(q);
      q.radius = px(q.radius);
      q.frameWidth = px(q.frameWidth ?? 1.1);
      q.linkWidth = px(q.linkWidth ?? 0.85);
      if (q.dash) q.dash = q.dash.map(px);
    }
    const panel = m.districtView;
    for (const river of [m.rivers, panel?.rivers]) {
      if (!river) continue;
      river.strokeWidth = px(river.strokeWidth ?? 0.72);
      if (river.dash) river.dash = river.dash.map(px);
    }
    if (panel) {
      place(panel);
      panel.width = px(panel.width);
      panel.height = px(panel.height);
      for (const key of ["cornerRadius", "padding", "arrowWidth", "frameWidth", "strokeWidth", "fontSize"] as const)
        if (panel[key] != null) panel[key] = px(panel[key]);
    }
    if (m.frameWidth) m.frameWidth = px(m.frameWidth);
    for (const box of m.insets ?? []) {
      place(box);
      box.width = px(box.width);
      box.height = px(box.height);
      if (box.padding != null) box.padding = px(box.padding);
    }
    for (const line of [m.outline, m.provinceLines])
      if (line) {
        line.strokeWidth = px(line.strokeWidth ?? 1.3);
        if (line.dash) line.dash = line.dash.map(px);
      }
    if (m.peninsula?.strokeWidth != null) m.peninsula.strokeWidth = px(m.peninsula.strokeWidth);
  } else {
    m.equator = px(m.equator);
    if (m.detail != null) m.detail = Math.min(5, px(m.detail));
    if (m.islandMinArea != null) m.islandMinArea = px(m.islandMinArea) * factor;
    if (m.offsetX != null) m.offsetX = px(m.offsetX);
    for (const q of m.enlargements ?? []) {
      place(q);
      scaleBar(q.scaleBar);
      for (const k of ["sourceDot", "linkWidth", "margin", "cornerRadius"] as const) if (q[k] != null) q[k] = px(q[k]);
      q.width = px(q.width);
      q.height = px(q.height);
      if (q.overviewRadius !== undefined) q.overviewRadius = px(q.overviewRadius);
      q.strokeWidth = px(q.strokeWidth ?? 0.9);
      if (q.dash) q.dash = q.dash.map(px);
    }
    if (m.coordinateGrid) {
      const grid = m.coordinateGrid;
      if (grid.fontSize != null) grid.fontSize = px(grid.fontSize);
      grid.strokeWidth = px(grid.strokeWidth ?? 0.85);
      if (grid.dash) grid.dash = grid.dash.map(px);
      for (const q of grid.lines ?? []) {
        for (const k of ["fontSize", "strokeWidth", "dx", "dy", "haloWidth"] as const)
          if (q[k] != null) q[k] = px(q[k]);
        if (q.dash) q.dash = q.dash.map(px);
      }
    }
    for (const line of m.graticules ?? []) {
      line.fontSize = px(line.fontSize ?? (source.fontSize ?? 24) * 0.75);
      line.strokeWidth = px(line.strokeWidth ?? 0.85);
      for (const key of ["tickLength", "haloWidth", "dx", "dy"] as const)
        if (line[key] != null) line[key] = px(line[key]);
      if (line.dash) line.dash = line.dash.map(px);
    }
    if (m.grid?.labels) m.grid.fontSize = px(m.grid.fontSize ?? Math.min((source.fontSize ?? 24) * 0.69, 15));
    else if (m.grid?.fontSize != null) m.grid.fontSize = px(m.grid.fontSize);
    if (m.divisions) {
      m.divisions.strokeWidth ??= 0.55;
      scaleBoundary(m.divisions, px);
      for (const row of m.divisions.borderOverrides ?? []) scaleBoundary(row, px);
    }
    if (m.frameStyle && source.type === "worldMap") {
      m.frameStyle.strokeWidth ??= worldInk(source, "frame").strokeWidth;
      scaleBoundary(m.frameStyle, px);
    }
    if (m.coastStyle) scaleBoundary(m.coastStyle, px);
    if (m.borderStyle || m.borderOverrides?.length) {
      const s = (m.borderStyle ??= {});
      s.strokeWidth ??= source.strokeWidth ?? 0.65;
      s.dash ??= [2, 1.5];
      scaleBoundary(s, px);
      for (const row of m.borderOverrides ?? []) scaleBoundary(row, px);
    }
    for (const layer of [m.grid, m.rivers, m.lakes])
      if (layer) {
        layer.strokeWidth = px(
          layer.strokeWidth ?? (layer === m.grid ? 0.55 : layer === m.lakes ? (source.strokeWidth ?? 0.65) : 0.65),
        );
        if (layer.dash) layer.dash = layer.dash.map(px);
      }
    m.scale = px(m.scale);
  }
  for (const pin of m.pins ?? []) {
    for (const key of ["fontSize", "haloWidth", "leaderWidth", "leaderGap"] as const)
      if (pin[key] != null) pin[key] = px(pin[key]);
    if (pin.placeLabel) {
      for (const k of ["dx", "dy", "fontSize", "haloWidth"] as const)
        if (pin.placeLabel[k] != null) pin.placeLabel[k] = px(pin.placeLabel[k]);
    }
    if (pin.readout) {
      for (const k of ["dx", "dy", "width", "height", "strokeWidth", "fontSize"] as const)
        if (pin.readout[k] != null) pin.readout[k] = px(pin.readout[k]);
    }
    if (pin.card) {
      pin.card = scaledCard(pin.card, px);
      if (pin.card.coordinates?.fontSize != null) pin.card.coordinates.fontSize = px(pin.card.coordinates.fontSize);
    }
    if ((pin.leader || pin.card) && pin.leaderWidth == null) pin.leaderWidth = px(0.85);
    if (pin.dx != null) pin.dx = px(pin.dx);
    pin.dy = px(pin.dy ?? -18);
    if (pin.area) {
      pin.area.rx = px(pin.area.rx);
      pin.area.ry = px(pin.area.ry);
      pin.strokeWidth = px(pin.strokeWidth ?? 1.8);
    } else {
      pin.radius = px(pin.radius ?? 5);
      if (pin.strokeWidth != null) pin.strokeWidth = px(pin.strokeWidth);
    }
  }
  for (const line of m.routes ?? []) {
    line.strokeWidth ??= trackWidth(line);
    scaleBoundary(line, px);
    if (line.tieSpacing != null) line.tieSpacing = px(line.tieSpacing);
    if (line.bend != null) line.bend = px(line.bend);
    if (line.headSize != null || line.arrow) line.headSize = px(line.headSize ?? 8);
  }
  return m;
}

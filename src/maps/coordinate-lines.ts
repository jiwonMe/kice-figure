import {coordinateGrid, coordinateView, gridGuides} from "./coordinate-grid.js";
import {printLabelWidth} from "../print/typography.js";
import type {Graticule, WorldMapMark} from "./world-types.js";
import {withTextOrigin} from "../print/text-source.js";

export function gridDegree({axis, degrees: n}: Graticule) {
  const magnitude = Math.abs(n);
  if (axis === "lat") return magnitude === 90 ? "90°" + (n > 0 ? "N" : "S") : String(magnitude);
  return !n ? "" : magnitude === 180 ? "180°" + (n > 0 ? "E" : "W") : String(magnitude);
}
export function gridLabelSize(m: WorldMapMark) {
  const c = coordinateGrid(m) ?? {};
  const view = coordinateView(m);
  return Math.min((m.fontSize ?? 24) * 0.85, view.h * (c.latitude ?? 30) * 0.54, view.k * (c.longitude ?? 60) * 0.31);
}
/** The origin is labelled once. Latitude numbers follow the prime meridian,
 * longitude numbers follow the equator. A cropped chart keeps its labels
 * inside the visible coordinate range when either axis moves out of view. */
export function coordinateLines(m: WorldMapMark) {
  const c = coordinateGrid(m);
  if (!c) return [];
  const view = coordinateView(m);
  const w = m.width,
    h = m.height;
  const sw = c.strokeWidth ?? 0.85;
  const scaled = gridLabelSize(m);
  return gridGuides(m).flatMap((row, i) => {
    const lat = row.axis === "lat",
      n = row.degrees;
    const fs = row.fontSize ?? c.fontSize ?? scaled;
    const ordinate = lat ? view.y - view.h * n : view.x + view.k * n;
    const limit = lat ? h : w;
    if (ordinate < -1e-5 || ordinate > limit + 1e-5) return [];
    const edge = ordinate < 1e-4 || ordinate > limit - 1e-4;
    const linePath = edge ? "" : lat ? "M0," + ordinate + "H" + w : "M" + ordinate + ",0V" + h;
    const g = withTextOrigin(row, {
      ...row,
      stroke: row.stroke ?? c.stroke ?? "#111111",
      strokeWidth: row.strokeWidth ?? sw * (n ? 1 : 1.22),
      dash: n ? (row.dash ?? c.dash ?? [4 * sw, 3 * sw]) : undefined,
    });
    const text = c.labels === false ? "" : (row.label ?? gridDegree(row));
    const font = row.label ? "kice:serif" : "kice:math";
    const bw = printLabelWidth(text, fs, font);
    const origin = {
      x: lat ? Math.max(0, Math.min(w, view.x)) : ordinate,
      y: lat ? ordinate : Math.max(0, Math.min(h, view.y)),
    };
    const shiftX = lat ? (Math.abs(n) === 90 ? 0 : -(bw * 0.5 + fs * 0.4)) : 0;
    const shiftY = lat ? (!n ? fs * 0.7 : 0) : fs * 0.87;
    const x = (lat ? Math.max(bw * 0.5 + fs * 0.2, origin.x + shiftX) : origin.x) + (row.dx ?? 0);
    const y = (!lat ? Math.min(h - fs * 0.72, origin.y + shiftY) : origin.y + shiftY) + (row.dy ?? 0);
    const label = {x, y, w: bw + fs * 0.3, h: fs * 1.13};
    return [{i, g, fs, text, font, label, grip: origin, linePath, tickPath: "", tickLength: 0, origin}];
  });
}

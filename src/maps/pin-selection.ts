import {dragMap} from "./map-drag.js";
import {fontOf, mapRound, mapSymbols, removeMapItems} from "./map-edit.js";
import type {MapObject} from "./map-places.js";
import type {MapPin} from "./world-types.js";
import {pinCircle} from "./pin-scale.js";
import {pinIndex} from "./map-labels.js";

export function editablePoint(pin: MapPin) {
  return !pin.routeAnchor || !!(pin.label || pin.area || pin.card || pin.placeLabel || pin.readout || pin.symbol !== "none");
}

export function pointSelection(m: MapObject, keys: string[]) {
  if (!keys.length || !m.pins || !keys.every((k) => /^pin:\d+$/.test(k))) return;
  const indices = keys.map(pinIndex);
  if (!indices.every((i) => m.pins?.[i] && editablePoint(m.pins[i]))) return;
  return [...new Set(indices)];
}

export const canChangeSymbol = (m: MapObject, p: MapPin) =>
  !p.windRose && !p.pie && !p.area && !pinCircle(m.pinScale, p);

export function setPointSymbol(m: MapObject, q: MapPin, symbol: NonNullable<MapPin["symbol"]>): Partial<MapPin> {
  if ((q.symbol ?? "dot") === symbol && !q.area) return {};
  return {
    symbol,
    area: undefined,
    ...(symbol === "capital"
      ? {fill: q.symbol === "ring" || q.area ? "#111111" : q.fill, strokeWidth: undefined}
      : symbol === "ring"
        ? {fill: "#ffffff", strokeWidth: Math.max(1.2, q.strokeWidth ?? 0)}
        : q.symbol === "ring" || q.symbol === "capital" || q.area
          ? {fill: "#111111", strokeWidth: 0}
          : {}),
    ...(symbol === "none" && q.dx === 0 && !q.leader ? {dy: 0} : {}),
    ...(symbol !== "none" && q.symbol === "none" && !q.dy && !q.dx
      ? {dy: -mapRound((q.fontSize ?? fontOf(m)) * 1.1)}
      : {}),
  };
}
export function patchPoints(m: MapObject, indices: number[], make: (pin: MapPin, i: number) => Partial<MapPin>) {
  const selected = new Set(indices);
  return {...m, pins: m.pins?.map((pin, i) => (selected.has(i) ? {...pin, ...make(pin, i)} : pin))};
}

const key = (i: number) => "pin:" + i;
export function editPoints(
  m: MapObject,
  indices: number[],
  action: "select" | "remove" | "duplicate" | "capital" | "dot" | "ring" | "latin" | "korean" | "jamo",
) {
  const p = m.pins;
  if (!p?.length || !indices.length || !indices.every((i) => p[i] && editablePoint(p[i]))) return;
  const keys = indices.map(key);
  switch (action) {
    case "select":
      return {next: m, keys: p.flatMap((pin, i) => (editablePoint(pin) ? [key(i)] : []))};
    case "remove":
      return {next: removeMapItems(m, keys), keys: []};
    case "duplicate": {
      const step = fontOf(m);
      // Only copy the selected sites. Their references in routes and cross sections
      // continue to point at the originals.
      const copies = indices.map((i) => {
        const {anchorId, routeAnchor, ...copy} = p[i];
        return copy;
      });
      const picks = copies.map((_, j) => key(p.length + j));
      const start = {...m, pins: p.concat(copies)};
      for (const [x, y] of [
        [step, step],
        [-step, step],
        [step, -step],
        [-step, -step],
      ]) {
        const next = dragMap(start, {part: "point", id: picks[0]}, {x: 0, y: 0}, {x, y}, picks);
        if (
          copies.every((pin, j) => {
            const q = next.pins![p.length + j];
            return pin.lon !== q.lon || pin.lat !== q.lat;
          })
        )
          return {next, keys: picks};
      }
      return;
    }
    case "dot":
    case "ring":
    case "capital":
      if (!indices.every((i) => canChangeSymbol(m, p[i]))) return;
      return {next: patchPoints(m, indices, (q) => setPointSymbol(m, q, action)), keys};
    default: {
      const labels = mapSymbols(m, action, keys.length, keys);
      const byId = new Map(indices.map((i, j) => [i, labels[j]]));
      return {next: patchPoints(m, indices, (_, i) => ({label: byId.get(i)!})), keys};
    }
  }
}

import {mapCardLayout} from "./coordinate-label.js";
import type {MapObject} from "./map-places.js";
import type {CoordinateAxis, CoordinateLabel} from "./world-types.js";
import {mapRound} from "./map-edit.js";
import {arrangeLabels, mapItems, type MapItem} from "./map-labels.js";

export function coordinateLines(item: MapItem) {
  const p = item.pin;
  const style = p?.card?.coordinates;
  if (!p?.card || !style) return;
  const box = mapCardLayout(p.card, p.label, item.size, p);
  const axes: CoordinateAxis[] = style.axis === "both" ? ["lat", "lon"] : [style.axis];
  const rows = box.footerRows!.map((r, i) => ({...r, axis: axes[i], y: item.y + item.dy + r.y}));
  const bottom = item.y + item.dy + box.height / 2;
  return {
    x: item.x + item.dx,
    width: box.width,
    rows,
    style,
    top: bottom - (box.onlyFooter ? box.height : box.footerHeight),
    bottom,
  };
}
export function coordinateLineAt(item: MapItem, y: number) {
  const layout = coordinateLines(item);
  if (!layout || y < layout.top || y > layout.bottom) return;
  const row = layout.rows.length === 1 || y < (layout.rows[0].y + layout.rows[1].y) / 2 ? 0 : 1;
  return layout.rows[row].axis;
}

/** Place new callouts once. Editing the format preserves hand-placed positions and docks. */
export function coordinateCards(
  m: MapObject,
  items: MapItem[],
  ids: string[],
  patch?: Partial<CoordinateLabel>,
): MapObject {
  if (!m.pins) return m;
  const wanted = new Set(ids);
  const added: string[] = [];
  const byId = new Map(items.map((q) => [q.id, q]));
  const pins = m.pins.map((pin, i) => {
    const id = "pin:" + i;
    if (!wanted.has(id)) return pin;
    if (!patch) {
      if (!pin.card?.coordinates) return pin;
      const {coordinates, ...card} = pin.card;
      return {...pin, card};
    }
    const fs = byId.get(id)?.size ?? pin.fontSize ?? m.fontSize ?? 18;
    const coordinates: CoordinateLabel = {axis: "both", ...pin.card?.coordinates, ...patch};
    if (pin.card) return {...pin, card: {...pin.card, coordinates}};
    added.push(id);
    return {
      ...pin,
      leader: true,
      card: {
        width: mapRound(fs * 5.4),
        paddingX: mapRound(fs * 0.35),
        paddingY: mapRound(fs * 0.25),
        align: "center" as const,
        fill: "#e6e6e6",
        strokeWidth: mapRound(Math.max(0.4, fs * 0.052)),
        connector: "elbow" as const,
        coordinates,
      },
    };
  });
  const updated = {...m, pins};
  if (!added.length) return updated;
  const refreshed = items.filter((q) => !q.pin).concat(mapItems(updated, []));
  return arrangeLabels(updated, refreshed, added, {cards: true});
}

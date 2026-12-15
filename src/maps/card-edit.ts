import {categoryKey} from "./categories/key.js";
import {mapEnvelope} from "./map-envelope.js";
import {windKey, windLayout} from "./wind/geometry.js";
import {pieBounds, pieKey} from "./pie-geometry.js";
import {graticuleLayout, captionBounds} from "./graticule-layout.js";
import {mapCardLayout} from "./coordinate-label.js";
import {mapRound} from "./map-edit.js";
import {changeLabels, occupiedLabelBox, type LabelChange, type MapItem} from "./map-labels.js";
import type {MapObject} from "./map-places.js";
import type {CardStyle} from "../diagrams/card-types.js";

// Order determines badge numbers. Position by geographic order separately,
// so numbering a westbound journey does not cross all the leader lines.
export function linkCards(m: MapObject, items: MapItem[], ids: string[], reflow = false) {
  const index = new Map(ids.map((id, i) => [id, i]));
  const targets = items.filter((q) => index.has(q.id));
  if (!targets.length) return m;
  const rows = new Map<string, LabelChange>();
  const top = targets.filter((q) => q.y < m.height / 2).sort((a, b) => a.x - b.x);
  const bottom = targets.filter((q) => q.y >= m.height / 2).sort((a, b) => a.x - b.x);
  for (const list of [top, bottom])
    list.forEach((q, i) => {
      if (q.row.card && !reflow) return;
      const s = q.size;
      const width = Math.max(s * 4, Math.min(s * 9.8, (m.width - s * 1.5) / Math.max(2, list.length) - s * 0.75));
      const card = {
        width: mapRound(width),
        corner: mapRound(0.42 * s),
        strokeWidth: mapRound(Math.max(0.3, s * 0.055)),
        badge: String(index.get(q.id)! + 1),
        ...q.row.card,
      };
      const label = q.row.label ?? "";
      const box = mapCardLayout(card, label, s, q.pin);
      const at = Math.max(
        box.width / 2 + s * 0.5,
        Math.min(m.width - box.width / 2 - s * 0.5, list.length === 1 ? q.x : ((i + 0.5) * m.width) / list.length),
      );
      const h = box.height / 2 + s * 0.8;
      const y = list === top ? Math.min(q.y - h, h) : Math.max(q.y + h, m.height - h);
      rows.set(q.id, {card, label, leader: true, dx: mapRound(at - q.x), dy: mapRound(y - q.y)});
    });
  return changeLabels(m, [...rows.keys()], (id) => rows.get(id)!);
}
export function patchCards(
  m: MapObject,
  items: MapItem[],
  ids: string[],
  patch: (c: CardStyle, i: number) => Partial<CardStyle>,
) {
  const cards = new Map(items.filter((q) => q.row.card).map((q) => [q.id, q.row.card!]));
  return changeLabels(
    m,
    ids.filter((id) => cards.has(id)),
    (id, i) => {
      const c = cards.get(id)!;
      return {card: {...c, ...patch(c, i)}};
    },
  );
}
export function cardViewport(m: MapObject, items: MapItem[]) {
  let w = m.width,
    h = m.height;
  function include(b: {x: number; y: number; width: number; height: number}) {
    w = Math.max(w, m.width - 2 * b.x, 2 * (b.x + b.width) - m.width);
    h = Math.max(h, m.height - 2 * b.y, 2 * (b.y + b.height) - m.height);
  }
  if (m.type === "koreaMap") {
    for (const q of m.lenses ?? [])
      include({x: q.x - q.radius, y: q.y - q.radius, width: 2 * q.radius, height: 2 * q.radius});
  }
  const category = categoryKey(m);
  if (category) include(category.box);
  const key = pieKey(m.pieStyle);
  if (key) include(key.box);
  const wind = windKey(m.windStyle);
  if (wind) include(wind.box);
  for (const q of items) {
    if (q.pin?.windRose && m.windStyle) include(windLayout(m.windStyle, q.pin.windRose, q).box);
    if (q.pin?.pie && m.pieStyle) include(pieBounds(m.pieStyle, q.pin.pie, q));
    if (!q.row.card && !q.pin?.readout) continue;
    const b = occupiedLabelBox(q);
    const badge = q.row.card && mapCardLayout(q.row.card, q.row.label ?? "", q.size, q.pin).badge;
    if (badge) {
      w = Math.max(w, 2 * (Math.abs(q.x + q.dx + badge.x - m.width / 2) + badge.r));
      h = Math.max(h, 2 * (Math.abs(q.y + q.dy + badge.y - m.height / 2) + badge.r));
    }
    // Keep the projection centre fixed when the user drags a note outside.
    include(b);
  }
  if (m.type === "worldMap")
    for (const {text, label} of graticuleLayout(m)) {
      if (!text) continue;
      const span = captionBounds(label.w, label.h, label.angle);
      w = Math.max(w, 2 * Math.abs(label.x - m.width / 2) + span.w);
      h = Math.max(h, 2 * Math.abs(label.y - m.height / 2) + span.h);
    }
  if (m.type === "worldMap" && m.enlargements?.length) {
    const b = mapEnvelope(m, w, h);
    return {w: b.width, h: b.height, dx: (m.width - b.width) / 2 - b.x, dy: (m.height - b.height) / 2 - b.y};
  }
  return {w, h, dx: 0, dy: 0};
}

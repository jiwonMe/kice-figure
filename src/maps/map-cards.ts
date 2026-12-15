import {captionMarks} from "./map-symbols.js";
import {placeOffset} from "./place-label.js";
import type {Mark} from "vega";
import {validateWind} from "./wind/model.js";
import {paintWind, windLegendMarks} from "./wind/paint.js";
import {validatePies} from "./pin-pie.js";
import {paintPie, pieLegendMarks} from "./pie-render.js";
import type {MapObject} from "./map-places.js";
import {DiagramPainter} from "../graphics/diagram.js";
import {paintReadout} from "./pin-readout.js";
import {coordinateFooter} from "./coordinate-label.js";
import {paintCard} from "../diagrams/card.js";
import type {CardStyle} from "../diagrams/card-types.js";
import type {MapRegion} from "./map-regions.js";
import type {MapPin} from "./world-types.js";

export function scaledCard(c: CardStyle, px: (n: number) => number) {
  const copy = {...c, strokeWidth: px(c.strokeWidth ?? 1)};
  for (const k of [
    "width",
    "height",
    "paddingX",
    "paddingRight",
    "paddingY",
    "leading",
    "titleSize",
    "titleGap",
    "leaderHalo",
    "corner",
    "badgeX",
    "badgeY",
    "badgeRadius",
    "blankWidth",
    "tailWidth",
  ] as const) {
    if (c[k] !== undefined) copy[k] = px(c[k]!);
  }
  return copy;
}

// Geography is clipped at the neatline, callouts may deliberately overhang.
// All leaders are below all frames, so a line never crosses a neighbouring word.
export class MapCards {
  constructor(private readonly m: MapObject) {
    validatePies(m);
    validateWind(m);
  }
  private wires = new DiagramPainter(1);
  private boxes = new DiagramPainter(1);
  add(q: MapPin | MapRegion, x: number, y: number, size: number) {
    if (!Number.isFinite(x + y)) return;
    if ("lon" in q && q.windRose && this.m.windStyle) paintWind(this.m.windStyle, q, x, y, this.wires, this.boxes);
    if ("lon" in q && q.pie && this.m.pieStyle) paintPie(this.m.pieStyle, q, x, y, this.wires, this.boxes);
    if ("lon" in q && q.readout) paintReadout(this.boxes, q, x + (q.dx ?? 0), y + (q.dy ?? -18), q.fontSize ?? size);
    if ("lon" in q && q.placeLabel) {
      const at = placeOffset(q, size);
      captionMarks(
        this.boxes.marks,
        q.placeLabel,
        q.placeLabel.text,
        "text",
        x + at.dx,
        y + at.dy,
        at.size,
        this.m.stroke ?? "#111111",
        at.size * 0.15,
      );
    }
    if (!q.card || q.label == null) return;
    const pin = "lon" in q;
    const dx = q.dx ?? 0,
      dy = q.dy ?? (pin ? -18 : 0);
    const fs = q.fontSize ?? size;
    const c = q.card;
    const radius = pin ? (q.symbol === "none" || q.area ? 0 : (q.radius ?? 5)) : (q.radius ?? 0);
    paintCard(
      this.boxes,
      c,
      {x: x + dx, y: y + dy},
      {text: q.label, fontSize: fs, color: q.labelFill, owner: q, key: "label"},
      q.leader === false ? undefined : {x: -dx, y: -dy, radius, strokeWidth: q.leaderWidth ?? 0.85},
      this.wires,
      pin ? coordinateFooter(q, fs) : undefined,
    );
  }
  get marks() {
    return [
      ...this.wires.marks,
      ...this.boxes.marks,
      ...pieLegendMarks(this.m.pieStyle),
      ...windLegendMarks(this.m.windStyle),
    ];
  }
  get active() {
    return this.boxes.marks.length > 0 || !!this.m.pieStyle?.legend || !!this.m.windStyle?.legend;
  }
  world(marks: Mark[], width: number, height: number, localClip = false): Mark[] {
    if (!this.active && !localClip) return marks;
    return [
      {type: "group", clip: true, encode: {update: {width: {value: width}, height: {value: height}}}, marks},
      ...this.marks,
    ];
  }
}

import { t } from "../i18n/index.js";
import type {DiagramPoint as Point} from "../graphics/diagram-types.js";
import {measurement, mid, onImage, onPage, plateGeometry} from "./bitmap-geometry.js";
import type {BitmapPlateMark as Plate, PlateNote, PlateTool} from "./bitmap-types.js";
export const plateLabels: Record<PlateTool, string> = {
  label: t("글자"),
  leader: t("지시선"),
  point: t("점"),
  line: t("보조선"),
  arrow: t("화살표"),
  dimension: t("치수선"),
  box: t("사각 강조틀"),
  ellipse: t("원형 강조틀"),
};
export type Size = {width: number; height: number};
export type GripKey = "a" | "b" | "via" | "offset" | "move";
export const plateLabel = (n: PlateNote) => ("text" in n && n.text.trim()) || plateLabels[n.kind];
export function fitPlate(page: Size, source: Size, url: string, center?: Point): Plate {
  const scale = Math.min((page.width * 0.84) / source.width, (page.height * 0.84) / source.height);
  const width = source.width * scale,
    height = source.height * scale,
    unit = Math.max(0.4, Math.min(page.width / 660, page.height / 353));
  return {
    type: "bitmapPlate",
    url,
    x: (center?.x ?? page.width / 2) - width / 2,
    y: (center?.y ?? page.height / 2) - height / 2,
    width,
    height,
    fontSize: Math.round(unit * 180) / 10,
    strokeWidth: Math.round(unit * 115) / 100,
    notes: [],
  };
}
export function replaceArt(plate: Plate, source: Size, url: string): Plate {
  const {width: w, height: h} = plate;
  const scale = Math.min(w / source.width, h / source.height);
  const width = source.width * scale,
    height = source.height * scale;
  return {...plate, url, width, height, x: plate.x + (w - width) / 2, y: plate.y + (h - height) / 2};
}
export function resizePlate(m: Plate, corner: Point, uniform = true): Plate {
  const min = Math.min(12, m.width, m.height);
  let {x: width, y: height} = corner;
  if (uniform) {
    const scale = Math.max(
      min / Math.min(m.width, m.height),
      (m.width * width + m.height * height) / (m.width ** 2 + m.height ** 2),
    );
    width = m.width * scale;
    height = m.height * scale;
  }
  return {...m, width: Math.max(min, width), height: Math.max(min, height)};
}
/** Constrain in page pixels, not image fractions on a non-square bitmap. */
export function constrain(from: Point, to: Point, square = false) {
  const dx = to.x - from.x,
    dy = to.y - from.y;
  if (square) {
    const side = Math.max(Math.abs(dx), Math.abs(dy));
    return {x: from.x + (dx < 0 ? -side : side), y: from.y + (dy < 0 ? -side : side)};
  }
  const angle = (Math.round((Math.atan2(dy, dx) * 4) / Math.PI) * Math.PI) / 4;
  const len = dx * Math.cos(angle) + dy * Math.sin(angle);
  return {x: from.x + len * Math.cos(angle), y: from.y + len * Math.sin(angle)};
}
export function insertNote(m: Plate, kind: PlateTool, start: Point, end: Point, text = "A", shift = false): PlateNote {
  const a = onImage(m, start),
    size = m.fontSize ?? 18;
  const click = Math.hypot(start.x - end.x, start.y - end.y) < 0.1;
  const shape = kind === "ellipse" || kind === "box";
  if (kind === "point" || kind === "label")
    return kind === "point" ? {kind, ...a} : {kind, ...a, text, halo: size * 0.13};
  if (click)
    end = {
      x: start.x + (start.x < m.width * 0.5 ? 1 : -1) * size * 4,
      y: start.y + (shape ? size * 2.4 : kind === "leader" ? (start.y < m.height * 0.25 ? 1 : -1) * size * 2.5 : 0),
    };
  const b = onImage(m, shift ? constrain(start, end, shape) : end);
  if (kind === "leader") return {kind, a, b, text, tip: "dot", halo: size * 0.095};
  if (kind === "dimension") return {kind, a, b, text, halo: size * 0.07};
  if (kind === "line") return {kind, a, b, dash: [size * 0.23, size * 0.17]};
  return {kind, a, b};
}
export function shiftNote(m: Plate, n: PlateNote, dx: number, dy: number): PlateNote {
  const move = (p: Point) => {
    const q = onPage(m, p);
    return onImage(m, {x: q.x + dx, y: q.y + dy});
  };
  if ("a" in n) return {...n, a: move(n.a), b: move(n.b), ...("via" in n && n.via && {via: move(n.via)})};
  return {...n, ...move(n)};
}
export function bendNote(m: Plate, n: PlateNote, kind: "straight" | "elbow" | "curve"): PlateNote {
  if (n.kind !== "leader" && n.kind !== "line" && n.kind !== "arrow") return n;
  const {via, curve, ...straight} = n;
  if (kind === "straight") return straight;
  const a = onPage(m, n.a),
    b = onPage(m, n.b);
  const c = mid(a, b),
    distance = Math.hypot(a.x - b.x, a.y - b.y);
  const fs = m.fontSize ?? 18;
  const next =
    kind === "curve"
      ? {x: c.x + (b.y - a.y) * 0.28, y: c.y - (b.x - a.x) * 0.28}
      : {
          x:
            b.x +
            Math.sign(a.x - b.x) *
              Math.min(
                distance * 0.76,
                Math.max(Math.abs(a.x - b.x) * 0.58, fs * (n.kind === "leader" ? n.text.length * 0.51 + 1.18 : 1)),
              ),
          y: b.y,
        };
  return {...straight, via: onImage(m, next), curve: kind === "curve"};
}
export function dragNote(m: Plate, n: PlateNote, key: GripKey, dx: number, dy: number, shift = false): PlateNote {
  if (n.locked) return n;
  if (key === "move" || !("a" in n)) {
    if (shift) Math.abs(dx) > Math.abs(dy) ? (dy = 0) : (dx = 0);
    return shiftNote(m, n, dx, dy);
  }
  const a = onPage(m, n.a),
    b = onPage(m, n.b);
  if (key === "offset" && n.kind === "dimension") {
    const d = n.offset ?? (n.fontSize ?? m.fontSize ?? 18) * 1.24;
    const u = measurement(a, b, d).n;
    const length = d + dx * u.x + dy * u.y;
    return {...n, offset: shift ? Math.round(length / 5) * 5 : Math.round(length * 1000) / 1000};
  }
  const from = key === "a" ? a : key === "b" ? b : "via" in n && n.via ? onPage(m, n.via) : undefined;
  if (!from) return n;
  let q = {x: from.x + dx, y: from.y + dy};
  if (shift) q = constrain(key === "a" ? b : key === "b" ? a : from, q, n.kind === "ellipse" || n.kind === "box");
  const out = {...n, [key]: onImage(m, q)};
  if (key === "b" && out.kind === "leader" && out.via && !out.curve && Math.abs(out.via.y - n.b.y) < 0.00001)
    out.via = {...out.via, y: out.b.y};
  return out;
}
export function noteGrips(m: Plate, n: PlateNote) {
  const {a, b, via, offset} = plateGeometry(m, n).grips;
  const points: {key: GripKey; pt: Point; name: string}[] = [];
  if (b) {
    points.push(
      {key: "a", pt: a, name: t(n.kind === "leader" ? "가리키는 곳" : "시작점")},
      {key: "b", pt: b, name: t(n.kind === "leader" ? "글자 위치" : "끝점")},
    );
    if (via) points.push({key: "via", pt: via, name: t("curve" in n && n.curve ? "곡률" : "꺾임")});
    if (offset) points.push({key: "offset", pt: offset, name: t("치수선 간격")});
  } else points.push({key: "a", pt: a, name: t(n.kind === "point" ? "점 위치" : "글자 위치")});
  return points;
}
export function noteIndex(m: Plate, id: string) {
  const match = /^note:(\d+)$/.exec(id);
  const index = match ? Number(match[1]) : -1;
  return m.notes[index] && !m.notes[index].locked && !m.notes[index].hidden ? index : -1;
}
export function removePlatePart(m: Plate, id: string) {
  const index = noteIndex(m, id);
  return index < 0 ? m : {...m, notes: m.notes.filter((_, i) => i !== index)};
}

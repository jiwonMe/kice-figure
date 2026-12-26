import { t } from "../i18n/index.js";
import type {MapPin} from "./world-types.js";
import type {MapObject} from "./map-places.js";
import {placeOffset} from "./place-label.js";
import {extent} from "./map-leader.js";
import {pinCircle} from "./pin-scale.js";

type Point = {x: number; y: number};
export type PinGauge = {
  part: "pinSize" | "pinCore";
  at: Point;
  direction: Point;
  title: string;
  value: string;
  stem: number;
  cursor: "ew-resize" | "ns-resize";
};

export const coreTrack = 32;
const round = (v: number) => Math.round(v * 1000) / 1000;

function sizedPin(m: MapObject, pin: MapPin) {
  return !pin.area && !pin.pie && !pin.windRose && pin.symbol !== "none" && !pinCircle(m.pinScale, pin);
}

/** Keep tiny glyphs easy to grab without covering the point used for movement. */
export function pinGauges(m: MapObject, pin: MapPin, p: Point, u: number): PinGauge[] {
  if (!sizedPin(m, pin)) return [];
  const r = pin.radius ?? 5;
  const dx = pin.dx ?? 0,
    dy = pin.dy ?? -18;
  // Check the complete range of the inner-dot control so it cannot jump
  // from one side to the other as its value changes.
  const fs = m.fontSize ?? (m.type === "worldMap" ? 24 : 18);
  const name = pin.placeLabel ?? (!pin.card && pin.label ? pin : undefined);
  const at = pin.placeLabel ? placeOffset(pin, fs) : {dx, dy, size: pin.fontSize ?? fs};
  const b = name ? extent("text" in name ? name.text : pin.label, at.size, name, name.labelAngle) : undefined;
  function avoid(sign: number, vertical: boolean) {
    if (!b) return sign;
    const edge = vertical ? p.y : p.x;
    const max = vertical ? m.height : m.width;
    const outer = r + (vertical ? 14 + coreTrack : 10) * u;
    const off = (vertical ? at.dy : at.dx) * sign,
      across = vertical ? at.dx : at.dy;
    const rad = (vertical ? b.height : b.width) / 2 + 9 * u;
    const half = (vertical ? b.width : b.height) / 2 + 9 * u;
    if (Math.abs(across) >= half || off <= 0 || off - rad > outer || off + rad < r + 10 * u) return sign;
    if ((sign > 0 ? edge : max - edge) < outer + 9 * u) return sign;
    return -sign;
  }
  const room = r + 24 * u;
  const side = avoid(p.x + room > m.width ? -1 : p.x >= room && pin.label && dx > Math.abs(dy) ? -1 : 1, false);
  const pad = 10;
  const result: PinGauge[] = [
    {
      part: "pinSize",
      at: {x: p.x + side * (r + pad * u), y: p.y},
      direction: {x: side, y: 0},
      title: t("점 반경 · Shift 정수 단위"),
      value: String(round(r)),
      stem: pad,
      cursor: "ew-resize",
    },
  ];
  if (pin.symbol === "capital") {
    const ratio = pin.coreRatio ?? 0.56,
      h = room + coreTrack * u;
    const sign = avoid(
      p.y + h > m.height && p.y > m.height / 2 ? -1 : p.y >= h && pin.label && dy > Math.abs(dx) ? -1 : 1,
      true,
    );
    const stem = 14 + ratio * coreTrack;
    result.push({
      part: "pinCore",
      at: {x: p.x, y: p.y + sign * (r + stem * u)},
      direction: {x: 0, y: sign},
      title: t("안쪽 점 비율 · Shift 10% 단위"),
      value: Math.round(ratio * 100) + "%",
      stem,
      cursor: "ns-resize",
    });
  }
  return result;
}

export function resizePins(
  m: MapObject,
  ids: string[],
  part: PinGauge["part"],
  delta: number,
  scale: number,
  shift: boolean,
  precise: boolean,
): MapObject {
  if (!m.pins || !delta || !Number.isFinite(delta)) return m;
  const keys = new Set(ids);
  let touched = false;
  const pins = m.pins.map((p, i) => {
    if (!keys.has("pin:" + i) || !sizedPin(m, p)) return p;
    const gain = precise ? 0.15 : 1;
    if (part === "pinCore") {
      if (p.symbol !== "capital") return p;
      const next = (p.coreRatio ?? 0.56) + (delta * scale * gain) / coreTrack;
      const coreRatio = Math.max(0, Math.min(1, shift ? Math.round(next * 10) / 10 : round(next)));
      if (coreRatio === (p.coreRatio ?? 0.56)) return p;
      touched = true;
      return {...p, coreRatio};
    }
    const next = (p.radius ?? 5) + delta * gain;
    const radius = Math.max(shift ? 1 : 0.1, Math.min(32768, shift ? Math.round(next) : round(next)));
    if (radius === (p.radius ?? 5)) return p;
    touched = true;
    return {...p, radius};
  });
  return touched ? {...m, pins} : m;
}

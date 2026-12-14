import type {OffsetLabel} from "../../graphics/diagram-label.js";
import type {RouteRow} from "./types.js";

/** Keep e.g. "7.2㎞" distinct from "7.2 km" for print, while allowing
 * equivalent typography to participate in the same total. */
export function readLeg(label?: OffsetLabel) {
  const m = label?.text.trim().match(/^((?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?)(\s*(?:km|㎞|m|분|시간|초)?)$/i);
  if (!m) return;
  const n = Number(m[1].replaceAll(",", ""));
  if (!Number.isFinite(n) || n <= 0) return;
  return {n, suffix: m[2], unit: m[2].trim().toLowerCase().replace("㎞", "km")};
}

export function routeWeights(row: RouteRow) {
  const parsed = row.stops.slice(1).map((q) => readLeg(q.distance));
  if (parsed.some((p) => !p || p.unit !== parsed[0]?.unit)) return;
  return parsed.map((p) => p!.n);
}

function formatted(n: number, suffix: string) {
  const text = Number(n.toPrecision(13)).toString();
  if (text.includes("e") || !Number.isFinite(n) || n <= 0) return;
  return text + suffix;
}
export function routeTotal(row: RouteRow) {
  const weights = routeWeights(row);
  if (weights)
    return formatted(
      weights.reduce((a, v) => a + v, 0),
      readLeg(row.stops[1].distance)!.suffix,
    );
}
/** A named distance or mixed units cannot be split reliably. Leave them
 * on the arriving stop and leave the new leg blank for the author. */
export function splitLeg(q?: OffsetLabel, t = 0.5) {
  const d = readLeg(q);
  if (!d || t <= 0 || t >= 1) return;
  const first = formatted(d.n * t, d.suffix),
    second = formatted(d.n * (1 - t), d.suffix);
  if (!first || !second) return;
  return [
    {...q, text: first},
    {...q, text: second},
  ];
}
export function mergeLeg(a?: OffsetLabel, b?: OffsetLabel) {
  if (!a?.text) return b;
  if (!b?.text) return a;
  const x = readLeg(a),
    y = readLeg(b);
  const sum = x && y && x.unit === y.unit && formatted(x.n + y.n, y.suffix);
  return {...b, text: sum || a.text + " + " + b.text};
}

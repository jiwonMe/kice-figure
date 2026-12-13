import type {CoordinateAxis, CoordinateLabel, MapPin} from "./world-types.js";
import {cardLayout, type CardFooter} from "../diagrams/card-layout.js";
import type {CardStyle} from "../diagrams/card-types.js";

export function coordinateDigits({digits, format}: CoordinateLabel) {
  return digits ?? (format === "decimal" ? 4 : 0);
}

/** Round the total seconds (or minutes) first so 59.9999 carries into the next unit. */
export function formatCoordinate(value: number, axis: CoordinateAxis, style: CoordinateLabel) {
  const format = style.format ?? "dms";
  const decimals = coordinateDigits(style);
  const unit = 10 ** decimals;
  const parts = format === "decimal" ? 1 : format === "dm" ? 60 : 3600;
  const n = Math.round(Math.abs(value) * parts * unit);
  const degrees = Math.floor(n / (parts * unit));
  const suffix = !n ? "" : axis === "lon" ? (value < 0 ? "W" : "E") : value < 0 ? "S" : "N";
  const pair = (v: number) => String(v).padStart(2, "0");
  const last = (v: number) => (v / unit).toFixed(decimals).padStart(decimals ? decimals + 3 : 2, "0");
  if (format === "decimal") return (n / unit).toFixed(decimals) + "°" + suffix;
  const remainder = n % (60 * unit);
  if (format === "dm") return degrees + "° " + last(remainder) + "′" + suffix;
  return degrees + "° " + pair(Math.floor(n / (60 * unit)) % 60) + "′ " + last(remainder) + "″" + suffix;
}

export function coordinateFooter(pin: MapPin | undefined, fs: number): CardFooter | undefined {
  const style = pin?.card?.coordinates;
  if (!style || !pin) return;
  const axes = style.axis === "both" ? (["lat", "lon"] as const) : [style.axis];
  const lines = axes.map((axis) => formatCoordinate(pin[axis], axis, style));
  return {lines, size: style.fontSize ?? fs * 0.84};
}

/** The editor, hit tests, leader docks and renderer all reserve the same footer. */
export function mapCardLayout(c: CardStyle, text: string, fs: number, pin?: MapPin) {
  return cardLayout(c, text, fs, coordinateFooter(pin, fs));
}

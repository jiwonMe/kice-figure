import type {CoordinateAxis} from "./world-types.js";

const direction = {E: 1, W: -1, N: 1, S: -1};
const local: Record<string, string> = {동경: "E", 서경: "W", 북위: "N", 남위: "S"};

/** Spreadsheet and field input. Require a consistent axis, direction and unit order. */
export function parseCoordinate(raw: string, axis: CoordinateAxis): number | undefined {
  // Spreadsheets may serialize small decimal degrees as 1E-7.
  if (/^[+-]?(?:\d+\.?\d*|\.\d+)[eE][+-]?\d+$/.test(raw.trim())) {
    const n = Number(raw);
    return Math.abs(n) <= (axis === "lon" ? 180 : 90) ? n : undefined;
  }
  let value = raw
    .trim()
    .toUpperCase()
    .replace(/[−－]/g, "-")
    .replace(/동경|서경|북위|남위/g, (d) => local[d]);
  const dirs = value.match(/[NSEW]/g);
  if (dirs && (dirs.length !== 1 || !/^[NSEW]|[NSEW]$/.test(value))) return;
  const dir = dirs?.[0] as keyof typeof direction | undefined;
  if (dir && (axis === "lon" ? !/[EW]/.test(dir) : !/[NS]/.test(dir))) return;
  value = value
    .replace(/[NSEW]/g, "")
    .trim()
    .replace(/[º도]/g, "°")
    .replace(/['’‘분]/g, "′")
    .replace(/′′|["”초]/g, "″");
  const m = value.match(
    /^([+-]?)(\d+(?:\.\d+)?|\.\d+)(?:\s*°(?:\s*(\d+(?:\.\d+)?)\s*′(?:\s*(\d+(?:\.\d+)?)\s*″)?)?)?$/,
  );
  if (!m) return;
  const [, sign, deg, minutes, seconds] = m;
  if ((minutes && deg.includes(".")) || (seconds && minutes.includes("."))) return;
  const min = Number(minutes ?? 0),
    s = Number(seconds ?? 0);
  if (min >= 60 || s >= 60) return;
  const magnitude = minutes ? (Number(deg) * 3600 + min * 60 + s) / 3600 : Number(deg);
  if (magnitude > (axis === "lon" ? 180 : 90)) return;
  const factor = sign === "-" ? -1 : 1;
  if (dir && sign && factor !== direction[dir]) return;
  return magnitude ? magnitude * (dir ? direction[dir] : factor) : 0;
}

import {createHash} from "node:crypto";
import {readFileSync} from "node:fs";
import {resolve} from "node:path";

const base = "https://raw.githubusercontent.com/nvkelso/natural-earth-vector/v5.1.2/geojson/";
const checksums = {
  admin_0_countries: "239eec57ac17f100a11e2536cffc56752c318b50ae765b0918ff7aab4ce8f255",
  admin_1_states_provinces_lakes: "ff5e330cf097a639cc413ab849814d605ba76307235e3a9eba5d1aa0491beba1",
  admin_1_states_provinces: "22d0e3ad85eb3e27f17cabf8ba2d50e554fbc27a87796ff891d958185da62fb5",
  populated_places: "9b8e3de09048ef00dfc70357dbb9fa324493f214b5e0ae4daf1aa79a8d10116b",
  lakes: "2d036f53dedec578001c5c30c2959ee7d4eebc1306900fa4367c49929ec8f2d9",
  rivers_lake_centerlines: "bb854a900ecbd3b408df46d5e16e3e0f974ba55993f9d8b5c26e855273c0905a",
};
export async function read(key) {
  const name = "ne_10m_" + key + ".geojson";
  const data = process.argv[2]
    ? readFileSync(resolve(process.argv[2], name))
    : Buffer.from(await (await fetch(base + name)).arrayBuffer());
  if (createHash("sha256").update(data).digest("hex") !== checksums[key])
    throw Error("Source checksum mismatch for " + name);
  return JSON.parse(data.toString("utf8")).features.filter((f) => f.geometry);
}
const accuracy = 10000;
export const fixed = (x) => Math.round(x * accuracy) / accuracy;

// Douglas–Peucker simplification in angular units for the optional context layers.
// Preserve the original shoreline data in world-atlas; quantize to 1/10000°.
export function simplify(line, tolerance) {
  const keep = [line[0]];
  function part(a, b) {
    const [x, y] = line[a],
      dx = line[b][0] - x,
      dy = line[b][1] - y;
    let max = tolerance * tolerance,
      pivot;
    for (let i = a + 1; i < b; i++) {
      const u = line[i][0] - x,
        v = line[i][1] - y;
      const t = Math.max(0, Math.min(1, (u * dx + v * dy) / (dx * dx + dy * dy || 1)));
      const d = (u - t * dx) ** 2 + (v - t * dy) ** 2;
      if (d > max) {
        max = d;
        pivot = i;
      }
    }
    if (pivot !== undefined) {
      part(a, pivot);
      part(pivot, b);
    } else keep.push(line[b]);
  }
  part(0, line.length - 1);
  return keep;
}
// Signed delta varints with the standard encoded polyline alphabet, lon first.
export function encode(line) {
  let result = "",
    x = 0,
    y = 0;
  function add(n) {
    let v = (n << 1) ^ (n >> 31);
    while (v >= 32) {
      result += String.fromCharCode(95 + (v & 31));
      v >>>= 5;
    }
    result += String.fromCharCode(63 + v);
  }
  for (const [lon, lat] of line) {
    const u = Math.round(lon * accuracy),
      v = Math.round(lat * accuracy);
    add(u - x);
    add(v - y);
    x = u;
    y = v;
  }
  return result;
}

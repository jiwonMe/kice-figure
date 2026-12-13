// Run with an optional directory of original GeoJSON files to rebuild offline.
import {createHash} from "node:crypto";
import {readFileSync, writeFileSync} from "node:fs";
import {resolve} from "node:path";
import {geoArea} from "d3-geo";

const root = new URL("../../src/maps/data/", import.meta.url);
const base = "https://raw.githubusercontent.com/nvkelso/natural-earth-vector/v5.1.2/geojson/";
const checksums = {
  populated_places: "9b8e3de09048ef00dfc70357dbb9fa324493f214b5e0ae4daf1aa79a8d10116b",
  lakes: "2d036f53dedec578001c5c30c2959ee7d4eebc1306900fa4367c49929ec8f2d9",
  rivers_lake_centerlines: "bb854a900ecbd3b408df46d5e16e3e0f974ba55993f9d8b5c26e855273c0905a",
};
async function read(key) {
  const name = "ne_10m_" + key + ".geojson";
  const data = process.argv[2]
    ? readFileSync(resolve(process.argv[2], name))
    : Buffer.from(await (await fetch(base + name)).arrayBuffer());
  if (createHash("sha256").update(data).digest("hex") !== checksums[key])
    throw Error("Source checksum mismatch for " + name);
  return JSON.parse(data.toString("utf8")).features.filter((f) => f.geometry);
}
function write(name, rows) {
  const text = "[\n" + rows.map((row) => "  " + JSON.stringify(row)).join(",\n") + "\n]\n";
  console.log(name, rows.length, Buffer.byteLength(text));
  writeFileSync(new URL(name + ".json", root), text);
}
const accuracy = 10000;
const fixed = (x) => Math.round(x * accuracy) / accuracy;
const places = (await read("populated_places")).sort(
  (a, b) => a.properties.SCALERANK - b.properties.SCALERANK || b.properties.POP_MAX - a.properties.POP_MAX,
);
write(
  "cities",
  places.map(({properties: p, geometry: g}) => [
    p.NAME_KO,
    p.NAME,
    p.ISO_A2,
    fixed(g.coordinates[0]),
    fixed(g.coordinates[1]),
    p.FEATURECLA.startsWith("Admin-0") ? 1 : 0,
  ]),
);

// Douglas–Peucker simplification in angular units for the optional context layers.
// Preserve the original shoreline data in world-atlas; quantize to 1/10000°.
function simplify(line, tolerance) {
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
function encode(line) {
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
function rings(coordinates, tolerance) {
  const result = [];
  for (const [i, ring] of coordinates.entries()) {
    const keep = simplify(ring, tolerance);
    if (keep.length < 4) {
      if (!i) return [];
      continue;
    }
    const area = geoArea({type: "Polygon", coordinates: [keep]});
    if (area > 2 * Math.PI !== !!i) keep.reverse();
    result.push(encode(keep));
  }
  return result;
}
const rivers = await read("rivers_lake_centerlines");
write(
  "rivers",
  rivers.map(({properties: p, geometry: g}) => [
    p.scalerank,
    p.name_en || p.name || "",
    g.coordinates.map((line) => encode(simplify(line, 0.016))),
  ]),
);
const lakes = await read("lakes");
write(
  "lakes",
  lakes.flatMap(({properties: p, geometry: g}) =>
    (g.type === "MultiPolygon" ? g.coordinates : [g.coordinates])
      .map((poly) => [p.scalerank, p.name_ko || p.name || "", rings(poly, 0.012)])
      .filter((q) => q[2].length),
  ),
);

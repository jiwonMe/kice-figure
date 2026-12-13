// Run with an optional directory of original GeoJSON files to rebuild offline.
import {writeFileSync} from "node:fs";
import {geoArea} from "d3-geo";
import {read, encode, simplify, fixed} from "./natural-earth.mjs";
const root = new URL("../../src/maps/data/", import.meta.url);
function write(name, rows) {
  const text = "[\n" + rows.map((row) => "  " + JSON.stringify(row)).join(",\n") + "\n]\n";
  console.log(name, rows.length, Buffer.byteLength(text));
  writeFileSync(new URL(name + ".json", root), text);
}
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

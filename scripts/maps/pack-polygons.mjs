import {writeFileSync} from "node:fs";
import {geoArea, geoBounds} from "d3-geo";
import {topology} from "topojson-server";
import {feature} from "topojson-client";
import {encode, simplify, fixed} from "./natural-earth.mjs";

export const dest = new URL("../../src/maps/data/divisions/", import.meta.url);

export const toRegion = (g) => (g.type === "Polygon" ? [g.coordinates] : g.coordinates);

export const extent = (polys) => {
  const parts = polys
    .map((coordinates) => ({coordinates, area: geoArea({type: "Polygon", coordinates})}))
    .sort((a, b) => b.area - a.area);
  const major = parts.filter((p) => p.area >= parts[0].area * 0.024).map((p) => p.coordinates);
  return geoBounds({type: "MultiPolygon", coordinates: major}).flat().map(fixed);
};
export function write(name, data) {
  const lines = Object.entries(data).map(([id, value]) => "  " + JSON.stringify(id) + ":" + JSON.stringify(value));
  const json = "{\n" + lines.join(",\n") + "\n}\n";
  writeFileSync(new URL(name + ".json", dest), json);
  console.log(name, lines.length, Buffer.byteLength(json));
}

export function packPolygons(features, cuts = []) {
  // Share edges *before* simplification to avoid doubled lines and cracks
  // between adjacent fills. Keep closed islands and short border fragments.
  const top = topology({units: {type: "FeatureCollection", features: [...features, ...cuts.map((c) => c.feature)]}});
  const arcs = top.arcs.map((line) => {
    const a = line[0],
      b = line.at(-1),
      closed = a[0] === b[0] && a[1] === b[1];
    const simplified = simplify(line, 0.0025);
    return closed && simplified.length < 4 ? line : simplified;
  });
  // A narrow islet can flip winding when its peninsulas are simplified.
  // Restore its shared source arcs before encoding, including the edges
  // that are used by other regions. Verify the rounded coordinates too.
  const rounded = (line) => line.map((p) => p.map(fixed));
  const measured = arcs.map(rounded);
  const surface = {...top, arcs: measured};
  const items = top.objects.units.geometries.map((g) => (g.type === "Polygon" ? [g.arcs] : g.arcs));
  for (const polygons of items)
    for (const rings of polygons) {
      const check = () => geoArea(feature(surface, {type: "Polygon", arcs: rings}));
      if (check() < 2 * Math.PI) continue;
      for (const ref of rings.flat()) {
        const i = ref < 0 ? ~ref : ref;
        measured[i] = rounded(top.arcs[i]);
      }
    }
  const restored = feature(surface, top.objects.units).features;
  for (const f of restored) {
    const a = geoArea(f);
    if (!(a > 0 && a < 6.28)) throw Error("Check geometry " + f.id);
  }

  const result = [measured.map(encode), items.slice(0, features.length)];
  if (cuts.length) result.push(cuts.map(({index, lakes}, i) => [index, lakes, items[features.length + i]]));
  return result;
}

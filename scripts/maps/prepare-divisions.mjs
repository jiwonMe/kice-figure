// Usage: node scripts/maps/prepare-divisions.mjs [directory with Natural Earth v5.1.2 GeoJSON]
import {mkdirSync, writeFileSync} from "node:fs";
import {geoArea, geoBounds} from "d3-geo";
import {topology} from "topojson-server";
import {feature} from "topojson-client";
import atlas from "world-atlas/countries-10m.json" with {type: "json"};
import {read, encode, simplify, fixed} from "./natural-earth.mjs";

const dest = new URL("../../src/maps/data/divisions/", import.meta.url);
mkdirSync(dest, {recursive: true});
const known = new Set(atlas.objects.countries.geometries.map((g) => g.id).filter(Boolean));
const regions = await read("admin_1_states_provinces");
const countries = await read("admin_0_countries");
const shoreline = new Map((await read("admin_1_states_provinces_lakes")).map((f) => [f.properties.adm1_code, f]));
const names = new Set();
const continents = {},
  index = {};
let total = 0;
const toRegion = (g) => (g.type === "Polygon" ? [g.coordinates] : g.coordinates);
// Natural Earth also supplies a lake-cut edition, in which a state can be
// split into several peninsulas. Match the lake layer by its shared vertices.
const key = (p) => p.map(fixed).join(",");
const shoreNames = new Map(
  (await read("lakes"))
    .filter((f) => f.properties.scalerank === 0)
    .flatMap((f) =>
      toRegion(f.geometry)
        .flat(2)
        .map((p) => [key(p), f.properties.name_ko]),
    ),
);
const extent = (polys) => {
  const parts = polys
    .map((coordinates) => ({coordinates, area: geoArea({type: "Polygon", coordinates})}))
    .sort((a, b) => b.area - a.area);
  const major = parts.filter((p) => p.area >= parts[0].area * 0.024).map((p) => p.coordinates);
  return geoBounds({type: "MultiPolygon", coordinates: major}).flat().map(fixed);
};
function write(name, data) {
  const lines = Object.entries(data).map(([id, value]) => "  " + JSON.stringify(id) + ":" + JSON.stringify(value));
  const json = "{\n" + lines.join(",\n") + "\n}\n";
  writeFileSync(new URL(name + ".json", dest), json);
  console.log(name, lines.length, Buffer.byteLength(json));
}
// Fit the mainland first. Remote territories remain editable and use their own
// extent when selected. Never clip or delete features to change the camera.
const remote = new Set([
  "US-HI",
  "US-AK",
  "FR-GF",
  "FR-MQ",
  "FR-GP",
  "FR-RE",
  "FR-YT",
  "NL-BQ1",
  "NL-BQ2",
  "NL-BQ3",
  "ES-TF",
  "ES-GC",
  "PT-30",
  "PT-20",
  "NO-21",
]);
const codeCount = new Map();
for (const {
  properties: {iso_3166_2: k},
} of regions)
  codeCount.set(k, (codeCount.get(k) ?? 0) + 1);

function regionCode(q) {
  const iso = q.iso_3166_2;
  if (codeCount.get(iso) === 1 && /^[A-Z]{2}-[A-Z0-9]{1,5}$/.test(iso)) return iso;
  return /^[A-Z]{3}-[0-9A-Z]{1,6}$/.test(q.adm1_code) ? q.adm1_code : undefined;
}

for (const {properties: p} of countries) {
  const id = p.ISO_N3_EH,
    zone = p.CONTINENT.includes("open ocean") ? "islands" : p.CONTINENT.toLowerCase().replaceAll(" ", "-");
  // Korea already has a more detailed, selectable SGIS map. IOA shares
  // Australia's numeric code. Never merge unrelated features on that basis.
  if (!known.has(id) || ["KOR", "IOA"].includes(p.ADM0_A3)) continue;
  const rows = regions.filter(
    ({properties: g}) => g.adm0_a3 === p.ADM0_A3 && regionCode(g) && (g.name_ko || g.name_en || g.name),
  );
  if (rows.length < 2) continue;
  if (index[id] || !/^[a-z-]+$/.test(zone)) throw Error(id + " " + zone);
  const features = [];
  const cuts = [];
  const points = [];
  const entries = [];
  for (const {geometry, properties: q} of rows) {
    const code = regionCode(q);
    if (!/^[A-Z]{2,3}-[0-9A-Z]{1,6}$/.test(code) || names.has(code)) throw Error("Unstable code " + code);
    const name = q.name_ko || q.name_en || q.name;
    const other = q.name_en || q.name || name;
    names.add(code);
    features.push({type: "Feature", geometry, id: code});
    const wet = shoreline.get(q.adm1_code);
    if (wet && Math.abs(geoArea(wet) - geoArea(geometry)) > 1e-9) {
      const lakes = [
        ...new Set(
          toRegion(wet.geometry)
            .flat(2)
            .map((p) => shoreNames.get(key(p)))
            .filter(Boolean),
        ),
      ];
      if (!lakes.length) throw Error("Missing shore " + code);
      cuts.push({index: features.length - 1, lakes, feature: {type: "Feature", geometry: wet.geometry, id: code}});
    }
    const polygons = toRegion(geometry);
    entries.push([code, name, other, extent(polygons)]);
    if (!remote.has(code)) points.push(...polygons);
  }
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
  index[id] = [zone, extent(points), entries];
  const group = (continents[zone] ??= {});
  group[id] = [measured.map(encode), items.slice(0, rows.length)];
  if (cuts.length) group[id].push(cuts.map(({index, lakes}, i) => [index, lakes, items[rows.length + i]]));
  total += rows.length;
}
write("index", index);
for (const [name, data] of Object.entries(continents)) write(name, data);
console.log(total, "subdivisions");

// Read the dissolved groups produced by prepare-region-sets.py on stdin.
import {readFileSync} from "node:fs";
import {geoArea} from "d3-geo";
import {packPolygons, write, extent, toRegion} from "./pack-polygons.mjs";
import countries from "../../src/maps/data/divisions/index.json" with {type: "json"};

const groups = JSON.parse(readFileSync(0, "utf8"));
const index = {},
  geometry = {};
const lakes = ["슈피리어호", "미시간호", "휴런호", "이리호", "온타리오호"];
for (const [key, [label, rows]] of Object.entries(groups)) {
  const country = key.split(":")[0];
  const entries = rows.map((r) => [r.id, r.name, r.english, extent(toRegion(r.geometry))]);
  const features = rows.map(({id, geometry}) => ({type: "Feature", id, geometry}));
  const cuts = rows.flatMap(({id, geometry, inland}, index) =>
    inland && Math.abs(geoArea(inland) - geoArea(geometry)) > 1e-9
      ? [{index, lakes, feature: {type: "Feature", id, geometry: inland}}]
      : [],
  );
  index[key] = [label, countries[country][1], entries];
  geometry[key] = packPolygons(features, cuts);
}
write("themes-index", index);
write("themes", geometry);

import {categoryKey} from "./categories/key.js";
import {mapEnvelope} from "./map-envelope.js";
import {scaleMap} from "./map-size.js";
import {mapItems, occupiedLabelBox, legendBox, scaleBox, type MapBox} from "./map-labels.js";
import type {MapObject} from "./map-places.js";
import type {MapPoint} from "./map-edit.js";

type Path = MapPoint & {id: string};
function bounds(map: MapObject, paths: Path[]) {
  const b = map.type === "worldMap" ? mapEnvelope(map) : {x: 0, y: 0, width: map.width, height: map.height};
  let x = b.x,
    y = b.y,
    right = x + b.width,
    bottom = y + b.height;
  const include = (q?: MapBox) => {
    if (!q) return;
    x = Math.min(x, q.x);
    y = Math.min(y, q.y);
    right = Math.max(right, q.x + q.width);
    bottom = Math.max(bottom, q.y + q.height);
  };
  if (map.type === "koreaMap") {
    include(map.districtView);
    for (const q of map.lenses ?? [])
      include({x: q.x - q.radius, y: q.y - q.radius, width: 2 * q.radius, height: 2 * q.radius});
  }
  include(legendBox(map));
  include(categoryKey(map)?.box);
  include(scaleBox(map));
  for (const item of mapItems(map, paths))
    if (item.row.label || item.row.card || item.pin?.readout) include(occupiedLabelBox(item));
  return {x, y, width: right - x, height: bottom - y};
}

/** Fit the map including paper objects that protrude beyond its frame. */
export function fitPrintedMap(styled: MapObject, box: MapBox, paths: Path[] = []) {
  const area = bounds(styled, paths);
  const k = Math.min(box.width / area.width, box.height / area.height);
  const map = scaleMap(styled, k);
  if (map.type === "koreaMap") map.symbolDescriptions = true;
  map.x = box.x + (box.width - area.width * k) / 2 - area.x * k;
  map.y = box.y + (box.height - area.height * k) / 2 - area.y * k;
  return map;
}

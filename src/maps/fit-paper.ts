import {cardFootprint} from "./card-plan.js";
import {placeItem} from "./place-label.js";
import {windKey, windLayout} from "./wind/geometry.js";
import {pieKey, pieBounds} from "./pie-geometry.js";
import {categoryKey} from "./categories/key.js";
import {mapEnvelope} from "./map-envelope.js";
import {scaleMap} from "./map-size.js";
import {mapItems, labelBox, legendBox, scaleBox, type MapBox} from "./map-labels.js";
import type {MapObject} from "./map-places.js";
import type {MapPoint} from "./map-edit.js";

type Path = MapPoint & {id: string};
export function printBounds(map: MapObject, paths: Path[]) {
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
  include(windKey(map.windStyle)?.box);
  include(pieKey(map.pieStyle)?.box);
  for (const item of mapItems(map, paths)) {
    if (item.row.label || item.row.card || item.pin?.readout) include(cardFootprint(item));
    const site = placeItem(item);
    if (site) include(labelBox(site));
    if (item.pin?.windRose && map.windStyle) include(windLayout(map.windStyle, item.pin.windRose, item).box);
    if (item.pin?.pie && map.pieStyle) include(pieBounds(map.pieStyle, item.pin.pie, item));
  }
  return {x, y, width: right - x, height: bottom - y};
}

/** Fit the map including paper objects that protrude beyond its frame. */
export function fitPrintedMap(styled: MapObject, box: MapBox, paths: Path[] = []) {
  const area = printBounds(styled, paths);
  const k = Math.min(box.width / area.width, box.height / area.height);
  const map = scaleMap(styled, k);
  if (map.type === "koreaMap") map.symbolDescriptions = true;
  map.x = box.x + (box.width - area.width * k) / 2 - area.x * k;
  map.y = box.y + (box.height - area.height * k) / 2 - area.y * k;
  return map;
}
/** Fitting a new map must not enlarge an already prepared figure. */
export function keepPrintedMapOnPage(map: MapObject, page: {width: number; height: number}, paths: Path[] = []) {
  const b = printBounds(map, paths);
  if (
    map.x + b.x >= 0 &&
    map.y + b.y >= 0 &&
    map.x + b.x + b.width <= page.width &&
    map.y + b.y + b.height <= page.height
  )
    return map;
  const k = Math.min(1, (page.width * 0.94) / b.width, (page.height * 0.94) / b.height);
  const placed = k === 1 ? {...map} : scaleMap(map, k);
  placed.x = +((page.width - b.width * k) / 2 - b.x * k).toFixed(5);
  placed.y = +((page.height - b.height * k) / 2 - b.y * k).toFixed(5);
  return placed;
}

import rivers from "./data/rivers.json" with {type: "json"};
import lakes from "./data/lakes.json" with {type: "json"};
import {mapPath} from "./map-path.js";
import {mapProjection} from "./world-projection.js";
import type {WorldMapMark, MapLineStyle} from "./world-types.js";
import type {Mark} from "vega";
import type {MultiLineString, MultiPolygon} from "geojson";

type Records = [number, string, string[]][];
function decode(code: string) {
  const path: number[][] = [];
  let x = 0,
    y = 0,
    i = 0;
  function delta() {
    let n = 0,
      shift = 0,
      v;
    do {
      v = code.charCodeAt(i++) - 63;
      n |= (v & 31) << shift;
      shift += 5;
    } while (v & 32);
    return (n >>> 1) ^ -(n & 1);
  }
  while (i < code.length) {
    x += delta();
    y += delta();
    path.push([x / 10000, y / 10000]);
  }
  return path;
}
const decoded = new WeakMap<string[], number[][][]>();
export function atlasPaths(paths: string[]) {
  let cached = decoded.get(paths);
  if (!cached) {
    cached = paths.map(decode);
    decoded.set(paths, cached);
  }
  return cached;
}
export function riverLines(rank: number, filter?: (name: string) => boolean): MultiLineString {
  return {
    type: "MultiLineString",
    coordinates: (rivers as Records).flatMap(([r, name, lines]) =>
      r <= rank && (!filter || filter(name)) ? atlasPaths(lines) : [],
    ),
  };
}
export function lakePolygons(rank: number, filter?: (name: string) => boolean): MultiPolygon {
  return {
    type: "MultiPolygon",
    coordinates: (lakes as Records)
      .filter(([r, n]) => r <= rank && (!filter || filter(n)))
      .map(([, , rings]) => atlasPaths(rings)),
  };
}
const cache = new Map<string, string>();
export function projected(key: string, compute: () => string | null) {
  let result = cache.get(key);
  if (result === undefined) {
    result = compute() ?? "";
    if (cache.size >= 24) cache.delete(cache.keys().next().value!);
    cache.set(key, result);
  }
  return result;
}
const val = <T>(value: T) => ({value});
export function geographicInk(d: string, s: MapLineStyle, color: string, width: number, fill = "transparent"): Mark {
  return {
    type: "path",
    encode: {
      update: {
        path: val(d),
        fill: val(fill),
        stroke: val(s.stroke ?? color),
        strokeWidth: val(s.strokeWidth ?? width),
        strokeJoin: val("round" as const),
        strokeCap: val("round" as const),
        ...(s.dash && {strokeDash: val(s.dash)}),
      },
    },
  };
}
export function waterMarks(m: WorldMapMark, key: string, quick: boolean) {
  const marks: Mark[] = [];
  const path = mapPath(mapProjection(m), quick ? 0.45 : 0.08);
  if (m.rivers) {
    const names = m.rivers.names;
    const rank = names ? 10 : Math.min(m.rivers.rank ?? 3, quick ? 4 : 10);
    const d = projected(key + "-r" + rank + "-" + quick + JSON.stringify(names), () =>
      path(riverLines(rank, names ? (n) => names.includes(n) : undefined)),
    );
    if (d) marks.push(geographicInk(d, m.rivers, "#666666", 0.65));
  }
  if (m.lakes) {
    const names = m.lakes.names;
    const rank = names ? 10 : Math.min(m.lakes.rank ?? 3, quick ? 4 : 10);
    const d = projected(key + "-l" + rank + "-" + quick + JSON.stringify(names), () =>
      path(lakePolygons(rank, names ? (n) => names.includes(n) : undefined)),
    );
    if (d)
      marks.push(
        geographicInk(
          d,
          m.lakes,
          m.stroke ?? "#111111",
          m.strokeWidth ?? 0.65,
          m.lakes.fill ?? m.waterFill ?? "#e6e6e6",
        ),
      );
  }
  return marks;
}

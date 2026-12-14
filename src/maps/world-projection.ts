import {
  geoConicConformalRaw,
  geoProjection,
  type GeoRawProjection,
  geoAzimuthalEquidistantRaw,
  geoOrthographicRaw,
  geoEqualEarthRaw,
  geoNaturalEarth1Raw,
  geoMercatorRaw,
  geoDistance,
} from "d3-geo";
import {coordinateGrid, coordinateView} from "./coordinate-grid.js";
import {atlantic, atlanticClip, atlanticLongitude, meridianOffset} from "./atlantic-seam.js";
import type {WorldMapMark, WorldProjection} from "./world-types.js";

export const projectionNames: Record<WorldProjection, string> = {
  miller: "밀러 원통 도법",
  equirectangular: "정거 원통 도법",
  conic: "정각 원뿔 도법",
  mercator: "메르카토르 도법",
  azimuthal: "방위 정거 도법",
  orthographic: "정사 도법",
  equalEarth: "이퀄 어스 도법",
  naturalEarth: "내추럴 어스 도법",
};
export const ovalProjection = (m: WorldMapMark) => m.projection === "equalEarth" || m.projection === "naturalEarth";
export const radial = (m: WorldMapMark) =>
  !coordinateGrid(m) && (m.projection === "azimuthal" || m.projection === "orthographic");
export const cameraLat = (m: WorldMapMark) =>
  radial(m) ? (m.centerLatitude ?? (m.projection === "azimuthal" ? 90 : 0)) : 0;
export const clipRadius = (m: WorldMapMark) =>
  coordinateGrid(m)
    ? undefined
    : m.projection === "orthographic"
      ? Math.min(90, m.clipAngle ?? 90)
      : m.projection === "azimuthal"
        ? Math.min(179.99, m.clipAngle ?? 179.99)
        : undefined;

function raw(m: WorldMapMark): GeoRawProjection {
  switch (m.projection) {
    case "azimuthal":
      return geoAzimuthalEquidistantRaw;
    case "orthographic":
      return geoOrthographicRaw;
    case "naturalEarth":
      return geoNaturalEarth1Raw;
    case "equalEarth":
      return geoEqualEarthRaw;
    case "mercator":
      return geoMercatorRaw;
    case "conic": {
      const parallel = ((m.parallel ?? 45) * Math.PI) / 180;
      return geoConicConformalRaw(parallel, parallel);
    }
  }
  const miller = (m.projection ?? "miller") === "miller";
  const a = m.millerFactor ?? 0.8;
  const f: GeoRawProjection = (lon, lat) => [lon, miller ? Math.asinh(Math.tan(a * lat)) / a : lat];
  f.invert = (x, y) => [x, miller ? Math.atan(Math.sinh(a * y)) / a : y];
  return f;
}
export function mapProjection(m: WorldMapMark) {
  if (coordinateGrid(m)) {
    const {x, y, k, h} = coordinateView(m);
    const plane: GeoRawProjection = (lon, lat) => [lon, (lat * h) / k];
    plane.invert = (a, b) => [a, (b * k) / h];
    return geoProjection(plane)
      .scale((k * 180) / Math.PI)
      .translate([x, y])
      .clipExtent([
        [0, 0],
        [m.width, m.height],
      ]);
  }
  const seam = atlantic(m);
  const k = m.stretchY ?? 1,
    base = raw(m);
  const stretch: GeoRawProjection = (lon, lat) => {
    const [x, y] = base(seam ? atlanticLongitude(lon, lat) : lon, lat);
    return [x, y * k];
  };
  stretch.invert = (x, y) => base.invert!(x, y / k);
  const p = geoProjection(stretch)
    .rotate([seam ? -160 : -m.centralMeridian, -cameraLat(m)])
    .scale((m.scale * 180) / Math.PI)
    .translate([m.width / 2 + (m.offsetX ?? 0) + (seam ? meridianOffset(m.centralMeridian) * m.scale : 0), m.equator])
    .clipExtent([
      [0, 0],
      [m.width, m.height],
    ]);
  if (seam) p.preclip(atlanticClip);
  const limit = clipRadius(m);
  if (limit !== undefined) p.clipAngle(limit);
  return p;
}
// geoProjection clips streamed paths only. A direct point projection must
// also reject the far side of a globe and values outside a polar cap.
export function onGlobe(m: WorldMapMark, lon: number, lat: number) {
  const limit = clipRadius(m);
  return (
    limit === undefined || (geoDistance([m.centralMeridian, cameraLat(m)], [lon, lat]) * 180) / Math.PI <= limit + 1e-7
  );
}
export function locationAt(m: WorldMapMark, x: number, y: number, p = mapProjection(m)) {
  const ll = p.invert!([x, y]);
  if (!ll || !Number.isFinite(ll[0] + ll[1]) || Math.abs(ll[1]) > 90 || !onGlobe(m, ...ll)) return;
  const xy = p(ll);
  if (!xy || Math.hypot(xy[0] - x, xy[1] - y) > 1e-4) return;
  return ll;
}

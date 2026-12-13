import {geoClipAntimeridian, type GeoStream} from "d3-geo";
import type {WorldMapMark} from "./world-types.js";

const rad = Math.PI / 180,
  turn = 2 * Math.PI;
// With 160°E at centre, a straight cut at 20°W runs through Iceland.
// Bend only the *cut* in the empty North Atlantic. The projected coordinates
// and scale on either side stay identical to an ordinary cylindrical map.
export function atlantic(m: WorldMapMark) {
  return m.seam === "atlantic" && ["miller", "equirectangular", "mercator"].includes(m.projection ?? "miller");
}
function shift(phi: number) {
  const lat = phi / rad;
  if (lat < 52) return -11.7 * rad;
  if (lat < 65) return (-11.7 + (5 * (lat - 52)) / 13) * rad;
  if (lat < 71) return (-6.7 + (13 * (lat - 65)) / 6) * rad;
  if (lat < 78) return (6.3 + (10 * (lat - 71)) / 7) * rad;
  return 16.3 * rad;
}

function redirect(to: GeoStream, before: boolean): GeoStream {
  return {
    point(lon, lat) {
      if (!before) return to.point(lon + shift(lat), lat);
      const x = lon - shift(lat);
      to.point(x < -Math.PI ? x + turn : x > Math.PI ? x - turn : x, lat);
    },
    lineStart() {
      to.lineStart();
    },
    lineEnd() {
      to.lineEnd();
    },
    polygonStart() {
      to.polygonStart();
    },
    polygonEnd() {
      to.polygonEnd();
    },
    sphere() {
      to.sphere?.();
    },
  };
}
export function atlanticClip(out: GeoStream) {
  return redirect(geoClipAntimeridian(redirect(out, false)), true);
}
// Direct pin projection and the resampler also see unclipped longitudes.
export function atlanticLongitude(lon: number, lat: number) {
  const delta = lon - shift(lat);
  return delta < -Math.PI - 1e-8 ? lon + turn : delta > Math.PI + 1e-8 ? lon - turn : lon;
}
export function meridianOffset(lon: number) {
  return ((160 - lon + 540) % 360) - 180;
}

import type {Graticule} from "../maps/world-types.js";

// Coordinates following a city or a pin describe a point. Only infer an
// individual line when the author asks for a named parallel or a frame mark.
export const guideRequest =
  /도곽눈금|위도눈금|경도눈금|(?:북|남)회귀선|(?:세계지도|세계전도|적도).{0,12}회귀선|본초자오선|적도(?:와|를|표시|선)|(?:북위|남위|동경|서경)\d+(?:\.\d+)?(?:도|°)(?:의|에)?(?:위선|경선|눈금)/;
export function namedGraticules(query: string): Graticule[] {
  const out: Graticule[] = [];
  if (!guideRequest.test(query) || /없애|제거|지우|없이|빼고|삭제|숨겨/.test(query)) return out;
  const ticks = /눈금/.test(query) && !/기준선과눈금|선과눈금/.test(query);
  function add(axis: "lat" | "lon", degrees: number, label?: string, along?: number) {
    if (
      out.length >= 12 ||
      Math.abs(degrees) > (axis === "lat" ? 90 : 180) ||
      out.some((g) => g.axis === axis && g.degrees === degrees)
    )
      return;
    const g: Graticule = {axis, degrees};
    if (ticks || /선과눈금/.test(query)) {
      g.mode = ticks ? "ticks" : "both";
      g.edge = /오른쪽|아래쪽|양끝|양쪽/.test(query) ? "end" : "start";
      if (/양끝|양쪽/.test(query)) g.twin = true;
      if (/바깥|밖에|밖으로/.test(query)) g.outside = true;
    }
    if (label && !ticks) {
      g.label = label;
      g.along = along;
    }
    if (!ticks && (/점선/.test(query) || label)) g.dash = [4, 2];
    if (!ticks && degrees === 0 && !g.edge) g.edge = "start";
    out.push(g);
  }
  const both = /(남북|북남)(?:반구)?회귀선|(?<![남북])회귀선/.test(query);
  if (both || query.includes("북회귀선")) add("lat", 23.5, "북회귀선", 0.25);
  if (/적도(?!기니)/.test(query)) add("lat", 0);
  if (both || query.includes("남회귀선")) add("lat", -23.5, "남회귀선", 0.72);
  if (query.includes("본초자오선")) add("lon", 0);
  if (/눈금|위선|경선/.test(query)) {
    for (const [, hemisphere, amount] of query.matchAll(/(북위|남위|동경|서경)(\d{1,3}(?:\.\d+)?)(?:°|도)/g)) {
      add(hemisphere.endsWith("위") ? "lat" : "lon", Number(amount) * (/서|남/.test(hemisphere) ? -1 : 1));
    }
  }
  return out;
}

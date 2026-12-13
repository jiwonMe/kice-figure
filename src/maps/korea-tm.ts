// EPSG:5179 (Korea 2000 / Unified CS). GRS 1980, Transverse Mercator,
// EPSG method 9807. The fourth-order Krüger series is evaluated only near
// the Korean central meridian. Keep coordinates unrounded until authoring.
const rad = Math.PI / 180;
const lon0 = 127.5;
const f = 1 / 298.257222101;
const e = Math.sqrt(f * (2 - f));
const n = f / (2 - f);
const kA = ((0.9996 * 6378137) / (1 + n)) * (1 + n ** 2 / 4 + n ** 4 / 64);
const alpha = [
  n / 2 - (2 * n ** 2) / 3 + (5 * n ** 3) / 16 + (41 * n ** 4) / 180,
  (13 * n ** 2) / 48 - (3 * n ** 3) / 5 + (557 * n ** 4) / 1440,
  (61 * n ** 3) / 240 - (103 * n ** 4) / 140,
  (49561 * n ** 4) / 161280,
];
function correction(xi: number, eta: number) {
  let du = 0,
    dv = 0;
  for (let i = 0; i < alpha.length; i++) {
    const u = 2 * (i + 1) * xi,
      v = 2 * (i + 1) * eta;
    du += alpha[i] * Math.sin(u) * Math.cosh(v);
    dv += alpha[i] * Math.cos(u) * Math.sinh(v);
  }
  return {du, dv};
}
function forward(lon: number, lat: number) {
  const p = lat * rad,
    l = (lon - lon0) * rad;
  const q = Math.asinh(Math.tan(p)) - e * Math.atanh(e * Math.sin(p));
  const xi = Math.atan2(Math.sinh(q), Math.cos(l));
  const eta = Math.atanh(Math.sin(l) / Math.cosh(q));
  const {du, dv} = correction(xi, eta);
  return {xi: xi + du, eta: eta + dv};
}
const xi0 = forward(lon0, 38).xi;

export function koreaMetres(lon: number, lat: number): [number, number] {
  if (!Number.isFinite(lon + lat) || Math.abs(lon - lon0) > 45 || Math.abs(lat) >= 90) return [NaN, NaN];
  const {xi, eta} = forward(lon, lat);
  return [1e6 + kA * eta, 2e6 + kA * (xi - xi0)];
}
export function koreaDegrees(east: number, north: number): [number, number] | undefined {
  const x = (north - 2e6) / kA + xi0,
    y = (east - 1e6) / kA;
  if (!Number.isFinite(x + y) || Math.abs(x) >= Math.PI / 2 || Math.abs(y) > 1) return;
  // Both corrections converge rapidly in the local transverse Mercator strip.
  let xi = x,
    eta = y;
  for (let i = 0; i < 5; i++) {
    const {du, dv} = correction(xi, eta);
    xi = x - du;
    eta = y - dv;
  }
  const lon = lon0 + Math.atan2(Math.sinh(eta), Math.cos(xi)) / rad;
  const q = Math.atanh(Math.sin(xi) / Math.cosh(eta));
  let p = Math.atan(Math.sinh(q));
  for (let i = 0; i < 6; i++) p = Math.atan(Math.sinh(q + e * Math.atanh(e * Math.sin(p))));
  if (Math.abs(lon - lon0) <= 45 && Number.isFinite(p)) return [lon, p / rad];
}

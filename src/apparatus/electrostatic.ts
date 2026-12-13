import type {ApparatusUnit} from "./apparatus-types.js";
import type {DiagramPoint as Point} from "../graphics/diagram-types.js";
import type {DiagramPainter} from "../graphics/diagram.js";
import {between, offsetPoint} from "../graphics/diagram-vector.js";
import {ellipse, polyline, projectedArc} from "../graphics/projected.js";

function charges(
  u: ApparatusUnit,
  unit: number,
  sites: (i: number, n: number, d: number) => {pos: Point; normal: number},
) {
  const c = u.charge;
  const spacing = c?.spacing ?? unit * 0.67;
  const size = c?.size ?? unit * 0.57;
  const signs = Array.from({length: c?.count ?? 0}, (_, i) => sites(i, c!.count, spacing));
  return {spacing, size, signs, positive: c?.sign === "positive"};
}

/** A rod is located by the centre of its blunt end. Its rounded tip doubles as a suspension point. */
export function rodFrame(u: ApparatusUnit, base: Point) {
  const angle = u.angle ?? 0,
    r = u.height / 2;
  const at = (along: number, height = 0) => offsetPoint(offsetPoint(base, angle, along), angle + 90, height);
  const hook = at(u.width),
    tip = at(u.width + r);
  const outline =
    polyline(at(0, r), at(u.width, r)) +
    projectedArc((x, y) => at(u.width + r * x, r * y), 90, -180, true) +
    "L" +
    [at(0, -r).x, at(0, -r).y] +
    (u.openBack ? "" : "Z");
  const symbols = charges(u, u.height, (i, n, d) => {
    const tip = u.charge?.tip;
    if (tip && i === n - 1) return {pos: at(u.width + r * 1.46, r + d * 0.43), normal: angle + 45};
    const sign = (i % 2 ? -1 : 1) * (tip ? -1 : 1);
    const col = Math.floor(i / 2),
      count = Math.ceil((n - (tip ? 1 : 0) - (i % 2)) / 2);
    const t = tip && sign < 0 && count > 1 ? 0.093 + (0.92 * col) / (count - 1) : (col + 0.5) / count;
    return {pos: at(t * u.width, sign * (r + d)), normal: angle + 90 * sign};
  });
  return {angle, at, tip, hook, seat: hook, center: between(base, hook), outline, r, ...symbols};
}

export function sphereFrame(u: ApparatusUnit, base: Point) {
  const {width: w, height: h} = u,
    r = w / 2;
  if (w > h + 1e-7) throw new RangeError("A metal sphere needs height ≥ diameter");
  const center = {x: base.x, y: base.y - h + r};
  const seat = {x: center.x, y: center.y - r};
  const foot = u.pedestal?.foot ?? w * 0.67,
    stem = u.pedestal?.stem ?? w * 0.069;
  const stand = Math.max(0, h - w);
  const collar = Math.min(u.pedestal?.collar ?? w * 0.095, stand * 0.4);
  const ledge = Math.min(w * 0.165, 0.5 * stand);
  const start = u.charge?.start ?? 210,
    sweep = u.charge?.sweep ?? -240;
  const symbols = charges(u, r, (i, n, d) => {
    const normal = start + sweep * (n === 1 ? 0 : i / (Math.abs(sweep) === 360 ? n : n - 1));
    return {pos: offsetPoint(center, normal, r + d), normal};
  });
  const pedestal = stand
    ? "M" +
      [center.x, center.y + r] +
      "V" +
      base.y +
      "M" +
      [base.x - foot / 2, base.y] +
      "h" +
      foot +
      "v" +
      -ledge +
      "h" +
      -foot +
      "Z"
    : "";
  return {
    r,
    center,
    seat,
    stand,
    stem,
    foot,
    collar,
    ledge,
    start,
    sweep,
    outline: ellipse(center, r, r) + pedestal,
    ...symbols,
  };
}

export function drawElectrostatic(
  p: DiagramPainter,
  u: ApparatusUnit,
  base: Point,
  r: ({kind: "metalSphere"} & ReturnType<typeof sphereFrame>) | ({kind: "chargingRod"} & ReturnType<typeof rodFrame>),
  sw: number,
) {
  const {center, signs, size, positive} = r;
  if (r.kind === "chargingRod") p.path(r.outline, sw, u.fill ?? "#ddd");
  else {
    const {x, y} = base;
    if (r.stand) {
      const top = center.y + r.r;
      p.rect(x - r.stem / 2, top, r.stem, r.stand, sw, "white");
      p.rect(x - r.foot / 2, y - r.ledge, r.foot, r.ledge, sw, "white");
      if (r.collar) p.path(ellipse({x, y: top}, r.r * 0.55, r.collar), sw, "white");
    }
    p.circle(center.x, center.y, r.r, sw, u.fill ?? "white");
  }
  const w = u.charge?.strokeWidth ?? sw;
  for (const {
    pos: {x, y},
  } of signs) {
    p.line(x - size / 2, y, x + size / 2, y, w);
    if (positive) p.line(x, y - size / 2, x, y + size / 2, w);
  }
}

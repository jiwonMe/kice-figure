import type {Vessel, VesselDivider, VesselLink, VesselSystemMark} from "./vessel-types.js";

export const vesselHeight = (v: Vessel) => (v.shape === "box" ? v.height! : v.width);
export const across = (v: Vessel) => v.axis === "x";
export const axisLength = (v: Vessel) => (across(v) ? v.width : vesselHeight(v));
export const dividerThickness = (v: Vessel, d: VesselDivider) =>
  d.thickness ?? (d.kind === "piston" ? Math.min(v.width, vesselHeight(v)) * 0.045 : d.kind === "wall" ? 2 : 0);

export function beakerProfile(v: Vessel) {
  const h = vesselHeight(v);
  const enabled = v.shape === "box" && v.open === "top" && !v.wall;
  const radius = enabled ? Math.min(v.width * 0.5, h * 0.5, v.radius ?? 0) : 0;
  const lip = enabled ? Math.min(v.width * 0.25, h * 0.25, v.lip ?? 0) : 0;
  const bottom = v.y + h,
    turn = bottom - radius;
  const inset = (y: number) => {
    const d = Math.max(0, Math.min(radius, y - turn));
    return d > 0 ? radius - Math.sqrt(Math.max(0, radius * radius - d * d)) : 0;
  };
  // Clip every liquid layer to both bottom corners, even while dragging through the bend.
  function slice(y: number, end: number) {
    const left = v.x,
      right = v.x + v.width,
      lo = inset(y),
      hi = inset(end);
    const bend = end > turn;
    const top = Math.max(turn, y);
    let d = "M" + [left + lo, y] + "H" + (right - lo);
    if (y < turn) d += "V" + Math.min(end, turn);
    if (bend) d += "A" + [radius, radius, 0, 0, 1, right - hi, end];
    d += "H" + (left + hi);
    if (bend) d += "A" + [radius, radius, 0, 0, 1, left + lo, top];
    return d + "Z";
  }
  function outline() {
    const {x, y, width: w} = v,
      r = radius,
      b = lip * 1.55;
    let d = lip ? "M" + [x - lip, y] + "Q" + [x, y + lip * 0.28, x, y + b] : "M" + [x, y];
    d += "V" + turn;
    if (r) d += "A" + [r, r, 0, 0, 0, x + r, bottom];
    d += "H" + (x + w - r);
    if (r) d += "A" + [r, r, 0, 0, 0, x + w, turn];
    d += "V" + (y + b);
    if (lip) d += "Q" + [x + w, y + lip * 0.28, x + w + lip, y];
    return d;
  }
  return {radius, lip, turn, bottom, inset, slice, outline};
}

export function dividerPoint(v: Vessel, d: VesselDivider, along = 0.5) {
  const y = v.y + vesselHeight(v) * (across(v) ? along : d.at);
  const inset = v.radius ? beakerProfile(v).inset(y) : 0;
  return {x: v.x + inset + (v.width - 2 * inset) * (across(v) ? d.at : along), y};
}

/** Neighbouring dividers constrain the handle before the next render. */
export function dividerBounds(v: Vessel, i: number) {
  const ds = v.dividers!,
    len = axisLength(v);
  const half = (j: number) => (ds[j] ? dividerThickness(v, ds[j]) / 2 / len : 0);
  return {
    min: (ds[i - 1]?.at ?? 0) + half(i - 1) + half(i),
    max: (ds[i + 1]?.at ?? 1) - half(i + 1) - half(i),
  };
}

export function chambers(v: Vessel) {
  const ds = v.dividers ?? [],
    height = vesselHeight(v);
  if (ds.length + 1 !== v.chambers.length)
    throw new TypeError(v.id + " needs one chamber on each side of every divider");
  if (v.open && across(v) === (v.open === "top"))
    throw new TypeError(v.id + " opening does not match its chamber axis");
  if (v.wall && v.wall * 2 >= Math.min(v.width, height)) throw new RangeError(v.id + " wall is wider than the vessel");
  for (const [i, d] of ds.entries()) {
    const {min, max} = dividerBounds(v, i);
    if (!(min < d.at && d.at < max)) throw new RangeError(v.id + " dividers must be ordered and cannot overlap");
    if (d.load && across(v)) throw new TypeError(v.id + " a load requires a horizontal piston");
  }
  return v.chambers.map((chamber, i) => {
    const start = i ? ds[i - 1].at : 0;
    const end = ds[i]?.at ?? 1;
    return {
      x: v.x + (across(v) ? start * v.width : 0),
      y: v.y + (across(v) ? 0 : start * height),
      width: across(v) ? (end - start) * v.width : v.width,
      height: across(v) ? height : (end - start) * height,
      chamber,
    };
  });
}

function port(v: Vessel, vertical: boolean, side: number, at = 0.5) {
  const h = vesselHeight(v),
    r = v.width / 2;
  const edge = v.shape === "box" ? (vertical ? h : v.width) / 2 : r * Math.sqrt(4 * at * (1 - at));
  return {
    x: v.x + (vertical ? at * v.width : r + side * edge),
    y: v.y + (vertical ? h / 2 + side * edge : at * h),
  };
}

export function vesselPorts(mark: VesselSystemMark) {
  const vessels = new Map(mark.vessels.map((v) => [v.id, v]));
  if (vessels.size !== mark.vessels.length) throw new TypeError("Duplicate vessel ID");
  return (mark.links ?? []).map((link: VesselLink) => {
    const a = vessels.get(link.from),
      b = vessels.get(link.to);
    if (!a || !b) throw new TypeError("Unknown vessel in link " + link.from + " → " + link.to);
    const loop = link.kind === "bypass";
    if (loop !== (a === b)) throw new TypeError("Only a bypass connects a vessel to itself");
    const vertical = !loop && link.axis === "y";
    const sign = loop ? -1 : vertical ? (a.y < b.y ? 1 : -1) : a.x < b.x ? 1 : -1;
    const from = port(a, vertical, sign, link.fromAt);
    const to = port(b, vertical, -sign, link.toAt);
    const at = link.at ?? 0.5;
    const center = loop
      ? {x: a.x + a.width * at, y: a.y - (link.gap ?? 36)}
      : {x: from.x + (to.x - from.x) * at, y: from.y + (to.y - from.y) * at};
    return {link, from, to, center, vertical};
  });
}

/** Keep the label anchor independent of the visible arrow shaft. */
export function vesselTransfer({from: a, to: b, link: l}: ReturnType<typeof vesselPorts>[number], size: number) {
  const dx = b.x - a.x,
    dy = b.y - a.y,
    len = Math.hypot(dx, dy);
  const k = Math.min((l.gap ?? 12) / Math.max(len, 0.01), 0.43);
  const start = {x: a.x + dx * k, y: a.y + dy * k},
    end = {x: b.x - dx * k, y: b.y - dy * k};
  return {
    start,
    end,
    mid: {x: (a.x + b.x) / 2, y: (a.y + b.y) / 2},
    len,
    length: len * (1 - 2 * k),
    headSize: l.headSize ?? Math.min(0.48 * size, len * 0.23),
    headWidth: l.headWidth ?? 0.4 * size,
  };
}

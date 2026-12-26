import { t as tr } from "../../i18n/index.js";
import type {InclineBand, InclineTrackMark, InclineBody, InclineCord} from "./incline-types.js";
import type {DiagramPoint as Point} from "../../graphics/diagram-types.js";
import {between, directionOf, offsetPoint} from "../../graphics/diagram-vector.js";
import {curvePath, cubicSegment, type CurveKnot} from "../../graphics/cubic.js";
import {nearestCurveParameter} from "../../drawing/directed-curve.js";
import {dot, delta} from "../../graphics/geometry-clip.js";
import {polygon, polyline, ellipse} from "../../graphics/projected.js";
import {dimensionBaseline, dimensionEnds} from "../../graphics/diagram-dimension.js";
import {labelBox, type OffsetLabel} from "../../graphics/diagram-label.js";
import {distance} from "../../graphics/routed-path.js";

const clamp = (x: number, top: number) => Math.min(top, Math.max(0, x));
const rad = Math.PI / 180;
const orientation = (angle: number) => (angle > 90 ? angle - 180 : angle < -90 ? angle + 180 : angle);

/** Segment-local positions remain stable as the grade or length changes. */
export function inclineProfile(knots: CurveKnot[]) {
  const last = knots.length - 1;
  if (last < 1) throw Error(tr('빗면 경로에는 두 점 이상이 필요합니다.'));
  const segments = knots.slice(1).map((b, i) => cubicSegment(knots[i], b));
  function resolve(at: number) {
    if (!Number.isFinite(at) || at < 0 || at > last) throw RangeError(tr('물체나 구간의 위치가 경로 밖에 있습니다.'));
    const i = Math.min(last - 1, Math.floor(at)),
      q = segments[i],
      t = at - i;
    return {a: q.at(t), angle: orientation(q.angle(t)), i, t};
  }
  function closest(p: Point) {
    let at = 0,
      d = Infinity;
    for (const [i, q] of segments.entries()) {
      const v = delta(q.b, q.a);
      let t =
        q.a.out || q.b.in
          ? nearestCurveParameter({segment: q}, p)
          : clamp(dot(v, delta(p, q.a)) / Math.max(1e-12, dot(v, v)), 1);
      if (t < 1e-6) t = 0;
      if (t > 0.999999) t = 1;
      const error = distance(p, q.at(t));
      if (error < d) {
        d = error;
        at = i + t;
      }
    }
    return {at, d, ...resolve(at)};
  }
  function strip(from: number, to: number, thickness: number, edges?: Pick<InclineBand, "startEdge" | "endEdge">) {
    const a = resolve(from),
      b = resolve(to);
    const outer: Point[] = [],
      inside: Point[] = [];
    for (let i = Math.min(a.i, b.i); i <= Math.max(a.i, b.i); i++) {
      const q = segments[i],
        lo = Math.max(0, Math.min(from, to) - i),
        hi = Math.min(1, Math.max(from, to) - i);
      if (hi <= lo) continue;
      const n = q.a.out || q.b.in ? Math.max(2, Math.ceil((hi - lo) * 42)) : 1;
      for (let j = 0; j <= n; j++) {
        const t = lo + ((hi - lo) * j) / n;
        const k = q.at(t);
        inside.push(k);
        outer.push(offsetPoint(k, orientation(q.angle(t)) - 90, thickness));
      }
    }
    // Intersect the outside edge with a level or plumb cut through its endpoint.
    // At a parallel or too-short edge, keep the original cap instead of folding it inside out.
    const cut = (i: number, j: number, style: InclineBand["startEdge"]) => {
      if (!style || style === "normal" || outer.length < 2) return;
      const v = delta(outer[j], outer[i]);
      const k = style === "horizontal" ? "y" : "x";
      if (Math.abs(v[k]) < 1e-6) return;
      const t = (inside[i][k] - outer[i][k]) / v[k];
      if (t > 1 || Math.abs(t) * distance(outer[i], outer[j]) > 8 * Math.abs(thickness)) return;
      outer[i] = between(outer[i], outer[j], t);
    };
    cut(0, 1, from <= to ? edges?.startEdge : edges?.endEdge);
    cut(outer.length - 1, outer.length - 2, from <= to ? edges?.endEdge : edges?.startEdge);
    return inside.length ? polygon(...inside, ...outer.reverse()) : "";
  }
  return {last, d: curvePath(knots), segments, resolve, closest, strip};
}

/** Signed radii distinguish the two common tangents, including crossed belts.
 * The normal is oriented to the left of travel in mathematical coordinates.
 * With a degenerate drag, collapse to a straight connection through the centres. */
export function tangentSpan(a: Point, r1: number, b: Point, r2: number) {
  const d = distance(a, b);
  if (d <= Math.abs(r1 - r2) + 1e-8) return {a, b};
  const t = delta(b, a),
    c = (r1 - r2) / d,
    s = Math.sqrt(Math.max(0, 1 - c * c));
  const nx = (c * t.x + s * t.y) / d,
    ny = (c * t.y - s * t.x) / d;
  return {a: {x: a.x + nx * r1, y: a.y + ny * r1}, b: {x: b.x + nx * r2, y: b.y + ny * r2}};
}
/** A cut end goes slack near the opening. Keep the taut part tangent to its wheel. */
function looseEnd(a: Point, b: Point, dir: number, curl: number, fs: number) {
  const d = distance(a, b);
  if (d < 0.001) return "";
  const length = Math.min(fs * 0.86, d),
    start = offsetPoint(b, dir, -length);
  const v = Math.min(length * 0.5, Math.abs(curl)) * Math.sign(curl);
  const first = offsetPoint(offsetPoint(start, dir, length * 0.4), dir + 90, v);
  const second = offsetPoint(offsetPoint(b, dir, -length * 0.37), dir - 90, v);
  return polyline(a, start) + "C" + [first.x, first.y, second.x, second.y, b.x, b.y].join(",");
}
function indexed<T extends {id: string}>(rows: T[]) {
  const table = new Map(rows.map((r) => [r.id, r]));
  if (table.size !== rows.length) throw Error(tr('장치 이름이 중복됩니다.'));
  return (id: string) => {
    const value = table.get(id);
    if (!value) throw Error(tr('존재하지 않는 연결 대상입니다. {0}', id));
    return value;
  };
}
export function inclineLayout(m: InclineTrackMark) {
  const profile = inclineProfile(m.knots),
    fs = m.fontSize ?? 22,
    sw = m.strokeWidth ?? 1.12;
  const locate = (at: number | Point) => (typeof at === "number" ? profile.resolve(at).a : at);
  const wheels = (m.wheels ?? []).map((w) => {
    const base = locate(w.at),
      center = {x: base.x + w.dx, y: base.y + w.dy};
    const angle = directionOf(base, center),
      arm = w.armWidth ?? w.radius * 0.62;
    const corners = [base, center].flatMap((p, i) =>
      [-1, 1].map((j) => offsetPoint(p, angle + 90, (j * (i ? -1 : 1) * arm) / 2)),
    );
    return {
      w,
      id: w.id,
      base,
      center,
      angle,
      arm,
      contactRadius: w.radius * (w.groove ?? 1),
      d: ellipse(center, w.radius, w.radius),
      bar: polygon(...corners),
    };
  });
  const wheel = indexed(wheels);
  function bodyFrame(q: InclineBody) {
    const ball = q.shape === "ball",
      width = q.width,
      height = ball ? width : (q.height ?? width);
    const {at} = q,
      attached = typeof at === "number" ? profile.resolve(at) : undefined;
    const angle = q.angle ?? attached?.angle ?? 0;
    const hang = typeof at !== "number" && "pulley" in at ? at : undefined;
    const hub = hang && wheel(hang.pulley);
    const tie =
      hub && hang
        ? {x: hub.center.x + hub.contactRadius * (hang.side === "left" ? -1 : 1), y: hub.center.y}
        : undefined;
    const shift = ball ? 0 : q.contact === "left" ? width / 2 : q.contact === "right" ? -width / 2 : 0;
    const center = attached
      ? offsetPoint(shift ? offsetPoint(attached.a, angle, shift) : attached.a, angle + 90, height / 2 + (q.lift ?? 0))
      : hang && tie
        ? {x: tie.x + (hang.offset ?? 0), y: tie.y + hang.length + height / 2}
        : (at as Point);
    const local = (x: number, y: number) => offsetPoint(offsetPoint(center, angle, x), angle + 90, y);
    const corners = [
      local(-width / 2, height / 2),
      local(width / 2, height / 2),
      local(width / 2, -height / 2),
      local(-width / 2, -height / 2),
    ];
    const outline = ball ? ellipse(center, width / 2, width / 2) : polygon(...corners);
    function edge(dir: number) {
      if (ball) return width / 2;
      const r = (dir - angle) * rad;
      return 0.5 / Math.max(Math.abs(Math.cos(r)) / width, Math.abs(Math.sin(r)) / height);
    }
    const arrow = q.arrow;
    function velocity(t: NonNullable<InclineBody["arrow"]>) {
      const d = angle + (t.angle ?? 0) + (t.length < 0 ? 180 : 0);
      const base = offsetPoint(center, d + 90, t.offset ?? 0);
      const a = offsetPoint(base, d, edge(d) + (t.gap ?? fs * 0.14)),
        b = offsetPoint(a, d, Math.abs(t.length));
      return {a, b, dir: d, mid: between(a, b), tip: t.inward ? a : b, head: t.headSize ?? fs * 0.54};
    }
    return {
      id: q.id,
      q,
      width,
      height,
      ball,
      center,
      edge,
      local,
      angle,
      attached,
      hang,
      tie,
      top: local(0, height / 2),
      corners,
      outline,
      arrow: arrow && velocity(arrow),
    };
  }
  const bodies = (m.bodies ?? []).map(bodyFrame),
    body = indexed(bodies);
  const terminal = (id: string | Point) => (typeof id === "string" ? body(id).center : id);
  function cordFrame(c: InclineCord) {
    if (typeof c.from === "string" && c.from === c.to) throw Error(tr('실의 양 끝에 서로 다른 물체를 선택하세요.'));
    const from = terminal(c.from),
      to = terminal(c.to);
    const stops = (c.via ?? []).map((v) => {
      const {center, contactRadius} = wheel(v.wheel);
      return {center, r: contactRadius * (v.reverse ? -1 : 1)};
    });
    if (c.cut && (c.cut.segment > stops.length || c.cut.end < c.cut.start))
      throw Error(tr('실을 자를 구간과 양쪽 끝의 순서를 확인하세요.'));
    const nodes = [{center: from, r: 0}, ...stops, {center: to, r: 0}];
    const spans = nodes.slice(1).map(({center, r}, i) => {
      const a = nodes[i];
      return tangentSpan(a.center, a.r, center, r);
    });
    const paths = spans.map(({a, b}, i) => {
      const dir = directionOf(a, b),
        l = distance(a, b);
      const x = !i && typeof c.from === "string" ? body(c.from).edge(dir) : 0;
      const y = i === spans.length - 1 && typeof c.to === "string" ? body(c.to).edge(dir + 180) : 0;
      const left = offsetPoint(a, dir, Math.min(x, l)),
        right = offsetPoint(b, dir + 180, Math.min(y, l));
      const length = Math.max(0, l - x - y);
      const span = {a: left, b: right, dir, length, mid: between(left, right)};
      if (c.cut?.segment === i && length > 0) {
        const {start, end, curl = fs * 0.23} = c.cut;
        const p = offsetPoint(left, dir, length * start),
          q = offsetPoint(left, dir, length * end);
        return {
          ...span,
          cut: {start: p, end: q},
          d: looseEnd(left, p, dir, curl, fs) + looseEnd(right, q, dir + 180, -curl, fs),
        };
      }
      return {...span, cut: undefined, d: length ? polyline(left, right) : ""};
    });
    const mid = paths[clamp(c.segment ?? 0, paths.length - 1)].mid;
    return {id: c.id, c, from, to, mid, paths, d: paths.map((s) => s.d).join("")};
  }
  const cords = (m.cords ?? []).map(cordFrame);
  indexed(cords);
  // Horizontal captions clear an oblique surface by their projected half-size.
  const clearance = (label: OffsetLabel | undefined, angle: number, pad: number, above = false) => {
    const {width, height} = labelBox(label ?? {text: ""}, {x: 0, y: 0}, fs);
    const n = offsetPoint({x: 0, y: 0}, angle - 90, above ? -1 : 1);
    const span = 0.5 * (Math.abs(n.x) * width + Math.abs(n.y) * height) + pad;
    return {x: n.x * span, y: n.y * span};
  };
  const bands = (m.bands ?? []).map((band) => {
    const {from, to, above} = band,
      mid = profile.resolve((from + to) / 2);
    const thickness = (above ? -1 : 1) * band.thickness;
    const point = offsetPoint(mid.a, mid.angle - 90, thickness);
    return {
      band,
      mid,
      point,
      offset: clearance(band.label, mid.angle, fs * 0.145, above),
      a: profile.resolve(from),
      b: profile.resolve(to),
      d: profile.strip(from, to, thickness, band),
    };
  });
  const stations = (m.stations ?? []).map((s) => {
    const frame = profile.resolve(s.at);
    return {s, ...frame, offset: clearance(s.label, frame.angle, (s.radius ?? fs * 0.13) + fs * 0.045)};
  });
  const pins: {id: string; point: Point; name: string}[] = [];
  const pin = (id: string, p: Point, name: string) => pins.push({id, point: {x: p.x, y: p.y}, name});
  stations.forEach(({a, s}, i) => pin("station:" + i, a, "위치점 " + (s.label?.text || i + 1)));
  for (const b of bodies) {
    pin("body:" + b.id, b.center, b.id + " 중심");
    pin("foot:" + b.id, b.local(0, -b.height / 2), b.id + " 밑면");
    pin("top:" + b.id, b.top, b.id + " 위");
    pin("left:" + b.id, b.local(-b.width / 2, 0), b.id + " 왼쪽");
    pin("right:" + b.id, b.local(b.width / 2, 0), b.id + " 오른쪽");
  }
  for (const w of wheels) pin("wheel:" + w.id, w.center, w.id + " 바퀴 중심");
  m.knots.forEach((p, i) => pin("knot:" + i, p, "경로 " + (i + 1) + "번 점"));
  bands.forEach(({a, b}, i) => {
    pin("start:" + i, a.a, "마찰 구간 " + (i + 1) + " 시작");
    pin("end:" + i, b.a, "마찰 구간 " + (i + 1) + " 끝");
  });
  const find = indexed(pins);
  const anchor = (p: Point | string) => (typeof p === "string" ? find(p).point : p);
  const guides = (m.guides ?? []).map((guide) => {
    const originA = anchor(guide.from),
      originB = anchor(guide.to);
    const normal = directionOf(originA, originB) - 90;
    const offset = guide.kind === "dimension" ? 0 : (guide.normalOffset ?? 0);
    const a = offset ? offsetPoint(originA, normal, offset) : originA;
    const b = offset ? offsetPoint(originB, normal, offset) : originB;
    return {guide, a, b, normal, originA, originB};
  });
  // Pull automatic station labels to the clear side when an extension line
  // leaves through the same part of the surface. Explicit offsets always win.
  for (const {guide, a, b} of guides)
    if (guide.kind === "dimension") {
      const {start, end} = dimensionEnds(a, b, {...guide, baseline: dimensionBaseline(a, b, guide, fs)});
      for (const [ref, edge] of [
        [guide.from, start],
        [guide.to, end],
      ] as const) {
        if (typeof ref !== "string" || !ref.startsWith("station:")) continue;
        const station = stations[Number(ref.slice(8))];
        const {s, a: q, offset} = station;
        if (!s.label || s.label.dx !== undefined || s.label.dy !== undefined) continue;
        const towards = delta(edge, q);
        if (dot(towards, offset) > 0) {
          const sign = ref === guide.from ? -1 : 1;
          const span = labelBox(s.label, q, fs).width / 2 + fs * 0.26;
          const slide = offsetPoint(offset, station.angle, sign * span);
          station.offset = slide;
        }
      }
    }
  const angles = (m.angles ?? []).map((item) => ({
    item,
    p: anchor(item.vertex),
    a: anchor(item.from),
    b: anchor(item.to),
  }));
  return {fs, sw, profile, wheels, wheel, bodies, body, cords, bands, stations, terminal, pins, anchor, guides, angles};
}
export type InclineLayout = ReturnType<typeof inclineLayout>;

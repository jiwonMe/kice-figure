import type {Gradient, LinearGradient} from "vega";
import type {DiagramPainter} from "../../graphics/diagram.js";
import type {MotionBody, SoundApparatus} from "../mechanics/motion-types.js";
import type {MotionBox} from "../mechanics/motion-geometry.js";
import {orbitArc, orbitPoint} from "../../earth/orbit-geometry.js";

const coneShade: LinearGradient = {
  gradient: "linear",
  x1: 0,
  y1: 0,
  x2: 0,
  y2: 1,
  stops: [
    {offset: 0, color: "#666"},
    {offset: 0.27, color: "#c2c2c2"},
    {offset: 0.56, color: "#efefef"},
    {offset: 0.75, color: "#d8d8d8"},
    {offset: 1, color: "#656565"},
  ],
};
const cylindrical: LinearGradient = {
  gradient: "linear",
  x1: 0,
  y1: 0,
  x2: 1,
  y2: 0,
  stops: [
    {offset: 0, color: "#989898"},
    {offset: 0.54, color: "#eee"},
    {offset: 1, color: "#9b9b9b"},
  ],
};
export const cycleMouth = (v: SoundApparatus["facing"]) => (v === "right" ? "left" : v === "left" ? "both" : "right");

/** Body coordinates, head, axles and arc geometry share one frame in print and in the editor. */
export function soundLayout(b: MotionBody, box: MotionBox) {
  const s = b.sound ?? {},
    meter = b.shape === "soundMeter";
  const {width: w, height: h} = box;
  const x = box.x + (s.offset ?? 0);
  const mount = s.mount ?? (meter ? "stand" : "wheels"),
    facing = s.facing ?? (meter ? "left" : "right");
  const bulb = s.head === "bulb";
  const base =
    mount === "suspended"
      ? 0
      : Math.min(h * 0.78, s.baseHeight ?? Math.min(w * (mount === "wheels" ? 0.47 : 0.24), h * 0.32));
  const aperture = Math.min(h - base, s.aperture ?? Math.min(h * 0.44, w * 0.84));
  const half = aperture / 2;
  const y = mount === "suspended" ? box.bottom - half : box.top + half;
  const neck = s.neck ?? aperture * (meter ? 0.27 : 0.312),
    depth = s.depth ?? aperture * 0.48;
  const post = s.post ?? Math.min(neck * 0.58, w * 0.14),
    wheel = Math.min(base * 0.44, w * 0.23, s.wheel ?? w * 0.116);
  const extent = bulb ? half : neck / 2 + depth;
  const signs = facing === "both" ? [-1, 1] : [facing === "left" ? -1 : 1];
  const mouths = signs.map((sign) => ({x: x + sign * extent, y, sign}));
  const waves = s.waves;
  const spread = waves?.spread ?? 35,
    gap = waves?.gap ?? aperture * 0.32,
    initial = waves?.radius ?? aperture * 0.54;
  const arcs = waves
    ? mouths.flatMap(({x: a, sign}) =>
        Array.from({length: waves.count}, (_, index) => {
          const angle = sign > 0 ? 0 : 180,
            radius = initial + index * waves.pitch;
          const o = {id: b.id, cx: a + sign * (gap - initial), cy: y, rx: radius};
          const start = angle - spread,
            mid = orbitPoint(o, angle),
            end = orbitPoint(o, angle + sign * spread);
          const pt = orbitPoint(o, start),
            d = "M" + [pt.x, pt.y] + orbitArc(o, start, spread * 2);
          return {sign, index, d, mid, end, radius, center: {x: o.cx, y}};
        }),
      )
    : [];

  return {
    meter,
    mount,
    facing,
    x,
    y,
    base,
    post,
    aperture,
    half,
    bulb,
    neck,
    depth,
    wheel,
    mouths,
    arcs,
    spread,
    gap,
    initial,
  };
}

export function drawSound(p: Pick<DiagramPainter, "path" | "circle" | "strokeWidth">, b: MotionBody, box: MotionBox) {
  const {meter, mount, x, y, base, post, aperture: h, half: r, bulb, neck, wheel, mouths, arcs} = soundLayout(b, box);
  const {left, right, bottom, top, width} = box;
  const {dash, sound: s = {}, strokeWidth: sw = 1} = b;
  const line = (d: string, fill?: string | Gradient, w = sw) => p.path(d, w, fill, "black", "butt", dash);
  const block = (x1: number, y1: number, x2: number, y2: number, fill: string | Gradient, w = sw) =>
    line("M" + [x1, y1] + "H" + x2 + "V" + y2 + "H" + x1 + "Z", fill, w);
  const disk = (cx: number, cy: number, r: number, fill: string, w = sw) =>
    line("M" + [cx - r, cy] + "a" + [r, r, 0, 1, 0, 2 * r, 0] + "a" + [r, r, 0, 1, 0, -2 * r, 0] + "Z", fill, w);
  const floor = bottom - base;
  block(x - post / 2, y, x + post / 2, mount === "suspended" ? top : floor, meter ? "#d6d6d6" : "#ccc", sw * 0.84);
  if (mount === "stand") block(left, floor, right, bottom, b.fill ?? "#aaa", sw * 0.91);
  if (mount === "wheels") {
    block(left, floor, right, bottom - wheel * 1.17, b.fill ?? "#ccc");
    for (const a of [-1, 1]) {
      const cx = box.x + a * Math.min(width / 2 - wheel, width * 0.294),
        cy = bottom - wheel;
      disk(cx, cy, wheel, s.hub ? "#999" : (b.fill ?? "#eee"));
      if (s.hub) disk(cx, cy, wheel * 0.48, "white", sw * 0.85);
    }
  }
  if (bulb) disk(x, y, r, b.fill ?? "#e5e5e5", sw * 1.23);
  else {
    const k = h * (meter ? 0.29 : 0.268);
    if (meter && mouths.length === 1) {
      const e = Math.min(k * 0.33, neck * 0.4);
      const d =
        "M" +
        [x - neck / 2 + e, y - k] +
        "h" +
        (neck - 2 * e) +
        "q" +
        [e, 0, e, e] +
        "v" +
        (k * 2 - 2 * e) +
        "q" +
        [0, e, -e, e] +
        "h" +
        (-neck + 2 * e) +
        "q" +
        [-e, 0, -e, -e] +
        "v" +
        (-k * 2 + e * 2) +
        "q" +
        [0, -e, e, -e] +
        "Z";
      line(d, "#d7d7d7", sw * 0.86);
    } else block(x - neck / 2, y - k, x + neck / 2, y + k, "#b7b7b7");
    for (const {x: end, sign} of mouths) {
      const a = x + (sign * neck) / 2,
        d = Math.min(h * 0.067, Math.abs(end - a) * 0.36);
      line(
        "M" + [a, y - k] + "L" + [end, y - r] + "V" + (y + r) + "L" + [a, y + k] + "Z",
        meter && mouths.length === 1 ? "#d9d9d9" : coneShade,
      );
      block(end - sign * d, y - r, end, y + r, cylindrical, sw * 0.94);
    }
  }
  const waves = s.waves;
  if (waves) for (const a of arcs) p.path(a.d, waves.strokeWidth ?? sw, undefined, waves.stroke ?? "black", "round");
}

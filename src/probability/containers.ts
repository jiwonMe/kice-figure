import svgpath from "svgpath";
import type {DiagramPainter} from "../graphics/diagram.js";
import type {KitLayout} from "./layout.js";
import type {P} from "./types.js";

/** A gathered cloth bag. Rim, seams, folds, twisted cord and tassels are
 * independent paths. The outline scales independently of the line weight. */
export function drawBag(p: DiagramPainter, l: KitLayout) {
  const {width, height, sw} = l;
  const paint = (d: string, stroke = 0, fill = "none", ink = "black") => {
    const path = svgpath(d)
      .translate(-191, -199)
      .scale(width / 382, height / 398)
      .round(3)
      .toString();
    p.path(path, stroke * sw, fill, ink, "round");
  };
  paint(
    "M101 24C100 32 111 48 124 66Q138 84 130 91C119 104 103 109 79 127C28 164 -2 209 0 268C1 352 80 397 190 398C289 399 380 361 382 267C384 201 344 154 293 119C277 107 258 97 253 90Q248 85 256 73C265 59 281 34 279 23Z",
    1,
    "white",
  );
  paint(
    "M101 24Q102 19 113 16Q109 11 130 10Q137 2 166 5Q192 -3 222 4Q252 4 259 11Q274 12 279 23C280 28 273 32 267 32Q269 37 243 40Q237 48 206 46Q190 50 159 45Q133 46 127 40Q105 38 101 24Z",
    1,
    "white",
  );
  for (const fold of [
    "M111 19Q119 17 130 33L124 24Z M128 11L135 13Q137 23 144 39Z M143 18Q149 35 158 41Q149 33 143 18",
    "M166 6L178 3Q171 19 172 43ZM192 46Q193 31 199 17Q196 34 199 47ZM207 6L212 10L211 39ZM220 7L227 9Q221 38 214 45Q220 35 220 7",
    "M236 22Q235 36 226 43Q232 41 237 29ZM244 37Q253 29 257 16L263 19Q256 32 244 37",
    "M130 51Q137 52 142 77ZM158 50Q165 77 181 83L156 82Q166 80 158 50ZM176 52L183 58L185 83ZM199 54Q210 66 201 79L212 83Q203 78 207 70Z",
    "M222 52L231 49Q226 67 216 79ZM248 48Q244 65 231 77L244 74Q241 68 248 48",
  ])
    paint(fold, 0, "#d0d0d0");
  function rope(at: (u: number) => P, n: number, r: number) {
    for (let i = n - 1; i >= 0; i--) {
      const u = i / n,
        a = at(u),
        b = at((i + 1.18) / n);
      const h = Math.hypot(b.y - a.y, b.x - a.x) || 1;
      const nx = ((b.y - a.y) * r) / h,
        ny = ((a.x - b.x) * r) / h;
      const pt = (t: number, v: number) => [a.x + (b.x - a.x) * t + nx * v, a.y + (b.y - a.y) * t + ny * v].join(",");
      paint(
        "M" +
          pt(0.37, 1) +
          "Q" +
          pt(0.95, 1.18) +
          " " +
          pt(1.32, 0.73) +
          "L" +
          pt(0.54, -1) +
          "Q" +
          pt(-0.18, -1.28) +
          " " +
          pt(-0.38, -0.73) +
          "Z",
        0.44,
        "#b5b5b5",
        "#646464",
      );
      paint("M" + pt(0.32, 0.97) + "L" + pt(-0.3, -0.7), 0.8, "none", "#f7f7f7");
    }
  }
  for (const [x, y, dx] of [
    [131, 84, 30],
    [182, 90, 24],
    [229, 87, 21],
  ]) {
    rope((u) => ({x: x + dx * u, y: y + (x === 131 ? 7 : x === 229 ? -5 : 0) * u}), 4, 4.9);
  }
  for (const [i, pt] of [0, 1].entries()) {
    const low = pt ? {x: 44, y: 202} : {x: 67, y: 168};
    const cord = (u: number) => ({
      x: 141 * (1 - u) ** 2 + (i ? 36 : 120) * u * (1 - u) * 2 + low.x * u * u,
      y: 83 * (1 - u) ** 2 + (i ? 162 : 145) * u * (1 - u) * 2 + low.y * u * u,
    });
    if (i) rope(cord, 26, 4.5);
    else rope(cord, 18, 5.2);
    const {x, y} = low;
    paint("M" + [x + 6, y] + "q-3 14 -12 25l2 -10l-8 10q3 -4 5 -16q2 -12 13 -9Z", 0.24, "#bfbfbf", "#666");
    for (let k = 0; k < 5; k++)
      paint("M" + [x + 4 - 1.7 * k, y + 2 + k * 0.85] + "q-2 8 -6 11t-5 12", 0.22, "none", "#555");
  }
}

export function drawBin(p: DiagramPainter, l: KitLayout, front = false) {
  const {width: w, height: h, depthX: u, depthY: k} = l;
  const a = -w / 2,
    b = -h / 2;
  const face = (points: number[][]) => p.path("M" + points.join("L") + "Z", p.strokeWidth, "white");
  if (!front) {
    face([
      [a, b],
      [a + u, b - k],
      [a + w + u, b - k],
      [a + w + u, b + h - k],
      [a + w, b + h],
      [a, b + h],
    ]);
    p.line(a + u, b - k, a + u, b + h - k);
    p.line(a, b + h, a + u, b + h - k);
    p.line(a + u, b + h - k, a + w + u, b + h - k);
  } else {
    face([
      [a + w, b],
      [a + w + u, b - k],
      [a + w + u, b + h - k],
      [a + w, b + h],
    ]);
    p.rect(a, b, w, h, p.strokeWidth, "white");
    p.line(a, b, a + u, b - k);
  }
}

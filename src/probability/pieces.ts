import svgpath from "svgpath";
import type {DiagramPainter} from "../graphics/diagram.js";
import type {Kit} from "./types.js";
import type {Cell, KitLayout} from "./layout.js";
import {label} from "./tokens.js";

const dots = [
  [],
  [[0, 0]],
  [
    [-1, -1],
    [1, 1],
  ],
  [
    [-1, -1],
    [0, 0],
    [1, 1],
  ],
  [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ],
  [
    [-1, -1],
    [1, -1],
    [0, 0],
    [-1, 1],
    [1, 1],
  ],
  [
    [-1, -1],
    [1, -1],
    [-1, 0],
    [1, 0],
    [-1, 1],
    [1, 1],
  ],
];
export function drawDie(p: DiagramPainter, m: Kit, l: KitLayout, c: Cell) {
  const {x, y, width: w, height: h} = c;
  const [top, left, right] = m.faces ?? [1, 4, 5];
  function face(u: number, v: number, a: number, b: number, d: number, e: number, n: number) {
    const at = (s: number, t: number) => [x + w * (u + a * s + d * t), y + h * (v + b * s + e * t)].join(",");
    p.path("M" + at(0, 0) + "L" + at(1, 0) + " " + at(1, 1) + " " + at(0, 1) + "Z", m.tokenStroke ?? l.sw, "white");
    for (const [sx, sy] of dots[n]) {
      const x = 0.5 + sx * 0.24,
        y = 0.5 + sy * 0.25,
        r = 0.107;
      let path = "";
      for (let i = 0; i < 24; i++) {
        const z = (i * Math.PI) / 12;
        path += (i ? "L" : "M") + at(x + r * Math.cos(z), y + r * Math.sin(z));
      }
      p.path(path + "Z", 0, {
        gradient: "linear",
        x1: 0,
        x2: 1,
        y1: 0,
        y2: 0.9,
        stops: [
          {offset: 0, color: "black"},
          {offset: 1, color: "#636363"},
        ],
      });
    }
  }
  face(0, -0.5, 0.5, 0.25, -0.5, 0.25, top);
  face(-0.5, -0.25, 0.5, 0.25, 0, 0.5, left);
  face(0, 0, 0.5, -0.25, 0, 0.5, right);
}
export function drawCoin(p: DiagramPainter, m: Kit, l: KitLayout, c: Cell) {
  const {x, y, width: w, item} = c,
    r = w / 2,
    s = w / 160,
    pen = m.tokenStroke ?? l.sw;
  p.circle(
    x,
    y,
    r,
    pen,
    {
      gradient: "radial",
      x1: 0.66,
      y1: 0.63,
      x2: 0.51,
      y2: 0.5,
      r1: 0,
      r2: 0.65,
      stops: [
        {offset: 0, color: "white"},
        {offset: 0.66, color: "#f5f5f5"},
        {offset: 1, color: "#c4c4c4"},
      ],
    },
    "#444",
  );
  p.circle(x, y, r - 0.036 * w, pen * 0.38, "none", "#666");
  if (item.back) {
    for (let i = 0; i < 66; i++) {
      const a = (i * 2 * Math.PI) / 66;
      p.circle(x + Math.cos(a) * r * 0.858, y + Math.sin(a) * r * 0.858, r * 0.025, 0, "#474747");
    }
    const curved = (text: string, offset: number, fontSize: number, owner: object, key: string) => {
      const letters = [...text];
      p.label(owner, key, () =>
        letters.forEach((t, i) => {
          const a = (i - (letters.length - 1) / 2) * 0.338,
            sign = offset > 0 ? -1 : 1;
          p.text(x + Math.sin(a) * Math.abs(offset) * s, y + Math.cos(a) * offset * s, t, {
            fontSize: s * fontSize,
            angle: (a * sign * 180) / Math.PI,
            fill: "#353535",
          });
        }),
      );
    };
    curved(m.year ?? "2025", -51, 22, m, "year");
    const digits = [...(item.text ?? "500")];
    const size = item.fontSize ?? Math.min(70, 206 / Math.max(1, digits.length)) * s;
    p.label(item, "text", () =>
      digits.forEach((g, i) =>
        p.text(x + (i - (digits.length - 1) / 2) * size * 0.55, y, g, {
          fontSize: size,
          font: "kice:gothic",
          fill: "#333",
          stroke: "#333",
          strokeWidth: 3.7 * s,
        }),
      ),
    );
    curved("한국은행", 51, 16, {}, "issuer");
  } else {
    const bird = (d: string, t = 1, fill = "none") =>
      p.path(
        svgpath(d).translate(-80, -80).scale(s).translate(x, y).round(3).toString(),
        t * s,
        fill,
        "#282828",
        "round",
      );
    // Crane in flight. Each feather follows the slope of its wing.
    bird(
      "M20 109L48 85Q39 45 72 18Q81 12 77 23Q54 49 74 61L89 57L110 58Q122 36 135 45L126 47Q116 55 107 64L90 76Q115 92 130 111Q113 118 83 98Q66 95 58 84L39 102L30 103Z",
      1.5,
      "#f8f8f8",
    );
    bird("M41 99Q71 64 108 58M48 85Q70 58 91 57M70 62Q49 45 77 20M23 107L55 78M31 105L53 86M84 83Q103 83 122 109", 1.2);
    for (let i = 0; i < 14; i++) {
      const u = i / 13;
      bird(
        "M" + [52 + 12 * u, 78 - 39 * u] + "q" + [-8 + 6 * u, -8, 1 + 6 * u, -11 - 9 * u] + "q" + [-3, 8, 1, 10],
        0.85,
      );
      bird("M" + [64 + 34 * u, 83 - 4 * u] + "q" + [3 + 8 * u, 12, 12 + 18 * u, 12 + 20 * u] + "q-11 -8 -9 -11", 0.83);
    }
    bird("M50 75Q65 55 95 59L75 65L91 62Q74 65 53 85ZM110 58Q122 37 133 45L126 47Q120 47 112 58Z", 0.6, "#444");
    for (let row = 0; row < 3; row++) {
      for (let j = 0; j < 9; j++) {
        const u = j / 8;
        bird(
          "M" +
            [48 + 3 * row + 10 * u, 80 - 37 * u - 1.4 * row] +
            "q" +
            [-6 + 3 * u, -7, 1 + u * 7, -10 - 5 * u] +
            "q-4 9 2 10",
          1.02,
          row === 2 ? "#ededed" : "#aaa",
        );
        bird(
          "M" +
            [64 + 29 * u + row * 1.8, 85 - 3 * u - row * 2] +
            "q" +
            [7, 10, 11 + u * 15 - row * 2, 11 + 16 * u - row * 3] +
            "q-13 -7 -9 -12",
          0.98,
        );
      }
    }
    bird(
      "M21 108L61 74Q72 63 99 60L112 56L97 63L81 75L68 78L35 103M90 77L102 75L98 72L110 76L120 91L111 82M49 78Q57 65 69 63L54 75",
      1,
      "#fbfbfb",
    );
    p.circle(x + 43 * s, y - 36 * s, 1.4 * s, 0, "black");
    const t = [...(item.text ?? "오백원")];
    const fs = item.fontSize ?? Math.min(23, 78 / Math.max(1, t.length)) * s;
    p.label(item, "text", () =>
      t.forEach((g, i) =>
        p.text(x + (i - (t.length - 1) / 2) * fs * 1.14, y + 44 * s, g, {
          fontSize: fs,
          fill: "#eee",
          stroke: "#222",
          strokeWidth: 1.05 * s,
          font: "kice:gothic",
        }),
      ),
    );
  }
}
export function drawChair(p: DiagramPainter, m: Kit, l: KitLayout, c: Cell) {
  const {width: w, x, y, item} = c;
  const a = c.theta + (c.angle * Math.PI) / 180,
    co = Math.cos(a),
    si = Math.sin(a),
    z = m.squash ?? 0.64;
  const sw = m.tokenStroke ?? l.sw;
  // Local transverse / radial coordinates and a vertical height. Only
  // the rear-facing cloth panel obscures the seat in the near half.
  const rear = si > 0.22;
  const scale = 1 + Math.max(0, si) * 0.3;
  const at = (u: number, v: number, h: number) => {
    const side = co * co;
    const tilt = Math.max(0.0, h - 0.42);
    return [
      x + w * scale * (-u * si + v * co + tilt * co * (0.07 + 0.235 * side) + u * side * 0.17),
      y + w * scale * ((u * co + v * si) * z * (1 + side * 0.18) - h * (0.93 + side * 0.01)),
    ];
  };
  const line = (pts: number[][], fill?: string) =>
    p.path("M" + pts.join("L") + (fill ? "Z" : ""), sw, fill ?? "none", "#333", "round");
  const tube = (pts: number[][]) => {
    let d = "M" + pts[0];
    const toward = (a: number[], b: number[]) =>
      a.map((v, i) => v + (b[i] - v) * Math.min(0.32, (w * 0.085) / (Math.hypot(b[0] - a[0], b[1] - a[1]) || 1)));
    for (let i = 1; i < pts.length - 1; i++)
      d += "L" + toward(pts[i], pts[i - 1]) + "Q" + pts[i] + " " + toward(pts[i], pts[i + 1]);
    d += "L" + pts.at(-1);
    p.path(d, w * 0.046 + sw, "none", "#343434", "round");
    p.path(d, Math.max(sw * 0.4, w * 0.046 - sw), "none", "white", "round");
  };
  const cover = () => {
    line(
      [at(-0.43, 0.37, 0.36), at(0.43, 0.37, 0.36), at(0.43, 0.56, 1.19), at(-0.43, 0.56, 1.19)],
      rear ? "#bbb" : "#d9d9d9",
    );
    tube([at(-0.45, 0.38, 0.36), at(-0.45, 0.56, 1.19), at(0.45, 0.56, 1.19), at(0.45, 0.38, 0.36)]);
    if (!rear && item.text) {
      const [cx, cy] = at(0, 0.465, 0.79);
      const angle = (Math.atan2(co * z, -si + 0.36 * co * co) * 180) / Math.PI;
      label(p, m, {...c, x: cx, y: cy, angle}, l.fs, "black");
    }
  };
  if (!rear) cover();
  for (const j of [-1, 1]) {
    tube([at(-0.43, j * 0.37, 0.42), at(-0.43, -j * 0.39, 0), at(0.43, -j * 0.39, 0), at(0.43, j * 0.37, 0.42)]);
  }
  tube([at(-0.43, 0.39, 0.42), at(-0.43, -0.39, 0.42), at(0.43, -0.39, 0.42), at(0.43, 0.39, 0.42)]);
  line([at(-0.43, -0.39, 0.42), at(0.43, -0.39, 0.42), at(0.43, 0.39, 0.42), at(-0.43, 0.39, 0.42)], "#d0d0d0");
  for (const j of [-1, 1]) {
    const u = 0.49 * j;
    tube([at(u, 0.3, 0.42), at(u, -0.15, 0.68), at(u, -0.36, 0.42)]);
    tube([at(u, 0.39, 0.68), at(u, -0.4, 0.68)]);
  }
  if (rear) cover();
}

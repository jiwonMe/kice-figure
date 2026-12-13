import type {DiagramPainter} from "../../graphics/diagram.js";
import type {BenchBox} from "./bench-geometry.js";
import type {BenchRail, BenchPart} from "./bench-types.js";

const color = "#cdcdcd";
export function isMounted(part: BenchPart) {
  return !part.free && ["lens", "lamp", "target", "screen", "slit", "laser"].includes(part.kind);
}
function block(p: DiagramPainter, r: BenchRail, x: number, w: number, fill: string, left: boolean, open = false) {
  const {depth: d, skew: s, top: y, thickness: h} = r;
  p.path("M" + [x, y] + "h" + w + "l" + [s, d] + "h" + -w + "Z", 1, fill);
  p.path("M" + [x + s, y + d] + "h" + w + "v" + h + "h" + -w + (open ? "" : "Z"), 1, fill);
  if (left) {
    const a = s > 0 ? x : x + w;
    p.path("M" + [a, y] + "l" + [s, d] + "v" + h + "l" + [-s, -d] + "Z", 1, "#b4b4b4");
  }
}
export function opticalRail(p: DiagramPainter, r: BenchRail, length: number, fs: number, parts: BenchBox[]) {
  const {depth: d, skew: s, top: y, thickness: h, spacing = fs * 0.35} = r;
  const right = length + s;
  if (r.fill) p.path("M" + [0, y] + "l" + [s, d] + "h" + length + "l" + [-s, -d] + "Z", 0, r.fill);
  if (r.faceFill) p.rect(s, y + d, length, h, 0, r.faceFill);
  p.path("M" + [right, y + d + h] + "H" + s + "v" + -h + "l" + [-s, -d] + "H" + length, 1);
  p.line(s, y + d, right, y + d, 1.15);
  if (r.plain) {
    const a = s > 0 ? 0 : length;
    p.path("M" + [a, y] + "l" + [s, d] + "v" + h + "l" + [-s, -d] + "Z", 1, "#dedede");
  }
  if (!r.plain)
    for (let i = spacing; i < length; i += spacing) p.line(i + s, y + d, i + s - s * 0.16, y + d - d * 0.16, 0.85);
  if (!r.openEnd && !r.plain) for (const x of [0, length - h * 1.33]) block(p, r, x, h * 1.33, color, x === 0);
  if (r.plain && s > 0) p.line(length, y, length + s, y + d, 1);
  for (const b of parts) {
    if (!isMounted(b.part)) continue;
    const {x, part} = b,
      carriage = part.carriage ?? fs * 1.45;
    const support = x + (part.kind === "laser" ? (part.slant ?? 0) * -0.4 : 0);
    const start = support - carriage / 2 - s / 2;
    block(p, r, start, carriage, r.plain ? "#e2e2e2" : color, start < 0 || start + carriage > length);
    if (start >= -0.5 || r.openEnd) p.circle(support + s / 2, y + d + h * 0.55, h * 0.234, 1.05, "#f8f8f8");
    const bottom = y + d * 0.54,
      w = Math.max(2, fs * 0.185);
    const foot = b.part.kind === "laser" || b.part.kind === "slit" ? b.bottom - fs * 0.28 : b.y;
    p.path(
      "M" + [support - w / 2, foot] + "V" + bottom + "q" + [w * 0.5, w * 0.29, w, 0] + "V" + foot + "Z",
      0.9,
      part.kind === "lamp" ? "white" : "#b9b9b9",
    );
  }
}
function oval(p: DiagramPainter, x: number, y: number, w: number, h: number, stroke: number, fill: string) {
  const arc = "a" + [w / 2, h / 2] + " 0 0 1 ";
  p.path("M" + [x, y - h / 2] + arc + [0, h] + arc + [0, -h] + "Z", stroke, fill);
}
export function apparatus(p: DiagramPainter, b: BenchBox, r: BenchRail | undefined, fs: number) {
  const {part, x, y, width: w, height: h, top} = b;
  const side = r && r.skew < 0 ? -1 : 1;
  const fill = part.fill;
  if (part.kind === "illumination") {
    const count = h === 0 ? 1 : (part.count ?? 3);
    for (let j = 0; j < count; j++) {
      const cy = count === 1 ? y : top + (h * j) / (count - 1);
      const head = part.headLength ?? fs * 0.45;
      p.arrow(
        {x: x - w / 2, y: cy},
        {x: x + w / 2, y: cy},
        part.strokeWidth ?? 1.75,
        head,
        part.headWidth ?? head * 0.76,
      );
    }
  } else if (part.kind === "screen" && !r) {
    p.rect(x - w / 2, top, w, h, 0, fill ?? "black");
  } else if (part.kind === "slit" && !r) {
    for (const {start, end} of b.segments)
      if (end > start) p.rect(x - w / 2, start, w, end - start, part.strokeWidth ?? 0.9, fill ?? color);
  } else if (part.kind === "laser" || part.kind === "sensor") {
    const dx = Math.max(-w * 0.88, Math.min(w * 0.88, part.slant ?? (part.kind === "sensor" ? w * 0.08 : w * 0.23)));
    const dy = Math.min(h * 0.7, Math.abs(dx) * 1.22);
    const x0 = x - w / 2 + Math.max(0, -dx),
      front = w - Math.abs(dx);
    p.path("M" + [x0, top + dy] + "l" + [dx, -dy] + "h" + front + "l" + [-dx, dy] + "Z", 1, fill ?? "white");
    const x1 = dx > 0 ? x0 + front : x0;
    p.path("M" + [x1, top + dy] + "l" + [dx, -dy] + "v" + (h - dy) + "l" + [-dx, dy] + "Z", 0.95, fill ?? "white");
    p.rect(x0, top + dy, front, h - dy, 1, fill ?? "white");
    if (part.kind === "laser" && dx > 0 && !part.free) oval(p, x1 + dx * 0.5, y + dy * 0.15, 2.5, 4.2, 0.8, "#777");
  } else if (part.kind === "slit") {
    const depth = Math.min(fs * 0.115, w * 0.25),
      run = w - depth,
      dy = Math.max(-h * 0.95, Math.min(h * 0.95, part.slant ?? side * h * 0.4));
    const v = top - Math.min(0, dy),
      u = x - w / 2 + depth / 2,
      size = h - Math.abs(dy);
    const solid = (pos: number) => p.rect(pos - depth / 2, v + (dy * (pos - u)) / run, depth, size, 0.95, color);
    const panel = (a: number, z: number, off: number, block: number) => {
      const px = u + run * a,
        py = v + dy * a + off;
      p.path(
        "M" +
          [px, py] +
          "l" +
          [run * (z - a), dy * (z - a)] +
          "v" +
          block +
          "l" +
          [-run * (z - a), -dy * (z - a)] +
          "Z",
        0.87,
        fill ?? "#eeeeee",
      );
    };
    solid(u);
    const openings = b.openings.map((n) => (n - top) / h),
      gap = b.aperture / (2 * h);
    let left = 0;
    for (const pos of openings) {
      panel(left, pos - gap, 0, size);
      panel(pos - gap, pos + gap, 0, size * 0.24);
      panel(pos - gap, pos + gap, size * 0.76, size * 0.24);
      left = pos + gap;
    }
    panel(left, 1, 0, size);
    solid(u + run);
  } else if (part.kind === "magnifier") {
    p.rect(x - w * 1.16, y - h * 0.08, w * 0.79, h * 0.16, 1, color);
    oval(p, x, y + h * 0.12, w, h * 0.88, 0.95, color);
    oval(p, x, y - h * 0.09, w, h * 0.8, 1, color);
    oval(p, x, y - h * 0.025, w * 0.94, h * 0.61, 0.85, "white");
  } else if (part.kind === "lens" || part.kind === "target") {
    const target = part.kind === "target",
      depth = w * (target ? 0.05 : 0.24);
    const face = w - depth;
    oval(p, x + (side * depth) / 2, y, face, h, 1, fill ?? color);
    p.rect(x - depth / 2, top, depth, h, 0, fill ?? color);
    oval(p, x - (side * depth) / 2, y, face, h, 1, fill ?? (target ? "#666666" : color));
    if (target) {
      const a = w * (side > 0 ? 0.075 : 0.1),
        hh = h * (side > 0 ? 0.265 : 0.65);
      p.path(
        "M" +
          [x - a, y + hh * 0.47 - side * a] +
          "V" +
          (y - hh * 0.13 - side * a) +
          "l" +
          [-a, side * -a] +
          "L" +
          [x, y - hh * 0.52] +
          "L" +
          [x + 2 * a, y - hh * 0.13 + side * 2 * a] +
          "l" +
          [-a, side * -a] +
          "V" +
          (y + hh * 0.47 + side * a) +
          "Z",
        0.85,
        "white",
      );
    } else oval(p, x - side * depth * 0.12, y, face * 0.82, h * 0.98, 1, "white");
  } else if (part.kind === "lamp") {
    const t = top,
      base = t + h,
      lip = fs * 0.17;
    const left = x - w * 0.14,
      right = left + w;
    const slant = w * (side > 0 ? 0.34 : 0.68),
      height = h * (side > 0 ? 0.84 : 0.61);
    const body = left + slant;
    p.path(
      "M" + [left, base] + "V" + (base - height) + "L" + [body, t] + "H" + right + "V" + base + "Z",
      0.95,
      side > 0 ? "#d6d6d6" : "white",
    );
    p.path("M" + [left, base] + "V" + (base - height) + "h" + lip + "V" + base + "Z", 0.9, color);
    p.path(
      "M" + [left + lip, base] + "V" + (base - height) + "L" + [body + lip, t] + "L" + [body + lip, t + height] + "Z",
      0.92,
      side > 0 ? "#bcbcbc" : "white",
    );
    if (side > 0) p.rect(right - lip, t + lip * 0.5, lip, h - lip * 0.5, 0.95, color);
    else
      p.path("M" + [body + lip, t] + "H" + right + "V" + (t + height) + "L" + [left + lip, base] + "Z", 0.95, "white");
    oval(p, left + lip * 0.25, y, w * 0.26, h * 0.16, 1.1, "#777");
    for (const k of [-1.5, -0.5, 0.5, 1.5]) {
      const a = right + fs * 0.28;
      p.line(a, y + k * h * 0.215, a + fs * 0.58, y + k * h * 0.257, 1);
    }
  } else if (part.kind === "screen") {
    const depth = Math.min(fs * (r?.plain ? 0.115 : 0.22), w * 0.25);
    const run = w - depth,
      dy = Math.max(-h * 0.95, Math.min(h * 0.95, part.slant ?? side * h * 0.39));
    const y1 = top - Math.min(0, dy),
      height = h - Math.abs(dy);
    const x1 = x - w / 2 + (side > 0 && !r?.plain ? depth * 0.35 : 0);
    const face = fill ?? (side > 0 && !r?.plain ? "#666" : "#e4e4e4");
    const start = x1 + (side < 0 ? depth : 0);
    const edge = start + (side > 0 ? run : 0);
    const topY = y1 + Math.max(0, dy);
    const shade = "#999";
    p.path("M" + [start, y1] + "l" + [run, dy] + "v" + height + "l" + [-run, -dy] + "Z", 1, face);
    p.path("M" + [start, y1] + "h" + side * depth + "l" + [run, dy] + "h" + -side * depth + "Z", 1, shade);
    p.rect(edge - Math.max(0, -side * depth), topY, depth, height, 1, shade);
    if (side > 0 && !r?.plain && face !== "white") {
      p.path(
        "M" +
          [x - w * 0.084, y - h * 0.074] +
          "l" +
          [w * 0.11, h * 0.04] +
          "v" +
          h * 0.2 +
          "l" +
          [w * 0.086, h * 0.03] +
          "l" +
          [-w * 0.15, h * 0.064] +
          "l" +
          [-w * 0.15, -h * 0.145] +
          "l" +
          [w * 0.104, h * 0.037] +
          "Z",
        0,
        "white",
      );
    }
  } else if (part.kind === "eye") {
    const a = x - w / 2,
      t = y - h / 2;
    const pt = (u: number, v: number) => [a + u * w, t + v * h].join(",");
    p.path(
      "M" + pt(0, 0.08) + "Q" + pt(0.44, -0.06) + " " + pt(1, 0.24) + "Q" + pt(0.56, 0.12) + " " + pt(0.18, 0.18) + "Z",
      0.55,
      "#303030",
    );
    p.path(
      "M" +
        pt(0.02, 0.34) +
        "Q" +
        pt(0.58, 0.28) +
        " " +
        pt(0.92, 0.79) +
        "Q" +
        pt(0.43, 0.61) +
        " " +
        pt(0.22, 1) +
        "Z",
      0.75,
      "#c0c0c0",
    );
    p.circle(a + 0.25 * w, t + h * 0.623, h * 0.265, 0.5, {
      gradient: "radial",
      x1: 0.4,
      y1: 0.45,
      r1: 0,
      x2: 0.5,
      y2: 0.5,
      r2: 0.56,
      stops: [
        {offset: 0, color: "black"},
        {offset: 1, color: "#777"},
      ],
    });
    p.circle(a + 0.21 * w, t + h * 0.62, h * 0.14, 0, "black");
    p.circle(a + 0.15 * w, t + h * 0.56, h * 0.064, 0, "white");
    p.path("M" + pt(0, 0.3) + "Q" + pt(0.53, 0.22) + " " + pt(0.92, 0.78), 1.38);
  }
}

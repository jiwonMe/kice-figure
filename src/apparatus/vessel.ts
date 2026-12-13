import type {DiagramPoint} from "../graphics/diagram-types.js";
import {DiagramPainter} from "../graphics/diagram.js";
import {printLabelWidth} from "../print/typography.js";
import {offsetLabel} from "../graphics/diagram-label.js";
import {diagramText} from "../graphics/diagram-text.js";
import type {Chamber, Vessel, VesselDivider, VesselSystemMark} from "./vessel-types.js";
import {
  across,
  beakerProfile,
  chambers,
  dividerPoint,
  dividerThickness,
  vesselHeight,
  vesselPorts,
  vesselTransfer,
} from "./vessel-geometry.js";

function tire(p: DiagramPainter, cx: number, cy: number, r: number) {
  for (const [radius, fill] of [
    [1, "#555"],
    [0.91, "white"],
    [0.86, "white"],
  ] as const)
    p.circle(cx, cy, r * radius, r * 0.012, fill);
  const point = (angle: number, radius: number) =>
    [cx + Math.cos(angle) * radius, cy + Math.sin(angle) * radius] as const;
  for (let i = 0; i < 20; i++) {
    const a = ((i + 0.5) * Math.PI) / 10;
    const [x, y] = point(a, 0.86 * r);
    const [u, v] = point(a + (i % 2 ? 1 : -1) * Math.PI * 0.44, 0.14 * r);
    p.line(x, y, u, v, 0.012 * r);
  }
  p.circle(cx, cy, r * 0.17, r * 0.012, "#ddd");
  p.circle(cx, cy, r * 0.12, r * 0.012, "#bcbcbc");
  p.circle(cx, cy, r * 0.024, r * 0.01, "white");
  const [x, y] = point(2.14, 0.86 * r),
    [u, v] = point(2.14, 0.75 * r);
  p.line(x, y, u, v, r * 0.04);
}

function outline(p: DiagramPainter, v: Vessel) {
  const {x, y, width: w, wall, open} = v,
    h = vesselHeight(v);
  if (v.shape === "tire") return tire(p, x + w / 2, y + w / 2, w / 2);
  if (v.shape === "round") {
    const cx = x + w / 2,
      cy = y + w / 2;
    if (wall) {
      p.circle(cx, cy, w / 2, 1);
      p.circle(cx, cy, w / 2 - wall / 2, wall - Math.min(wall, 1), undefined, "#aaa");
      p.circle(cx, cy, w / 2 - wall, 1);
    } else p.circle(cx, cy, w / 2);
    return;
  }
  const r = Math.min(w / 2, h / 2, v.radius ?? 0);
  if (open === "top") {
    if (wall) {
      p.path(`M${x},${y}v${h}h${w}v${-h}h${-wall}V${y + h - wall}H${x + wall}V${y}Z`, 1, "#ccc");
    } else if (v.lip || r) {
      p.path(beakerProfile(v).outline());
    } else p.path(`M${x},${y}v${h}h${w}v${-h}`);
  } else if (open) {
    const left = open === "left";
    p.path(`M${x + (left ? 0 : w)},${y}h${left ? w : -w}v${h}h${left ? -w : w}`);
  } else if (r) {
    const line = `M${x + r},${y}h${w - 2 * r}q${r},0 ${r},${r}v${h - 2 * r}q0,${r} ${-r},${r}h${2 * r - w}q${-r},0 ${-r},${-r}v${2 * r - h}q0,${-r} ${r},${-r}Z`;
    p.path(line);
  } else p.rect(x, y, w, h);
}

function solid(p: DiagramPainter, c: Chamber, x: number, y: number, span: number) {
  const w = c.solidWidth ?? span * 0.38,
    h = c.solidHeight ?? w * 0.23;
  const a = x - w / 2,
    b = x + w / 2;
  if (c.solid === "mound") p.path(`M${a},${y}Q${x},${y - 2 * h} ${b},${y}Z`, 0.9, "#999");
  else if (c.solid === "bar") p.rect(a, y - h, w, h, 0.9, "#999");
  else if (c.solid === "pellet") {
    const rx = w * 0.18,
      ry = h / 2;
    p.path(`M${a + rx},${y - h}H${b - rx}a${rx},${ry} 0 0 1 0,${h}H${a + rx}a${rx},${ry} 0 0 1 0,${-h}Z`, 0.9, "#ccc");
    p.path(`M${a + rx},${y - h}a${rx},${ry} 0 0 1 0,${h}`, 0.9);
  } else {
    p.rect(a, y - h, w, h, 0.8, "#aaa");
    p.path(`M${a},${y - h}a${w / 2},${h / 5} 0 1 0 ${w},0a${w / 2},${h / 5} 0 1 0 ${-w},0Z`, 0.8, "#ddd");
  }
}

function divider(p: DiagramPainter, v: Vessel, d: VesselDivider, fontSize: number) {
  const horizontal = !across(v),
    thickness = dividerThickness(v, d);
  const {x, y} = dividerPoint(v, d);
  const a = dividerPoint(v, d, 0),
    b = dividerPoint(v, d, 1);
  if (d.kind === "piston") {
    const fill = d.fill ?? "#999";
    if (horizontal) p.rect(v.x, y - thickness / 2, v.width, thickness, 0.85, fill);
    else p.rect(x - thickness / 2, v.y, thickness, vesselHeight(v), 0.85, fill);
    if (d.lock) {
      const s = d.lock === "start" ? 1 : -1;
      const t = d.lock === "start" ? a : b,
        r = fontSize * 0.28;
      p.path(
        horizontal
          ? `M${t.x + s * r},${y}l${-2 * s * r},${-r}v${2 * r}Z`
          : `M${x},${t.y + s * r}l${-r},${-2 * s * r}h${2 * r}Z`,
        0,
        "black",
      );
    }
    if (d.load) {
      const bottom = y - thickness / 2,
        w = Math.min(fontSize, v.width * 0.42);
      if (d.load === "weight") {
        p.rect(x - w * 0.13, bottom - w * 1.13, w * 0.26, w * 0.18, 1, "#888");
        p.rect(x - w * 0.24, bottom - w * 1.22, w * 0.48, w * 0.12, 1, "#888");
        p.path(
          `M${x - w * 0.36},${bottom}q${-w * 0.14},0 ${-w * 0.14},${-w * 0.14}v${-w * 0.75}q0,${-w * 0.14} ${w * 0.14},${-w * 0.14}h${w * 0.72}q${w * 0.14},0 ${w * 0.14},${w * 0.14}v${w * 0.75}q0,${w * 0.14} ${-w * 0.14},${w * 0.14}Z`,
          1,
          "#818181",
        );
      } else {
        p.path(
          `M${x - v.width * 0.35},${bottom}q${v.width * 0.35},${-v.width * 0.42} ${v.width * 0.7},0Z`,
          0.6,
          "#ddd",
          "#999",
        );
      }
    }
  } else if (thickness) p.line(a.x, a.y, b.x, b.y, thickness, d.fill);
  if (d.label) {
    const {text, dx, dy, along, fontSize: size = fontSize * 0.8} = d.label;
    const start = dividerPoint(v, d, along);
    const tx = start.x + dx,
      ty = start.y + dy;
    const pad = Math.min(0.6, (size * 0.38) / Math.max(1, Math.hypot(dx, dy)));
    p.line(start.x, start.y, tx - pad * dx, ty - pad * dy, Math.max(0.65, size * 0.04));
    p.text(tx, ty, text, {fontSize: size, align: dx < 0 ? "right" : "left"}, d.label);
  }
}

function vessel(p: DiagramPainter, v: Vessel, mark: VesselSystemMark) {
  const {width: w, x, y} = v,
    h = vesselHeight(v);
  const size = mark.fontSize ?? 28;
  p.strokeWidth = v.strokeWidth ?? mark.strokeWidth ?? 2.4;
  for (const [index, box] of chambers(v).entries()) {
    const {chamber: c, width, height} = box;
    const cx = box.x + width / 2,
      cy = box.y + height / 2;
    if (c.fill) {
      if (v.shape === "round") p.circle(cx, cy, w / 2, 0, c.fill);
      else if (v.radius && v.open === "top" && !v.wall)
        p.path(beakerProfile(v).slice(box.y, box.y + height), 0, c.fill);
      else p.rect(box.x, box.y, width, height, 0, c.fill);
    }
    if (c.particles)
      for (let i = 0; i < c.particles; i++) {
        const angle = (2 * Math.PI * i) / c.particles;
        p.circle(
          cx + width * 0.325 * Math.sin(angle),
          cy - height * 0.36 * Math.cos(angle),
          size * 0.06,
          0.95,
          "white",
        );
      }
    if (c.solid) solid(p, c, cx, box.y + height - (v.wall ?? 0), width);
    const fs = c.fontSize ?? size;
    const tx = cx + (c.dx ?? 0),
      ty = cy + (c.dy ?? 0),
      leading = c.lineHeight ?? mark.lineHeight ?? fs * 1.24;
    p.label(c, "text", () => diagramText(p, tx, ty, c.text!, fs, leading, c.columnWidth, width * 0.89));
    if (c.pour && !across(v) && v.dividers?.[index]?.kind === "surface") {
      const top = ty + (leading * (c.text.split("\n").length - 1)) / 2 + fs * 0.52;
      const bottom = box.y + height - fs * 0.2;
      if (bottom > top + 1)
        p.arrow({x: tx, y: top}, {x: tx, y: bottom}, fs * 0.035, fs * 0.39, Math.min(fs * 0.25, bottom - top));
    }
  }
  for (const d of v.dividers ?? []) divider(p, v, d, size);
  outline(p, v);
  if (v.caption) {
    const fs = v.captionSize ?? size;
    p.label(v, "caption", () => diagramText(p, x + w / 2, y + h + (v.captionGap ?? fs), v.caption!, fs));
  }
}

function valve(
  p: DiagramPainter,
  center: DiagramPoint,
  vertical: boolean,
  flip: boolean,
  width: number,
  open: boolean,
) {
  const pt = (x: number, y: number) => {
    const side = flip ? -1 : 1;
    return vertical
      ? [center.x - side * y * width, center.y + x * width]
      : [center.x + x * width, center.y + side * y * width];
  };
  const draw = (points: number[][], fill = "white") =>
    p.path("M" + points.map(([x, y]) => pt(x, y).join(",")).join("L") + "Z", width * 0.1, fill);
  if (!open)
    draw(
      [
        [-0.1, -1.35],
        [-0.24, -2.6],
        [0, -2.95],
        [0.24, -2.6],
        [0.1, -1.35],
      ],
      "#bbb",
    );
  draw([
    [-0.8, -1.3],
    [0.8, -1.3],
    [0.8, 1.3],
    [-0.8, 1.3],
  ]);
  for (const y of [-1.55, 1.3])
    draw([
      [-1, y],
      [1, y],
      [1, y + 0.25],
      [-1, y + 0.25],
    ]);
  draw([
    [-0.46, 1.55],
    [0.46, 1.55],
    [0.32, 2],
    [-0.32, 2],
  ]);
  if (open) {
    draw(
      [
        [-0.2, -1.4],
        [0.2, -1.4],
        [0.2, -2.3],
        [-0.2, -2.3],
      ],
      "#bbb",
    );
    const [x, y] = pt(0, -2.42);
    p.circle(x, y, width * 0.62, width * 0.09, "white");
    p.circle(x, y, width * 0.28, width * 0.09, "white");
  } else p.circle(center.x, center.y, width * 0.44, width * 0.09, "white");
}

function link(p: DiagramPainter, ports: ReturnType<typeof vesselPorts>[number], size: number) {
  const {link: l, from: a, to: b, vertical, center: c} = ports;
  const {fontSize: fs = size * 0.8, width: w = 8, strokeWidth: sw = l.kind === "arrow" ? 1.6 : 2.4} = l;
  if (l.kind === "arrow") {
    const {start, end, len, headSize, headWidth} = vesselTransfer(ports, size);
    if (len < 0.01) return;
    p.arrow(start, end, sw, headSize, headWidth);
  } else {
    const d =
      l.kind === "bypass"
        ? `M${a.x + sw},${a.y}H${a.x - w * 2}Q${a.x - 3 * w},${a.y} ${a.x - 3 * w},${a.y - w}V${c.y + w}Q${a.x - 3 * w},${c.y} ${a.x - 2 * w},${c.y}H${b.x + 2 * w}Q${b.x + 3 * w},${c.y} ${b.x + 3 * w},${c.y + w}V${b.y - w}Q${b.x + 3 * w},${b.y} ${b.x + 2 * w},${b.y}H${b.x - sw}`
        : `M${a.x},${a.y}L${b.x},${b.y}`;
    p.path(d, w + sw);
    p.path(d, Math.max(0.25, w - sw), undefined, "white", "round");
    valve(p, c, vertical, !!l.flip, w, !!l.open);
  }
  const gap = l.labelGap ?? (l.kind === "arrow" ? fs : Math.max(w * 3.8, fs * 1.5));
  const label = (text: string, sign: number) => {
    const offset = gap + (text.split("\n").length - 1) * fs * 0.63;
    diagramText(p, c.x + (vertical ? sign * (gap + fs * 0.45) : 0), c.y + (vertical ? 0 : sign * offset), text, fs);
  };
  if (l.label) p.label(l, "label", () => label(l.label!, -1));
  if (l.below) p.label(l, "below", () => label(l.below!, 1));
  for (const note of l.notes ?? []) offsetLabel(p, note, c, fs);
}

export function vesselSystem(mark: VesselSystemMark) {
  const p = new DiagramPainter(mark.strokeWidth ?? 2.4);
  const ports = vesselPorts(mark);
  for (const v of mark.vessels) vessel(p, v, mark);
  for (const item of ports) link(p, item, mark.fontSize ?? 28);
  for (const callout of mark.callouts ?? []) {
    const {x, y, text, fontSize: size = (mark.fontSize ?? 28) * 0.8} = callout;
    const half = Math.max(...text.split("\n").map((line) => printLabelWidth(line, size))) / 2 + 4;
    for (const t of callout.targets) {
      const v = mark.vessels.find((v) => v.id === t.vessel);
      if (!v) throw new TypeError("Unknown vessel callout target: " + t.vessel);
      const d = t.divider === undefined ? undefined : v.dividers?.[t.divider];
      if (t.divider !== undefined && !d) throw new RangeError("Unknown divider in vessel " + v.id);
      const target = d
        ? dividerPoint(v, d, t.along)
        : {x: v.x + v.width * (t.x ?? 0.5), y: v.y + vesselHeight(v) * (t.y ?? 0.5)};
      const dx = target.x - x,
        dy = target.y - y;
      const h = size * 0.6 * text.split("\n").length;
      const reach = Math.min(1, half / Math.max(0.01, Math.abs(dx)), h / Math.max(0.01, Math.abs(dy)));
      p.line(x + dx * reach, y + dy * reach, target.x, target.y, Math.max(0.6, size * 0.04));
    }
    p.label(callout, "text", () => diagramText(p, x, y, text, size));
  }
  p.annotate(mark.annotations, 1);
  return p.group(mark);
}

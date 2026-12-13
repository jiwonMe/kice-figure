import type {Gradient, LinearGradient} from "vega";
import type {CircuitPainter} from "./circuit-painter.js";

type Part = {id: string; strokeWidth?: number};
type Pair = {from: string; to: string};
type Frame = {x: number; y: number; width: number; height: number};
type Transformer = {
  kind: "transformer";
  ports: {primaryStart: string; primaryEnd: string; secondaryStart: string; secondaryEnd: string};
  primaryTurns: number;
  secondaryTurns: number;
  core:
    | (Frame & {
        style: "frame";
        depth: number;
        rise: number;
        leg: number;
        secondaryLeg?: number;
        yoke: number;
        fill: string;
        sideFill: string;
        topFill: string;
        innerFill?: string;
        secondaryTop: number;
        primaryTop: number;
        secondaryRise?: number;
      })
    | (Frame & {style: "rod"})
    | {style: "air"; top: number; height: number; width: number; gap?: number}
    | {style: "radio"; width: number};
};
type Cylinder = Pair & {
  kind: "cylinderResistor";
  diameter: number;
  endRadius: number;
  fill?: string;
  split?: {fraction: number; fill: string};
  tap?: string;
};
type Cell = Pair & {
  kind: "electrochemicalCell";
  electrodeWidth: number;
  electrodeFinish?: "polished" | "matte" | "brushed";
  electrodeLength: number;
  electrolyteY: number;
  vessels?: Frame[];
  glass?: number;
  bridge?: Frame;
  chamber?: {left: number; right: number; base: number; portTop: number; portBottom: number};
  perspective?: boolean;
};
type Kit = Pair & {kind: "electrolysisKit"; height: number; bubbles?: boolean};
type Lamp = Pair & {kind: "indicatorLamp"; top: number; size: number; bend?: number; lit?: boolean};
type Bench = Pair & {kind: "benchSupply"; width: number; height: number; outlet?: {x: number; y: number}};
export type ExtraComponent = Part &
  (
    | Transformer
    | Cylinder
    | Cell
    | Kit
    | Lamp
    | Bench
    | (Pair & {kind: "patchCord"; bendX: number; loopY?: number; color?: string})
    | (Pair & {kind: "fieldCapacitor"; plateWidth: number; depth: number; showFields?: boolean})
    | (Pair & {kind: "tuningCapacitor"; gap: number; plateLength: number})
    | {kind: "antenna" | "ground"; terminal: string; width: number}
    | (Pair & {kind: "speaker"; width: number; waves?: number})
  );

const shading = (colors: string[], horizontal = false): LinearGradient => ({
  gradient: "linear",
  x1: 0,
  y1: 0,
  x2: horizontal ? 1 : 0,
  y2: horizontal ? 0 : 1,
  stops: colors.map((color, i) => ({color, offset: i / (colors.length - 1)}))
});
const metal = shading(["#9e9e9e", "#e0e0e0", "#fff", "#e0e0e0", "#9e9e9e"], true);
const glass = shading(["#b3b3b3", "#f2f2f2", "#c4c4c4"], true);

function oval(x: number, y: number, rx: number, ry: number) {
  return `M${x - rx} ${y}a${rx} ${ry} 0 1 0 ${rx * 2} 0a${rx} ${ry} 0 1 0 ${-rx * 2} 0Z`;
}

// Symbol coordinates are local to their terminals. The same templates also serve
// the smaller apparatus drawings that share a panel with a second experiment.
function symbol(p: CircuitPainter, x = 0, y = 0, sx = 1, sy = sx) {
  return (path: string, width = 1, fill?: string | Gradient, ink = "black") => {
    p.marks.push({
      type: "path",
      encode: {
        update: {
          x: {value: x},
          y: {value: y},
          scaleX: {value: sx},
          scaleY: {value: sy},
          path: {value: path},
          fill: typeof fill === "object" ? {value: fill} : {value: fill ?? null},
          stroke: {value: width ? ink : null},
          strokeWidth: {value: width}
        }
      }
    });
  };
}

function cylinder(c: Cylinder, p: CircuitPainter) {
  const a = p.node(c.from),
    b = p.node(c.to);
  const length = Math.hypot(b.x - a.x, b.y - a.y);
  const r = c.diameter / 2,
    rx = c.endRadius;
  if (length <= rx) throw new RangeError("Cylinder length must exceed the end radius");
  const front = c.split?.fill ?? c.fill ?? "#e4e4e4";
  const face = (x: number) => `M${x} ${-r}a${rx} ${r} 0 0 1 0 ${2 * r}`;
  const body = (end: number) => `${face(end)}H0a${rx} ${r} 0 0 1 0 ${-2 * r}Z`;
  const end = length - rx;
  const start = p.marks.length;
  const draw = symbol(p, a.x, a.y);
  draw(body(end), p.strokeWidth, c.fill ?? shading(["#b3b3b3", "#fff", "#bbb"]));
  if (c.split) draw(body(end * c.split.fraction), p.strokeWidth, c.split.fill);
  draw(oval(0, 0, rx, r), p.strokeWidth, front);
  draw(`M${-rx} 0H0`, p.strokeWidth);
  const angle = Math.atan2(b.y - a.y, b.x - a.x);
  if (c.tap) {
    const tap = p.node(c.tap);
    const at = (tap.x - a.x) * Math.cos(angle) + (tap.y - a.y) * Math.sin(angle);
    if (at < 0 || at > end) throw new RangeError("Resistor tap is outside the cylinder");
    draw(face(at), p.strokeWidth);
    for (let t = 0; t < Math.PI; t += 0.55) {
      const u = Math.min(Math.PI, t + 0.26);
      draw(`M${at - rx * Math.sin(t)} ${r * Math.cos(t)}L${at - rx * Math.sin(u)} ${r * Math.cos(u)}`, 0.85);
    }
    const dy = (tap.y - a.y) * Math.cos(angle) - (tap.x - a.x) * Math.sin(angle);
    if (Math.abs(dy) > 0.01) draw(`M${at} 0v${dy}`, p.strokeWidth);
  }
  for (const mark of p.marks.slice(start)) {
    if (mark.type === "path" && mark.encode?.update) mark.encode.update.angle = {value: (angle * 180) / Math.PI};
  }
}

function transformer(c: Transformer, p: CircuitPainter) {
  const {core, ports} = c;
  const windings = [
    {a: p.node(ports.primaryStart), b: p.node(ports.primaryEnd), turns: c.primaryTurns},
    {a: p.node(ports.secondaryStart), b: p.node(ports.secondaryEnd), turns: c.secondaryTurns}
  ];
  const draw = symbol(p);
  if (core.style === "frame") {
    const {x, y, width, height, depth: d, rise: h, yoke, leg, secondaryLeg = leg, fill, sideFill, topFill} = core;
    const end = x + width,
      bottom = y + height,
      inner = end - secondaryLeg;
    const floor = bottom - yoke,
      ceil = y + yoke;
    draw(`M${x} ${y}l${d} ${-h}h${width}l${-d} ${h}Z`, 0, topFill);
    draw(`M${end} ${y}l${d} ${-h}v${height}l${-d} ${h}Z`, 0, sideFill);
    draw(`M${x} ${y}h${width}v${height}h${-width}Z M${x + leg} ${ceil}V${floor}H${inner}V${ceil}Z`, 0, fill);
    draw(`M${x + leg} ${ceil}h${d}V${floor - h}l${-d} ${h}Z`, 0, core.innerFill ?? sideFill);
    draw(`M${x + leg} ${floor}l${d} ${-h}H${inner}v${h}Z`, 0, core.innerFill ? sideFill : topFill);
    windings.forEach(({a, b, turns}, k) => {
      const l = k ? inner : x,
        r = k ? end : x + leg,
        top = k ? core.secondaryTop : core.primaryTop;
      const bottom = b.y;
      p.line(a.x, a.y, k ? r + d : l, a.y);
      p.line(b.x, b.y, k ? r : l, b.y);
      for (let i = 0; i < turns; i++) {
        const yy = top + ((bottom - top) * i) / Math.max(1, turns - 1);
        const dy = k ? (core.secondaryRise ?? h) : Math.min(d * 0.54, top - a.y);
        const far = r + d - (k ? 0 : 1.5);
        if (k && i === turns - 1) {
          draw(`M${l} ${yy - 4}q-3 4 1 4H${r}`, p.strokeWidth);
          continue;
        }
        const curl = 1.65;
        draw(`M${l} ${yy - 4}q-3 4 1 4H${r - 2}q2 0 4 -1L${far} ${yy - dy}q${curl * 2} -3 0 -3`, p.strokeWidth);
      }
    });
  } else if (core.style === "rod") {
    const {x, y, height, width} = core;
    const ry = height / 2,
      rx = height * 0.2;
    const body: LinearGradient = {
      gradient: "linear",
      x1: 0,
      y1: 0,
      x2: 0,
      y2: 1,
      stops: [
        {offset: 0, color: "#aaa"},
        {offset: 0.33, color: "#fff"},
        {offset: 0.74, color: "#b3b3b3"},
        {offset: 0.96, color: "#cacaca"},
        {offset: 1, color: "#cacaca"}
      ]
    };
    draw(`M${x} ${y}h${width}a${rx} ${ry} 0 0 1 0 ${height}h${-width}Z`, 1, body);
    draw(oval(x, y + ry, rx, ry), 1, "#ccc");
    for (const {a, b, turns} of windings) {
      const pitch = (b.x - a.x) / (turns - 0.38);
      for (let i = 0; i < turns; i++) {
        const l = b.x - (turns - i - 1) * pitch;
        const dx = i < turns - 1 ? height * 0.045 : 0;
        draw(
          `M${l - pitch * 0.5} ${y}c${pitch * 0.05} -8 ${pitch * 0.47} -11 ${pitch * 0.5} ${ry}l${dx} ${ry}`,
          p.strokeWidth
        );
        if (i < turns - 1) draw(`M${l + dx} ${y + height}c0 8 ${pitch * 0.3} 9 ${pitch * 0.3} 0`, p.strokeWidth);
      }
      for (const n of [a, b]) p.line(n.x, y + height, n.x, n.y);
    }
  } else if (core.style === "air") {
    const {top, height: h, width} = core;
    const centers = windings.map(({a, b}) => (a.x + b.x) / 2);
    const gap = core.gap ?? centers[1] - centers[0] - width;
    const midX = (centers[0] + centers[1]) / 2;
    for (const [j, {a, b, turns}] of windings.entries()) {
      const start = midX + (j - 0.5) * (gap + width) - width / 2,
        step = width / (turns + 1.2);
      const half = step * 0.337,
        mid = top + h / 2;
      // Each foreground arc overlaps the finer back half of the next turn.
      for (let i = 0; i <= turns; i++) {
        const x = start + step * (i + 0.016),
          left = i ? x - half : start;
        const right = i === turns ? start + width : x + step + half;
        const cx = (left + right) / 2;
        const topArc = (end: number, line: number) =>
          draw(`M${end} ${mid}C${end} ${mid - h * 0.28} ${end + (cx - end) * 0.46} ${top} ${cx} ${top}`, line);
        topArc(left, 0.86);
        topArc(right, 1.99);
        if (i < turns) {
          const rx = x + step;
          const bottomArc = (end: number, line: number) =>
            draw(
              `M${end} ${mid}C${end} ${mid + h * 0.33} ${end + (rx - end) * 0.25} ${top + h} ${rx} ${top + h}`,
              line
            );
          bottomArc(rx - half, 0.86);
          bottomArc(right, 1.99);
        }
      }
      for (const [l, n] of [
        [start, a],
        [start + width, b]
      ] as const) {
        draw(`M${l} ${mid}C${l} ${mid + h * 0.72} ${n.x} ${mid + h * 0.18} ${n.x} ${n.y}`, n === a ? 0.9 : 2);
      }
    }
  } else {
    for (const [i, {a, b, turns}] of windings.entries()) {
      const sign = i ? -1 : 1,
        w = core.width / 2;
      const pitch = (b.y - a.y) / (turns + 1.6);
      const coil = symbol(p, a.x, a.y, sign, 1);
      const edge = pitch * 0.8;
      coil(`M0 0Q${w} 0 ${w} ${edge}`, p.strokeWidth);
      for (let j = 0; j < turns; j++) {
        const mid = edge + (j + 0.5) * pitch,
          h = pitch * 0.29;
        coil(
          `M${w} ${mid - pitch / 2}
          C${w} ${mid + h * 0.68} ${w * 0.55} ${mid + h} 0 ${mid + h}
          C${-w * 0.55} ${mid + h} ${-w} ${mid + h * 0.55} ${-w} ${mid}
          C${-w} ${mid - h * 0.55} ${-w * 0.55} ${mid - h} 0 ${mid - h}
          C${w * 0.55} ${mid - h} ${w} ${mid - h * 0.68} ${w} ${mid + pitch / 2}`,
          p.strokeWidth
        );
      }
      coil(`M${w} ${b.y - a.y - edge}Q${w} ${b.y - a.y} ${sign * (b.x - a.x)} ${b.y - a.y}`, p.strokeWidth);
    }
  }
}

function lamp(c: Lamp, p: CircuitPainter) {
  const a = p.node(c.from),
    b = p.node(c.to),
    h = c.top;
  const x = (a.x + b.x) / 2,
    r = c.bend ?? 6;
  const d = c.size / 46;
  const draw = symbol(p, x, h, d);
  if (c.lit !== false) {
    draw(oval(0, -22, 25, 25), 0, {
      gradient: "radial",
      x1: 0.5,
      y1: 0.5,
      r1: 0,
      x2: 0.5,
      y2: 0.5,
      r2: 0.5,
      stops: [
        {offset: 0, color: "#bebebe"},
        {offset: 1, color: "#fff"}
      ]
    });
    for (let j = 0; j < 7; j++) {
      const theta = (j - 3) * 0.62;
      draw(
        `M${Math.sin(theta) * 11} ${-20 - Math.cos(theta) * 11}l${Math.sin(theta) * 4} ${-Math.cos(theta) * 4}`,
        0.8
      );
    }
  }
  for (const n of [a, b]) {
    const sign = Math.sign(x - n.x);
    p.path(`M${n.x} ${n.y}V${h + r}q0 ${-r} ${r * sign} ${-r}H${x - sign * d * 4}`);
  }
  draw("M-5 -10C-5 -14 -9 -14 -9 -20A9 9 0 0 1 9 -20C9 -14 5 -14 5 -10Z", 0.8, "white");
  draw("M-1 -10l-2 -8h6l-2 8", 1.3);
  draw("M-6 -10h12v8l-4 2h-4l-4 -2Z", 0.8, metal);
  for (let i = 0; i < 4; i++) draw(`M-7 ${-9 + i * 2}l14 1`, 0.8);
  draw("M-10 -1H10M-6 0H6", 1.2);
}

function electrochemical(c: Cell, p: CircuitPainter) {
  const a = p.node(c.from),
    b = p.node(c.to);
  const draw = symbol(p);
  const {electrodeLength: len, electrodeWidth: w, electrolyteY: level, glass: g = 3.5} = c;
  if (c.perspective) {
    const x = (a.x + b.x) / 2,
      r = Math.abs(b.x - a.x) * 0.97;
    const y = level - r * 0.67,
      bottom = a.y + len + r * 0.42;
    const rim = oval(x, y, r + 5, r * 0.25);
    draw(rim, 0.9);
    draw(oval(x, y, r + 3, r * 0.21), 0.75);
    draw(`M${x - r} ${y + 6}V${bottom}a${r} ${r * 0.29} 0 0 0 ${r * 2} 0V${y + 6}`, 0.8);
    const liquid: LinearGradient = {
      gradient: "linear",
      x1: 0,
      x2: 1,
      y1: 0,
      y2: 0,
      stops: [
        {offset: 0, color: "#b1b1b1"},
        {offset: 0.31, color: "#f2f2f2"},
        {offset: 0.4, color: "#ededed"},
        {offset: 0.83, color: "#b1b1b1"},
        {offset: 1, color: "#b1b1b1"}
      ]
    };
    draw(`M${x - r + 2} ${level}V${bottom}a${r - 2} ${r * 0.23} 0 0 0 ${r * 2 - 4} 0V${level}Z`, 0, liquid);
    draw(oval(x, level, r - 2, r * 0.22), 0, shading(["#999", "#e7e7e7"]));
    draw(oval(x, bottom, r - 2, r * 0.24), 0.72, undefined, "#888");
    for (const j of [-1, 1]) p.line(x + j * (r - 2), y + 8, x + j * (r - 2), bottom, 0.72);
    for (const q of [a, b]) {
      const u = symbol(p, q.x, q.y, w / 18, len / 119);
      const fill: LinearGradient = {
        gradient: "linear",
        x1: 0,
        x2: 0,
        y1: 0,
        y2: 1,
        stops: (q === a ? ["#f0f0f0", "#e1e1e1", "#d5d5d5"] : ["#bebebe", "#a6a6a6", "#919191"]).map((color, j) => ({
          color,
          offset: [0, 0.68, 1][j]
        }))
      };
      u("M-9 22L6 10H9V106L-6 118H-9Z", 0.9, fill);
      u("M-6 118V22L9 10M-9 22H-6", 0.85);
      u("M-3 11L-5 17L-4 23L0 19L1 12Z", 0.75, "#666");
      u("M-3 7L-2 0Q0 -3 2 0L3 7V15L1 17L0 23L-2 22L-3 16Z", 0.9, "#999");
    }
    draw(
      `M${x - r + 2} ${level}a${r - 2} ${r * 0.22} 0 0 0 ${2 * r - 4} 0a${r - 2} ${r * 0.22} 0 0 1 ${4 - 2 * r} 0`,
      2.3,
      undefined,
      "#b9b9b9"
    );
    draw(`M${x - r - 4} ${y}q2 4 18 7q8 12 19 6q8 -2 20 -2q29 0 ${2 * r - 48} -10`, 1);
    return;
  }
  for (const {x, y, width, height} of c.vessels ?? []) {
    const end = x + width,
      bottom = y + height;
    const radius = Math.min(10, width / 7);
    function wall(left: number, right: number, top: number, base: number, rad: number) {
      return `M${left} ${top}V${base - rad}q0 ${rad} ${rad} ${rad}H${right - rad}q${rad} 0 ${rad} ${-rad}V${top}`;
    }
    const inside = (top: number) => wall(x + g, end - g, top, bottom - g, radius - g * 0.65);
    draw(inside(level) + "Z", p.strokeWidth, "#e4e4e4");
    draw(
      inside(y) +
        `h${g + 1.8}v12l-1.8 2V${bottom - radius}q0 ${radius} ${-radius} ${radius}H${x + radius}q${-radius} 0 ${-radius} ${-radius}V${y + 14}l-1.8 -2v-12Z`,
      p.strokeWidth,
      g > 4 ? "#ccc" : "white"
    );
  }
  if (c.bridge) {
    const {x, y, width, height} = c.bridge;
    const t = Math.min(11, height * 0.15),
      r = t * 0.9;
    draw(
      `M${x} ${y + height}V${y + r}q0 ${-r} ${r} ${-r}h${width - 2 * r}q${r} 0 ${r} ${r}V${y + height}h${-t}V${y + t + 2}q0 -2 -2 -2H${x + t + 2}q-2 0 -2 2V${y + height}`,
      0,
      "#b1b1b1"
    );
    for (const inset of [0, t]) {
      const rad = inset ? 2 : r;
      draw(
        `M${x + inset} ${y + height}V${y + inset + rad}q0 ${-rad} ${rad} ${-rad}h${width - 2 * (rad + inset)}q${rad} 0 ${rad} ${rad}V${y + height}`,
        1.12
      );
    }
  }
  if (c.chamber) {
    const {left, right, base, portTop, portBottom} = c.chamber;
    p.rect(a.x, level, b.x - a.x, base - level, 0, "#d8d8d8");
    p.rect(left, base, right - left, Math.min(16, (base - level) * 0.11), 0, "#e4e4e4");
    p.line(left, level, right, level, 1.4);
    p.line(left, base, right, base, 1.4);
    for (const [x, q] of [
      [left, a.x - w * 0.95],
      [right, b.x + w * 0.95]
    ]) {
      const d = Math.sign(q - x) * 4;
      draw(`M${x} ${portTop}H${q - d}q${d} 0 ${d} 4V${portBottom - 4}q0 4 ${-d} 4H${x}`, 1.25);
    }
  }
  const finish =
    c.electrodeFinish === "matte"
      ? shading(["#b3b3b3", "#d8d8d8", "#b1b1b1"], true)
      : c.electrodeFinish === "brushed"
        ? shading(["#888", "#fff", "#888"], true)
        : metal;
  for (const q of [a, b]) {
    draw(`M${q.x - w / 2} ${q.y}h${w}v${len}h${-w}Z`, p.strokeWidth, finish);
  }
}

// Two inverted gas collectors share one bath. Terminal pitch controls the
// width and the kit height controls immersion and the length of both tubes.
function electrolysis(c: Kit, p: CircuitPainter) {
  const a = p.node(c.from),
    b = p.node(c.to),
    x = (a.x + b.x) / 2,
    y = (a.y + b.y) / 2;
  const active = c.bubbles,
    sx = (b.x - a.x) / 74,
    sy = c.height / 159;
  const draw = symbol(p, x, y, sx, sy);
  const bath = symbol(p, x + (active ? 0.55 : -0.5) * sx, y, sx, sy);
  const water = active
    ? shading(["#b1b1b1", "#eee", "#dcdcdc", "#b1b1b1", "#b1b1b1"], true)
    : shading(["#d8d8d8", "#eee", "#eee", "#d6d6d6", "#b3b3b3", "#c7c7c7"], true);
  const tubeGlass = shading(["#fff", "#f3f3f3", "#f9f9f9", "#ececec", "#ddd", "#cfcfcf", "#b3b3b3", "#bcbcbc"], true);
  const r = active ? 48.6 : 45,
    bottom = active ? 112.7 : 111.5,
    lip = active ? 16 : 26;
  const level = active ? 52 : 59.1,
    depth = active ? 7 : 11.8;
  const inner = r - 2.4;
  // Transparent beaker, back edge of the lip and meniscus.
  bath(`M${-r} ${lip}V${bottom}a${r} ${(active ? 126.7 : 129.35) - bottom} 0 0 0 ${2 * r} 0V${lip}`, 1);
  bath(`M${-inner} ${lip}V${bottom}a${inner} ${(active ? 123.4 : 126.6) - bottom} 0 0 0 ${2 * inner} 0V${lip}`, 0.7);
  bath(
    `M${-inner} ${level}V${bottom}a${inner} ${(active ? 123.4 : 126.6) - bottom} 0 0 0 ${2 * inner} 0V${level}Z`,
    0.65,
    water
  );
  bath(oval(0, level, inner, depth), 0.7, active ? "#bfbfbf" : "#ededed", "#777");
  bath(`M${-inner} ${bottom}a${inner} 11 0 0 1 ${2 * inner} 0`, 0.45, undefined, "#bbb");
  for (const sign of [-1, 1]) {
    const lead = symbol(p, x, y, sx * sign, sy),
      pos = active ? 17 : 14.6;
    const bend = active ? 105.5 : 108.8;
    lead(`M37 8V${level}`, active ? 2.8 : 2.35, undefined, "black");
    lead(
      `M37 5V${bend - 6}q0 6 -7 6H${pos + 7}q-7 0 -7 -6V${level}`,
      active ? 2.8 : 2.35,
      undefined,
      active ? "#444" : "#505050"
    );
  }
  const lid = active ? symbol(p, x - 0.55 * sx, y, sx * 0.9, sy) : draw;
  if (active) {
    lid("M-60 14L-51 8H53L63 14V23H-60ZM-60 14H63", 0.95, glass);
    lid("M-60 14H63V23H-60Z", 0.8, "#aaa");
  } else {
    lid("M-60 14.6L-51 8H53L63 14.6V20.4H-60ZM-60 14.6H63", 0.95, "white");
    lid("M-12 8V5H12V8", 1, glass);
  }
  for (const sign of [-1, 1]) {
    const tube = symbol(
      p,
      x + sx * (sign * (active ? 16.7 : 14.6) - (active ? 0.24 : 0)),
      y,
      active ? sx * 1.17 : sx,
      sy
    );
    const top = active ? -27 : -20.2,
      foot = active ? 77.9 : 93.7;
    const wall = active ? shading(["#a6a6a6", "#f0f0f0", "#eee", "#dfdfdf"], true) : tubeGlass;
    tube(
      `M-9.5 ${foot}V${top}a9.5 9.5 0 1 1 19 0V${foot}`,
      1.06,
      active ? "#f8f8f8" : tubeGlass,
      active ? "#444" : "black"
    );
    tube(`M-7.5 ${foot}V${top}a7.5 7.5 0 1 1 15 0`, 0.72, undefined, "#555");
    // Gas displaces different volumes of water at the two electrodes.
    const gasLevel = active ? (sign < 0 ? -6 : -18) : level;
    tube(`M-8.85 ${foot}V${gasLevel}q8.85 -3 17.7 0V${foot}`, 0.45, wall, "#888");
    tube(`M-9.5 23V${level}M9.5 23V${level}`, 0.95, undefined, "#222");
    if (active) {
      tube(oval(0, gasLevel, 8.7, 2.3), 0.5, "#ccc", "#999");
      const bubbles = sign < 0 ? 12 : 9;
      for (let i = 0; i < bubbles; i++) {
        const bx = Math.sin(i * 5) * 4,
          by = 70 - ((70 - gasLevel) * i) / bubbles;
        tube(oval(bx, by, 1.9, 1.8), 0.85, glass, "#444");
      }
      tube(`M-2.25 60V${foot}M2.25 60V${foot}`, 0.8, undefined, "#444");
    }
    tube(oval(0, foot, 11.35, 3.5), 0.87, undefined, active ? "#111" : "#777");
    tube(`M0 ${foot}V${level}`, active ? 2.3 : 2, undefined, active ? "#333" : "#888");
    if (!active) {
      tube(`M-3.35 ${level}v-10H3.35v10`, 0.7, "#999");
      // The front surface of the bath refracts the submerged glass and electrode.
      tube(`M-9.3 ${level}H9.3V${level + 10.8}Q0 ${level + 12.5} -9.3 ${level + 11.8}Z`, 0, "#eee");
      tube(`M0 ${foot - 3.5}V${foot}H-9M0 ${foot}H9`, 0.7, undefined, "#888");
    }
    tube("M-10 18Q-6 19 -1 18V26Q-6 27 -10 26ZM10 18Q6 19 1 18V26Q6 27 10 26Z", 0.78, active ? "#777" : "#bbb");
    const plug = symbol(p, x + sx * sign * 37, y, active ? sx * sign * 1.3 : sx * sign, sy);
    plug("M-4 11V1H4V11Q0 13 -4 11Z", 0.85, metal);
    plug(oval(0, 1, 4, 1.7), 0.8, "#aaa");
    plug("M-2 -4H2V1H-2Z", 0.8, "#999");
    if (active && sign < 0) {
      plug("M-1 -3H8L15 -2L18 2V5L8 3H0Z", 0.9, "#444");
    } else plug("M0 -3V2M0 0L7 -1L13 -1L19 2V5H11L5 3H0", 0.8, "#bbb");
    plug(oval(0, -4, 3, 1), 0.9, "#eee");
    plug("M0 -2h6l1 2h6l4 2h2", 0.8);
    plug("M2 3L5 -1M8 4L11 0M16 5L18 2", 0.85);
    plug("M-3 4H3M-3 9H3", 0.5);
  }
  const rim = "M-51 20C-49 31 -34 29 -30 36C-24 45 -18 35 -9 35C17 36 44 34 50 20";
  const front = symbol(p, x, active ? y - 4.55 * sy : y, sx, sy);
  front(rim, 3.1);
  front(rim, 1.3, undefined, "white");
  bath(
    `M${-inner} ${level}a${inner} ${depth} 0 0 0 ${2 * inner} 0`,
    active ? 4.4 : 0.83,
    undefined,
    active ? "#aaa" : "#555"
  );
  if (!active) draw("M-44 49Q-39 45 -28 46M-7 46Q2 45 7 46M28 46Q38 46 44 49", 0.7, undefined, "#888");
}

function benchSupply(c: Bench, p: CircuitPainter) {
  const a = p.node(c.from),
    b = p.node(c.to);
  const x = (a.x + b.x) / 2 - c.width * 0.72,
    y = (a.y + b.y) / 2 - c.height * 0.8;
  const sx = c.width / 62,
    sy = c.height / 40,
    draw = symbol(p, x, y, sx, sy);
  draw("M0 0L12 -10H70V30L62 40H0Z", 0.85, "#eee");
  draw("M62 0L70 -10V30L62 40Z", 0.7, glass);
  draw("M0 0H62V40H0Z", 0.95, "#fff");
  draw("M1 1H61V39H1Z", 0.7, undefined, "#888");
  for (const at of [4.6, 34.3]) {
    const gauge = symbol(p, x + at * sx, y + 5.3 * sy, sx, sy);
    gauge("M0 0H22V16H0ZM1 5Q11 1 21 5M2 6Q11 3 20 6M11 10L5 5M8 12H14", 0.9);
    gauge("M1 12H21V16H1Z", 0.8, "#ddd");
    gauge("M8 12H14V16H8Z", 0.75, "white");
    gauge("M10 12V16M3 9L4 7M18 7L19 9", 0.72);
    for (let j = 0; j < 6; j++) gauge(`M${j * 3.5 + 2} 4v2`, 0.6);
  }
  for (const [i, q] of [a, b].entries()) {
    const pin = symbol(p, q.x, q.y, sx * (i ? 1 : -0.58), sy);
    pin("M-1 -3H1L3 4H-3Z", 0.8, "#aaa");
    pin("M1 1L3 6L7 15L6 19H2L0 14L0 6L-1 3Z", 0.8, i ? "#555" : "#ddd");
    pin("M0 5L4 16", 0.8);
    pin("M-1 3H2M0 6H3M1 9H4M3 18H6", 0.69);
  }
  draw("M44 29H46L48 36H42Z", 0.7, "#aaa");
  for (let i = 0; i < 2; i++) {
    const u = x + sx * (9.4 + i * 14.6),
      v = y + sy * 32;
    p.circle(u, v, 4.35, 0.9, "#bbb");
    p.circle(u + 1, v + 1, 3.05, 0.8, "#aaa");
    p.line(u - 1, v, u + 1, v + 3, 0.85);
  }
  if (c.outlet) {
    const {x: u, y: v} = c.outlet;
    p.path(`M${x} ${a.y}C${u + 7} ${a.y} ${u} ${v + (a.y - v) * 0.74} ${u} ${v}`);
    p.rect(u - 11, v - 29, 22, 40, 1.1);
    p.rect(u - 9, v - 27, 18, 36, 0.95);
    for (const yy of [v - 16, v]) {
      p.circle(u, yy, 7.5, 0.85);
      for (const dx of [-3, 3]) p.circle(u + dx, yy, 1.5, 0.8);
    }
    p.rect(u - 3, v - 3, 6, 8, 0.8, "#ccc");
    p.line(u - 1, v + 4, u - 1, v + 9, 1.1);
  }
}

export function drawExtra(c: ExtraComponent, p: CircuitPainter) {
  if ("from" in c && c.from === c.to) throw new RangeError(c.id + " needs distinct terminals");
  switch (c.kind) {
    case "cylinderResistor":
      return cylinder(c, p);
    case "transformer":
      return transformer(c, p);
    case "electrochemicalCell":
      return electrochemical(c, p);
    case "indicatorLamp":
      return lamp(c, p);
    case "electrolysisKit":
      return electrolysis(c, p);
    case "benchSupply":
      return benchSupply(c, p);
    case "patchCord": {
      const {x, y} = p.node(c.from),
        b = p.node(c.to),
        u = c.bendX,
        v = c.loopY;
      const drop = b.y - y,
        dx = b.x - u;
      let cable = `M${x} ${y}`;
      if (v === undefined) {
        // The clip is outside the right post. The cable returns up to the clip.
        if (u > x) {
          cable += `C${x + (u - x) * 0.708} ${y} ${u} ${y + drop * 0.162} ${u} ${y + drop * 0.58}`;
          cable += `C${u} ${b.y - drop * 0.109} ${u + dx * 0.22} ${b.y + drop * 0.18} ${b.x} ${b.y}`;
        } else {
          cable += `Q${u + 0.35} ${y + drop * 0.02} ${u + 0.35} ${y + drop * 0.6}`;
          cable += `C${u} ${b.y - drop * 0.064} ${u + dx * 0.3} ${b.y + drop * 0.043} ${b.x} ${b.y}`;
        }
      } else {
        const h = v - y,
          w = x - u;
        if (b.x < u) {
          cable += `C${x - h * 0.112} ${v - h * 0.21} ${x - h * 0.045} ${v} ${x - w * 0.52} ${v}`;
          cable += `C${u - w * 0.27} ${v} ${u + w * 0.27} ${b.y} ${b.x} ${b.y}`;
        } else {
          cable += `C${x + h * 0.06} ${y + h * 0.2} ${x + h * 0.16} ${y + h * 0.26} ${x + h * 0.158} ${y + h * 0.62}`;
          cable += `C${x + h * 0.158} ${v} ${x - w * 0.03} ${v} ${x - w * 0.33} ${v}`;
          cable += `H${u + w * 0.39}Q${u} ${v} ${u} ${v - h * 0.28}Q${u + w * 0.008} ${v - h * 0.5} ${u} ${b.y + 12}Q${u} ${b.y} ${b.x} ${b.y}`;
        }
      }
      p.path(cable, p.strokeWidth, undefined, c.color);
      return;
    }
    case "fieldCapacitor": {
      const a = p.node(c.from),
        b = p.node(c.to);
      const {plateWidth: width, depth: h} = c;
      for (const n of [a, b]) {
        const plate = symbol(p, n.x, n.y);
        plate(`M${-width / 2 - h / 2} ${h / 2}l${h} ${-h}h${width}v4l${-h} ${h}h${-width}Z`, 0.8, "#bbb");
        plate(`M${-width / 2 - h / 2} ${h / 2}l${h} ${-h}h${width}l${-h} ${h}Z`, 0.8, "#e5e5e5");
      }
      p.line(a.x, a.y - h / 2, a.x, a.y);
      if (c.showFields) {
        const gap = b.y - a.y,
          y = (a.y + b.y) / 2;
        for (let i = -1; i <= 1; i++) {
          const x = a.x + width * 0.26 * i;
          p.line(x, a.y + h / 2 + 4, x, b.y - 5, 3.5, "#4c4c4c");
          p.path(`M${x} ${b.y + 4}l-6 -10h12Z`, 0, "#4c4c4c");
        }
        const r = width * 0.45,
          ry = gap * 0.14;
        p.path(oval(a.x, y, r, ry), 3.5, undefined, "#999");
        p.path(`M${a.x + 6} ${y + ry}l10 -6v12Z`, 0, "#999");
      }
      return;
    }
    case "tuningCapacitor": {
      const a = p.node(c.from),
        b = p.node(c.to);
      const x = (a.x + b.x) / 2,
        y = (a.y + b.y) / 2,
        r = c.plateLength / 2;
      for (const n of [a, b]) {
        const u = x + (Math.sign(n.x - x) * c.gap) / 2;
        p.line(n.x, n.y, u, y);
        p.line(u, y - r, u, y + r, 3.08);
      }
      p.arrow({x: x - r * 1.1, y: y + r}, {x: x + r * 1.2, y: y - r}, 1.5, 9, 9);
      return;
    }
    case "antenna":
    case "ground": {
      const {x, y} = p.node(c.terminal),
        w = c.width;
      if (c.kind === "antenna") {
        p.path(`M${x} ${y}l${-w / 2} ${-w * 0.68}h${w}Z`);
        p.line(x, y, x, y - w * 0.68);
      } else
        for (let i = 0; i < 3; i++) {
          const r = w * (0.5 - i * 0.115);
          p.line(x - r, y + i * 5, x + r, y + i * 5);
        }
      return;
    }
    case "speaker": {
      const a = p.node(c.from),
        b = p.node(c.to);
      const draw = symbol(p, a.x, a.y, c.width / 28, (b.y - a.y) / 35);
      draw("M0 0H9L28 -8V43L9 35H0ZM9 0V35", p.strokeWidth, "white");
      for (let i = 0; i < (c.waves ?? 3); i++) {
        const h = 9 + i * 6.5;
        draw(`M${33 + i * 6} ${17.5 - h}q${h * 0.55} ${h} 0 ${h * 2}`, 0.95);
      }
      return;
    }
  }
}

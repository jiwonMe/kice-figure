import type {Color, ColorValueRef, GroupMark, LineMark, PathMark, SignalRef, Spec, SymbolMark, Transforms} from "vega";
import type {ArrowheadMark, AxisBreakMark, FigureMark, HatchMark, StippleMark, PlotBounds} from "../types.js";
import {plotValueRef} from "../charts/plot.js";
import {splitAccessPath} from "vega";

const value = <T>(v: T) => ({value: v});
const signal = (expr: string) => ({signal: expr});
function patternBounds(mark: HatchMark | StippleMark, targets: Map<string, FigureMark>, path: string, name: string) {
  const inputs = new Set<string>();
  for (const name of mark.targets) {
    const target = targets.get(name);
    if (!target || !["rect", "interval"].includes(target.type)) {
      throw new TypeError(path + ".targets must reference earlier named rect or interval marks: " + name);
    }
    if ("from" in target && target.from && "data" in target.from && target.from.data) inputs.add(target.from.data);
  }
  while (mark.targets.includes(name) || inputs.has(name)) name += "_";
  const transform: Transforms[] = [];
  // A change to a filter or phase field need not change the rectangle itself.
  // Subscribe to the source tables as well as the scene items.
  const dependencies = [...inputs].map(input => "data(" + JSON.stringify(input) + ")");
  if (mark.where) {
    const accessor = splitAccessPath(mark.where.field).map(key => "[" + JSON.stringify(key) + "]").join("");
    const matches = "datum.datum" + accessor + " === " + JSON.stringify(mark.where.equal);
    transform.push({type: "filter", expr: [...dependencies, matches].join(" && ")});
  }
  // Project the scene items before deriving geometry to keep the source untouched.
  const fields = ["x", "y", "width", "height"];
  const fieldPhase = mark.type === "hatch" && typeof mark.phase === "object" ? mark.phase.field : undefined;
  transform.push(
    {type: "project", fields: fieldPhase ? [...fields, "datum"] : fields},
    {type: "filter", expr: "datum.width > 0 && datum.height > 0"}
  );
  if (fieldPhase) {
    let ref = "datum.datum";
    const guards = [...dependencies];
    for (const key of splitAccessPath(fieldPhase)) {
      guards.push(ref);
      ref += "[" + JSON.stringify(key) + "]";
    }
    guards.push("isFinite(" + ref + ")");
    transform.push({type: "formula", as: "phase", expr: guards.join(" && ") + " ? " + ref + " : 0"});
  }
  return {name, source: mark.targets, transform};
}

function hatch(mark: HatchMark, targets: Map<string, FigureMark>, path: string): GroupMark {
  const {angle = 45, spacing = 6, phase = 0, stroke = "black", strokeWidth = 1} = mark;
  const slope = Math.abs(angle) === 45 ? 1 : Math.tan(Math.abs(angle) * Math.PI / 180);
  const strokes = patternBounds(mark, targets, path, "hatchStrokes");
  let phaseValue = typeof phase === "number" ? phase : "datum.phase";
  if (angle === 0 || Math.abs(angle) === 90) {
    const horizontal = angle === 0;
    const pos = horizontal ? "datum.y" : "datum.x", extent = horizontal ? "datum.height" : "datum.width";
    strokes.transform.push({type:"formula",as:"offsets",
      expr:`sequence(ceil((${pos}-(${phaseValue}))/${spacing})*${spacing}+(${phaseValue}), ${pos}+${extent}, ${spacing})`},
      {type:"flatten",fields:["offsets"],as:["coordinate"]});
    const update = horizontal ? {y:{field:"coordinate"},x:{field:"x"},x2:signal("datum.x+datum.width")} :
      {x:{field:"coordinate"},y:{field:"y"},y2:signal("datum.y+datum.height")};
    return {type:"group",...(mark.name && {name:mark.name}),interactive:false,data:[strokes],
      marks:[{type:"rule",from:{data:strokes.name},encode:{update:{...update,stroke:value(stroke),strokeWidth:value(strokeWidth)}}}]};
  }
  if (mark.origin === "group") {
    phaseValue = angle > 0 ? `(${phaseValue}) - (datum.y + datum.height) / ${slope}` :
      `(${phaseValue}) + datum.y / ${slope}`;
  }
  strokes.transform.push(
    {type: "formula", as: "right", expr: "datum.x + datum.width"},
    {type: "formula", as: "run", expr: `datum.height / ${slope}`},
    {
      type: "formula", as: "offsets",
      expr: `sequence(ceil((datum.x - datum.run - (${phaseValue})) / ${spacing}) * ${spacing} + (${phaseValue}) - datum.x, datum.width, ${spacing})`
    },
    {type: "flatten", fields: ["offsets"], as: ["offset"]}
  );
  // Clip each rising stroke to the live rectangle. Anchoring the phase in the
  // group's coordinates keeps the pattern continuous across adjacent bars.
  const update = {
    x: signal("datum.x + max(0, datum.offset)"),
    x2: signal("min(datum.right, datum.x + datum.offset + datum.run)"),
    y: signal(`datum.y + datum.height + min(0, datum.offset) * ${slope}`),
    y2: signal(`datum.y + max(0, datum.x + datum.offset + datum.run - datum.right) * ${slope}`),
    stroke: value(stroke), strokeWidth: value(strokeWidth)
  };
  if (angle < 0) {
    update.y = signal(`datum.y - min(0, datum.offset) * ${slope}`);
    update.y2 = signal(`datum.y + datum.height - max(0, datum.x + datum.offset + datum.run - datum.right) * ${slope}`);
  }
  return {
    type: "group", ...(mark.name ? {name: mark.name} : {}), interactive: false,
    data: [strokes],
    marks: [{type: "rule", interactive: false, from: {data: strokes.name}, encode: {update}}]
  };
}

function stipple(mark: StippleMark, targets: Map<string, FigureMark>, path: string): GroupMark {
  const dots = patternBounds(mark, targets, path, "stippleDots");
  const {spacing = 6, radius = 1, phase = {}, origin = "target", stagger = false, fill = "black"} = mark;
  const step = typeof spacing === "number" ? {x: spacing, y: spacing} : spacing;
  for (const axis of ["x", "y"] as const) {
    const offset = phase[axis] ?? 0;
    const expr = typeof offset === "number" ? String(offset) : offset.signal;
    dots.transform.push({type: "formula", as: axis === "x" ? "phaseX" : "phaseY",
      expr: origin === "group" ? `(${expr}) - datum.${axis}` : expr});
  }
  // A disk can intersect an edge when its centre lies just outside the box.
  const indices = (offset: string, pitch: number, extent: string) =>
    `sequence(ceil((-${radius} - datum.${offset}) / ${pitch}), floor((datum.${extent} + ${radius} - datum.${offset}) / ${pitch}) + 1)`;
  // Derive the lattice directly from the live boxes. Faceting afterwards gives
  // each target a clip region while preserving individual geometry updates.
  dots.transform.push(
    {type: "identifier", as: "boxId"},
    {type: "formula", as: "rows", expr: indices("phaseY", step.y, "height")},
    {type: "flatten", fields: ["rows"], as: ["row"]},
    {type: "formula", as: "left", expr: stagger ? `datum.phaseX + (datum.row % 2 ? ${step.x / 2} : 0)` : "datum.phaseX"},
    {type: "formula", as: "dotY", expr: `datum.phaseY + datum.row * ${step.y}`},
    {type: "formula", as: "columns", expr: indices("left", step.x, "width")},
    {type: "flatten", fields: ["columns"], as: ["column"]},
    {type: "formula", as: "dotX", expr: `datum.left + datum.column * ${step.x}`}
  );
  return {
    type: "group", ...(mark.name && {name: mark.name}), interactive: false, data: [dots],
    marks: [{
      type: "group", interactive: false, from: {facet: {name: "points", data: dots.name,
        groupby: ["boxId", "x", "y", "width", "height"]}},
      encode: {update: {x: {field: "x"}, y: {field: "y"}, width: {field: "width"}, height: {field: "height"}}},
      marks: [{type: "symbol", clip: true, interactive: false, from: {data: "points"},
        encode: {update: {shape: value("circle"), size: value(4 * radius * radius), fill: value(fill),
          x: {field: "dotX"}, y: {field: "dotY"}}}}]
    }]
  };
}

function axisBreak(mark: AxisBreakMark, background: Spec["background"], plot: Required<PlotBounds>): GroupMark {
  const horizontal = mark.orient !== "vertical";
  const along = horizontal ? "x" : "y";
  const across = horizontal ? "y" : "x";
  const {cycles = 1, phase = 0, amplitude = 3, gap = 4, strokeWidth = 0.8, stroke = "black"} = mark;
  const paper = mark.paper ?? background ?? "white";
  // One group per input datum, in its own coordinate system. Vega resolves
  // the endpoints through ordinary channels, including scale and signal refs.
  const placement = {
    [along]: plotValueRef(mark.start, plot), [along + "2"]: plotValueRef(mark.end, plot), [across]: plotValueRef(mark.at, plot)
  };
  const steps = 32 * cycles;
  const coordinates = {
    [along]: {field: {group: horizontal ? "width" : "height"}, mult: {field: "t"}},
    [across]: {field: "wave"}
  };
  const line = (ink: Color | SignalRef, width: number): LineMark => ({
    type: "line", interactive: false, from: {data: "waveSamples"},
    encode: {update: {...coordinates, stroke: typeof ink === "string" ? value(ink) : ink, strokeWidth: value(width)}}
  });
  return {
    type: "group", ...(mark.name ? {name: mark.name} : {}), ...(mark.from ? {from: mark.from} : {}),
    interactive: false, encode: {update: placement},
    data: [{name: "waveSamples", transform: [
      {type: "sequence", start: 0, stop: steps + 1, as: "step"},
      {type: "formula", expr: `datum.step / ${steps}`, as: "t"},
      {type: "formula", expr: `${cycles} * datum.t + (${phase})`, as: "cycle"},
      {type: "formula", expr: "1 - abs(2 * (datum.cycle - floor(datum.cycle)) - 1)", as: "u"},
      // Quintic smoothstep joins consecutive crests with continuous slope and curvature.
      {type: "formula", expr: `${amplitude} * (2 * pow(datum.u, 3) * (datum.u * (6 * datum.u - 15) + 10) - 1)`, as: "wave"}
    ]}],
    marks: [line(stroke, gap + strokeWidth * 2), line(paper, gap)]
  };
}

export function arrowhead(mark: ArrowheadMark, plot: Required<PlotBounds>, fill: ColorValueRef = value(mark.fill ?? "black")): PathMark | SymbolMark {
  const {width = 10, length = 15, direction = "up"} = mark;
  const side = width / 2;
  const notch = 0.8 * length;
  const sideControl = 0.4 * side;
  const lengthControl = 0.625 * length;
  // Orient the local path before translation so Vega's scene bounds and
  // the SVG describe the same tip, including for right and left arrows.
  const [cos, sin] = typeof direction === "string"
    ? {up: [1, 0], right: [0, 1], down: [-1, 0], left: [0, -1]}[direction] : [1, 0];
  const point = (x: number, y: number) => `${cos*x - sin*y},${sin*x + cos*y}`;
  const base = `L${point(0, notch)} L${point(-side, length)}`;
  const path = mark.shape === "curved"
    ? `M0,0 Q${point(sideControl, lengthControl)} ${point(side, length)} ${base} Q${point(-sideControl, lengthControl)} 0,0 Z`
    : `M0,0 L${point(side, length)} ${base} Z`;
  const source = {...(mark.name && {name: mark.name}), ...(mark.from && {from: mark.from})};
  const placement = {x: plotValueRef(mark.x, plot), y: plotValueRef(mark.y, plot), fill};
  if (typeof direction === "string") {
    return {type: "path", ...source, encode: {update: {...placement, path: value(path)}}};
  }
  // Vega rotates a custom symbol's bounds about its local origin before translating it.
  // A symbol size of 4 gives its authored path a unit scale (sqrt(size) / 2).
  return {type: "symbol", ...source, encode: {update: {
    ...placement, shape: value(path), size: value(4), stroke: value(null),
    angle: typeof direction === "number" ? value(direction) : direction
  }}};
}

export function isPrintMark(mark: FigureMark): mark is HatchMark | StippleMark | AxisBreakMark | ArrowheadMark {
  return mark.type === "hatch" || mark.type === "stipple" || mark.type === "axisBreak" || mark.type === "arrowhead";
}

export function compilePrintMark(mark: HatchMark | StippleMark | AxisBreakMark | ArrowheadMark,
  {targets, background, plot}: {targets: Map<string, FigureMark>; background: Spec["background"]; plot: Required<PlotBounds>}, path: string) {
  if (mark.type === "stipple") return stipple(mark, targets, path);
  if (mark.type === "hatch") return hatch(mark, targets, path);
  if (mark.type === "arrowhead") return arrowhead(mark, plot);
  return axisBreak(mark, background, plot);
}

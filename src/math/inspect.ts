import {exportSvgFromString} from "#kicedraw-engine";
import {
  appendDeclarations,
  engineInput,
  formatRow,
  pointKinds,
  pathKinds,
  readSource,
  isFree,
  type Source,
} from "./source.js";
import type {Vec, Frame, MathDiagramMark, MathInspection} from "./types.js";
import {vectors} from "./vectors.js";
import type {MathResult} from "./render.js";

function inferFrame(source: Source, points: Record<string, Vec>, w: number, h: number) {
  if (source.frame) return source.frame;
  const anchors = source.rows.flatMap((q) =>
    isFree(q) && Object.hasOwn(points, q.id)
      ? [{p: points[q.id], x: Number(q.positional[0]), y: Number(q.positional[1])}]
      : [],
  );
  for (const a of anchors)
    for (const b of anchors) {
      const span = Math.hypot(a.x - b.x, a.y - b.y);
      if (span < 1e-6) continue;
      const s = Math.hypot(a.p.x - b.p.x, a.p.y - b.p.y) / span;
      if (s > 0 && Number.isFinite(s))
        return {x: a.x - a.p.x / s, y: a.y - (h - a.p.y) / s, width: w / s, height: h / s};
    }
}

/** A second, non-printing pass uses the exporter's public annotation
 * attributes as an ID buffer. Let ClassGeo resolve the same intersections,
 * tangencies, constraints and projections as in the actual print. No
 * approximate reimplementation of those constructions in the UI. */
export function inspectMath(m: MathDiagramMark, print: MathResult, sample = true): MathInspection {
  const source = readSource(m.dsl),
    {width, height, renderer, widthMm} = print.scene;
  const lines = source.lines.slice(),
    extra: string[] = [];
  const keys = new Map<string, string>();
  const labels: Record<string, Frame> = Object.create(null);
  const points: Record<string, Vec> = Object.create(null);
  const paths: Record<string, string> = Object.create(null);
  for (const r of source.rows) {
    const color = 0x216800 + keys.size;
    const key = "#" + color.toString(16);
    if (r.kind === "Text" || r.kind === "AngleAnnotation") {
      keys.set(key, r.id);
      lines[r.index] = formatRow(r, r.kind === "Text" ? {color} : {labelColor: color, lineColor: color});
      continue;
    }
    if (r.section !== "objects" || (!pointKinds.has(r.kind) && !pathKinds.has(r.kind))) continue;
    keys.set(key, r.id);
    const note = source.notes.get(r.id);
    const f = pointKinds.has(r.kind)
      ? {visible: true, isGuide: false, pointSize: 3, pointColor: color, pointShape: '"circle"', labelColor: color}
      : {lineColor: color, labelColor: color};
    if (note) lines[note.index] = formatRow(note, {...f, ...(note.fields.visible === "false" && {label: undefined})});
    else {
      let id = "_figure_pick_" + r.index;
      while (source.byId.has(id)) id += "_";
      extra.push(
        formatRow(
          {
            id,
            kind: "Annotation",
            fields: {},
            positional: [r.id],
            section: "annotations",
            bracket: false,
            index: 0,
            comment: "",
          },
          f,
        ),
      );
    }
  }
  const samples: string[] = [];
  const parameters: Record<string, Vec[]> = Object.create(null);
  const tags: [string, string, number][] = [];
  // Use the engine's own t parameter. Arc length is not t for an ellipse,
  // a parametric curve or an oblique projection. No sampled coordinates
  // are stored in the document or the print. Bound work on complex plates.
  for (const q of source.rows) {
    if (!sample || !source.frame || samples.length >= 400 || !pathKinds.has(q.kind)) continue;
    if (["Segment", "Line", "Vector", "Ray", "Circle"].includes(q.kind)) continue;
    if (q.kind === "Function" && +q.fields.xMax > +q.fields.xMin) continue;
    const count = 48;
    parameters[q.id] = new Array<Vec>(count + 1);
    for (let i = 0; i <= count; i++) {
      const color = 0x216800 + keys.size;
      let id = "_pick_curve_" + samples.length;
      while (source.byId.has(id) || source.byId.has(id + "_dot")) id += "_";
      tags.push([id, q.id, i]);
      samples.push(id + ": PointOnPath(" + q.id + ", t=" + i / count + ")");
      keys.set("#" + color.toString(16), id);
      extra.push(id + "_dot: Annotation(" + id + ", visible=true, pointSize=2, pointColor=" + color + ")");
    }
  }
  const probe = appendDeclarations(lines.join("\n"), samples, extra);
  const tagged = engineInput(readSource(probe), renderer);
  const labelColors: (string | undefined)[] = [];
  try {
    const image = exportSvgFromString(tagged.dsl, {
      outputWidthMm: widthMm,
      printPreset: "default",
      includeBackground: false,
      hatchAsLines: true,
    });
    vectors(image.svg, width, {key: (key) => keys.get(key.toLowerCase()), points, paths, labelColors});
    for (const [id, name, i] of tags) {
      if (points[id]) parameters[name][i] = points[id];
      delete paths[id];
    }
    // A closed endpoint symbol on a graph is also drawn as a circle.
    for (const key of Object.keys(points)) if (!pointKinds.has(source.byId.get(key)?.kind ?? "")) delete points[key];
    if (labelColors.length === print.labels.length)
      labelColors.forEach((id, i) => {
        if (id) labels[id] = print.labels[i];
      });
  } catch {
    if (sample && samples.length) return inspectMath(m, print, false);
    // A valid advanced construction should stay viewable and editable in
    // source form even if it does not support color annotations.
  }
  const frame = inferFrame(source, points, width, height);
  return {points, paths, labels, frame, parameters};
}

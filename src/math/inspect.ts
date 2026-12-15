import svgpath from "svgpath";
import {coordinates} from "./coordinates.js";
import {setFrame} from "./edit.js";
import {exportSvgFromString} from "./engine.js";
import {appendDeclarations, engineInput, formatRow, pointKinds, pathKinds, readSource, type Source} from "./source.js";
import type {Vec, Frame, MathDiagramMark, MathInspection} from "./types.js";
import {vectors} from "./vectors.js";
import type {MathResult} from "./render.js";

/** A second, non-printing pass uses the exporter's public annotation
 * attributes as an ID buffer. Let ClassGeo resolve the same intersections,
 * tangencies, constraints and projections as in the actual print. No
 * approximate reimplementation of those constructions in the UI. */
export function inspectMath(m: MathDiagramMark, print: MathResult, sample = true): MathInspection {
  if (print.solvedDsl) m = {...m, dsl: print.solvedDsl};
  const original = readSource(m.dsl);
  // Freeze the actual print viewport before revealing hidden anchors.
  // Neither the extra points nor the probe's print margins may shift it.
  const fixed = !original.frame && print.autoFrame;
  const source = fixed ? readSource(setFrame(m.dsl, fixed)) : original,
    {width, renderer, widthMm} = print.scene;
  const supports = new Set(source.rows.filter((r) => r.kind === "PointOnPath").map((r) => r.positional[0]));
  const guideIds = new Set<string>();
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
    // Request the actual curve during inspection, even when hidden.
    // Keep it out of the printable scene and ordinary path hit targets.
    if (supports.has(r.id) && note && (note.fields.isGuide === "true" || note.fields.visible === "false"))
      guideIds.add(r.id);
    const f = pointKinds.has(r.kind)
      ? {visible: true, isGuide: false, pointSize: 3, pointColor: color, pointShape: '"circle"', labelColor: color}
      : {
          // ClassGeo cuts printed dashes into subpaths. Ask the inspection
          // render for the underlying locus, preserving real domain breaks.
          lineDash: undefined,
          lineColor: color,
          labelColor: color,
          ...(guideIds.has(r.id) && {visible: true, isGuide: false, label: undefined}),
        };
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
  const seeds: Record<string, Vec> = Object.create(null);
  const seedTags: [string, string][] = [];
  const coord = source.frame && coordinates(source.frame, print.scene);
  if (coord)
    for (const q of source.rows) {
      if (q.kind !== "FillRegion" || q.fields.visible === "false") continue;
      const {seedX, seedY} = q.fields;
      if (!seedX || !seedY) continue;
      if (Number.isFinite(+seedX + +seedY)) {
        seeds[q.id] = coord.canvas({x: +seedX, y: +seedY});
        continue;
      }
      if (!sample) continue;
      // Resolve linked fill handles in the non-printing probe, alongside
      // the graph and the same @solve roots. Never freeze a model value.
      const color = 0x216800 + keys.size;
      let id = "_pick_seed_" + q.index;
      while (source.byId.has(id) || source.byId.has(id + "_dot")) id += "_";
      samples.push(id + ": FreePoint(" + seedX + ", " + seedY + ")");
      extra.push(id + "_dot: Annotation(" + id + ", visible=true, pointSize=2, pointColor=" + color + ")");
      keys.set("#" + color.toString(16), id);
      seedTags.push([id, q.id]);
    }
  const tags: [string, string, number][] = [];
  // Use the engine's own t parameter. Arc length is not t for an ellipse,
  // a parametric curve or an oblique projection. No sampled coordinates
  // are stored in the document or the print. Bound work on complex plates.
  for (const q of source.rows) {
    if (!sample || !source.frame || samples.length >= 400 || !pathKinds.has(q.kind)) continue;
    if (["Segment", "Line", "Vector", "Ray", "Circle"].includes(q.kind)) continue;
    if (["Function", "FunctionGraph"].includes(q.kind) && +q.fields.xMax > +q.fields.xMin) continue;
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
    for (const [id, name] of seedTags) {
      if (points[id]) seeds[name] = points[id];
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
  includeGraphRoots(source, paths, points);
  const frame = source.frame;
  const guides: Record<string, string> = Object.create(null);
  for (const id of guideIds)
    if (paths[id]) {
      guides[id] = paths[id];
      delete paths[id];
    }
  return {
    points,
    paths,
    labels,
    frame,
    parameters,
    ...(Object.keys(seeds).length && {seeds}),
    ...(guideIds.size && {guides}),
  };
}

/** Graph paths are sampled chords. When the engine has already solved an
 * intersection, insert that sample in the hit path shared by selection,
 * projection and snapping. Never bridge gaps or extend the drawn domain. */
function includeGraphRoots(source: Source, paths: Record<string, string>, points: Record<string, Vec>) {
  const roots = new Map<string, Vec[]>();
  for (const q of source.rows) {
    if (q.kind !== "Intersect" || !points[q.id]) continue;
    for (const key of q.positional) {
      const kind = source.byId.get(key)?.kind;
      if (!paths[key] || (kind !== "Function" && kind !== "FunctionGraph")) continue;
      if (!roots.has(key)) roots.set(key, []);
      roots.get(key)!.push(points[q.id]);
    }
  }
  for (const [key, contacts] of roots) {
    const graph = svgpath(paths[key]).abs();
    graph.iterate((segment, _, x, y) => {
      if (segment[0] !== "L" && segment[0] !== "H") return;
      const dx = segment[1] - x,
        dy = segment[0] === "L" ? segment[2] - y : 0;
      if (!dx) return;
      const matched = contacts.filter((p) => {
        const t = (p.x - x) / dx;
        return t > 0 && t < 1 && Math.abs(p.y - y - t * dy) < 0.16;
      });
      if (!matched.length) return;
      matched.sort((a, b) => (a.x - b.x) / dx);
      return [...matched.map((p) => ["L", p.x, p.y]), segment];
    });
    paths[key] = graph.toString();
  }
}

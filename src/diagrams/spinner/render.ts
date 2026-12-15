import {DiagramPainter} from "../../graphics/diagram.js";
import {bindText} from "../../print/text-source.js";
import {imprintStroke, originalRun} from "../../print/imprints/imprint.js";
import {onDial, spinnerLayout, spinnerLimit, spinnerStyle, type SpinnerLabel} from "./geometry.js";
import type {ExamSpinnerMark as Spinner} from "./types.js";

function printSlice(p: DiagramPainter, m: Spinner, i: number, q: SpinnerLabel, key: "title" | "text") {
  const slice = m.slices[i],
    text = slice[key];
  if (!text) return;
  const start = p.marks.length;
  const style = spinnerStyle(q, key);
  let d = originalRun(m.imprint, i + "." + key, text, style);
  // A sector may be reordered or moved past a removed neighbour. Its
  // surviving label still belongs to the same sheet and the same text role.
  if (m.imprint && !m.imprint.disabled && !d) {
    for (let index = 0; index < spinnerLimit && !d; index++) d = originalRun(m.imprint, index + "." + key, text, style);
  }
  const y = key === "title" ? q.titleY : q.textY;
  if (d) {
    p.marks.push({
      type: "path",
      encode: {
        update: {
          x: {value: q.x},
          y: {value: y},
          path: {value: d},
          fill: {value: "#050505"},
          stroke: {value: "#050505"},
          strokeWidth: {value: imprintStroke},
          strokeJoin: {value: "round"},
        },
      },
    });
  } else if (key === "title") {
    p.text(q.x, y, text, {fontSize: q.ts, font: "kice:serif"});
  } else {
    q.lines.forEach((line, j) =>
      p.text(q.x, y + (j - (q.lines.length - 1) / 2) * q.leading, line, {fontSize: q.fs, font: "kice:gothic"}),
    );
  }
  bindText(p.marks, start, slice, key, "block", d ? text : undefined);
}
export function examSpinner(m: Spinner) {
  const {r, inner, rim, pen, sectors, pointer, pivot} = spinnerLayout(m);
  const p = new DiagramPainter(pen),
    ink = m.stroke ?? "#101010";
  const shadow = Math.min(r * 0.4, m.shadow ?? 0);
  if (shadow > 0) {
    // Concentric vector halos, so the printed shadow needs no SVG filter.
    for (let j = 1; j <= 12; j++) {
      const u = r + shadow * (0.73 - j * 0.118),
        a = shadow * 0.7;
      p.path(
        `M${a - u},${a}a${u},${u} 0 1,0 ${2 * u},0a${u},${u} 0 1,0 ${-2 * u},0Z`,
        0,
        "#111",
        ink,
        undefined,
        undefined,
        0.046,
      );
    }
  }
  if (rim) p.circle(0, 0, r, pen, "#e5e5e5", ink);
  p.circle(0, 0, inner, 0, "white");
  for (const {slice, edge, next, span} of sectors) {
    if (slice.fill)
      p.path(
        `M0,0L${edge.x},${edge.y}A${inner},${inner} 0 ${span > 180 ? 1 : 0} 1 ${next.x},${next.y}Z`,
        0,
        slice.fill,
      );
  }
  for (const {edge} of sectors) p.line(0, 0, edge.x, edge.y, pen, ink);
  p.circle(0, 0, inner, pen, undefined, ink);
  for (const {i, label} of sectors) {
    printSlice(p, m, i, label, "title");
    printSlice(p, m, i, label, "text");
  }
  if (m.showPointer !== false) {
    const axis = onDial(r / 149.4, pointer);
    const polygon = (points: number[][], fill: string, width: number) => {
      const path = points.map(([x, y]) => [-axis.y * x - axis.x * y, axis.x * x - axis.y * y].join(",")).join("L");
      p.path("M" + path + "Z", width, fill, ink);
    };
    if (m.stand !== false)
      polygon(
        [
          [-97.65, -168.3],
          [97.65, -168.3],
          [97.65, -155.4],
          [-97.65, -155.4],
        ],
        "#808080",
        pen * 0.89,
      );
    polygon(
      [
        [-4.65, -170.45],
        [4.65, -170.45],
        [4.65, -128.65],
        [10.25, -128.65],
        [0, -112.8],
        [-10.25, -128.65],
        [-4.65, -128.65],
      ],
      "#c1c1c1",
      pen * 0.92,
    );
    p.circle(pivot.x, pivot.y, r * 0.024, pen * 0.63, "#a5a5a5", ink);
  }
  p.circle(0, 0, r * 0.024, pen * 0.7, "#bcbcbc", ink);
  p.annotate(m.annotations);
  return p.group(m);
}

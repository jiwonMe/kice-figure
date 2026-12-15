import type {LinearGradient, RadialGradient} from "vega";
import {DiagramPainter} from "../../graphics/diagram.js";
import type {ExamPresenterMark as Presenter} from "./types.js";
import {presenterLayout} from "./geometry.js";
import {portraitDrawing} from "./portrait-library.js";

export function portraitPaths(m: Pick<Presenter, "pose" | "ink" | "shading" | "texture">) {
  const strength = m.shading ?? 1;
  const shade = (v: number) =>
    "#" +
    Math.round(255 - (255 - v) * strength)
      .toString(16)
      .padStart(2, "0")
      .repeat(3);
  return portraitDrawing(m.pose).flatMap((p) => {
    const {d, part, opacity, stops, vertical, radial} = p;
    if ((part === "grain" || (part === "weave" && vertical)) && (m.texture === false || !strength)) return [];
    let fill: string | LinearGradient | RadialGradient;
    if (part === "ink") fill = m.ink ?? p.fill;
    else if (stops && (part !== "weave" || m.texture !== false) && strength) {
      const colors = stops.map(([offset, value]) => ({offset, color: shade(value)}));
      if (radial) {
        const [x, y, r] = radial;
        fill = {gradient: "radial", x1: x, y1: y, r1: 0, x2: x, y2: y, r2: r, stops: colors};
      } else {
        fill = {
          gradient: "linear",
          x1: 0,
          y1: 0,
          x2: vertical ? 0 : 1,
          y2: vertical ? 1 : (p.slope ?? 0),
          stops: colors,
        };
      }
    } else fill = shade(parseInt(p.fill.slice(1, 3), 16));
    return [{part, fill, d, opacity}];
  });
}

export function examPresenter(m: Presenter) {
  const q = presenterLayout(m);
  const p = new DiagramPainter(1);
  for (const {fill, d, opacity} of portraitPaths(m)) {
    p.marks.push({
      type: "path",
      encode: {
        update: {
          path: {value: d},
          fill: typeof fill === "string" ? {value: fill} : {value: fill},
          x: {value: q.mirrored ? q.width : 0},
          y: {value: 0},
          scaleX: {value: q.mirrored ? -q.scale : q.scale},
          scaleY: {value: q.scale},
          ...(opacity !== undefined && {opacity: {value: opacity}}),
        },
      },
    });
  }
  p.annotate(m.annotations);
  return p.group(m);
}

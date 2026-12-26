import { t } from "../i18n/index.js";
import svgpath from "svgpath";
import type {ContourDrawingMark, DrawingContour} from "../drawing/contour-types.js";
import type {CurveKnot} from "../graphics/cubic.js";
import type {Stroke} from "./picture.js";

const point = (x: number, y: number) => ({x: +x.toFixed(4), y: +y.toFixed(4)});

function paint({width, fill, stroke, dash}: Stroke) {
  const style: Partial<DrawingContour> = {strokeWidth: width};
  if (width) style.stroke = stroke;
  if (dash) style.dash = dash;
  if (typeof fill === "string") style.fill = fill;
  else if (fill) {
    const {stops} = fill;
    style.fill = stops[0].color;
    style.endFill = stops.at(-1)!.color;
    if (stops.length > 2) style.colorStops = stops.slice(1, -1);
    style.angle = fill.gradient === "linear" && fill.y2 ? -90 : 0;
  }
  return style;
}

/** Convert the vector master into the pen tool's editable knots. Each
 * subpath stays separate. Handles are relative to the knot they follow. */
export function drawing(name: string, paths: Stroke[]): ContourDrawingMark {
  const shapes: DrawingContour[] = [];
  for (const path of paths) {
    let knots: CurveKnot[] = [];
    function finish(closed = false) {
      const last = knots.at(-1);
      if (closed && last && knots.length > 2 && last.x === knots[0].x && last.y === knots[0].y) {
        if (last.in) knots[0].in = last.in;
        knots.pop();
      }
      if (knots.length > 1) shapes.push({id: "path-" + (shapes.length + 1),
        ...(path.group && {group: path.group}), knots, ...(closed && {closed}), ...paint(path)});
      knots = [];
    }
    const curve = svgpath(path.d);
    if (path.transform) curve.transform(path.transform);
    curve.abs().unarc().unshort().round(4).iterate((s, _, x, y) => {
      switch (s[0]) {
        case "M": finish(); knots.push(point(s[1], s[2])); break;
        case "H": knots.push(point(s[1], y)); break;
        case "V": knots.push(point(x, s[1])); break;
        case "L": knots.push(point(s[1], s[2])); break;
        case "C":
          knots.at(-1)!.out = point(s[1] - x, s[2] - y);
          knots.push({...point(s[5], s[6]), in: point(s[3] - s[5], s[4] - s[6])});
          break;
        case "Q":
          knots.at(-1)!.out = point(2 * (s[1] - x) / 3, 2 * (s[2] - y) / 3);
          knots.push({...point(s[3], s[4]), in: point(2 * (s[1] - s[3]) / 3, 2 * (s[2] - s[4]) / 3)});
          break;
        case "Z": case "z": finish(true); break;
        default: throw Error(t('지원하지 않는 경로 명령 {0}', s[0]));
      }
    });
    finish();
  }
  return {type: "contourDrawing", name, x: 0, y: 0, shapes};
}

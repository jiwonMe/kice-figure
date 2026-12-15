import type {LinearGradient} from "vega";
import {DiagramPainter} from "../../graphics/diagram.js";
import type {ExamPresenterMark as Presenter, PresenterPose} from "./types.js";
import {presenterLayout} from "./geometry.js";
import art from "./paths.json" with {type: "json"};

type Path = {part: string; fill: string; d: string; opacity?: number; stops?: number[][]; vertical?: boolean};
const drawings: Record<PresenterPose, Path[]> = art;

export function portraitPaths(m: Pick<Presenter, "pose" | "ink" | "shading" | "texture">) {
  const strength = m.shading ?? 1;
  const shade = (v: number) =>
    "#" +
    Math.round(255 - (255 - v) * strength)
      .toString(16)
      .padStart(2, "0")
      .repeat(3);
  return drawings[m.pose].flatMap((p) => {
    const {d, part, opacity, stops, vertical} = p;
    if (part === "weave" && vertical && (m.texture === false || !strength)) return [];
    let fill: string | LinearGradient;
    if (part === "ink") fill = m.ink ?? p.fill;
    else if (stops && m.texture !== false && strength)
      fill = {
        gradient: "linear",
        x1: 0,
        y1: 0,
        x2: vertical ? 0 : 1,
        y2: vertical ? 1 : 0,
        stops: stops.map(([offset, value]) => ({offset, color: shade(value)})),
      };
    else fill = shade(parseInt(p.fill.slice(1, 3), 16));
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

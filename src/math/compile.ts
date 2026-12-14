import type {GroupMark, Mark} from "vega";
import type {MathDiagramMark, MathScene, VectorShape} from "./types.js";
import {mathScene} from "./math-runtime.js";
const v = <const T>(value: T) => ({value});
export function mathPrimitive(q: VectorShape): Mark {
  if (q.kind === "text")
    return {
      type: "text",
      encode: {
        update: {
          x: v(q.x),
          y: v(q.y),
          text: v(q.value),
          fill: v(q.fill ?? "#000000"),
          fontSize: v(q.size),
          font: v("Times New Roman, Times, Batang, serif"),
          align: v(q.align),
          baseline: v(q.baseline),
          ...(q.italic && {fontStyle: v("italic")}),
          ...(q.angle && {angle: v(q.angle)}),
        },
      },
    };
  return {
    type: "path",
    encode: {
      update: {
        path: v(q.d),
        fill: q.gradient ? v(q.gradient) : v(q.fill ?? "transparent"),
        ...(q.stroke && q.sw > 0 && {stroke: v(q.stroke), strokeWidth: v(q.sw)}),
        ...(q.dash && {strokeDash: v(q.dash)}),
        ...(q.fillOpacity !== undefined && {fillOpacity: v(q.fillOpacity)}),
        ...(q.strokeOpacity !== undefined && {strokeOpacity: v(q.strokeOpacity)}),
      },
    },
  };
}
export function mathDiagram(m: MathDiagramMark, scene: MathScene = mathScene(m)): GroupMark {
  return {
    type: "group",
    ...(m.name && {name: m.name}),
    clip: true,
    encode: {update: {x: v(m.x), y: v(m.y), width: v(scene.width), height: v(scene.height), fill: v("transparent")}},
    marks: scene.items.map(mathPrimitive),
  };
}

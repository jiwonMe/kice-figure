import {splitAccessPath, type Transforms} from "vega";
import type {PolarPie} from "../types.js";

function expression(value: PolarPie["polar"]["x"]): string {
  if (typeof value === "number") return String(value);
  if ("signal" in value) return "(" + value.signal + ")";
  return "datum" + splitAccessPath(value.field).map(key => "[" + JSON.stringify(key) + "]").join("");
}

// Vega pie outputs radians clockwise from the top. An anchor uses the same
// angles as the arc for sorted slices, partial pies and changes to the data.
export function lowerPolarPie(transform: Transforms | PolarPie): Transforms[] {
  if (transform.type !== "pie" || !("polar" in transform)) return [transform];
  const {polar, ...pie} = transform;
  const [start, end] = pie.as ?? ["startAngle", "endAngle"];
  const outputs = [start, end, ...polar.anchors.flatMap(anchor => anchor.as)];
  if (polar.angleAs) outputs.push(polar.angleAs);
  if (new Set(outputs).size !== outputs.length) throw new TypeError("pie.polar requires distinct output field names");
  const field = (key: string) => "datum[" + JSON.stringify(key) + "]";
  const middle = "((" + field(start) + " + " + field(end) + ") / 2)";
  const transforms: Transforms[] = [pie];
  if (polar.angleAs) transforms.push({type: "formula", expr: middle, as: polar.angleAs});
  const angle = polar.angleAs ? field(polar.angleAs) : middle;
  for (const {at = 1, as: [x, y]} of polar.anchors) {
    const distance = expression(polar.radius) + " * " + expression(at);
    transforms.push(
      {type: "formula", expr: expression(polar.x) + " + sin(" + angle + ") * " + distance, as: x},
      {type: "formula", expr: expression(polar.y) + " - cos(" + angle + ") * " + distance, as: y}
    );
  }
  return transforms;
}

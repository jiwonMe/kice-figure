import {cladeLayout} from "./living-geometry.js";
import type {GroupMark, Mark} from "vega";
import type {CladogramMark} from "./living-types.js";

export function cladogram(mark: CladogramMark): GroupMark {
  const {x, y, strokeWidth = 1.3} = mark;
  const {root, tips, branches, fs, labelGap, stem, horizontal} = cladeLayout(mark);
  const lines = branches.map(({child, parent}) => ({
    x: x + child.x, y: y + child.y, x2: x + parent.x, y2: y + (horizontal ? child.y : parent.y)
  }));
  if (horizontal) {
    const joints = new Map<typeof root, {min: number; max: number}>();
    for (const {child, parent} of branches) {
      const limits = joints.get(parent) ?? {min: child.y, max: child.y};
      limits.max = child.y;
      joints.set(parent, limits);
    }
    for (const [parent, {min, max}] of joints) {
      lines.push({x: x + parent.x, y: y + min, x2: x + parent.x, y2: y + max});
    }
  }
  lines.push({x: x + root.x, y: y + root.y,
    x2: x + root.x - (horizontal ? stem : 0), y2: y + root.y + (horizontal ? 0 : stem)});
  const labels = tips.map(q => ({
    label: q.value, x: x + q.x + (horizontal ? labelGap : 0), y: y + q.y - (horizontal ? 0 : labelGap)
  }));
  const marks: Mark[] = [
    {type: "rule", from: {data: "branches"}, encode: {update: {
      x: {field: "x"}, y: {field: "y"}, x2: {field: "x2"}, y2: {field: "y2"},
      stroke: {value: "black"}, strokeWidth: {value: strokeWidth},
      ...(horizontal && {strokeCap: {value: "square" as const}})
    }}},
    {type: "text", from: {data: "tips"}, encode: {update: {
      x: {field: "x"}, y: {field: "y"}, text: {field: "label"}, fontSize: {value: fs},
      align: {value: horizontal ? "left" : "center"}, ...(horizontal && {baseline: {value: "middle" as const}})
    }}}
  ];
  return {type: "group", ...(mark.name && {name: mark.name}), marks, data: [
    {name: "branches", values: lines}, {name: "tips", values: labels}
  ]};
}

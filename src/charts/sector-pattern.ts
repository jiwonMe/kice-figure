import {splitAccessPath} from "vega";
import type {FigureGroupMark, SectorPatternMark} from "../types.js";

// Like Vega arc, angles are clockwise radians from twelve o'clock. The clip
// belongs to the inner group, so parent always refers to the live pie tuple.
export function sectorPattern(mark: SectorPatternMark, allocate: (purpose: string) => string): FigureGroupMark {
  const r = typeof mark.radius === "number" ? String(mark.radius) : `(${mark.radius.signal})`;
  const field = (key: string) => splitAccessPath(key).map(k => `[${JSON.stringify(k)}]`).join("");
  const start = "parent" + field(mark.startAngle ?? "startAngle");
  const end = "parent" + field(mark.endAngle ?? "endAngle");
  const delta = `(${end}-${start})`;
  const point = (a: string) => `${r}*sin(${a}) + ',' + (-${r}*cos(${a}))`;
  // A single SVG arc cannot represent a full turn (both endpoints coincide).
  const circle = `'M0,' + (-${r}) + 'a' + ${r} + ',' + ${r} + ' 0 1,1 0,' + (2*${r}) + 'a' + ${r} + ',' + ${r} + ' 0 1,1 0,' + (-2*${r}) + 'Z'`;
  const wedge = `'M0,0L' + ${point(start)} + 'A' + ${r} + ',' + ${r} + ' 0 ' + (abs(${delta}) > PI ? 1 : 0) + ',' + (${delta} > 0 ? 1 : 0) + ' ' + ${point(end)} + 'Z'`;
  const path = `${r} <= 0 || abs(${delta}) < 1e-10 ? 'M0,0Z' : abs(${delta}) >= 2*PI-1e-10 ? ${circle} : ${wedge}`;
  const box = allocate("sectorBox"), input = allocate("sectorRows");
  const {where, pattern} = mark;
  const side = {signal: `2*${r}`}, origin = {signal: `-${r}`};
  return {type:"group", ...(mark.name && {name:mark.name}),
    ...(where ? {data:[{name:input, source:mark.from.data, transform:[{type:"filter",
      expr:`datum${field(where.field)} === ${JSON.stringify(where.equal)}`}]}]} : {}),
    marks:[{type:"group", from:where ? {data:input} : mark.from, marks:[{
      type:"group", clip:{path:{signal:path}}, marks:[
        {type:"rect", name:box, encode:{update:{x:origin,y:origin,width:side,height:side,fill:{value:"transparent"}}}},
        {...pattern, targets:[box]}
      ]
    }]}]};
}

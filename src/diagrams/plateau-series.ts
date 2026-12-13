import {splitAccessPath, type Data, type GroupMark, type Mark} from "vega";
import type {PlateauSeriesMark} from "../chemistry/chemistry-types.js";

const value = <const T>(v: T) => ({value:v});

/** A row's x coordinate is the end of its plateau. Derive the preceding end,
 * and project each change to the axes without drawing vertical connector lines. */
export function plateauSeries(mark: PlateauSeriesMark, allocate: (purpose:string) => string): GroupMark {
  const trace = allocate("intervals"), level = allocate("levels"), boundaries = allocate("changes");
  const start = mark.start ?? 0;
  const pair = allocate("observation");
  const field = (s:string) => "datum" + splitAccessPath(s).map(k => "[" + JSON.stringify(k) + "]").join("");
  // Read both authored fields before assigning the internal aliases. Label an
  // edit as a formula-field update so Vega also invalidates the neighbouring lag.
  const observation = field(pair);
  const data: Data[] = [{name:trace,source:mark.from.data,transform:[
    {type:"formula",as:pair,expr:`[${field(mark.x.field)}, ${field(mark.y.field)}]`},
    {type:"formula",as:"endX",expr:observation+"[0]"}, {type:"formula",as:"level",expr:observation+"[1]"},
    {type:"window",ops:["lag","lead","row_number"],fields:["endX","level",null],params:[1,1,null],as:["previous","nextLevel","row"]},
    {type:"formula",as:"startX",expr:`isValid(datum.previous) ? datum.previous : ${start}`}
  ]}];
  const x = (f:string) => ({scale:mark.x.scale,field:f}), y = (f:string) => ({scale:mark.y.scale,field:f});
  const marks: Mark[] = [];
  if (mark.guides) {
    const guide = mark.guides;
    const ink = {stroke:value(guide.stroke ?? "#444"),strokeWidth:value(guide.strokeWidth ?? 1), strokeDash:value<number[]>(guide.strokeDash ?? [5,3])};
    if (guide.levels !== false) {
      data.push({name:level,source:trace,transform:[
        {type:"filter",expr:"datum.level !== 0"}, {type:"aggregate",groupby:["level"],ops:["min","max"],fields:["startX","endX"],as:["minX","maxX"]},
        {type:"formula",as:"left",expr:"min(0,datum.minX)"}, {type:"formula",as:"right",expr:"max(0,datum.maxX)"}
      ]});
      marks.push({type:"rule",from:{data:level},encode:{update:{x:x("left"),x2:x("right"),y:y("level"),...ink}}});
    }
    if (guide.samples?.length) {
      const samples = allocate("probes");
      // A printed probe is evaluated against the live interval containing its x
      // coordinate. Breakpoints belong to the interval on their right.
      data.push({name:samples,source:trace,transform:[
        {type:"formula",as:"samples",expr:JSON.stringify(guide.samples)},
        {type:"flatten",fields:["samples"],as:["sample"]},
        {type:"filter",expr:"datum.startX <= datum.sample && datum.sample < datum.endX"}
      ]});
      marks.push({type:"rule",from:{data:samples},encode:{update:{x:x("sample"),y:y("level"),y2:{scale:mark.y.scale,value:0},...ink}}});
    }
    if (guide.boundaries !== false) {
      data.push({name:boundaries,source:trace,transform:[
        {type:"filter",expr: guide.last === false ? "isValid(datum.nextLevel)" : "true"},
        {type:"formula",as:"low",expr:"min(0,datum.level,datum.nextLevel || 0)"},
        {type:"formula",as:"high",expr:"max(0,datum.level,datum.nextLevel || 0)"}
      ]});
      marks.push({type:"rule",from:{data:boundaries},encode:{update:{x:x("endX"),y:y("low"),y2:y("high"),...ink}}});
      if (start !== 0) {
        const first = allocate("first");
        data.push({name:first,source:trace,transform:[{type:"filter",expr:"datum.row === 1"}]});
        marks.push({type:"rule",from:{data:first},encode:{update:{x:x("startX"),y:y("level"),y2:{scale:mark.y.scale,value:0},...ink}}});
      }
    }
  }
  marks.push({type:"rule",from:{data:trace},encode:{update:{
    x:x("startX"),x2:x("endX"),y:y("level"),stroke:value("black"),strokeWidth:value(mark.strokeWidth ?? 2.5)
  }}});
  return {type:"group",...(mark.name && {name:mark.name}),data,marks};
}

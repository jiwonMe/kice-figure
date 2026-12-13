import {universeSpan, corner, outsidePosition, type Universe} from "./venn-universe.js";
import {bindTextItem} from "../print/text-source.js";
import {DiagramPainter} from "../graphics/diagram.js";
import {offsetLabel} from "../graphics/diagram-label.js";
import type {Data, GroupMark, Mark} from "vega";
import type {DiagramRegion, DiagramSet, SetDiagramMark} from "../types.js";

type Span = [number, number];
interface Point {x: number; y: number}

// Intersect p + t*d with each ellipse. Between adjacent crossings the set membership is constant.
function section(sets: DiagramSet[], members: Set<string>, p: Point, d: Point, frame?: Universe): Span[] {
  const spans = sets.map(s => {
    const u = (p.x - s.x) / s.rx, v = (p.y - s.y) / s.ry, dx = d.x / s.rx, dy = d.y / s.ry;
    const a = dx * dx + dy * dy, b = u * dx + v * dy, disc = b * b - a * (u * u + v * v - 1);
    return disc <= 0 ? undefined : [(-b - Math.sqrt(disc)) / a, (-b + Math.sqrt(disc)) / a];
  });
  if (frame) {
    const outer=universeSpan(frame,p,d);
    if (!outer) return [];
    const output: Span[]=[];
    let x=outer[0];
    for(const [lo,hi] of spans.filter((span):span is Span=>!!span).sort((a,b)=>a[0]-b[0])) {
      if(lo>=outer[1])break;
      if(lo>x)output.push([x,lo]);
      x=Math.max(x,hi);
    }
    if(x<outer[1])output.push([x,outer[1]]);
    return output;
  }
  const cuts = spans.flatMap(span => span ?? []).sort((a, b) => a - b);
  const output: Span[] = [];
  for (let i = 1; i < cuts.length; i++) {
    const t = (cuts[i-1] + cuts[i]) / 2;
    if (cuts[i] - cuts[i-1] > 1e-7 && sets.every((s, k) => {
      const span = spans[k];
      return members.has(s.name) === Boolean(span && t > span[0] && t < span[1]);
    })) output.push([cuts[i-1], cuts[i]]);
  }
  return output;
}

function hatching(sets: DiagramSet[], members: Set<string>, angle: number, step: number, phase: number, frame?:Universe) {
  const radians = angle * Math.PI / 180;
  const d = {x: Math.cos(radians), y: -Math.sin(radians)}, normal = {x: -d.y, y: d.x};
  const extents = frame ? [frame.x,frame.x+frame.width].flatMap(x=>
    [frame.y,frame.y+frame.height].map(y=>{
      const v=x*normal.x+y*normal.y;
      return [v,v];
    })) : sets.map(s => {
    const center = s.x * normal.x + s.y * normal.y;
    const radius = Math.hypot(s.rx * normal.x, s.ry * normal.y);
    return [center-radius, center+radius];
  });
  const start = Math.ceil((Math.min(...extents.map(e => e[0])) - phase) / step);
  const end = Math.floor((Math.max(...extents.map(e => e[1])) - phase) / step);
  if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || end-start > 65536)
    throw new RangeError("setDiagram hatchStep produces too many lines");
  const paths = [];
  const point = (value: number) => Number(value.toFixed(4));
  for (let i = start; i <= end; i++) {
    const p = {x: (i*step+phase)*normal.x, y: (i*step+phase)*normal.y};
    for (const [lo, hi] of section(sets, members, p, d,frame)) {
      paths.push(`M${point(p.x+lo*d.x)},${point(p.y+lo*d.y)}L${point(p.x+hi*d.x)},${point(p.y+hi*d.y)}`);
    }
  }
  return paths.join("");
}

// Integrate horizontal slices to place text in the occupied region. For a concave or
// disconnected region whose centroid lies outside, use the closest interior span midpoint.
function labelCenter(sets: DiagramSet[], members: Set<string>): Point | undefined {
  const included = sets.filter(s => members.has(s.name));
  const top = Math.max(...included.map(s => s.y-s.ry)), bottom = Math.min(...included.map(s => s.y+s.ry));
  const samples: Point[] = [];
  let x = 0, y = 0, area = 0;
  const direction = {x:1,y:0};
  for (let i = 0; i < 160; i++) {
    const h = top + (i+.5) / 160 * (bottom-top);
    for (const [a,b] of section(sets, members, {x:0,y:h}, direction)) {
      const width = b-a, middle = (a+b)/2;
      area += width; x += width*middle; y += width*h;
      samples.push({x:middle,y:h});
    }
  }
  if (!area) return;
  x /= area; y /= area;
  if (section(sets, members, {x:0,y}, direction).some(([lo,hi]) => lo < x && x < hi)) return {x,y};
  const distance = (p: Point) => Math.hypot(p.x-x,p.y-y);
  return samples.reduce((best, p) => distance(p) < distance(best) ? p : best);
}

export function regionAnchor(sets: DiagramSet[], region: DiagramRegion,frame?:Universe) {
  const p = region.members.length ? labelCenter(sets, new Set(region.members)) : frame && outsidePosition(sets,frame);
  if (p) return {x:p.x+(region.dx ?? 0), y:p.y+(region.dy ?? 0)};
}

export function setTitlePosition(s: DiagramSet, dy=0) {
  const a = (s.titleAngle ?? 0) * Math.PI / 180;
  return {x:s.x + s.rx*Math.sin(a), y:s.y - s.ry*Math.cos(a) + dy};
}

// The conjunctive particle is 과 after a final consonant, 와 after a vowel.
function membershipDescription(members: string[], setCount: number) {
  if (!members.length) return "어느 집합에도 속하지 않음";
  const phrase = members.map((s,i) => {
    if (i === members.length - 1) return s;
    const syllable = s.charCodeAt(s.length - 1) - 0xAC00;
    return s + (syllable >= 0 && syllable <= 11171 && syllable % 28 === 0 ? "와 " : "과 ");
  }).join("");
  return phrase + (members.length < setCount ? "만의" : "의") + (members.length > 1 ? " 공통 입장" : " 입장");
}

export function setDiagram(mark: SetDiagramMark, allocate: (purpose: string) => string): GroupMark {
  const {sets, regions, hatchStep = 7, fontSize = 20, labelPadding = 2} = mark;
  const names = new Set(sets.map(s => s.name));
  if (names.size !== sets.length) throw new TypeError("setDiagram set names must be distinct");
  const details = new DiagramPainter(mark.strokeWidth ?? 1.2);
  const printed: DiagramRegion[] = [];
  const marks: Mark[] = [], labels: {x:number;y:number;text:string}[] = [];
  const path = (d: string, width: number): Mark => ({type:"path", encode:{update:{
    path:{value:d}, stroke:{value:"black"}, strokeWidth:{value:width}, fill:{value:null}
  }}});
  function draw(region: DiagramRegion) {
    const members = new Set(region.members);
    const outside = !members.size;
    if(outside&&!mark.universe) throw Error("setDiagram requires a universe for empty members");
    if (region.members.some(n => !names.has(n))) throw new TypeError("setDiagram region contains an unknown set");
    const patterns = region.angles?.map(angle => ({angle, step:hatchStep, phase:0})) ??
      sets.filter(s => members.has(s.name)).map(s => ({angle:s.angle ?? 45, step:s.step ?? hatchStep, phase:s.phase ?? 0}));
    const seen = new Set<string>();
    for (const {angle,step,phase} of patterns) {
      const key = JSON.stringify([angle,step,phase]);
      if (seen.has(key)) continue;
      seen.add(key);
      const d = hatching(sets, members, angle, step, phase, outside?mark.universe:undefined);
      if (d) marks.push(path(d, mark.hatchWidth ?? 1));
    }
    if (region.label || region.notes?.length) {
      const p = regionAnchor(sets, region,mark.universe);
      if (!p) return;
      if (region.label) { printed.push(region); labels.push({...p, text:region.label}); }
      for (const note of region.notes ?? []) offsetLabel(details,note,p,fontSize);
    }
  }
  if (mark.universe) {
    const b=mark.universe;
    marks.push({type:"rect",encode:{update:{
      x:{value:b.x},y:{value:b.y},width:{value:b.width},height:{value:b.height},
      cornerRadius:{value:corner(b)},fill:{value:null},stroke:{value:"black"},strokeWidth:{value:mark.strokeWidth??1.2}
    }}});
  }
  regions.forEach(draw);
  for (const {x,y,rx,ry} of sets) {
    const arc = `a${rx},${ry} 0 1 0 `;
    marks.push(path(`M${x-rx},${y}${arc}${2*rx},0${arc}${-2*rx},0Z`, mark.strokeWidth ?? 1.2));
  }
  const data: Data[] = [];
  function centeredLabels(rows: typeof labels, owners: object[], field:string, size: number, padding: number, horizontalPadding = padding) {
    const table = allocate("entries"), text = allocate("labels");
    data.push({name:table, values:rows});
    marks.push({type:"text", name:text, from:{data:table}, zindex:2, encode:{update:{
      x:{field:"x"}, y:{field:"y"}, text:{field:"text"}, baseline:{value:"middle"}, align:{value:"center"}, fontSize:{value:size}
    }}});
    const layer=marks.at(-1)!;
    owners.forEach((owner,i)=>bindTextItem(layer,i,owner,field));
    if (padding) marks.push({type:"rect", from:{data:text}, zindex:1, interactive:false, encode:{update:{
      x:{field:"bounds.x1",offset:-horizontalPadding}, x2:{field:"bounds.x2",offset:horizontalPadding},
      y:{field:"bounds.y1",offset:-padding}, y2:{field:"bounds.y2",offset:padding}, fill:{signal:"background || 'white'"}
    }}});
  }
  centeredLabels(labels,printed,"label",fontSize,labelPadding);
  const titles = mark.titles;
  if (titles) centeredLabels(sets.map(s => ({
    text:s.name, ...setTitlePosition(s, titles.dy)
  })), sets,"name",titles.fontSize ?? fontSize,titles.padding ?? 2);
  if (mark.legend) {
    const {x, y, width, fontSize:size = fontSize, rowHeight = size*1.4, firstBaseline = size*1.8,
      inset = size*.65, bottomPadding = size*.7, titleSize = size, title = "〈범 례〉"} = mark.legend;
    const columns = mark.legend.columns;
    const infer = mark.legend.membershipLabels;
    const legendRegions=regions.filter(r => r.description !== undefined || (infer && r.label));
    const rows = legendRegions.map((r,i) => ({
      label: r.label ?? "", separator: r.label ? ":" : "", description: r.description ?? membershipDescription(r.members, sets.length), y: y + firstBaseline + i * rowHeight
    }));
    const rowsName = allocate("legendRows");
    data.push({name:rowsName,values:rows});
    marks.push({type:"rect", encode:{update:{x:{value:x}, y:{value:y}, width:{value:width},
      height:{value:firstBaseline + Math.max(0,rows.length-1)*rowHeight + bottomPadding},
      fill:{signal:"background || 'white'"}, stroke:{value:"#171717"}, strokeWidth:{value:0.95}}}});
    // The CJK angle brackets on the standard header have wide side bearings.
    // Bring the knockout inside their advance so the box meets the printed glyphs.
    const titlePadding = mark.legend.titlePadding ?? (title === "〈범 례〉" ? -0.38 * titleSize : 2);
    if(!mark.legend.hideTitle)centeredLabels([{x:x+width/2,y,text:title}],[mark.legend],"title",titleSize,2,titlePadding);
    // A narrow printed column is a minimum offset. Leave room for the widest
    // actual label in this font, including when an author changes the labels.
    let previousColumn: string | undefined;
    for (const [field, offset] of [["label", 0], ["separator", columns?.separator ?? 0], ["description", columns?.description ?? size * 1.6]] as const) {
      const left = x + inset + offset;
      const gap = size * (field === "separator" && columns?.separator === undefined ? .23 : .065);
      const at = previousColumn
        ? {signal: `max(${left}, extent(pluck(data(${JSON.stringify(previousColumn)}), 'bounds.x2'))[1] + ${gap})`}
        : {value: left};
      const columnName = allocate("legendColumn");
      marks.push({type: "text", name: columnName, from: {data: rowsName}, encode: {update: {
        x: at, y: {field: "y"}, text: {field},
        fontSize: {value: field === "separator" ? size * 1.1 : size}, align: {value: "left"},
        // The exam aligns the colon with the centre of the adjacent capital.
        ...(field === "separator" && {dy: {value: -size * .125}})
      }}});
      if(field!=="separator")legendRegions.forEach((r,i)=>bindTextItem(marks.at(-1)!,i,r,field));
      previousColumn = columnName;
    }
  }
  details.annotate(mark.annotations);
  marks.push(...details.marks);
  const offset = mark.x || mark.y ? {encode:{update:{x:{value:mark.x??0}, y:{value:mark.y??0}}}} : {};
  return {type:"group", ...(mark.name && {name:mark.name}), ...offset, data, marks};
}

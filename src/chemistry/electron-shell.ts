import {bindText} from "../print/text-source.js";
import {annotatedGroup} from "../graphics/diagram.js";
import {DiagramPainter} from "../graphics/diagram.js";
import {ringPoint,ringSlots,shellLayout} from "./chemistry-geometry.js";
import {ionFrame} from "./chemistry-ion.js";
import type {GroupMark, Mark, RadialGradient} from "vega";
import type {ElectronShellMark, ShellAtom} from "./chemistry-types.js";

const value = <const T>(v: T) => ({value:v});
const nucleusShade: RadialGradient = {gradient:"radial",x1:.25,y1:.22,r1:0,x2:.5,y2:.5,r2:.63,
  stops:[{offset:0,color:"#e9e9e9"},{offset:.45,color:"#999"},{offset:1,color:"#3b3b3b"}]};

export function electronShell(mark: ElectronShellMark): GroupMark {
  return annotatedGroup(layoutGroup(mark),mark.annotations);
}

function layoutGroup(mark: ElectronShellMark): GroupMark {
  if ("atoms" in mark) {
    const {atoms, atomGap, enclosure, ...layout} = mark;
    const {positions,captionEdge,edges,shared}=shellLayout(mark);
    const marks:Mark[]=positions.map(({x,atom,shells})=>
      singleShell({...layout,name:undefined,x,y:0,...atom,shells},captionEdge));
    const pairs=new DiagramPainter(0);
    for(const {dots} of shared)for(const {x,y} of dots)
      pairs.circle(x,y,mark.electronRadius??mark.radius*.15,0,"black");
    marks.push(...pairs.marks);
    if(enclosure)marks.push(...ionFrame(enclosure,edges,mark.fontSize??mark.radius*.96,mark.strokeWidth??1.25));
    return {type:"group", ...(mark.name && {name:mark.name}), encode:{update:{x:value(mark.x),y:value(mark.y)}},marks};
  }
  return singleShell(mark);
}

function singleShell(mark: ElectronShellMark & ShellAtom, captionEdge?: number): GroupMark {
  const {radius, pitch = radius, electronRadius = radius*.15, nucleusRadius = radius*.32, strokeWidth = 1.25} = mark;
  const shellData = mark.shells.map((_, i) => ({size: 4*(radius + pitch*i)**2}));
  const electrons = mark.shells.flatMap((shell,i) => {
    const r = radius + pitch*i;
    const {slots,phase,occupied}=ringSlots(shell);
    return occupied.map(index=>ringPoint(r,slots,index,phase));
  });
  const marks: Mark[] = [
    {type:"symbol",from:{data:"rings"},encode:{update:{
      shape:value("circle"), size:{field:"size"},fill:value(null),stroke:value("black"),strokeWidth:value(strokeWidth)
    }}},
    {type:"symbol",from:{data:"electrons"},encode:{update:{
      x:{field:"x"},y:{field:"y"},shape:value("circle"),size:value(4*electronRadius**2),fill:value("black")
    }}},
    {type:"symbol",encode:{update:{
      shape:value("circle"),size:value(4*nucleusRadius**2),...(mark.nucleus === "disk"
        ? {fill:value("#ccc"),stroke:value("black"),strokeWidth:value(strokeWidth*.8)} : {fill:{value:{...nucleusShade}}})
    }}}
  ];
  const outer = radius + pitch*(mark.shells.length-1);
  const height = outer + (mark.bracketGap ?? radius*.45);
  const width = height + (mark.bracketInset ?? radius*.14);
  const fontSize = mark.fontSize ?? radius*.96;
  const charge = mark.charge ?? 0;
  const chargeText = (Math.abs(charge) === 1 ? "" : Math.abs(charge)) + (charge < 0 ? "−" : "+");
  const bracketed = mark.brackets ?? charge !== 0;
  if (bracketed) {
    const lip = mark.bracketWidth ?? radius*.28;
    for (const side of [-1,1]) {
      marks.push({type:"path",encode:{update:{
        path:value(`M${side*(width-lip)},${-height}H${side*width}V${height}H${side*(width-lip)}`),
        fill:value(null),stroke:value("black"),strokeWidth:value(strokeWidth)
      }}});
    }
    if (charge) marks.push({type:"text",encode:{update:{
      x:value(width+fontSize*.14),y:value(-height),align:value("left"),baseline:value("middle"),
      font:value("kice:math"),fontSize:value(fontSize),text:value(chargeText)
    }}});
  }
  if (mark.label) {
    const size = mark.label.fontSize ?? mark.labelSize ?? fontSize;
    const y = (captionEdge ?? (bracketed ? height : outer)) + (mark.label.gap ?? mark.labelGap ?? size*.85);
    marks.push({type:"text",name:"label",encode:{update:{
      x:value(0), y:value(y), text:value(mark.label.text), align:value("center"), baseline:value("top"),fontSize:value(size)
    }}});
    bindText(marks, marks.length-1, mark.label);
    if (charge && mark.label.charge !== false) marks.push({type:"text",from:{data:"label"},encode:{update:{
      x:{field:"bounds.x2"}, y:value(y-size*.18), text:value(chargeText), baseline:value("top"),
      font:value("kice:math"),fontSize:value(size*.72)
    }}});
  }
  return {type:"group",...(mark.name && {name:mark.name}),encode:{update:{x:value(mark.x),y:value(mark.y)}},
    data:[{name:"rings",values:shellData},{name:"electrons",values:electrons}], marks};
}

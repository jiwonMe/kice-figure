import type {GroupMark, Mark, RadialGradient} from "vega";
import type {ElectronShellMark, ShellAtom} from "./chemistry-types.js";

const value = <const T>(v: T) => ({value:v});
const nucleusShade: RadialGradient = {gradient:"radial",x1:.25,y1:.22,r1:0,x2:.5,y2:.5,r2:.63,
  stops:[{offset:0,color:"#e9e9e9"},{offset:.45,color:"#999"},{offset:1,color:"#3b3b3b"}]};

export function electronShell(mark: ElectronShellMark): GroupMark {
  if ("atoms" in mark) {
    const {atoms, atomGap = mark.radius * 2.5, ...layout} = mark;
    const rings = atoms.map(atom => {
      const rings = atom.shells ?? mark.shells;
      if (!rings) throw new TypeError("electronShell needs shells for each atom or a shared shell configuration");
      return rings;
    });
    const radii = rings.map(shells => mark.radius + (shells.length-1)*(mark.pitch ?? mark.radius));
    const captionEdge = Math.max(...radii.map((r,i) => r + ((mark.brackets ?? Boolean(atoms[i].charge)) ? (mark.bracketGap ?? mark.radius*.45) : 0)));
    const spans = radii.map((r,i) => (i ? atoms[i].gapBefore ?? atomGap : 0) + 2*r);
    let left = -spans.reduce((sum,s) => sum + s,0)/2;
    const marks = atoms.map((atom,i) => {
      const x = left + spans[i] - radii[i]; left += spans[i];
      return singleShell({...layout, name:undefined,x,y:0,...atom,shells:rings[i]}, captionEdge);
    });
    return {type:"group", ...(mark.name && {name:mark.name}), encode:{update:{x:value(mark.x),y:value(mark.y)}},marks};
  }
  return singleShell(mark);
}

function singleShell(mark: ElectronShellMark & ShellAtom, captionEdge?: number): GroupMark {
  const {radius, pitch = radius, electronRadius = radius*.15, nucleusRadius = radius*.32, strokeWidth = 1.25} = mark;
  const shellData = mark.shells.map((_, i) => ({size: 4*(radius + pitch*i)**2}));
  const electrons = mark.shells.flatMap((shell,i) => {
    const r = radius + pitch*i;
    const slots = typeof shell === "number" ? shell : "count" in shell ? shell.count : shell.slots;
    const occupied = typeof shell === "number" || "count" in shell ? Array.from({length:slots},(_,k) => k) : shell.occupied;
    const phase = typeof shell === "number" ? 0 : shell.phase ?? 0;
    return occupied.map(index => {
      if (index >= slots) throw new RangeError("electronShell occupied index is outside its shell");
      const theta = 2*Math.PI*index/slots + phase*Math.PI/180;
      return {x:r*Math.sin(theta),y:-r*Math.cos(theta)};
    });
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
    if (charge && mark.label.charge !== false) marks.push({type:"text",from:{data:"label"},encode:{update:{
      x:{field:"bounds.x2"}, y:value(y-size*.18), text:value(chargeText), baseline:value("top"),
      font:value("kice:math"),fontSize:value(size*.72)
    }}});
  }
  return {type:"group",...(mark.name && {name:mark.name}),encode:{update:{x:value(mark.x),y:value(mark.y)}},
    data:[{name:"rings",values:shellData},{name:"electrons",values:electrons}], marks};
}

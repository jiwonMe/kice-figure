import type {GroupMark, Mark} from "vega";
import type {BondOrder, MoleculeMark, StructuralFormula, Substituent} from "./chemistry-types.js";

type Position = {x: number; y: number};
const value = <const T>(v: T) => ({value: v});

/** Lay out an orthogonal structural formula and trim bonds against measured atom labels. */
export function molecule(mark: MoleculeMark): GroupMark {
  if ("structures" in mark) {
    const {structures, panelGap = mark.spacing * 2.5, captions, ...layout} = mark;
    const widths = structures.map(s => (s.chain.length - 1) * mark.spacing);
    const total = widths.reduce((sum,width) => sum + width, 0) + panelGap * (widths.length - 1);
    let left = -total / 2;
    const marks = structures.map((structure, i) => {
      const captionStyle = typeof captions === "object" ? captions : {};
      const x = left + widths[i]/2;
      left += widths[i] + panelGap;
      return singleMolecule({...layout, name:undefined, x,y:0,...structure,
        ...(captions && {caption:{text:"(" + ("가나다라마바사아자차카타파하"[i] ?? String(i+1)) + ")",...captionStyle}})});
    });
    return {type:"group", ...(mark.name && {name:mark.name}), encode:{update:{x:value(mark.x),y:value(mark.y)}},marks};
  }
  return singleMolecule(mark);
}

function singleMolecule(mark: MoleculeMark & StructuralFormula): GroupMark {
  const {spacing, rowSpacing = spacing, fontSize = spacing * 0.66, strokeWidth = 1.25,
    bondGap = 1, bondSpacing = fontSize * 0.145} = mark;
  if (mark.orders && mark.orders.length !== mark.chain.length - 1)
    throw new TypeError("molecule.orders must contain one bond order per adjacent pair");
  const atoms: (Position & {symbol: string})[] = [];
  const bonds: (Position & {x2: number; y2: number})[] = [];
  function bond(a: Position, b: Position, order: BondOrder) {
    for (let n = 0; n < order; n++) {
      const offset = (n - (order-1)/2) * bondSpacing;
      const dx = a.x === b.x ? offset : 0, dy = a.y === b.y ? offset : 0;
      bonds.push({x:a.x + dx, y:a.y + dy, x2:b.x + dx, y2:b.y + dy});
    }
  }
  function attach(start: Position, branch: Substituent, sign: number) {
    const spec = typeof branch === "string" ? {symbol: branch, order: 1 as const} : branch;
    const atom = {symbol: spec.symbol, x:start.x, y:start.y + sign * rowSpacing};
    atoms.push(atom);
    bond(start, atom, spec.order);
  }
  let previous: Position | undefined;
  mark.chain.forEach((entry,i) => {
    const part = typeof entry === "string" ? {symbol:entry} : entry;
    const atom = {symbol: part.symbol, x:(i - (mark.chain.length-1)/2) * spacing, y:0};
    atoms.push(atom);
    if (previous) bond(previous, atom, mark.orders?.[i-1] ?? 1);
    if (part.above) attach(atom, part.above, -1);
    if (part.below) attach(atom, part.below, 1);
    previous = atom;
  });
  const marks: Mark[] = [
    {type:"rule", from:{data:"bonds"}, encode:{update:{
      x:{field:"x"}, y:{field:"y"}, x2:{field:"x2"}, y2:{field:"y2"},
      stroke:value("black"), strokeWidth:value(strokeWidth)
    }}},
    {type:"text", name:"atoms", zindex:2, from:{data:"nodes"}, encode:{update:{
      x:{field:"x"}, y:{field:"y"}, text:{field:"symbol"}, align:value("center"), baseline:value("middle"),
      font:value(mark.font ?? "kice:math"), fontSize:value(fontSize)
    }}},
    {type:"rect", zindex:1, from:{data:"atoms"}, interactive:false, encode:{update:{
      x:{field:"bounds.x1",offset:-bondGap}, x2:{field:"bounds.x2",offset:bondGap},
      y:{field:"y",offset:-fontSize * 0.36 - bondGap}, y2:{field:"y",offset:fontSize * 0.36 + bondGap},
      fill:{signal:"background || 'white'"}
    }}}
  ];
  if (mark.caption) {
    const size = mark.caption.fontSize ?? fontSize, bottom = Math.max(...atoms.map(a => a.y));
    marks.push({type:"text", encode:{update:{x:value(0), y:value(bottom + fontSize*.5 + (mark.caption.gap ?? size*.45)),
      text:value(mark.caption.text), align:value("center"), baseline:value("top"), fontSize:value(size)}}});
  }
  return {type:"group", ...(mark.name && {name:mark.name}), encode:{update:{x:value(mark.x),y:value(mark.y)}},
    data:[{name:"nodes",values:atoms},{name:"bonds",values:bonds}], marks};
}

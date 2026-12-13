import {bindText} from "../print/text-source.js";
import {annotatedGroup} from "../graphics/diagram.js";
import type {GroupMark, Mark} from "vega";
import type {MoleculeMark, StructuralFormula} from "./chemistry-types.js";
import {moleculePanels,structureLayout} from "./chemistry-geometry.js";
import {ionFrame} from "./chemistry-ion.js";

const value = <const T>(v: T) => ({value: v});

/** Lay out a structural formula and trim bonds against measured atom labels. */
export function molecule(mark: MoleculeMark): GroupMark {
  return annotatedGroup(layoutGroup(mark),mark.annotations);
}

function layoutGroup(mark: MoleculeMark): GroupMark {
  if ("structures" in mark) {
    const {structures, panelGap, captions, ...layout} = mark;
    const marks = moleculePanels(mark).map(({structure,x}, i) => {
      const captionStyle = typeof captions === "object" ? captions : {};
      return singleMolecule({...layout, name:undefined, x,y:0,...structure,
        ...(captions && !structure.caption && {caption:{text:"(" + ("가나다라마바사아자차카타파하"[i] ?? String(i+1)) + ")",...captionStyle}})});
    });
    return {type:"group", ...(mark.name && {name:mark.name}), encode:{update:{x:value(mark.x),y:value(mark.y)}},marks};
  }
  return singleMolecule(mark);
}

function singleMolecule(mark: MoleculeMark & StructuralFormula): GroupMark {
  const {strokeWidth=1.25,bondGap=1}=mark;
  const {atoms:positions,rules:bonds,dots,dotRadius,fontSize,edges}=structureLayout(mark,mark);
  const atoms=positions.map(({x,y,symbol})=>({x,y,symbol}));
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
  if(mark.lewis){
    marks.push({type:"symbol",zindex:3,from:{data:"pairs"},encode:{update:{
      x:{field:"x"},y:{field:"y"},shape:value("circle"),size:value(4*dotRadius**2),fill:value("black")
    }}});
  }
  if(mark.ion)marks.push(...ionFrame(mark.ion,edges,fontSize,strokeWidth));
  if (mark.caption) {
    const size = mark.caption.fontSize ?? fontSize, bottom = Math.max(...atoms.map(a => a.y));
    marks.push({type:"text", encode:{update:{x:value(0), y:value(bottom + fontSize*.5 + (mark.caption.gap ?? size*.45)),
      text:value(mark.caption.text), align:value("center"), baseline:value("top"), fontSize:value(size)}}});
    bindText(marks,marks.length-1,mark.caption);
  }
  return {type:"group", ...(mark.name && {name:mark.name}), encode:{update:{x:value(mark.x),y:value(mark.y)}},
    data:[{name:"nodes",values:atoms},{name:"bonds",values:bonds},...(mark.lewis?[{name:"pairs",values:dots}]:[])], marks};
}

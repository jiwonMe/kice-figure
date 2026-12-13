import {filamentLayout} from "./living-geometry.js";
import type {GroupMark, Mark} from "vega";
import {arrowhead} from "../print/print-marks.js";
import type {SarcomereMark} from "./living-types.js";

export function sarcomere(mark: SarcomereMark, allocateMeasurement: (purpose: string) => string): GroupMark {
  const {x, y, width, height, fontSize = 27,
    thinWidth = 1.5, thickWidth = 4.5, midlineWidth = 1.5, zWidth = 4.5,
    labelGap = fontSize*.22, endLabels = ["Z_{1}","Z_{2}"],
    regionLabels = ["㉠","㉡","㉢"], spanLabel = "X"} = mark;
  const {rows,spacing,thinEnd:a,halfThick,gap:dimensionGap,separated}=filamentLayout(mark);
  const right = x+width, bottom = y+height, center = x+width/2;
  const thinEnd = x+a, otherThinEnd = right-a;
  const thickStart = center-halfThick, thickEnd = center+halfThick;
  const strokes: {x:number; y:number; x2:number; y2:number; weight:number}[] = [];
  const labels: {text:string; x:number; y:number}[] = [];
  const ends: typeof labels = [];
  const marks: Mark[] = [];
  function line(x: number, y: number, x2: number, y2: number, weight: number) {
    strokes.push({x,y,x2,y2,weight});
  }
  function label(text: string, x: number, y: number) {
    labels.push({text,x,y});
  }
  for (let i=0; i<rows; i++) {
    const rowY = y + i*spacing;
    line(x,rowY,thinEnd,rowY,thinWidth);
    line(otherThinEnd,rowY,right,rowY,thinWidth);
    if (i < rows-1) line(thickStart,rowY+spacing/2,thickEnd,rowY+spacing/2,thickWidth);
  }
  line(x,y-thinWidth/2,x,bottom+thinWidth/2,zWidth);
  line(right,y-thinWidth/2,right,bottom+thinWidth/2,zWidth);
  line(center,y,center,bottom,midlineWidth);

  const bounds = {left:0,right:0,top:0,bottom:0};
  const ticks = new Set<string>();
  function dimension(start: number, end: number, level: number, text: string, below: boolean) {
    const tick = fontSize*.36;
    // The neighboring dimensions share an extension line; draw each only once.
    for (const px of [start,end]) {
      const key = px+","+level;
      if (!ticks.has(key)) line(px,level-tick,px,level+tick,.9);
      ticks.add(key);
    }
    line(start,level,end,level,.85);
    const arrowLength = Math.min(fontSize*.40, Math.abs(end-start)*.4);
    if (arrowLength > 0) for (const [tip,direction] of [[Math.min(start,end),"left"],[Math.max(start,end),"right"]] as const) {
      marks.push(arrowhead({type:"arrowhead",x:tip,y:level,direction,shape:"curved",
        width:arrowLength*.62,length:arrowLength},bounds));
    }
    label(text,(start+end)/2,level+(below ? fontSize*.76+(mark.regionGap??labelGap) : -labelGap-2));
  }
  const firstTop = y-dimensionGap;
  dimension(x,right,separated ? firstTop-fontSize*1.48 : firstTop,spanLabel,false);
  if (separated) {
    dimension(x,thinEnd,firstTop,regionLabels[0],false);
    dimension(x,thickStart,bottom+dimensionGap,regionLabels[1],true);
  } else {
    dimension(x,thickStart,bottom+dimensionGap,regionLabels[0],true);
    dimension(thickStart,thinEnd,bottom+dimensionGap,regionLabels[1],true);
  }
  dimension(thinEnd,otherThinEnd,bottom+dimensionGap,regionLabels[2],true);

  const leaderX = fontSize*.52, leaderY = fontSize*.67;
  for (const [end,sign,i] of [[x,-1,0],[right,1,1]] as const) {
    line(end,y+fontSize*.36,end+sign*leaderX,y-leaderY*.8,.85);
    // The printed leader points to the middle of the name above each Z line.
    // A longer name such as "Z선" expands equally on either side of that center.
    ends.push({text:endLabels[i], x:end+sign*fontSize*.95, y:y-(mark.endLabelGap??leaderY)});
  }
  marks.unshift({type:"rule",from:{data:"strokes"},encode:{update:{x:{field:"x"},y:{field:"y"},
    x2:{field:"x2"},y2:{field:"y2"},stroke:{value:"black"},strokeWidth:{field:"weight"}}}});
  marks.push({type:"text",from:{data:"labels"},encode:{update:{x:{field:"x"},y:{field:"y"},
    text:{field:"text"},align:{value:"center"},fontSize:{value:fontSize}}}});
  // Reserve a small paper margin using the actual printed width of each name.
  // Measuring from the center also handles subscripts and longer Korean labels.
  const paperGap = fontSize * .2;
  const endText = allocateMeasurement("endText");
  marks.push({type:"text",name:endText,from:{data:"ends"},aria:false,interactive:false,encode:{update:{
    x:{field:"x"}, y:{field:"y"}, text:{field:"text"}, align:{value:"center"}, fontSize:{value:fontSize}, opacity:{value:0}
  }}}, {type:"text",from:{data:endText},encode:{update:{
    x:{signal:`datum.x + (width > 0 ? max(0, ${paperGap} - datum.bounds.x1) - max(0, datum.bounds.x2 + ${paperGap} - width) : 0)`},
    y:{field:"y"}, text:{field:"text"}, align:{value:"center"}, fontSize:{value:fontSize}
  }}});
  return {type:"group",...(mark.name && {name:mark.name}),marks,
    data:[{name:"strokes",values:strokes},{name:"labels",values:labels},{name:"ends",values:ends}]};
}

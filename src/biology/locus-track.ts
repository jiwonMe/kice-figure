import {locusLayout} from "./living-geometry.js";
import type {GroupMark, Mark} from "vega";
import type {LocusTrackMark} from "./living-types.js";

export function locusTrack(mark: LocusTrackMark): GroupMark {
  const {x,y,width,rows,h:rowHeight,fs:fontSize} = locusLayout(mark);
  const {strokeWidth = 1.25, promoter, siteFill = "#e4e4e4", promoterFill = "#bebebe"} = mark;
  const boxes: {x: number; y: number; width:number; fill:string}[] = [];
  const text: {x:number; y:number; label:string}[] = [];
  for (const {q:row,top:offset,sites} of rows) {
    const top = y + offset;
    boxes.push({x,y:top,width,fill:"white"});
    function segment(start: number, end: number, fill: string, label: string) {
      boxes.push({x:x+start*width, y:top, width:(end-start)*width, fill});
      text.push({x:x+(start+end)*width/2, y:top+rowHeight/2, label});
    }
    for (const {start,end,key} of sites) segment(start,end,siteFill,key);
    segment(promoter.start,promoter.end,promoterFill,"프로모터");
    text.push({x:x+(1+promoter.end)*width/2, y:top+rowHeight/2,
      label:"유전자 " + (/^[a-z]$/u.test(row.gene) ? "*" + row.gene + "*" : row.gene)});
  }
  const marks: Mark[] = [
    {type:"rect",from:{data:"regions"},encode:{update:{x:{field:"x"},y:{field:"y"},
      width:{field:"width"},height:{value:rowHeight},fill:{field:"fill"},stroke:{value:"black"},strokeWidth:{value:strokeWidth}}}},
    {type:"text",from:{data:"labels"},encode:{update:{x:{field:"x"},y:{field:"y"},text:{field:"label"},
      align:{value:"center"},baseline:{value:"middle"},fontSize:{value:fontSize}}}}
  ];
  return {type:"group",...(mark.name && {name:mark.name}),data:[{name:"regions",values:boxes},{name:"labels",values:text}],marks};
}

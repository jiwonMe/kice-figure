import {cladeLayout} from "./living-geometry.js";
import type {GroupMark, Mark} from "vega";
import type {CladogramMark} from "./living-types.js";

export function cladogram(mark: CladogramMark): GroupMark {
  const {x,y,width,height,strokeWidth=1.3} = mark;
  const {tips,branches,fs:fontSize,labelGap,stem} = cladeLayout(mark);
  const lines = branches.map(({child,parent})=>({
    x:x+child.x, y:y+child.y, x2:x+parent.x, y2:y+parent.y
  }));
  lines.push({x:x+width/2, y:y+height, x2:x+width/2, y2:y+height+stem});
  const marks: Mark[] = [
    {type:"rule", from:{data:"branches"}, encode:{update:{
      x:{field:"x"}, y:{field:"y"}, x2:{field:"x2"}, y2:{field:"y2"}, stroke:{value:"black"}, strokeWidth:{value:strokeWidth}
    }}},
    {type:"text", from:{data:"tips"}, encode:{update:{
      x:{field:"x"}, y:{value:y-labelGap}, text:{field:"label"}, align:{value:"center"}, fontSize:{value:fontSize}
    }}}
  ];
  return {type:"group", ...(mark.name && {name:mark.name}), marks, data:[
    {name:"branches",values:lines}, {name:"tips",values:tips.map(q => ({label:q.value,x:x+q.x}))}
  ]};
}

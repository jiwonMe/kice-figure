import type {GroupMark, Mark} from "vega";
import type {Clade, CladogramMark} from "./living-types.js";

export function cladogram(mark: CladogramMark): GroupMark {
  const {tree, x, y, width, height, fontSize = 24, labelGap = 6, strokeWidth = 1.3} = mark;
  const leaves: string[] = [];
  const branches: {from: number; to: number; parentLeft: number; parentRight: number}[] = [];
  // The two outermost descendant tips determine the intersection of equal-slope branches.
  function visit(node: Clade): [number, number] {
    if (typeof node === "string") {
      const index = leaves.push(node) - 1;
      return [index, index];
    }
    const left = visit(node[0]), right = visit(node[1]);
    const span: [number, number] = [left[0], right[1]];
    for (const [from, to] of [left,right]) branches.push({from,to,parentLeft:span[0],parentRight:span[1]});
    return span;
  }
  visit(tree);
  const intervals = leaves.length - 1;
  const px = (a: number, b: number) => x + (a+b)*width/(2*intervals);
  const py = (a: number, b: number) => y + (b-a)*height/intervals;
  const lines = branches.map(({from,to,parentLeft,parentRight}) => ({
    x:px(from,to), y:py(from,to), x2:px(parentLeft,parentRight), y2:py(parentLeft,parentRight)
  }));
  lines.push({x:x+width/2, y:y+height, x2:x+width/2, y2:y+height+(mark.stem ?? height*.45)});
  const marks: Mark[] = [
    {type:"rule", from:{data:"branches"}, encode:{update:{
      x:{field:"x"}, y:{field:"y"}, x2:{field:"x2"}, y2:{field:"y2"}, stroke:{value:"black"}, strokeWidth:{value:strokeWidth}
    }}},
    {type:"text", from:{data:"tips"}, encode:{update:{
      x:{field:"x"}, y:{value:y-labelGap}, text:{field:"label"}, align:{value:"center"}, fontSize:{value:fontSize}
    }}}
  ];
  return {type:"group", ...(mark.name && {name:mark.name}), marks, data:[
    {name:"branches",values:lines}, {name:"tips",values:leaves.map((label,i) => ({label,x:px(i,i)}))}
  ]};
}

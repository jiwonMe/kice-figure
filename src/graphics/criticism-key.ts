import type {Data, GroupMark, Mark, TextEncodeEntry} from "vega";
import {arrowhead} from "../print/print-marks.js";
import type {CriticismKey} from "../diagrams/network-types.js";

const value = <const T>(v: T) => ({value: v});
type Text = NonNullable<TextEncodeEntry["text"]>;
const bounds = {left: 0, right: 0, top: 0, bottom: 0};
function text(txt: Text, x: number, y: number, size: number, align: "left" | "right" | "center" = "center", source?: string): Mark {
  return {type: "text", ...(source && {from: {data: source}}), encode: {update: {
    text: txt, x: value(x), y: value(y), fontSize: value(size), align: value(align), baseline: value("middle")
  }}};
}

function frame(x: number, y: number, width: number, height: number, heading: string, fontSize: number, name: string): Mark[] {
  return [
    {type: "rect", encode: {update: {x: value(x), y: value(y), width: value(width), height: value(height),
      stroke: value("black"), strokeWidth: value(1), fill: value("white")}}},
    {...text(value(heading), x + width / 2, y, fontSize), name, zindex: 2},
    {type: "rect", from: {data:name}, zindex: 1, encode: {update: {
      x: {field:"bounds.x1", offset:fontSize * .3}, x2: {field:"bounds.x2", offset:-fontSize * .3},
      y:{field:"bounds.y1"}, y2:{field:"bounds.y2"}, fill:value("white")
    }}}
  ];
}

function arrow(x: number, tip: number, y: number, size: number, source?: string): Mark[] {
  const from = source ? {data:source} : undefined;
  const length = size * .6;
  return [
    {type:"rule", ...(from && {from}), encode:{update:{x:value(x),x2:value(tip - length*.6),
      y:value(y),stroke:value("black"),strokeWidth:value(size*.07)}}},
    arrowhead({type:"arrowhead",...(from && {from}),x:tip,y,direction:"right",shape:"curved",length,width:size*.45},bounds)
  ];
}

export function criticismKey(key: CriticismKey, links: string, allocate: (purpose: string) => string): GroupMark {
  const {x,y,width,height,exampleY,exampleHeight} = key;
  const size = key.fontSize ?? width * .086, bodySize = key.exampleFontSize ?? size;
  const summary = allocate("edgeSummary");
  const data: Data[] = [{name:summary, source:links, transform:[
    {type:"window",ops:["first_value","last_value","count","row_number"],fields:["text","text",null,null],
      as:["firstLabel","lastLabel","count","order"],frame:[null,null]},
    {type:"filter",expr:"datum.order === 1"}
  ]}];
  const directionY = y + .36*height, legendY = y + .74*height;
  const separator = x + (key.separator ?? .395 * width);
  const sampleY = exampleY + .335 * exampleHeight + (key.sampleDy ?? 0), sampleRadius = bodySize*.85;
  const span = key.sampleSpan ?? width * .48;
  const left = x + (width - span) / 2, right = left + span;
  const captionY = exampleY + exampleHeight*.635 + (key.captionDy ?? 0);
  const marks: Mark[] = [
    ...frame(x, y, width, height, "〈범 례〉", size, allocate("heading")),
    ...frame(x, exampleY, width, exampleHeight, "〈예 시〉", size, allocate("heading")),
    ...arrow(x +width*.13,separator-size*.55,directionY,size),
    text(value(":"),separator,directionY,size), text(value("비판의 방향"),separator+size*.65,directionY,size,"left"),
    text({signal:"datum.count > 2 ? datum.firstLabel + '~' + datum.lastLabel : datum.count === 2 ? datum.firstLabel + ', ' + datum.lastLabel : datum.firstLabel"},
      separator - size * .55,legendY,size*1.1,"right",summary),
    text(value(":"),separator,legendY,size), text(value("비판의 내용"),separator+size*.65,legendY,size,"left"),
    ...arrow(left+sampleRadius*1.5,right-sampleRadius*1.5,sampleY,bodySize,summary),
    text({field:"firstLabel"},(left+right)/2,sampleY-bodySize*.72,bodySize*1.1,"center",summary)
  ];
  for (const [field,cx] of [["a.text",left],["b.text",right]] as const) {
    marks.push({type:"symbol",from:{data:summary},encode:{update:{x:value(cx),y:value(sampleY),
      shape:value("circle"),size:value(4*sampleRadius**2),stroke:value("black"),fill:value("white"),strokeWidth:value(1.1)}}},
    text({field},cx,sampleY,bodySize,"center",summary));
  }
  // Hangul has 28 final-consonant slots; the first slot is an open syllable.
  const vowels = Array.from({length: 19 * 21}, (_, i) => String.fromCharCode(0xac00 + 28*i)).join("");
  const subject = `(test(regexp('[${vowels}]$'), datum.a.text) ? '가 ' : '이 ')`;
  const caption = text({signal:`datum.firstLabel + '는 ' + datum.a.text + ${subject} + datum.b.text + '에게 제기할\\n수 있는 비판임.'`},
    x + (key.captionInset ?? width*.055),captionY,bodySize,"left",summary);
  caption.encode!.update!.lineBreak = value("\n");
  caption.encode!.update!.lineHeight = value(key.captionLineHeight ?? bodySize*1.35);
  marks.push(caption);
  return {type:"group",data,marks};
}

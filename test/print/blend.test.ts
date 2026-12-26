import assert from "node:assert/strict";
import test from "node:test";
import {Resvg} from "@resvg/resvg-js";
import {compileFigure, renderSVG, assertFigureSchema, type FigureMark, type FigureSpec} from "../../src/index.js";
import {blendModes, sanitizeLayerSVG} from "../../src/print/blend.js";

function tile(fill: string): FigureMark {
  return {type:"rect",encode:{update:{width:{value:20},height:{value:20},fill:{value:fill}}}};
}
const sheet = (...marks: FigureMark[]): FigureSpec =>
  ({figureVersion:1, page:{width:20,height:20},marks:[tile("#808080"),...marks]});
const render = (mark: FigureMark) => renderSVG(compileFigure(sheet(mark)));
const raster = (svg: string) => new Resvg(svg, {font: {loadSystemFonts: false}}).render();
const pixel = (svg: string) => Array.from(raster(svg).pixels.slice(840,844));

test("all layer modes survive lowering, normal preserves the original opaque paint",async()=>{
  for(const blendMode of blendModes) {
    const mark = {...tile("#4080fe"),blendMode};
    const svg = await render(mark);
    assert.equal(mark.blendMode,blendMode);
    if(blendMode==="normal") {
      assert.doesNotMatch(svg,/mix-blend-mode/);
      assert.deepEqual(pixel(svg),[64,128,254,255]);
    } else assert.ok(svg.includes("mix-blend-mode: "+blendMode+";"),blendMode);
    if(blendMode==="multiply") assert.deepEqual(pixel(svg),[32,64,127,255]);
    if(blendMode==="screen") assert.deepEqual(pixel(svg),[160,192,255,255]);
  }
  assert.doesNotMatch(await render(tile("#4080fe")),/mix-blend-mode/);
  const native = tile("#4080fe") as {type:"rect";encode:{update:{blend:{value:"multiply"}}}};
  native.encode.update.blend = {value:"multiply"};
  assert.deepEqual(pixel(await render(native)),[32,64,127,255]);
  assert.deepEqual(pixel(await render({...native,blendMode:"normal"})),[64,128,254,255]);
});

test("an overlapping composite blends once and the foreground stroke isn't blended again",async()=>{
  const group: FigureMark = {type:"group",clip:true,encode:{update:{width:{value:20},height:{value:20},
    stroke:{value:"#333"},strokeForeground:{value:true}}},blendMode:"multiply",
    marks:[tile("#111111"),{type:"group",marks:[tile("#4080fe")]}]};
  const spec = compileFigure(sheet(group));
  for(const svg of [await renderSVG(spec), await renderSVG(spec,{portable:true})]){
    assert.equal(svg.match(/mix-blend-mode/g)?.length,1);
    assert.match(svg,/<g [^>]*style="mix-blend-mode: multiply;"/);
    assert.deepEqual(pixel(svg),[32,64,127,255]);
  }
});

test("bitmap plates and science diagrams support the same compositing rule",async()=>{
  const url = "data:image/png;base64," + raster('<svg width="20" height="20" xmlns="http://www.w3.org/2000/svg"><rect width="20" height="20" fill="#4080fe"/></svg>').asPng().toString("base64");
  const plate: FigureMark = {type:"bitmapPlate",x:0,y:0,width:20,height:20,url,notes:[],blendMode:"multiply"};
  assert.deepEqual(pixel(await render(plate)),[32,64,127,255]);
  const band: FigureMark = {type:"sarcomere",x:0,y:0,width:18,height:12,rows:2,thin:.35,thick:.6,blendMode:"darken"};
  assert.match(await render(band),/mix-blend-mode: darken;/);
  for(const mark of [plate,band,tile("#000"),{type:"group",marks:[plate]}]){
    assert.throws(()=>assertFigureSchema({figureVersion:1,marks:[{...mark,blendMode:"x; background: url(example)"}]}));
  }
});

test("the editor keeps its style ban and only recovers exact allowed declarations",()=>{
  const source = '<svg><g style="mix-blend-mode: multiply;"><path style="mix-blend-mode: darker;"/><text style="mix-blend-mode: multiply; color: red;"/></g></svg>';
  const stripped = sanitizeLayerSVG(source,s=>s.replace(/ style="[^"]*"/g,""));
  assert.equal(stripped,'<svg><g style="mix-blend-mode: multiply;"><path/><text/></g></svg>');
});

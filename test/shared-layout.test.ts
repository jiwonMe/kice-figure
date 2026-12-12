import assert from "node:assert/strict";
import test, {type TestContext} from "node:test";
import {changeset, parse, View, type SceneGroup, type SceneRect, type SceneItem, type SceneText} from "vega";
import {assertFigureSchema, compileFigure, renderSVG, type FigureSpec, type TableMark} from "../src/index.js";
import {sceneItems, sceneRoot, namedItems} from "./scene.js";

type SceneRule = SceneItem & {x2: number; y2: number};

async function draw(t: TestContext, figure: FigureSpec) {
  const view = new View(parse(compileFigure(figure)), {renderer: "none"});
  t.after(() => view.finalize());
  await view.runAsync();
  return view;
}

test("a table infers missing columns from merged headers and recomputes caption, extra rules and fraction centers", async t => {
  for (const width of [141,181]) {
    const table: TableMark = {type:"table", name:"matrix", x:12,y:30, width, snap:true, columns:[{width:40}],
      caption:{text:"(단위: 개)"}, rowHeight:30.5, doubleRules:[{afterRow:1},{afterColumn:1,offset:3}],
      rows:[{fill:"#eee", cells:["구분",{text:"국가", colSpan:2}]}, {cells:["비중", {fraction:[2,3]}, 1]}]};
    const view = await draw(t,{figureVersion:1,marks:[table]});
    const group = namedItems<SceneGroup>(sceneRoot(view).items[0],"matrix")[0];
    const rects = sceneItems<SceneRect>(group.items[0]);
    assert.equal(rects[1].width,width-40);
    assert.equal(rects[1].fill,"#eee");
    assert.deepEqual(rects.slice(2).map(c => c.width),[40,(width-39)/2,(width-41)/2]);
    const rules = group.items.filter(l => l.marktype === "rule").map(l=>sceneItems<SceneRule>(l)[0]);
    assert.deepEqual([rules[0].y,rules[0].x2,rules[1].x,rules[1].y2],[33,width,43,61]);
    const fraction = sceneItems<SceneGroup>(group.items.find(l => l.marktype === "group")!)[0];
    assert.equal(fraction.x,40+rects[3].width/2);
    assert.equal(sceneItems<SceneText>(group.items.at(-1)!)[0].x,width);
  }
});

test("selected projections follow changesets and use data extrema, even when screen coordinates are reversed",async t=>{
  const view = await draw(t,{figureVersion:1,width:100,height:100,
    data:[{name:"readings",values:[{time:1,v:3},{time:6,v:3},{time:9,v:8}]}],
    scales:[{type:"linear",name:"time",range:[100,0],domain:[0,10]}, {type:"linear",name:"v",range:"plotY",domain:[0,10]}],
    marks:[{type:"plotSeries",from:{data:"readings"},x:"time",y:"v",line:true,
      projections:{left:{name:"levels",values:[3],reduce:"max"},bottom:{name:"samples",values:[1,9]}}}]});
  const lines = (name:string)=>namedItems<SceneRule>(sceneRoot(view).items[0],name);
  assert.equal(lines("samples").length,2);
  assert.deepEqual(lines("levels").map(l=>Math.round(l.x2)),[40]);
  await view.change("readings",changeset().modify(view.data("readings")[0],"time",8)).runAsync();
  assert.equal(lines("samples").length,1);
  assert.deepEqual(lines("levels").map(l=>Math.round(l.x2)),[20]);
});

test("justified table paragraphs share one explicit face and do not leak measurement strings into SVG",async ()=>{
  const svg=await renderSVG(compileFigure({figureVersion:1,page:{width:240,height:90},marks:[{
    type:"table",x:5,y:5,width:230,rowHeight:80,font:"Courier",rows:[{cells:[{text:"first word\nlast line",justify:true}]}]
  }]}));
  assert.equal(svg.match(/first/g)?.length,1);
  assert.match(svg,/font-family="Courier"[^>]*>word</);
  assert.match(svg,/>last line</);
});

test("sector textures follow angular changes and a complete circle uses two arcs",async t=>{
  const view = await draw(t,{figureVersion:1,width:120,height:120,signals:[{name:"r",value:30}],
    data:[{name:"slices",values:[{start:0,end:Math.PI,kind:"A"},{start:Math.PI,end:2*Math.PI,kind:"B"}]}],
    marks:[{type:"sectorPattern",from:{data:"slices"},radius:{signal:"r"},startAngle:"start",endAngle:"end",
      where:{field:"kind",equal:"A"},pattern:{type:"hatch",spacing:8}}]});
  const before = await view.toSVG();
  assert.equal(before.match(/<clipPath /g)?.length,1);
  assert.match(before,/M0,0L0,-30A30,30/);
  await view.change("slices",changeset().modify(view.data("slices")[0],"end",2*Math.PI)).signal("r",40).runAsync();
  assert.match(await view.toSVG(),/M0,-40a40,40 0 1,1 0,80a40,40 0 1,1 0,-80Z/);
});

test("bad spans, overcommitted widths, ambiguous dividers and invalid selectors fail early",()=>{
  const table={type:"table",x:0,y:0,rows:[{cells:["A","B"]}]};
  const validate=(mark:unknown)=>assertFigureSchema({figureVersion:1,marks:[mark]});
  for(const invalid of [{columns:[{}]}, {width:60,rows:[{cells:[{fraction:[1]}]}]},
    {width:60,doubleRules:[{afterRow:1,afterColumn:1}]}, {width:60,from:{data:"cities"}}]) {
    assert.throws(()=>validate({...table,...invalid}),TypeError);
  }
  assert.throws(()=>compileFigure(validate({...table,width:60,columns:[{width:70}]})),/width/);
  assert.throws(()=>compileFigure(validate({...table,width:60,doubleRules:[{afterColumn:2}]})),/boundary/);
  assert.throws(()=>validate({type:"plotSeries",from:{data:"x"},x:"a",y:"b",projections:{left:{reduce:"mean"}}}),TypeError);
});

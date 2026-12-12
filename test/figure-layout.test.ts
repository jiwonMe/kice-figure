import assert from "node:assert/strict";
import test from "node:test";
import {changeset, parse, View, type SceneGroup, type SceneItem, type SceneText} from "vega";
import {assertFigureSchema, compileFigure, type FigureSpec} from "../src/index.js";
import {namedItems, sceneRoot} from "./scene.js";
type ScenePath = SceneItem & {path: string};

test("wave endpoints, signed amplitude and phase follow changed parameters", async t => {
  const v = new View(parse(compileFigure({figureVersion:1, signals:[{name:"start",value:1},{name:"stop",value:3},{name:"period",value:2}],
    data:[{name:"samples",transform:[{type:"wave",start:{signal:"start"},end:{signal:"stop"},period:{signal:"period"},
      amplitude:-2,offset:1,phase:0.25,as:["time","height"]}]}]})),{renderer:"none"});
  t.after(() => v.finalize());
  for (const [end,period] of [[3,2],[0.5,0.8],[1,1]]) {
    await v.signal("stop",end).signal("period",period).runAsync();
    const rows = v.data("samples");
    assert.equal(rows[0].time,1); assert.equal(rows.at(-1).time,end);
    for (const {time,height} of rows) assert.ok(Math.abs(height - (1+2*Math.sin(2*Math.PI*(time-1)/period))) < 1e-9);
  }
  await v.signal("period",0).runAsync();
  assert.deepEqual(v.data("samples"),[]);
});

test("timeline derives dividers and intervals from ordered events after edits", async t => {
  const v = new View(parse(compileFigure({figureVersion:1,width:300,height:120,plot:{top:10,bottom:40},
    data:[{name:"events",values:[{text:"A"},{text:"B"}]}],marks:[
      {type:"timeline",name:"strip",from:{data:"events"},label:{field:"text"}}]})),{renderer:"none"});
  t.after(() => v.finalize());
  const labels = () => namedItems<SceneGroup>(sceneRoot(v).items[0],"strip")[0].items
    .filter(m => m.marktype==="text").map(m => (m.items as unknown as SceneText[]).map(l => [l.text,l.x]));
  await v.runAsync(); assert.deepEqual(labels(),[[["A",75],["B",225]],[["(가)",150]]]);
  await v.change("events",changeset().modify(v.data("events")[0],"text","가").insert({text:"C"})).runAsync();
  assert.deepEqual(labels(),[[["가",50],["B",150],["C",250]],[["(가)",100],["(나)",200]]]);
  await v.change("events",changeset().remove(() => true)).runAsync();
  assert.deepEqual(labels(),[[],[]]);
});

test("hatch strokes stop at excluded ellipses; labels are centered in their membership region", async t => {
  const figure: FigureSpec = {figureVersion:1,width:150,height:100,marks:[{type:"setDiagram",name:"sets",
    sets:[{name:"A",x:50,y:50,rx:35,ry:30,angle:0},{name:"B",x:80,y:50,rx:35,ry:30}],
    regions:[{members:["A"],label:"A"}],hatchStep:10}]};
  const v = new View(parse(compileFigure(figure)),{renderer:"none"});
  t.after(() => v.finalize()); await v.runAsync();
  const group = namedItems<SceneGroup>(sceneRoot(v).items[0],"sets")[0];
  const strokes = (group.items[0].items[0] as unknown as ScenePath).path;
  assert.ok(strokes.includes("M15,50L45,50"));
  const label = group.items.find(m => m.marktype === "text")!.items[0] as unknown as SceneText;
  assert.ok(label.x > 15 && label.x < 45);
  assert.throws(() => compileFigure({...figure,marks:[{type:"setDiagram",sets:[{name:"A",x:0,y:0,rx:1,ry:1}],regions:[{members:["B"]}]}]}));
});

test("band brackets and origin label follow plot and scale ranges", async t => {
  const v = new View(parse(compileFigure({figureVersion:1,width:100,height:80,plot:{bottom:{signal:"height - 5"}},
    scales:[{name:"slot",type:"band",domain:["A","B"],range:"plotX"}],marks:[
      {type:"plotAxis",orient:"bottom",offset:2,extend:{start:10},origin:{name:"zero"}},
      {type:"plotGuide",scale:"slot",orient:"bottom",values:"domain",parts:{brackets:{name:"brackets",gap:3,size:4,inset:1}}}
    ]})),{renderer:"none"}); t.after(() => v.finalize());
  for (const width of [100,140]) {
    await v.width(width).height(width).runAsync();
    const root = sceneRoot(v).items[0];
    const bracket = namedItems<ScenePath>(root,"brackets")[1];
    assert.deepEqual([bracket.x,bracket.y,bracket.path],[width/2+1,width-2,`M0,0v4h${width/2-2}v-4`]);
    const zero = namedItems<SceneText>(root,"zero")[0];
    assert.deepEqual([zero.text,zero.x,zero.y],["0",-4,width+5]);
  }
  const invalid = {figureVersion:1,data:[{name:"samples",transform:[{type:"wave",start:0,end:2,period:0,as:["x","y"]}]}]};
  assert.throws(() => assertFigureSchema(invalid));
  const wave = {type:"wave",start:0,end:2,period:1,as:["x","y"]};
  assert.throws(() => assertFigureSchema({figureVersion:1,data:[{name:"samples",values:[],transform:[wave]}]}));
  assert.throws(() => assertFigureSchema({figureVersion:1,data:[{name:"samples",transform:[wave,wave]}]}));
});

test("crossings interpolates adjacent numeric rows and coalesces shared endpoints after edits", async t => {
  const v = new View(parse(compileFigure({figureVersion: 1, data: [
    {name: "samples", values: [{x: 1, a: 0, b: 2}, {x: 2, a: 2, b: 2}, {x: 3, a: 4, b: 2}]},
    {name: "intersections", source: "samples", transform: [{type: "crossings", x: "x", fields: ["a", "b"], as: ["x", "a"]}]}
  ]})), {renderer: "none"});
  t.after(() => v.finalize());
  const points = () => v.data("intersections").map(row => [row.x, row.a]);
  await v.runAsync();
  assert.deepEqual(points(), [[2, 2]]);
  await v.change("samples", changeset().modify(v.data("samples")[1], "a", 0)).runAsync();
  assert.deepEqual(points(), [[2.5, 2]]);
  assert.deepEqual(v.data("samples").map(row => row.x), [1, 2, 3]);
  await v.change("samples", changeset().modify(v.data("samples")[1], "a", null)).runAsync();
  assert.deepEqual(points(), []);
  await v.change("samples", changeset().remove(() => true).insert([{x: 0, a: 1, b: 1}, {x: 1, a: 2, b: 2}])).runAsync();
  assert.deepEqual(points(), []);
});

test("pointLinks follows the scaled scene after edits, drops overlapping links and scales short heads", async t => {
  const v = new View(parse(compileFigure({figureVersion: 1, width: 100, height: 80,
    data: [{name: "rows", values: [{t: 0}, {t: 1}]}],
    scales: [{name: "time", type: "linear", domain: [0,1], range: "plotX"}],
    marks: [{type: "plotSeries", from: {data:"rows"}, x: {scale: "time", field: "t"}, y: {value: 20}, points: {name: "dots"}},
      {type: "pointLinks", name: "shafts", target: "dots", startGap: 5, endGap: 5, head: {length: 10}}]})), {renderer: "none"});
  t.after(() => v.finalize());
  const links = () => namedItems<SceneGroup>(sceneRoot(v).items[0], "shafts")[0];
  const shafts = () => links().items[0].items as unknown as (SceneItem & {x2: number})[];
  await v.runAsync();
  assert.deepEqual(shafts().map(s => [s.x, s.x2, s.y]), [[5, 89, 20]]);
  await v.width(15).runAsync();
  assert.deepEqual(shafts().map(s => [s.x, s.x2]), [[5, 7]]);
  const lastMark = links().items.at(-1)!;
  assert.equal((lastMark.items[0] as unknown as {size: number}).size, 1);
  await v.change("rows", changeset().modify(v.data("rows")[1], "t", 0.5)).runAsync();
  assert.equal(shafts().length, 0);
  await v.width(100).change("rows", changeset().insert({t: 1})).runAsync();
  assert.deepEqual(shafts().map(s => [s.x,s.x2]).sort((a,b) => a[0]-b[0]), [[5,39],[55,89]]);
});

test("axis title follows the arrow tip, timeline end insets follow the plot", async t => {
  const v = new View(parse(compileFigure({figureVersion:1, width:200, height:80,
    data:[{name:"events", values:[{label:"A"},{label:"B"}]}], marks:[
      {type:"plotAxis", orient:"bottom", offset:3, extend:{end:12}, arrow:true,
        title:{name:"unit",text:"시간\n(s)",dx:2,dy:10,lineHeight:14}},
      {type:"timeline",name:"strip",from:{data:"events"},label:{field:"label"},inset:{start:40,end:30}}
    ]})), {renderer:"none"});
  t.after(() => v.finalize());
  for (const width of [200,300]) {
    await v.width(width).runAsync();
    const root = sceneRoot(v).items[0];
    const title = namedItems<SceneText>(root,"unit")[0];
    assert.deepEqual([title.x,title.y,title.text],[width+14,93,"시간\n(s)"]);
    const strip = namedItems<SceneGroup>(root,"strip")[0];
    const events = strip.items.find(group => group.marktype === "text")!.items as unknown as SceneText[];
    assert.deepEqual(events.map(row=>row.x),[40,width-30]);
  }
});

test("panel dividers follow adjacent band centers after category and size changes", async t => {
  const v = new View(parse(compileFigure({figureVersion: 1, width: 200, height: 100,
    data: [{name: "panels", values: [{category: "A"}, {category: "B"}]}],
    scales: [{name: "slot", type: "band", domain: {data: "panels", field: "category"}, range: "plotX"}],
    marks: [{type: "plotGuide", orient: "top", scale: "slot", values: "domain", parts: {dividers: {name: "separators"}}}]
  })), {renderer: "none"});
  t.after(() => v.finalize());
  const dividers = () => namedItems<SceneItem & {y2: number}>(sceneRoot(v).items[0], "separators").map(d => [d.x, d.y, d.y2]);
  await v.runAsync();
  assert.deepEqual(dividers(), [[100, 0, 100]]);
  await v.width(300).change("panels", changeset().insert({category: "C"})).runAsync();
  assert.deepEqual(dividers(), [[100, 0, 100], [200, 0, 100]]);
  await v.change("panels", changeset().remove((row: {category: string}) => row.category !== "C")).runAsync();
  assert.deepEqual(dividers(), []);
});

test("set legend aligns independently sized row labels and computes its height from descriptions", async t => {
  const v = new View(parse(compileFigure({figureVersion: 1, marks: [{
    type: "setDiagram", name: "sets", sets: [{name: "A", x: 30, y: 30, rx: 18, ry: 20}, {name: "B", x: 55, y: 30, rx: 18, ry: 20}],
    regions: [{members: ["A"], label: "A", description: "첫 설명"}, {members: ["B"], label: "긴 이름", description: "다음 설명"}],
    titles: {dy: -2}, legend: {x: 80, y: 10, width: 160, fontSize: 12, inset: 5, firstBaseline: 20,
      rowHeight: 18, bottomPadding: 4, columns: {separator: 35, description: 45}}
  }]})), {renderer: "none"});
  t.after(() => v.finalize());
  await v.runAsync();
  const group = namedItems<SceneGroup>(sceneRoot(v).items[0], "sets")[0];
  const columns = group.items.slice(-3).map(mark => (mark.items as unknown as SceneText[]).map(row => [row.text, row.x, row.y]));
  assert.deepEqual(columns[0], [["A",85,30],["긴 이름",85,48]]);
  assert.deepEqual(columns[2], [["첫 설명",130,30],["다음 설명",130,48]]);
  const widest = Math.max(...(group.items.at(-3)!.items as unknown as SceneText[]).map(row => row.bounds.x2));
  const separator = Math.max(120, widest + 12 * .065);
  assert.deepEqual(columns[1], [[":",separator,30],[":",separator,48]]);
  const boxes = group.items.filter(m => m.marktype === "rect").flatMap(m => m.items) as unknown as {x:number;height:number}[];
  assert.ok(boxes.some(b => b.x === 80 && b.height === 42));
});

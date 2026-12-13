import assert from "node:assert/strict";
import test from "node:test";
import {changeset, parse, View, type SceneGroup, type SceneItem} from "vega";
import {compileFigure, type FigureSpec} from "../../src/index.js";
import {namedItems, sceneRoot} from "../scene.js";

test("molecule derives branch bonds, bond order and captions from each structure", async t => {
  const spec: FigureSpec = {figureVersion:1, marks:[{type:"molecule",name:"row",x:100,y:50,spacing:36,structures:[
    {chain:["H",{symbol:"C",above:"H",below:"H"},"O","H"]}, {chain:["O","C","O"],orders:[2,2]}
  ],captions:true}]};
  const view = new View(parse(compileFigure(spec)),{renderer:"none"});
  t.after(()=>view.finalize());
  await view.runAsync();
  const group = namedItems<SceneGroup>(sceneRoot(view).items[0],"row")[0];
  const panels = group.items.map(m=>m.items[0] as unknown as SceneGroup);
  const nodes = (g:SceneGroup, type:string) => g.items.find(m=>m.marktype===type)!.items;
  assert.deepEqual(panels.map(g=>nodes(g,"rule").length),[5,4]);
  assert.deepEqual(panels.map(g=>nodes(g,"text").length),[6,3]);
  assert.match(await view.toSVG(),/\(나\)/u);
  assert.throws(()=>compileFigure({figureVersion:1,marks:[{type:"molecule",x:0,y:0,spacing:10,chain:["O","O"],orders:[]}]}),/one bond order/);
});

test("electronShell shares shell counts, overrides individual atoms and rotates partial occupancy", async t => {
  const spec: FigureSpec = {figureVersion:1,marks:[{type:"electronShell",name:"ions",x:90,y:50,radius:10,pitch:10,
    shells:[2,8],atoms:[{charge:1,label:{text:"A"}},{shells:[2,{slots:8,occupied:[0,2],phase:90}]}]}]};
  const v = new View(parse(compileFigure(spec)),{renderer:"none"});
  t.after(()=>v.finalize()); await v.runAsync();
  const row=namedItems<SceneGroup>(sceneRoot(v).items[0],"ions")[0];
  const [ion,atom] = row.items.map(m=>m.items[0] as unknown as SceneGroup);
  assert.deepEqual([ion.items[1].items.length,atom.items[1].items.length],[10,4]);
  const last = atom.items[1].items.at(-1) as unknown as SceneItem;
  assert.ok(Math.abs(last.x)<1e-8 && Math.abs(last.y-20)<1e-8);
  assert.throws(()=>compileFigure({figureVersion:1,marks:[{type:"electronShell",x:0,y:0,radius:10,shells:[{slots:2,occupied:[2]}]}]}),/outside/);
});

test("plateauSeries shares adjacent endpoints and updates interior probes after data edits", async t => {
  const spec: FigureSpec = {figureVersion:1,width:100,height:100,
    data:[{name:"states",values:[{t:1,level:2},{t:4,level:4}]}],
    scales:[{name:"x",type:"linear",domain:[0,4],range:[0,100]},{name:"y",type:"linear",domain:[0,10],range:[100,0]}],
    marks:[{type:"plateauSeries",name:"trace",from:{data:"states"},x:{scale:"x",field:"t"},y:{scale:"y",field:"level"},
      guides:{boundaries:false,levels:false,samples:[3]}}]};
  const v = new View(parse(compileFigure(spec)),{renderer:"none"});
  t.after(()=>v.finalize());await v.runAsync();
  const group=()=>namedItems<SceneGroup>(sceneRoot(v).items[0],"trace")[0];
  const coords=(i:number)=>group().items[i].items.map(item=>{
    const {x,y,x2,y2}=item as unknown as SceneItem & {x2?:number;y2?:number};
    return [x,y,x2,y2];
  });
  assert.deepEqual(coords(1),[[0,80,25,undefined],[25,60,100,undefined]]);
  assert.deepEqual(coords(0),[[75,60,undefined,100]]);
  await v.change("states",changeset().modify(v.data("states")[0],"t",3.5)).runAsync();
  assert.deepEqual(coords(1),[[0,80,87.5,undefined],[87.5,60,100,undefined]]);
  assert.deepEqual(coords(0),[[75,80,undefined,100]]);
});

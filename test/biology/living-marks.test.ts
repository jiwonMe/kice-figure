import assert from "node:assert/strict";
import test from "node:test";
import {parse, View, type SceneGroup, type SceneItem, type SceneText} from "vega";
import {assertFigureSchema, compileFigure, type FigureMark, type LocusTrackMark} from "../../src/index.js";
import {sceneRoot} from "../scene.js";

async function items(mark: FigureMark, width?: number) {
  const view = new View(parse(compileFigure({figureVersion:1, width, marks:[mark]})), {renderer:"none"});
  try {
    await view.runAsync();
    return (sceneRoot(view).items[0].items[0].items[0] as unknown as SceneGroup).items;
  } finally {
    view.finalize();
  }
}

test("sarcomere aligns the three region labels and filament endpoints when the filament lengths change", async () => {
  for (const thin of [.35, .45]) {
    const scene = await items({type:"sarcomere", x:0, y:10, width:100, height:40, thin, thick:.6, rows:3});
    const text = scene.find(m => m.marktype === "text")!.items as unknown as SceneText[];
    const centers = ["㉠","㉡","㉢"].map(label => text.find(t => t.text === label)!.x);
    assert.deepEqual(centers, [10,(20+100*thin)/2,50]);
    const lines = scene.find(m => m.marktype === "rule")!.items as unknown as (SceneItem & {x2:number;y2:number})[];
    assert.deepEqual(lines.filter(s => s.x === 0 && s.x2 === 100*thin).map(s => s.y),[10,30,50]);
  }
});

test("sarcomere Z선 labels stay inside the printed page when a longer name replaces a subscript", async () => {
  // The right-hand name was clipped in the 324px-wide June 2024 figure.
  for (const endLabels of [["Z선", "Z선"], ["Z₁", "Z₂"], ["왼쪽 Z선", "오른쪽 Z선"]] as [string,string][]) {
    const scene = await items({type:"sarcomere", x:57, y:58, width:212, height:80, thin:.38, thick:.6,
      fontSize:29.1, endLabels},324);
    const ends = scene.at(-1)!.items as unknown as SceneText[];
    assert.deepEqual(ends.map(t => t.text), endLabels);
    assert.deepEqual(ends.map(t => t.align), ["center", "center"]);
    assert.ok(ends[0].bounds.x1 > 0 && ends[1].bounds.x2 < 324);
    assert.ok(ends[0].x < 163 && ends[1].x > 163);
  }
});

test("locusTrack aligns features across rows and leaves missing sites empty", async () => {
  const track: LocusTrackMark = {type:"locusTrack", x:0,y:5,width:200,rowHeight:20,rowGap:5,
    sites:["A","B"], siteLayout:{start:.05,pitch:.15,width:.1}, promoter:{start:.45,end:.6},
    rows:[{sites:["A","B"],gene:"(가)"},{sites:["B"],gene:"(나)"}]};
  const scene = await items(track);
  const labels = scene.find(m => m.marktype === "text")!.items as unknown as SceneText[];
  assert.deepEqual(labels.filter(t=> t.text === "A").map(t=>t.y), [15]);
  assert.deepEqual(labels.filter(t=> t.text === "B").map(t=>[t.x,t.y]), [[50,15],[50,40]]);
  assert.deepEqual(labels.filter(t=> t.text === "프로모터").map(t=>[t.x,t.y]), [[105,15],[105,40]]);
  assert.throws(()=>compileFigure({figureVersion:1,marks:[{...track,rows:[{sites:["Z"],gene:"z"}]}]}),/unknown site/);
});

test("cladogram derives internal nodes from the nested clades", async () => {
  const tree = await items({type:"cladogram",x:0,y:5,width:120,height:60,stem:10,tree:[["A","B"],"C"]});
  const rules = tree.find(m=>m.marktype === "rule")!.items as unknown as (SceneItem & {x2:number;y2:number})[];
  assert.deepEqual(rules.map(e=>[e.x,e.y,e.x2,e.y2]), [
    [0,5,30,35],[60,5,30,35],[30,35,60,65],[120,5,60,65],[60,65,60,75]
  ]);
  assert.throws(()=>assertFigureSchema({figureVersion:1,marks:[{type:"cladogram",x:0,y:0,width:100,height:30,tree:["A",["B"]]}]}));
});

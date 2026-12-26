import assert from "node:assert/strict";
import test from "node:test";
import {parse, View, type SceneGroup, type SceneText} from "vega";
import {assertFigureSchema, compileFigure, type SarcomereMark} from "../../src/index.js";
import {filamentLayout} from "../../src/biology/living-geometry.js";
import {sceneRoot} from "../scene.js";

const base: SarcomereMark = {
  type:"sarcomere", x:20, y:60, width:200, height:40, thin:.36, thick:.6, rows:3,
  fontSize:16, measure:"bands", thickStroke:"#1655c3", endLabels:["Z선","Z선"]
};

async function labels(mark: SarcomereMark) {
  const doc = {figureVersion:1 as const, marks:[mark]};
  assertFigureSchema(doc);
  const view = new View(parse(compileFigure(doc)), {renderer:"none"});
  try {
    await view.runAsync();
    const scene = (sceneRoot(view).items[0].items[0].items[0] as unknown as SceneGroup).items;
    const labels = scene.find(m=>m.marktype==="text")!.items as unknown as SceneText[];
    return labels.map(t=>[t.text, t.x, (t.datum as {regionIndex?:number} | undefined)?.regionIndex]);
  } finally {
    view.finalize();
  }
}

test("the two I-band segments share their editable field and follow the thick filament length",async()=>{
  const expected = [["X",120,undefined],["I대",40,0],["I대",200,0],["A대",120,1],["H대",120,2]];
  assert.deepEqual(await labels(base),expected);
  assert.equal(filamentLayout(base).hWidth,56);
  assert.deepEqual((await labels({...base,thick:.8})).slice(1,3),[["I대",30,0],["I대",210,0]]);
});

test("H zone is confined to the A band and disappears when thin filaments meet",async()=>{
  assert.equal(filamentLayout({...base,thin:.12}).hWidth,120);
  assert.equal(filamentLayout({...base,thin:.5}).hWidth,0);
  assert.deepEqual((await labels({...base,thin:.5,thick:1,regionLabels:["i","a","h"]})).slice(1),[["a",120,1]]);
});

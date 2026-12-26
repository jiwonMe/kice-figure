import test from "node:test";
import assert from "node:assert/strict";
import {compileFigure, assertFigureSchema} from "../../src/index.js";
import {membraneLayout, type LipidMembraneMark} from "../../src/biology/lipid-membrane.js";
const patch:LipidMembraneMark = {type:"lipidMembrane",x:110,y:35,width:200,height:60,count:10};
test("a bilayer has outward heads, paired tails and aligned protein gaps", () => {
  const {lipids} = membraneLayout({...patch,gaps:[{start:.3,end:.5}]});
  assert.equal(lipids.length,16);
  for (const l of lipids) {
    assert.ok(l.index!==3 && l.index!==4);
    assert.equal(l.outer,l.head.y<0);
    assert.equal(l.tails.length,2);
    for(const t of l.tails) assert.ok(Math.abs(t.tip.y)<Math.abs(t.start.y));
  }
});
test("vesicle leaflets enclose the midline and rotate together", () => {
  const m:LipidMembraneMark = {...patch,form:"vesicle",angle:50};
  const {lipids,r}=membraneLayout(m);
  for(const l of lipids) assert.ok(Math.abs(Math.hypot(l.head.x,l.head.y)-
    (m.width/2+(l.outer?1:-1)*(m.height/2-r)))<1e-7);
  assert.equal(membraneLayout({...m,leaflets:"inner"}).lipids.length,10);
  assert.doesNotThrow(()=>compileFigure(assertFigureSchema({figureVersion:1,marks:[m]})));
  assert.throws(()=>membraneLayout({...m,width:50}),/thickness/);
  assert.throws(()=>membraneLayout({...m,gaps:[{start:.4,end:.1}]}),/gap/);
});

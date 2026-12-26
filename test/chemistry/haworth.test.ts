import {sceneRoot} from "../scene.js";
import assert from "node:assert/strict";
import test from "node:test";
import {parse, View} from "vega";
import {compileFigure, assertFigureSchema} from "../../src/index.js";
import {haworthLayout, hydroxylSites, sugarNames, type HaworthMark} from "../../src/chemistry/haworth.js";

const glucose: HaworthMark = {type:"haworth",x:152,y:152,radius:76,sugar:"glucose",anomer:"alpha"};
function groups(options: Partial<HaworthMark> = {}) {
  return haworthLayout({...glucose,...options}).branches;
}
function above(site: number, options: Partial<HaworthMark> = {}) {
  const b = groups(options).find(a => a.site === site && a.text === "OH");
  assert.ok(b);
  return b.point.y < b.anchor.y;
}
test("D-pyranose C1 selects anomer, C2 and C4 retain the correct epimers", () => {
  assert.deepEqual([1,2,3,4].map(i => above(i)), [false,false,true,false]);
  assert.ok(above(1,{anomer:"beta"}));
  assert.ok(above(2,{sugar:"mannose"}));
  assert.ok(above(4,{sugar:"galactose"}));
  assert.deepEqual([1,2,3,4].map(i => above(i,{inverted:true})), [true,true,false,true]);
  assert.equal(groups({sugar:"nAcetylglucosamine"}).find(b => b.site === 2)?.text, "NH");
});
test("riboses differ at 2′ only and fructofuranose shows its reversed sucrose orientation", () => {
  const sugar = "fructose";
  assert.deepEqual([2,3,4].map(i => above(i,{sugar,anomer:"beta"})),[false,false,true]);
  assert.equal(haworthLayout({...glucose,sugar:"ribose"}).ring.length,5);
  assert.deepEqual(groups({sugar:"deoxyribose"}).filter(b => b.site === 2).map(b => b.text),["H","H"]);
  assert.deepEqual(groups({sugar:"ribose"}).filter(b => b.site === 2).map(b => b.text),["OH","H"]);
});
test("residue links remove the selected OH without removing the C6 methylene or C1 hydrogen", () => {
  const units = groups({openSites:[1,6]});
  assert.deepEqual(units.filter(b => [1,6].includes(b.site)).map(b => b.text),["H","CH₂"]);
  assert.throws(()=>groups({sugar:"deoxyribose",openSites:[2]}),/No hydroxyl/);
  assert.throws(()=>assertFigureSchema({figureVersion:1, marks:[{...glucose,openSites:[7]}]}));
});
test("every sugar compiles as an editable figure, including numbered, open and inverted residues", async () => {
  for (const sugar of Object.keys(sugarNames) as HaworthMark["sugar"][]) {
    const mark:HaworthMark = {...glucose,sugar,numbers:"all",carbons:true,inverted:true,openSites:[hydroxylSites(sugar)[0]]};
    const doc = assertFigureSchema({figureVersion:1,marks:[mark]});
    const view = new View(parse(compileFigure(doc)),{renderer:"none"});
    try {
      await view.runAsync();
      const scene = sceneRoot(view);
      assert.ok(Number.isFinite(scene.bounds.width()) && scene.bounds.width()>140);
    } finally {view.finalize();}
  }
});

test("N-acetylmuramic acid shows R at C3, N-acetyl at C2 and only unmodified open sites", () => {
  const sugar = "nAcetylmuramicAcid";
  const side = groups({sugar}).find(b => b.text === "R");
  assert.equal(side?.site, 3);
  assert.equal(side?.above, true);
  assert.equal(groups({sugar}).find(b => b.text === "NH")?.site, 2);
  assert.deepEqual(hydroxylSites(sugar), [1,4,6]);
  assert.throws(() => groups({sugar,openSites:[3]}), /No hydroxyl/);
});

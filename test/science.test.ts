import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {join} from "node:path";
import test from "node:test";
import {fileURLToPath} from "node:url";
import {scienceInventory, scienceReferences} from "../scripts/science-references.js";
import {assertFigureSchema, compileFigure, renderSVG, type FigureSpec} from "../src/index.js";
import {pedigreeLayout, type PedigreeMark} from "../src/biology/pedigree.js";
import {addMember, removeMember, removeVessel, scienceSheet} from "../src/science-edit.js";
import {chambers, dividerBounds, vesselPorts} from "../src/apparatus/vessel-geometry.js";
import {mergeChambers, splitChamber, withAxis, withShape} from "../src/apparatus/vessel-edit.js";
import type {VesselSystemMark} from "../src/apparatus/vessel-types.js";
import {orbitAngle, orbitLayout, orbitPoint} from "../src/earth/orbit-geometry.js";
import {appendBody, attachBody, removeOrbitPart} from "../src/earth/orbit-edit.js";
import type {OrbitSystemMark} from "../src/earth/orbit-types.js";

const root=fileURLToPath(new URL("../",import.meta.resolve("kice-figure/schema/figure-v1.schema.json")));
const fixtures=join(root,"examples","reference");
const doc=(mark:unknown)=>({figureVersion:1,marks:[mark]});
const close=(a:number,b:number)=>assert.ok(Math.abs(a-b)<1e-7,a+" ≠ "+b);

test("each covered science family has native JSON at the original dimensions and a regression floor",async()=>{
  const inventory=scienceInventory(root);
  assert.equal(new Set(inventory.map(r=>r.id)).size,inventory.length);
  assert.ok(inventory.length>=2467 && inventory.filter(r=>r.editable).length>=1515);
  const items=scienceReferences(root);
  const floors=JSON.parse(readFileSync(join(fixtures,"science-baselines.json"),"utf8"));
  assert.deepEqual(Object.keys(floors).sort(),items.map(r=>r.id).sort());
  for(const [type,count] of Object.entries({terrainProfile:7,seismicMap:4,seismicSection:2,isolineMap:9,sedimentSurface:4,sedimentBlock:7,strata:10,trajectory:40,numberLine:5,columnChart:12,inclineTrack:35,drawingGuide:4,windField:2,glassware:13,naturalSymbols:6,periodChart:5,particleScene:11,orbitalBoxes:1,pointCloud:2,setDiagram:2,radialDiagram:12,tetrahedralNet:12,latticeNetwork:5,crystalCell:21,cladogram:4,flowDiagram:86,sarcomere:1,intervalStrip:28,contourDrawing:4,chromosomeSet:45,nerveDiagram:14,pendulum:9,railCircuit:3,inductionLoop:24,signalPlot:108,fieldLines:7,pedigree:15,vesselSystem:121,orbitSystem:42,energyLevels:19,spectrum:3,molecule:30,electronShell:20,fieldDiagram:102,motionTrack:48,rayDiagram:24,opticalBench:22,fringePattern:8,wavefronts:14,oceanWave:5,statePath:14,table:2,apparatusScene:42,manometer:11}))
    assert.ok(items.filter(r=>r.type===type).length>=count,type);
  for(const {id,reference,type} of items) {
    const bytes=readFileSync(join(root,reference));
    const spec:FigureSpec=JSON.parse(readFileSync(join(fixtures,id+".figure.json"),"utf8"));
    const width=bytes.readUInt32BE(16),height=bytes.readUInt32BE(20);
    assert.deepEqual(spec.page,{width,height},id);
    assert.ok(floors[id]>0&&floors[id]<=1,id);
    assert.ok(spec.marks?.some(m=>m.type===type),id);
    const svg=await renderSVG(compileFigure(assertFigureSchema(spec)));
    assert.match(svg,new RegExp('viewBox="0 0 '+width+' '+height+'"'),id);
    assert.doesNotMatch(svg,/<image\b|data:image|data-gizmo|\b(?:NaN|Infinity)\b/,id);
  }
});

const tree:PedigreeMark={
  type:"pedigree",x:0,y:0,size:22,generations:[5,80],
  symbols:[{id:"f",title:"여자",shape:"circle",pattern:"grid"}],
  members:[{id:"a",symbol:"f",label:"1",x:0,generation:0},{id:"b",label:"?",x:100,generation:0},
    {id:"c",label:"3",symbol:"f",x:50,generation:1}],
  families:[{parents:["a","b"],children:["c"]}]
};
test("family edits retain identities, validate generations and avoid duplicate parents",()=>{
  const next=addMember(tree,1,0);
  assert.equal(tree.members.length,3);
  assert.equal(next.members.length,4);
  assert.deepEqual(pedigreeLayout(next)[0].xs,[50,94]);
  assert.deepEqual(removeMember(next,next.members[3].id),tree);
  assert.deepEqual(removeMember(tree,"a").families,[]);
  assert.throws(()=>pedigreeLayout({...tree,generations:[80,5]}),/generation/);
  assert.throws(()=>pedigreeLayout({...tree,families:[...tree.families,...tree.families]}),/couple/);
  assert.throws(()=>pedigreeLayout({...tree,families:[{parents:["a","c"],children:[]}]}),/couple/);
  assert.throws(()=>pedigreeLayout({...tree,families:[{parents:["a","b"],children:["a"]}]}),/child/);
  assert.throws(()=>pedigreeLayout({...tree,symbols:[]}),/symbol/);
});

test("the science data grid edits a range atomically, preserving hidden style and IDs",()=>{
  const sheet=scienceSheet(tree.members,["members"],[{key:"id",name:"ID",locked:true},{key:"label",name:"표기"},
    {key:"x",name:"X",numeric:true},{key:"symbol",name:"기호",optional:true}],members=>pedigreeLayout({...tree,members}));
  const cell={row:0,col:0};
  const edits=sheet.write(cell,[["a","㉠","25",""],["b","2","110","f"]]);
  assert.deepEqual(edits,[[["members"],[{id:"a",label:"㉠",x:25,generation:0},
    {id:"b",label:"2",x:110,generation:0,symbol:"f"},tree.members[2]]]]);
  assert.throws(()=>sheet.write(cell,[["new"]]),/A1/);
  assert.throws(()=>sheet.write(cell,[["a","A","17"],["b","B","?"]]),/C2/);
  assert.throws(()=>sheet.write(cell,[["a","A","17","bad"]]),/symbol/);
  assert.equal(tree.members[0].label,"1");
});

const system:VesselSystemMark={type:"vesselSystem",x:10,y:10,
  vessels:[
    {id:"A",shape:"box",x:0,y:0,width:80,height:160,open:"top",dividers:[{kind:"piston",at:.5,thickness:8,load:"weight"}],
      chambers:[{text:"vacuum"},{text:"A",fill:"#ccc"}]},
    {id:"B",shape:"round",x:180,y:40,width:80,chambers:[{text:"B"}]}
  ],
  links:[{kind:"valve",from:"A",to:"B",at:.75}],
  callouts:[{x:20,y:0,text:"판",targets:[{vessel:"A",divider:0}]}]
};
test("piston and valve positions follow resized walls, and invalid chamber topologies fail early",()=>{
  const [v]=system.vessels;
  assert.deepEqual(dividerBounds(v,0),{min:.025,max:.975});
  const [a,b]=chambers(v);
  assert.equal(a.height,80);
  assert.equal(b.y,80);
  const [port]=vesselPorts(system);
  assert.deepEqual(port.center,{x:155,y:80});
  assert.deepEqual(port.to,{x:180,y:80});
  const loop=vesselPorts({...system,links:[{from:"A",to:"A",kind:"bypass",gap:24}]})[0];
  assert.deepEqual(loop.center,{x:40,y:-24});
  assert.throws(()=>vesselPorts({...system,links:[{kind:"valve",from:"A",to:"A"}]}),/bypass/);
  assert.throws(()=>vesselPorts({...system,links:[{kind:"valve",from:"A",to:"?"}]}),/Unknown/);
  assert.throws(()=>chambers({...v,dividers:[]}),/chamber/);
  assert.throws(()=>chambers({...v,dividers:[{at:.01,thickness:6,kind:"wall"}]}),/overlap/);
  assert.throws(()=>chambers({...v,axis:"x"}),/axis/);
  assert.throws(()=>assertFigureSchema(doc({...system,vessels:[{...v,shape:"round"}]})));
});
test("splitting and merging remap callouts and keep text, including after vessel removal",()=>{
  const split=splitChamber(system,0,0,"surface");
  assert.equal(split.callouts![0].targets[0].divider,1);
  assert.equal(chambers(split.vessels[0]).length,3);
  split.vessels[0].chambers[0].text="B";
  const merged=mergeChambers(split,0,0);
  assert.equal(merged.callouts![0].targets[0].divider,0);
  assert.equal(merged.vessels[0].chambers[0].text,"B\nvacuum");
  const horizontal=withAxis(system.vessels[0],"x");
  assert.equal(horizontal.width,160);
  assert.equal(horizontal.dividers![0].load,undefined);
  assert.equal(horizontal.open,"left");
  assert.equal(chambers(horizontal)[0].width,80);
  assert.throws(()=>withShape(horizontal,"round"));
  const removed=removeVessel(merged,"A");
  assert.deepEqual(removed.links,[]);
  assert.deepEqual(removed.callouts,[]);
  assert.equal(removeVessel(removed,"B"),removed);
  assert.equal(system.vessels[0].chambers[0].text,"vacuum");
});

const orbit:OrbitSystemMark={
  type:"orbitSystem",x:11,y:20,
  orbits:[{id:"o",cx:0,cy:0,rx:50,ry:30,rotation:90},{id:"b",rx:40}],
  bodies:[{id:"A",at:{orbit:"o",angle:354}},{id:"B",at:{orbit:"o",angle:14}},{id:"S",at:{orbit:"o",angle:"focus-"}}],
  sectors:[{orbit:"o",origin:"S",from:"A",to:"B"}],
  guides:[{from:"A",to:"B",kind:"dimension",baseline:60}],
  angles:[{vertex:"S",from:"A",to:"B",radius:10,label:"auto"}]
};
test("drag projection is invertible on rotated ellipses, with the correct focus and wraparound",()=>{
  for(const rotation of [0,35,120,-51,260]) for(const a of [1,46,110,180,275,359.9]){
    const path={...orbit.orbits[0],rotation};
    close(orbitAngle(path,orbitPoint(path,a)),a);
    close(orbitAngle(path,orbitPoint(path,a,8),8),a);
  }
  const layout=orbitLayout(orbit);
  close(layout.positions[2].x,0);
  close(layout.positions[2].y,40);
  assert.equal(layout.sectors[0].sweep,20);
  assert.throws(()=>orbitLayout({...orbit,orbits:[orbit.orbits[1]]}),/orbit/);
  assert.throws(()=>orbitLayout({...orbit,sectors:[{orbit:"o",from:"S",to:"A"}]}),/boundary/);
});
test("orbit edits detach sector endpoints by angle and remove related guides as one edit",()=>{
  const detached=attachBody(orbit,"A");
  assert.deepEqual(orbitLayout(detached).positions[0],orbitLayout(orbit).positions[0]);
  assert.equal(detached.sectors![0].from,354);
  const next=appendBody(orbit,orbit.orbits[0]);
  assert.equal(next.bodies.length,4);
  assert.deepEqual(next.bodies[3].at,{orbit:"o",angle:184});
  const fewer=removeOrbitPart(orbit,"body:A");
  assert.deepEqual(fewer.guides,[]);
  assert.deepEqual(fewer.angles,[]);
  assert.deepEqual(fewer.sectors,[]);
  const noBodies=removeOrbitPart(orbit,"path:o");
  assert.deepEqual(noBodies.bodies,[]);
  assert.equal(removeOrbitPart(noBodies,"path:b"),noBodies);
  assert.equal(orbit.bodies.length,3);
});

test("science marks compile recursively and preserve authored names",async()=>{
  for (const mark of [tree,system,orbit]) {
    const spec=assertFigureSchema(doc({type:"group",marks:[{...mark,name:"science_object"}]}));
    const svg=await renderSVG(compileFigure(spec));
    assert.match(svg,/science_object/);
    assert.doesNotMatch(svg,/<image\b|\b(?:NaN|Infinity)\b/);
  }
});

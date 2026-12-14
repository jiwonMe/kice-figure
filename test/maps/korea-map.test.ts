import assert from "node:assert/strict";
import test from "node:test";
import {fileURLToPath} from "node:url";
import {join} from "node:path";
import {readFileSync} from "node:fs";
import {koreaLayout, koreaPaths, koreaRegions, regionMembers, allRegions} from "../../src/maps/korea-geography.js";
import {changeScope, changeLevel} from "../../src/maps/korea-edit.js";
import {koreaMap, type KoreaMapMark} from "../../src/maps/korea-map.js";
import {compileFigureInput} from "../../src/compile.js";
import type {TextSources} from "../../src/print/text-source.js";
import {socialInventory, socialReferences} from "../../scripts/social-references.js";
const m: KoreaMapMark = {
  type: "koreaMap",
  level: "city",
  x: 0,
  y: 0,
  width: 300,
  height: 290,
  provinces: ["30", "36", "43", "44"],
};
test("a city map partitions all 252 SGIS districts once, including split cities and metropolitan cities", () => {
  const all = allRegions("city").flatMap((r) => regionMembers("city", r.id));
  assert.equal(all.length, 252);
  assert.equal(new Set(all).size, 252);
  assert.equal(regionMembers("city", "43110").length, 4);
  assert.equal(regionMembers("city", "11").length, 25);
  const q = koreaLayout({...m, provinceLines: {}, outline: {mainland: true}});
  assert.match(q.division, /^M/);
  assert.match(q.outline, /^M/);
  assert.equal(q.paths.length, 28);
  assert.ok(q.paths.some((r) => r.name === "청주시" && r.id === "43110"));
  assert.ok(!q.paths.some((r) => r.name === "서울특별시"));
  assert.throws(() => koreaLayout({...m, province: "51"}));
  assert.throws(() => koreaLayout({...m, include: ["47940"]}));
});
test("map extent is invertible; ground scale bars and island frames follow the actual projection", () => {
  const q = koreaLayout(m);
  const v = koreaLayout({...m, view: {...q.view, km: q.view.km * 0.5, rotation: 16}});
  assert.ok(Math.abs(v.scale - 2 * q.scale) < 1e-7);
  const center = v.transform.invert([150, 145])!;
  assert.ok(Math.abs(center[0] - q.view.east) < 0.001);
  assert.ok(Math.abs(center[1] - q.view.north) < 0.001);
  const bar = koreaMap({...m, scaleBar: {x: 20, y: 254, km: 25}});
  const r = bar.marks!.at(-4) as any;
  assert.ok(r.encode.update.path.value.includes("H" + (20 + q.scale * 25)));
  const k = changeScope(m, ["27", "47"]);
  const moved: KoreaMapMark = {
    ...k,
    insets: [
      {area: "ulleung", x: 235, y: 2, width: 35, height: 35},
      {area: "dokdo", x: 250, y: 37, width: 20, height: 20},
    ],
    islandMinKm2: 30,
  };
  const island = koreaPaths(moved).find((r) => r.id === "47940")!;
  assert.ok(island.x > 235 && island.y < 37);
  assert.equal(island.d.split("M").length - 1, 5);
  assert.ok(koreaLayout(moved).scale > koreaLayout(k).scale);
  assert.equal(changeScope(moved, ["11"]).insets, undefined);
  assert.throws(() => koreaLayout({...m, insets: moved.insets}));
  assert.throws(() => koreaLayout({...moved, insets: Array(2).fill(moved.insets![0])}));
});
test("unit changes carry uniform shading but never spread a partial selection or invent aggregate observations", () => {
  const q = changeLevel(
    {
      ...m,
      regions: [
        {id: "43110", fill: "#aaa"},
        {id: "43130", label: "B"},
      ],
    },
    "district",
  );
  assert.equal(q.map.regions!.length, 5);
  assert.equal(q.conflicts.length, 0);
  assert.equal(q.map.regions!.find((r) => r.id === "43130")?.label, "B");
  const r = changeLevel({...q.map, regions: [{id: "43111", value: 8}]}, "city");
  assert.deepEqual(r.conflicts, ["43111"]);
  assert.equal(r.map.regions?.length, 0);
  assert.equal(koreaRegions(changeScope(m, ["44"])).length, 15);
  assert.equal(koreaRegions(changeScope(m, ["44"])).find((r) => r.id === "44130")?.name, "천안시");
});
test("all halo, foreground and multiline text runs edit one field per region", () => {
  const sources: TextSources = new Map();
  const doc = {
    figureVersion: 1,
    page: {width: 320, height: 320},
    marks: [{...m, regions: [{id: "43110", label: "가\n(3)", leader: true, dx: 40}]}],
  };
  const spec = compileFigureInput(doc, undefined, sources);
  assert.deepEqual(spec, compileFigureInput(doc));
  const linked = [...sources.values()].filter((p) => p.at(-1) === "label");
  assert.equal(linked.length, 4);
  for (const p of linked) assert.deepEqual(p, ["marks", 0, "regions", 0, "label"]);
});
test("social reference baselines track non-legacy figures without double-counting cross-listed sources", () => {
  const root = fileURLToPath(new URL("../", import.meta.resolve("kice-figure/schema/figure-v1.schema.json")));
  const rows = socialInventory(root);
  assert.equal(new Set(rows.map((r) => r.id)).size, 1288);
  assert.ok(rows.filter((r) => r.editable).length >= 592);
  assert.ok(rows.filter((r) => r.map && r.editable).length >= 213);
  const floors = JSON.parse(readFileSync(join(root, "examples/reference/social-baselines.json"), "utf8"));
  assert.deepEqual(
    Object.keys(floors).sort(),
    socialReferences(root)
      .map((r) => r.id)
      .sort(),
  );
});

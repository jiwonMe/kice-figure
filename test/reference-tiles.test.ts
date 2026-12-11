import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import test from "node:test";
import {changeset, parse, View, type SceneGroup, type SceneRect, type SceneText} from "vega";
import {compileFigureInput} from "../src/compile.js";
import {namedItems, sceneRoot} from "./scene.js";

type RegionPanel = SceneGroup & {datum: {region: string}};
type RankTile = SceneRect & {datum: {rank: "first" | "second" | "third" | "rest"}};

test("regional population tiles partition each resizing panel by the live population shares", async t => {
  const file = new URL("../examples/reference/2027-SEP-hangukji-Q07-F01.figure.json",
    import.meta.resolve("kice-figure/schema/figure-v1.schema.json"));
  const view = new View(parse(compileFigureInput(JSON.parse(await readFile(file, "utf8")))), {renderer: "none"});
  t.after(() => view.finalize());
  const close = (actual: number, expected: number) =>
    assert.ok(Math.abs(actual - expected) < 1e-7, `${actual} differs from ${expected}`);

  function checkPanels() {
    const panels = namedItems<RegionPanel>(sceneRoot(view).items[0], "panelsByRegion");
    const width: number = view.signal("panelWidth"), height: number = view.signal("panelHeight");
    const regions = view.data("regions");
    assert.equal(panels.length, regions.length);
    for (const panel of panels) {
      const row = regions.find(row => row.region === panel.datum.region);
      assert.ok(row);
      const tiles = namedItems<RankTile>(panel, "tiles");
      assert.equal(tiles.length, 4);
      for (const tile of tiles) {
        const rank = tile.datum.rank;
        const percent = rank === "rest" ? 100 - row.first - row.second - row.third : row[rank];
        close(tile.width * tile.height / (width * height) * 100, percent);
      }
      const byRank = Object.fromEntries(tiles.map(tile => [tile.datum.rank, tile]));
      const hatch = namedItems<SceneGroup>(panel, "thirdHatch")[0];
      assert.equal(hatch.items[0].items.length > 0, row.third > 0);
      close(byRank.first.x + byRank.first.width, byRank.rest.x);
      close(byRank.first.y + byRank.first.height, byRank.second.y);
      close(byRank.second.x + byRank.second.width, byRank.third.x);
      close(byRank.third.y, byRank.second.y);
      close(byRank.rest.x + byRank.rest.width, width);
      close(byRank.rest.height, height);
      const label = namedItems<SceneText>(panel, "firstPercentage")[0];
      close(label.x, byRank.first.x + byRank.first.width / 2 - 16.5);
      close(label.y, byRank.first.y + byRank.first.height / 2 + 19.8);
    }
  }
  await view.runAsync();
  checkPanels();
  await view.signal("panelWidth", 300).signal("panelHeight", 105).runAsync();
  checkPanels();
  await view.change("regions", changeset()
    .modify((row: {region: string}) => row.region === "(가)", "second", 12)
    .insert([{region: "(라)", first: 15, second: 10, third: 3}, {region: "(마)", first: 5, second: 3, third: 0}])).runAsync();
  checkPanels();
});

import test from "node:test";
import assert from "node:assert/strict";
import {spawnSync} from "node:child_process";
import {link, mkdir, readFile, readdir, rename, symlink, writeFile} from "node:fs/promises";
import {join} from "node:path";
import {PNG} from "pngjs";
import {connect, id, script, temporary} from "./client.mjs";

const tools = ["compile_figure", "create_figure", "edit_figure", "figure_schema", "get_element", "get_figure", "inspect_figure",
  "render_figure", "search_elements", "search_figures", "validate_figure"];
const blank = {figureVersion: 1, page: {width: 360, height: 220}, marks: []};
const list = async client => (await client.listTools()).tools.map(tool => tool.name).sort();

test("stdio starts without a workspace, exposes only read tools and renders offline", async () => {
  const {client, ok, json, invalid, close} = await connect();
  try {
    assert.deepEqual(await list(client), tools);
    const resource = (await client.listResources()).resources[0];
    assert.equal(resource.uri, "figure://studio/guide");
    assert.match((await client.readResource(resource)).contents[0].text, /--workspace/);
    const rows = await json("search_figures", {query: "27 수능 물리학Ⅰ 15번", limit: 4});
    assert.ok(rows.some(item => item.id === id));
    const {example, definitions} = await json("figure_schema");
    assert.ok(definitions.includes("columnChart"));
    assert.ok((await json("figure_schema", {definition: "columnChart"})).properties);
    await invalid("figure_schema", {definition: "__proto__"});
    await invalid("get_figure", {id: "toString"});
    await invalid("get_figure", {file: "unshared.figure.json"});
    await invalid("validate_figure", {figure: blank, id});
    await invalid("validate_figure", {figure: {figureVersion: 2}});
    await invalid("validate_figure", {figure: {...blank, marks: [{type: "unknown"}]}});
    await invalid("validate_figure", {figure: {...blank, data: [{name: "a", url: "file:///not-allowed.csv"}]}});
    await invalid("render_figure", {figure: {...blank, marks: [
      {type: "image", encode: {update: {url: {value: "https://example.invalid/remote.png"}}}},
    ]}});
    const figure = await json("get_figure", {id});
    assert.equal(figure.figureVersion, 1);
    assert.equal((await json("validate_figure", {figure: example})).valid, true);
    const [validation, spec, svg] = await Promise.all([
      json("validate_figure", {id}), json("compile_figure", {figure}), ok("render_figure", {id, format: "svg"}),
    ]);
    assert.deepEqual(validation, {valid: true, width: 396, height: 318});
    assert.equal(spec.width, 396);
    assert.match(spec.$schema, /vega\/v6\.json/);
    assert.match(svg.text, /<svg\b[^>]+width="396"/);
    assert.match(svg.text, /<path\b/);
    const image = await ok("render_figure", {figure});
    assert.equal(image.mimeType, "image/png");
    const png = PNG.sync.read(Buffer.from(image.data, "base64"));
    assert.equal(png.width, 396);
    assert.equal(png.height, 318);
    assert.ok(png.data.some(value => value < 32));
    await invalid("render_figure", {figure: {...blank, page: {width: 5000, height: 40}}});
    const math = await ok("render_figure", {id: "2023-JUN-math_common-Q04-F01", format: "svg"});
    assert.match(math.text, /<path\b/);
    for (const id of ["2024-CSAT-segyeji-Q20-F01", "2025-CSAT-segyeji-Q01-F02", "2027-JUN-chem1-Q01-F01"])
      assert.equal((await json("validate_figure", {id})).valid, true);
  } finally { await close(); }
});

test("sharing is opt-in, flat, bounded and never overwrites", async t => {
  const parent = await temporary(t);
  const dir = join(parent, "테스트 폴더");
  const params = {command: process.execPath, args: [script, "--workspace", dir]};
  const {client, json, invalid, close} = await connect(params);
  try {
    assert.deepEqual(await list(client), [...tools, "list_figures", "save_figure"].sort());
    assert.deepEqual(await json("list_figures"), {files: [], total: 0});
    const name = "회로 (A) 1";
    const {file} = await json("save_figure", {id, name});
    assert.equal(file, name + ".figure.json");
    const figure = await json("get_figure", {file});
    assert.deepEqual(figure, await json("get_figure", {id}));
    await invalid("save_figure", {name, figure: blank});
    assert.deepEqual(JSON.parse(await readFile(join(dir, file), "utf8")), figure);
    const svg = await json("save_figure", {file, name, format: "svg"});
    assert.match(await readFile(join(dir, svg.file), "utf8"), /<svg\b/);
    for (const stem of ["../escape", "CON", "aux.foo", "a:b", "nested/name", "C:\\bad", "a.", " x", ".hidden", "x".repeat(101)]) {
      await invalid("save_figure", {name: stem, figure: blank});
      await invalid("get_figure", {file: stem + ".figure.json"});
    }
    await invalid("save_figure", {name: "bad", figure: {figureVersion: 2}});
    await invalid("get_figure", {file, id});
    await invalid("get_figure", {file: svg.file});
    const privatePath = join(parent, "private.figure.json");
    await writeFile(privatePath, JSON.stringify(blank));
    await link(privatePath, join(dir, "hardlink.figure.json"));
    await invalid("get_figure", {file: "hardlink.figure.json"});
    if (process.platform !== "win32") {
      await symlink(privatePath, join(dir, "symlink.figure.json"));
      await invalid("get_figure", {file: "symlink.figure.json"});
      await invalid("save_figure", {name: "symlink", figure});
    }
    await writeFile(join(dir, "large.figure.json"), Buffer.alloc(8 * 1024 * 1024 + 1));
    await invalid("get_figure", {file: "large.figure.json"});
    assert.deepEqual((await json("list_figures")).files.map(item => item.name), [file]);
    assert.equal((await json("list_figures", {offset: 1})).files.length, 0);
    await rename(dir, dir + "-old");
    await mkdir(dir);
    await invalid("save_figure", {name: "new", figure: blank});
    await invalid("list_figures");
    assert.deepEqual(await readdir(dir), []);
  } finally { await close(); }
});

test("inspect and edit nested layers atomically without changing sources", async t => {
  const folder = await temporary(t);
  const {json, call, invalid, close} = await connect({command: process.execPath, args: [script, "--workspace", folder]});
  try {
    const {file} = await json("create_figure", {elements: [{type: "text", x: 32, y: 30, text: "A"}]});
    const {figure} = await json("edit_figure", {file, change: {command: "duplicate", layers: ["0"], offset: {x: 20, y: 0}}});
    const group = await json("edit_figure", {figure, change: {command: "group", layers: ["0", "1"]}});
    const tree = await json("inspect_figure", {figure: group.figure, limit: 2});
    assert.equal(tree.nextOffset, 2);
    const item = (await json("inspect_figure", {figure: group.figure, offset: 2})).layers[0];
    assert.equal(item.x, 52);
    assert.equal(item.path, "/marks/0/marks/1");
    const change = {patch: [{op: "replace", path: item.path + "/text", value: "B"},
      {op: "add", path: "/marks/-", value: {preset: "table"}}]};
    const result = await call("edit_figure", {figure: group.figure, change, name: "수정"});
    assert.equal(result.content[1]?.mimeType, "image/png", result.content[0].text);
    const edited = JSON.parse(result.content[0].text).file;
    const detail = await json("inspect_figure", {file: edited, layer: item.id});
    assert.equal(detail.mark.encode.update.text.value, "B");
    assert.equal((await json("inspect_figure", {file})).layers[0].text, "A");
    for (const path of ["/marks/0/__proto__/x", "/marks/0/locked", "/marks/3", "/signals", "/page/width"]) {
      await invalid("edit_figure", {file, name: "거절", change: {patch: [{op: "replace", path: "/marks/0/text", value: "C"},
        {op: "add", path, value: -1}]}});
    }
    figure.marks[0].locked = true;
    await invalid("edit_figure", {figure, change: {command: "delete", layers: ["0"]}});
    await invalid("edit_figure", {figure, change: {patch: [{op: "replace", path: "/marks/0/text", value: "C"}]}});
    assert.equal((await readdir(folder)).length, 2);
  } finally { await close(); }
});

test("a relative workspace is refused and stdout contains only protocol messages", () => {
  const run = (...args) => spawnSync(process.execPath, [script, ...args], {input: "", encoding: "utf8", timeout: 10000});
  const help = run("--help");
  assert.equal(help.status, 0);
  assert.equal(help.stdout, "");
  assert.match(help.stderr, /--workspace/);
  const bad = run("--workspace", "relative");
  assert.notEqual(bad.status, 0);
  assert.equal(bad.stdout, "");
  assert.match(bad.stderr, /절대 경로/);
  assert.equal(run().status, 0);
});

test("native composition uses editor elements, previews enclosed labels and flags traced substitutes", async t => {
  const folder = await temporary(t);
  const {json, call, invalid, close} = await connect({command: process.execPath, args: [script, "--workspace", folder]});
  try {
    const matches = await json("search_elements", {query: "순환 화살표와 표"});
    for (const key of ["flowDiagram", "flowCycle", "table"]) assert(matches.results.some(r => r.preset === key));
    const first = await json("search_elements", {limit: 4});
    const second = await json("search_elements", {offset: first.nextOffset, limit: 4});
    assert.equal(new Set([...first.results, ...second.results].map(r => r.preset)).size, 8);
    await invalid("get_element", {preset: "__proto__"});
    const cycle = await json("get_element", {preset: "flowCycle", at: {x: 150, y: 170}});
    assert.equal(cycle.type, "flowDiagram");
    assert.equal(cycle.x, 150);
    assert.equal(cycle.links.length, 3);
    assert(cycle.links.every(e => cycle.nodes.some(n => n.id === e.to) && cycle.nodes.some(n => n.id === e.from)));
    cycle.nodes[0].label.text = "물";
    const args = {name: "순환도", elements: [cycle, {preset: "table", at: {x: 480, y: 175},
      set: {rows: [{cells: ["항목", "내용"]}, {cells: ["㉠", "ⓐ"]}]}}]};
    const draft = await json("create_figure", {...args, previewOnly: true});
    assert.deepEqual(draft.figure.marks.map(m => m.type), ["flowDiagram", "table"]);
    assert.deepEqual(await readdir(folder), []);
    const result = await call("create_figure", args);
    assert.equal(result.content[1].mimeType, "image/png");
    const {file} = JSON.parse(result.content[0].text);
    const written = await json("get_figure", {file});
    assert.deepEqual(written, draft.figure);
    assert.equal(written.marks[0].nodes[0].label.text, "물");
    assert.deepEqual(written.marks[1].rows[1].cells, ["㉠", "ⓐ"]);
    await invalid("create_figure", args);
    await invalid("create_figure", {name: "불명", elements: [{preset: "missing"}]});
    await invalid("create_figure", {name: "과대", page: {width: 4096, height: 4096}, elements: [cycle]});
    const path = {type: "path", encode: {update: {path: {value: "M2,1L5,4"}, stroke: {value: "black"}}}};
    const figure = {...blank, marks: [{type: "group", marks: [path, path, path]}]};
    const report = await json("validate_figure", {figure});
    assert.equal(report.valid, true);
    assert.match(report.guidance, /flowDiagram.*table/);
    const rejected = await call("save_figure", {figure, name: "추적"});
    assert.equal(rejected.isError, true);
    assert.match(rejected.content[0].text, /search_elements/);
    await invalid("create_figure", {elements: [path]});
    await json("create_figure", {elements: [path], allowPrimitives: true, previewOnly: true});
    await invalid("create_figure", {elements: figure.marks});
    assert.deepEqual(await readdir(folder), [file]);
    await json("save_figure", {figure, name: "자유곡선", allowPrimitives: true});
    // The regular UI font alone lacks these codepoints. Detect empty or
    // repeated missing-glyph boxes in the self-contained headless renderer.
    const glyphs = new Set();
    for (const glyph of ["㉠", "㉡", "㉢", "ⓐ"]) {
      const art = await call("create_figure", {previewOnly: true, page: {width: 64, height: 64},
        elements: [{type: "text", x: 32, y: 32, fontSize: 32, text: glyph}]});
      const image = art.content[1].data;
      assert(PNG.sync.read(Buffer.from(image, "base64")).data.some(value => value < 100));
      glyphs.add(image);
    }
    assert.equal(glyphs.size, 4);
  } finally { await close(); }
});

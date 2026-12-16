import test from "node:test";
import assert from "node:assert/strict";
import {spawnSync} from "node:child_process";
import {link, mkdir, readFile, readdir, rename, symlink, writeFile} from "node:fs/promises";
import {join} from "node:path";
import {PNG} from "pngjs";
import {connect, id, script, temporary} from "./client.mjs";

const tools = ["compile_figure", "figure_schema", "get_figure", "render_figure", "search_figures", "validate_figure"];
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

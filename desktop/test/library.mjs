import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {join} from "node:path";
import test from "node:test";
import {gunzipSync} from "node:zlib";
import {connect, root} from "./client.mjs";

test("every searchable native preset creates an editable mark", async t => {
  const {json, close} = await connect();
  const ids = new Set();
  try {
    let offset = 0;
    do {
      const page = await json("search_elements", {offset, limit: 50});
      for (const {preset} of page.results) {
        assert(!ids.has(preset), preset);
        ids.add(preset);
        const mark = await json("get_element", {preset});
        const figure = {figureVersion: 1, page: {width: 660, height: 353}, marks: [mark]};
        const report = await json("validate_figure", {figure});
        assert.equal(report.valid, true, preset);
        assert.equal(report.warnings, undefined, preset);
      }
      offset = page.nextOffset;
      if (offset === undefined) assert.equal(ids.size, page.total);
    } while (offset !== undefined);
    assert(ids.has("flowCycle") && ids.has("table"));
    t.diagnostic(ids.size + " editable presets");
  } finally { await close(); }
});

// Use one long-lived protocol session to exercise cache growth, worker
// recycling and the data files actually shipped with the server.
test("validate every editable reference over a single MCP connection", async t => {
  const compiled = await readFile(join(root, "dist/mcp/library.json.gz"));
  const {rows, documents} = JSON.parse(gunzipSync(compiled).toString("utf8"));
  const ids = Object.keys(documents);
  assert.ok(ids.length > 0);
  assert.deepEqual(new Set(ids), new Set(rows.map(r => r.id)));
  const {call, close} = await connect();
  const errors = [];
  try {
    for (const id of ids) {
      const result = await call("validate_figure", {id});
      const {text} = result.content[0];
      if (result.isError || JSON.parse(text).valid !== true) errors.push({id, text});
    }
  } finally { await close(); }
  t.diagnostic(ids.length + " editable figures, " + errors.length + " failed");
  assert.deepEqual(errors, []);
});

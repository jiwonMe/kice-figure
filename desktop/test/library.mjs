import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {join} from "node:path";
import test from "node:test";
import {gunzipSync} from "node:zlib";
import {connect, root} from "./client.mjs";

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

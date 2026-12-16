import assert from "node:assert/strict";
import {mkdtemp, rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join, resolve} from "node:path";
import {Client} from "@modelcontextprotocol/sdk/client/index.js";
import {StdioClientTransport} from "@modelcontextprotocol/sdk/client/stdio.js";

export const root = resolve(import.meta.dirname, "../..");
export const script = join(root, "dist/mcp/server.mjs");
export const id = "2027-CSAT-physics1-Q15-F01";

export async function temporary(t) {
  const dir = await mkdtemp(join(tmpdir(), "figure studio-"));
  t.after(() => rm(dir, {recursive: true, force: true, maxRetries: 5}));
  return dir;
}

export async function connect(params = {command: process.execPath, args: [script]}) {
  const transport = new StdioClientTransport({...params, stderr: "pipe"});
  const client = new Client({name: "studio-integration", version: "1.0.0"});
  const errors = [];
  client.onerror = error => errors.push(error.message);
  transport.stderr?.on("data", data => errors.push(data.toString().slice(-500)));
  try {
    await client.connect(transport, {timeout: 15000});
  } catch (error) {
    await client.close();
    throw Error(errors.join("\n") || error.message);
  }
  const call = (name, args = {}) => client.callTool({name, arguments: args});
  const ok = async (...args) => {
    const result = await call(...args);
    assert.ok(!result.isError, result.content[0].text?.slice(0, 500));
    return result.content[0];
  };
  const json = async (...args) => JSON.parse((await ok(...args)).text);
  const invalid = async (...args) => assert.equal((await call(...args)).isError, true, args[0]);
  const close = async () => {
    await client.close();
    assert.deepEqual(errors, []);
  };
  return {client, call, ok, json, invalid, close};
}

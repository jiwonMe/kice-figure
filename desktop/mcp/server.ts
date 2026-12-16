import {readFileSync} from "node:fs";
import {parseArgs} from "node:util";
import {gunzipSync} from "node:zlib";
import {McpServer} from "@modelcontextprotocol/sdk/server/mcp.js";
import {StdioServerTransport} from "@modelcontextprotocol/sdk/server/stdio.js";
import {z} from "zod";
import {referenceIndex, type ReferenceRecord} from "../../src/assistant/references.js";
import {libraryIndex, type LibraryRecord} from "../../src/workspace/figure-search.js";
import {fileStem, limit, sharedFolder} from "../shared.js";
import {run, stop} from "./engine.js";
import {version} from "../package.json" with {type: "json"};

const {values} = parseArgs({options: {workspace: {type: "string"}, help: {type: "boolean"}, version: {type: "boolean"}}});
if (values.version) {
  console.error("Figure Studio MCP " + version);
  process.exit(0);
}
if (values.help) {
  console.error("Figure Studio MCP · node server.mjs [--workspace <absolute folder>]\n" +
    "Standard input/output only. Without --workspace, no user files are exposed.");
  process.exit(0);
}
const shared = values.workspace !== undefined ? await sharedFolder(values.workspace) : undefined;
const source = {
  id: z.string().max(128).optional().describe("Exact editable reference ID returned by search_figures."),
  figure: z.record(z.string(), z.unknown()).optional().describe("Inline Figure v1 JSON object."),
  ...(shared && {file: z.string().max(130).optional().describe("Shared .figure.json name returned by list_figures.")}),
};
const text = (value: string) => ({content: [{type: "text" as const, text: value}]});
const json = (value: unknown) => text(JSON.stringify(value));
const read = {readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false};
const hint = " Provide exactly one of " + Object.keys(source).join(", ") + ".";
const guide = "Use search_figures to find editable Korean exam figures, then get_figure for the editable JSON. " +
  "Use figure_schema for supported fields. Use inline data.values, never external data URLs. " +
  "Validate changes with validate_figure and preview them with render_figure. " +
  (shared ? "save_figure creates a new file in the shared folder. It cannot change open tabs or overwrite files."
    : "This session cannot access user files. Start it with --workspace and an absolute folder to exchange files.");
const server = new McpServer({name: "kice-figure", title: "Figure Studio", version},
  {instructions: guide, maxToolInputElements: 250_000});

type Row = ReferenceRecord & LibraryRecord;
function loadLibrary() {
  const {rows, documents}: {rows: Row[]; documents: Record<string, unknown>} =
    JSON.parse(gunzipSync(readFileSync(new URL("library.json.gz", import.meta.url))).toString("utf8"));
  const find = libraryIndex(rows, row => row.formats ?? []);
  const similar = referenceIndex(rows.filter(row => row.placement === "대표"));
  return {
    documents: new Map(Object.entries(documents)),
    search(query: string, count: number) {
      const matches = find({query});
      return matches.length ? matches.slice(0, count).map(item => ({item, reason: "검색어 일치"})) : similar(query, count);
    },
  };
}
let catalog: ReturnType<typeof loadLibrary> | undefined;
function library() {
  return catalog ??= loadLibrary();
}
async function get(input: {figure?: unknown; id?: string; file?: unknown}) {
  const {id, figure, file} = input;
  if ([id, figure, file].filter(v => v !== undefined).length !== 1) throw Error(hint.trim());
  if (id !== undefined) {
    const doc = library().documents.get(id);
    if (!doc) throw Error("기출 ID를 찾지 못했습니다. search_figures에 나온 ID를 사용하세요.");
    return doc;
  }
  if (typeof file === "string" && shared) {
    try {
      const doc = JSON.parse(await shared.read(file));
      if (doc?.figureVersion !== 1) throw Error();
      return doc;
    }
    catch { throw Error("공유 파일을 열 수 없습니다. list_figures에서 이름을 확인하세요."); }
  }
  if (Buffer.byteLength(JSON.stringify(figure)) > limit) throw Error("도판이 8 MiB를 넘습니다.");
  return figure;
}

server.registerTool("search_figures", {
  description: "Search editable Korean exam references by subject, year, question (e.g. 27 수능 물1 15번), mark type or Korean keywords. Returns IDs. Falls back to similar results.",
  inputSchema: z.strictObject({query: z.string().trim().min(1).max(500), limit: z.number().int().min(1).max(25).default(6)}),
  annotations: read,
}, ({query, limit}) => json(library().search(query, limit).map(({item, reason}) => {
  const {id, year, exam, subject, number, sub, evidence, formats} = item;
  return {id, year, exam, subject, number, sub, evidence, formats, reason};
})));

server.registerTool("figure_schema", {
  description: "List Figure v1 fields and available JSON Schema definitions, or get one exact definition such as columnChart.",
  inputSchema: z.strictObject({definition: z.string().min(1).max(90).optional()}), annotations: read,
}, ({definition}) => {
  const schema = JSON.parse(readFileSync(new URL("figure-v1.schema.json", import.meta.url), "utf8"));
  if (!definition) return json({
    required: schema.required, fields: Object.keys(schema.properties), definitions: Object.keys(schema.definitions),
    example: {figureVersion: 1, page: {width: 360, height: 220}, marks: []},
  });
  if (!Object.hasOwn(schema.definitions, definition)) throw Error("정의 이름을 확인하세요.");
  return json(schema.definitions[definition]);
});

server.registerTool("get_figure", {
  description: "Read the editable Figure JSON of a reference" + (shared ? " or a shared file (id or file)." : " (id)."),
  inputSchema: z.strictObject({id: source.id, ...(source.file && {file: source.file})}), annotations: read,
}, async input => json(await get(input)));

for (const [name, operation, description] of [
  ["validate_figure", "validate", "Check Figure v1 schema, marks, Vega compilation and layout offline."],
  ["compile_figure", "compile", "Return the compiled Vega 6 specification as JSON."],
] as const) {
  server.registerTool(name, {description: description + hint, inputSchema: z.strictObject(source), annotations: read},
    async (input, {signal}) => text(await run({operation, figure: await get(input)}, signal)));
}

server.registerTool("render_figure", {
  description: "Render a PNG preview (default) or printable SVG text offline." + hint,
  inputSchema: z.strictObject({...source, format: z.enum(["png", "svg"]).default("png")}), annotations: read,
}, async (input, {signal}) => {
  const value = await run({operation: input.format, figure: await get(input)}, signal);
  return input.format === "png" ? {content: [{type: "image", mimeType: "image/png", data: value}]} : text(value);
});

if (shared) {
  server.registerTool("list_figures", {
    description: "List .figure.json files explicitly shared with this server, newest first. Private drafts are excluded.",
    inputSchema: z.strictObject({offset: z.number().int().nonnegative().default(0)}), annotations: read,
  }, async ({offset}) => {
    const files = await shared.list();
    return json({total: files.length, files: files.slice(offset, offset + 100)});
  });
  server.registerTool("save_figure", {
    description: "Validate and create a new editable .figure.json or printable .svg in the shared folder. Never overwrites." + hint,
    inputSchema: z.strictObject({...source, name: z.string().describe("Filename stem without extension or path."),
      format: z.enum(["json", "svg"]).default("json")}),
    annotations: {readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false},
  }, async (input, {signal}) => {
    fileStem(input.name);
    const figure = await get(input);
    const value = await run({operation: input.format === "svg" ? "svg" : "validate", figure}, signal);
    signal.throwIfAborted();
    const content = (input.format === "json" ? JSON.stringify(figure) : value) + "\n";
    return json({file: await shared.create(input.name, content, input.format)});
  });
}

server.registerResource("guide", "figure://studio/guide", {mimeType: "text/plain"},
  uri => ({contents: [{uri: uri.href, mimeType: "text/plain", text: guide}]}));
const transport = new StdioServerTransport();
server.server.onclose = stop;
await server.connect(transport);
process.stdin.once("end", () => void server.close());

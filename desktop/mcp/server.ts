import { t } from "../../src/i18n/index";
import {dirname} from "node:path";
import {canvasRequest} from "../canvas.js";
import {canvasEdit, change, layer} from "./change.js";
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
import {desktopDisplay} from "./display.js";
import {drawingIssues, elements, findElements, traceHelp} from "./elements.js";
import {nativePreference} from "../../src/assistant/native.js";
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
const display = desktopDisplay(shared?.folder);
const source = {
  id: z.string().max(128).optional().describe("Exact editable reference ID returned by search_figures."),
  figure: z.record(z.string(), z.unknown()).optional().describe("Inline Figure v1 JSON object."),
  ...(shared && {file: z.string().max(130).optional().describe("Shared .figure.json name returned by list_figures.")}),
};
const text = (value: string) => ({content: [{type: "text" as const, text: value}]});
const json = (value: unknown) => text(JSON.stringify(value));
const read = {readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false};
const write = {...read, readOnlyHint: false, idempotentHint: false};
const hint = " Provide exactly one of " + Object.keys(source).join(", ") + ".";
const guide = [
  "For drawing or reproducing an image, deliver an editable Figure Studio document. " + nativePreference,
  "Start with search_elements using the objects you see. Inspect get_element and figure_schema, then create_figure.",
  "Use flowDiagram nodes/links for connected arrows and labels, table cells for tables, circuit for circuits and mathDiagram for constructions. " +
    "Keep symbols like ㉠ and ⓐ as text. Never trace the screenshot or text outlines, embed a flattened image or use SVG as the editable source.",
  "If an exam is identified, search_figures then get_figure to reuse its structure. When no match exists use native elements.",
  "Use inspect_figure to find layer IDs and JSON paths, then edit_figure for incremental changes, including text, styles, data, duplication and grouping. Use allowPrimitives for intentional freeform artwork.",
  ...(display ? ["For live work use get_canvas after the user shares a tab, then edit_canvas with its revision. Refresh on conflict. Never silently switch targets."] : []),
  "Use inline data.values, never external data URLs. Compare the PNG preview with the input. Export SVG only on explicit request.",
  shared ? "create_figure and save_figure write a new file without overwriting. " +
    (display ? "By default JSON opens in a new app tab. Check opened. Use show_figure for an existing file or to retry."
      : "Standalone server: return the file and preview. The desktop bundle also opens a tab.")
    : "Read-only session. create_figure returns editable JSON and a preview. Start with --workspace and an absolute folder to save files.",
].join("\n");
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
      return matches.length ? matches.slice(0, count).map(item => ({item, reason: t('검색어 일치')})) : similar(query, count);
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
    if (!doc) throw Error(t('기출 ID를 찾지 못했습니다. search_figures에 나온 ID를 사용하세요.'));
    return doc;
  }
  if (typeof file === "string" && shared) {
    try {
      const doc = JSON.parse(await shared.read(file));
      if (doc?.figureVersion !== 1) throw Error();
      return doc;
    }
    catch { throw Error(t('공유 파일을 열 수 없습니다. list_figures에서 이름을 확인하세요.')); }
  }
  if (Buffer.byteLength(JSON.stringify(figure)) > limit) throw Error(t('도판이 8 MiB를 넘습니다.'));
  return figure;
}

server.registerTool("search_figures", {
  description: t('Search editable Korean exam references by subject, year, question (e.g. 27 수능 물1 15번) or keywords. Returns IDs or similar results. For image reproduction use search_elements and create_figure.'),
  inputSchema: z.strictObject({query: z.string().trim().min(1).max(500), limit: z.number().int().min(1).max(25).default(6)}),
  annotations: read,
}, ({query, limit}) => json(library().search(query, limit).map(({item, reason}) => {
  const {id, year, exam, subject, number, sub, evidence, formats} = item;
  return {id, year, exam, subject, number, sub, evidence, formats, reason};
})));

const page = z.strictObject({width: z.number().positive().max(4096), height: z.number().positive().max(4096)})
  .refine(p => p.width * p.height <= 8_000_000, t('도판을 800만 화소 이내로 지정하세요.'))
  .default({width: 660, height: 353});
const point = z.strictObject({x: z.number(), y: z.number()});
const openOption = z.boolean().default(true).describe("Open a new editable tab in the bundled app. Set false for a background save.");
const filename = z.string().min(1).max(100).describe("New filename stem without extension or path. Never overwrites.");
const allowPrimitives = z.boolean().default(false).describe("Allow intentional paths, primitives and embedded bitmap artwork instead of enforcing native-only composition.");
const image = (data: string) => ({type: "image" as const, mimeType: "image/png" as const, data});

server.registerTool("search_elements", {
  description: t('First step for recreating an image. Find native editable editor presets by object, e.g. 순환 화살표와 표, flowDiagram, table, circuit, graph. Omit query to browse.'),
  inputSchema: z.strictObject({query: z.string().max(400).default(""), offset: z.number().int().nonnegative().default(0),
    limit: z.number().int().min(1).max(50).default(12)}), annotations: read,
}, ({query, offset, limit}) => json(findElements(query, offset, limit)));

server.registerTool("get_element", {
  description: "Get a concrete editable mark from the same preset factory as the app. Inspect its fields and use it directly or override them with set in create_figure. at is the desired center.",
  inputSchema: z.strictObject({preset: z.string().min(1).max(100), page, at: point.optional()}), annotations: read,
}, async ({preset, page, at}, {signal}) => {
  if (!elements.has(preset)) throw Error(t('search_elements에서 전용 요소 이름을 확인하세요.'));
  const value = await run({operation: "compose", figure: {page, elements: [{preset, ...(at && {at})}]}}, signal);
  return json(JSON.parse(value).marks[0]);
});

async function present(name: string, content: string, signal: AbortSignal) {
  if (!display) return {opened: false, message: t('독립 서버로 저장했습니다. 앱에서 공유 파일을 열 수 있습니다.')};
  return await display(name, content, signal) ? {opened: true} :
    {opened: false, message: t('파일은 저장됐지만 앱에서 열기를 확인하지 못했습니다. show_figure로 다시 여세요.')};
}

server.registerTool("create_figure", {
  description: t('Create or reproduce a drawing with editable native elements. Returns a PNG for comparison.{0}{1} Supply [{preset:\'flowCycle\',at:{x:160,y:160},set:{...}}, {type:\'table\',x:340,y:65,width:280,rows:[{cells:[\'항목\',\'값\']}]}]. Use get_element first. Put labels on nodes and links. No tracing, bitmap copies or detached arrowheads.', (shared ? " Saves a new .figure.json by default." : " Returns Figure v1 JSON."), (display ? " Opens it in Figure Studio by default." : "")),
  inputSchema: z.strictObject({
    page, allowPrimitives, elements: z.array(z.record(z.string(), z.unknown())).min(1).max(256),
    description: z.string().max(1024).optional(),
    ...(shared && {name: filename.optional(), previewOnly: z.boolean().default(false).describe("Review JSON and PNG without saving or opening.")}),
    ...(display && {open: openOption}),
  }),
  annotations: shared ? write : read,
}, async ({page, elements, description, name, previewOnly, open, allowPrimitives}, {signal}) => {
  const input = {page, elements, description, allowPrimitives};
  if (Buffer.byteLength(JSON.stringify(input)) > limit) throw Error(t('도판이 8 MiB를 넘습니다.'));
  const encoded = await run({operation: "compose", figure: input}, signal);
  const figure = JSON.parse(encoded);
  const png = await run({operation: "png", figure}, signal);
  const warnings = drawingIssues(figure);
  if (warnings.length && !allowPrimitives) throw Error(warnings.join(", ") + ". " + traceHelp);
  const preview = image(png);
  if (!shared || previewOnly) return {content: [...json({figure}).content, preview]};
  const content = encoded + "\n";
  signal.throwIfAborted();
  const file = await shared.create(typeof name === "string" ? name : t('도판-{0}', Date.now()), content);
  const status = open === false ? {opened: false} : await present(file, content, signal);
  const types = figure.marks.map((m: {type: string}) => m.type);
  return {content: [...json({file, ...status, elements: types}).content, preview]};
});

server.registerTool("figure_schema", {
  description: "List Figure v1 fields and available JSON Schema definitions, or get one exact definition such as columnChart.",
  inputSchema: z.strictObject({definition: z.string().min(1).max(90).optional()}), annotations: read,
}, ({definition}) => {
  const schema = JSON.parse(readFileSync(new URL("figure-v1.schema.json", import.meta.url), "utf8"));
  if (!definition) return json({
    required: schema.required, fields: Object.keys(schema.properties), definitions: Object.keys(schema.definitions),
    example: {figureVersion: 1, page: {width: 360, height: 220}, marks: []},
  });
  if (!Object.hasOwn(schema.definitions, definition)) throw Error(t('정의 이름을 확인하세요.'));
  return json(schema.definitions[definition]);
});

server.registerTool("get_figure", {
  description: "Read the editable Figure JSON of a reference" + (shared ? " or a shared file (id or file)." : " (id)."),
  inputSchema: z.strictObject({id: source.id, ...(source.file && {file: source.file})}), annotations: read,
}, async input => json(await get(input)));

for (const [name, operation, description] of [
  ["validate_figure", "validate", "Check schema, compilation and layout. Reports editability warnings for flattened artwork."],
  ["compile_figure", "compile", "Return the compiled Vega 6 specification as JSON."],
] as const) {
  server.registerTool(name, {description: description + hint, inputSchema: z.strictObject(source), annotations: read},
    async (input, {signal}) => {
      const figure = await get(input);
      const result = await run({operation, figure}, signal);
      if (operation === "validate") {
        const warnings = drawingIssues(figure);
        if (warnings.length) return json({...JSON.parse(result), warnings, guidance: traceHelp});
      }
      return text(result);
    });
}

server.registerTool("render_figure", {
  description: "Preview as PNG without saving or opening. SVG is an export only. Finish drawings with create_figure or save_figure." + hint,
  inputSchema: z.strictObject({...source, format: z.enum(["png", "svg"]).default("png")}), annotations: read,
}, async (input, {signal}) => {
  const value = await run({operation: input.format, figure: await get(input)}, signal);
  return input.format === "png" ? {content: [image(value)]} : text(value);
});

const inspection = {layer: layer.optional().describe("Dotted ID, e.g. 0.1. Omit for a paginated layer tree."),
  offset: z.int().nonnegative().default(0), limit: z.int().min(1).max(100).default(50)};
server.registerTool("inspect_figure", {
  description: "List layers with IDs, paths, text, position, style and locks. Pass layer for its exact JSON." + hint,
  inputSchema: z.strictObject({...source, ...inspection}), annotations: read,
}, async (input, {signal}) => text(await run({operation: "inspect", figure: await get(input), layer: input.layer,
  offset: input.offset, count: input.limit}, signal)));

async function edited(figure: unknown, input: z.infer<typeof change>, signal: AbortSignal, hidden?: string[]) {
  if (Buffer.byteLength(JSON.stringify(input)) > limit) throw Error(t('수정 명령이 8 MiB를 넘습니다.'));
  const encoded = await run({operation: "edit", figure, change: input, hidden}, signal);
  const next = JSON.parse(encoded);
  const preview = image(await run({operation: "png", figure: next}, signal));
  return {encoded, next, preview, warnings: drawingIssues(next)};
}
server.registerTool("edit_figure", {
  description: "Apply a batch of JSON Pointer edits or a layer command. Returns editable JSON and PNG." +
    (shared ? " Supply name to save a new copy instead of returning JSON. Never overwrites." : "") + hint,
  inputSchema: z.strictObject({...source, change, ...(shared && {name: filename.optional()}), ...(display && {open: openOption})}),
  annotations: shared ? write : read,
}, async (input, {signal}) => {
  const {encoded, next, preview, warnings} = await edited(await get(input), input.change, signal);
  if (!shared || typeof input.name !== "string") return {content: [...json({figure: next, warnings}).content, preview]};
  signal.throwIfAborted();
  const file = await shared.create(input.name, encoded + "\n");
  const status = input.open === false ? {opened: false} : await present(file, encoded + "\n", signal);
  return {content: [...json({file, ...status, warnings}).content, preview]};
});

if (shared && display) {
  const profile = dirname(shared.folder);
  server.registerTool("get_canvas", {
    description: "Inspect the explicitly shared active tab. Returns revision, selected and hidden IDs, layers and optional PNG (including hidden layers). Pass layer for exact JSON.",
    inputSchema: z.strictObject({...inspection, preview: z.boolean().default(false)}), annotations: read,
  }, async (input, {signal}) => {
    const {figure, ...state} = await canvasRequest(profile, signal);
    const info = await run({operation: "inspect", figure, layer: input.layer, offset: input.offset, count: input.limit}, signal);
    const content = json({...state, ...JSON.parse(info)}).content;
    return {content: input.preview ? [...content, image(await run({operation: "png", figure}, signal))] : content};
  });
  server.registerTool("edit_canvas", {
    description: "Edit the shared active tab as one undoable action using the latest get_canvas revision. Returns new revision and PNG. Does not save to disk.",
    inputSchema: canvasEdit, annotations: {...write, destructiveHint: true},
  }, async (input, {signal}) => {
    const current = await canvasRequest(profile, signal);
    if (current.revision !== input.revision) throw Error(t('도판이 변경되었습니다. get_canvas로 다시 확인하세요.'));
    const {preview, warnings, encoded} = await edited(current.figure, input.change, signal, current.hidden);
    const {figure, ...state} = await canvasRequest(profile, signal, input);
    const actual = JSON.stringify(figure) === encoded ? preview : image(await run({operation: "png", figure}, signal));
    return {content: [...json({...state, warnings}).content, actual]};
  });
}

if (shared) {
  if (display) server.registerTool("show_figure", {
    description: "Open an existing shared .figure.json as a new editable tab in Figure Studio, launching the app if necessary. Leaves the original unchanged.",
    inputSchema: z.strictObject({file: z.string().min(1).max(130)}), annotations: write,
  }, async ({file}, {signal}) => {
    const content = await shared.read(file);
    await run({operation: "validate", figure: JSON.parse(content)}, signal);
    return json({file, ...await present(file, content, signal)});
  });
  server.registerTool("list_figures", {
    description: "List .figure.json files explicitly shared with this server, newest first. Private drafts are excluded.",
    inputSchema: z.strictObject({offset: z.number().int().nonnegative().default(0)}), annotations: read,
  }, async ({offset}) => {
    const files = await shared.list();
    return json({total: files.length, files: files.slice(offset, offset + 100)});
  });
  server.registerTool("save_figure", {
    description: "Save editable Figure JSON as a new file." + (display ? " Opens it in the app by default." : "") +
      " Use native elements. SVG only when explicitly requested. Never overwrites." + hint,
    inputSchema: z.strictObject({...source, name: filename,
      ...(display && {open: openOption}),
      allowPrimitives,
      format: z.enum(["json", "svg"]).default("json")}),
    annotations: write,
  }, async (input, {signal}) => {
    fileStem(input.name);
    const figure = await get(input);
    const value = await run({operation: input.format === "svg" ? "svg" : "validate", figure}, signal);
    if (input.figure && !input.allowPrimitives) {
      const warnings = drawingIssues(figure);
      if (warnings.length) throw Error(warnings.join(", ") + ". " + traceHelp);
    }
    signal.throwIfAborted();
    const content = (input.format === "json" ? JSON.stringify(figure) : value) + "\n";
    const file = await shared.create(input.name, content, input.format);
    return json({file, ...(input.format === "json" && display && input.open !== false &&
      await present(file, content, signal))});
  });
}

server.registerResource("guide", "figure://studio/guide", {mimeType: "text/plain"},
  uri => ({contents: [{uri: uri.href, mimeType: "text/plain", text: guide}]}));
const transport = new StdioServerTransport();
server.server.onclose = stop;
await server.connect(transport);
process.stdin.once("end", () => void server.close());

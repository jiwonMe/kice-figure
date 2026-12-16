import {copyFile, mkdir, readFile, readdir, rename, writeFile} from "node:fs/promises";
import {join, resolve} from "node:path";
import {createRequire, isBuiltin} from "node:module";
import {gzipSync} from "node:zlib";
import {Ajv} from "ajv";
import standalone from "ajv/dist/standalone/index.js";
import {rolldown} from "rolldown";
import {build as vite} from "vite";
import {collect, notices} from "./notices.mjs";
import pkg from "./package.json" with {type: "json"};

const require = createRequire(import.meta.url);
const root = resolve(import.meta.dirname, "..");
const dist = join(root, "dist");
const mcp = join(dist, "mcp");
const shell = join(dist, "desktop");
const support = join(dist, "desktop-build");
const validator = join(support, "validator.mjs");
const forms = join(support, "chatgpt-forms.mjs");
const mcpOnly = process.argv.includes("--mcp");
const editor = join(mcpOnly ? dist : shell, "editor");

async function schemaValidator() {
  await mkdir(support, {recursive: true});
  const schema = require("../schema/figure-v1.schema.json");
  const ajv = new Ajv({inlineRefs: false, ownProperties: true, strictTuples: false, code: {source: true}});
  await writeFile(join(support, "check.cjs"), standalone(ajv, ajv.compile(schema)));
  await writeFile(validator, 'import check from "./check.cjs"; export const createValidator = () => check;');
}

async function bundle(input, output, format = "es") {
  const desktop = format === "cjs";
  const build = await rolldown({
    input: resolve(import.meta.dirname, input), platform: "node",
    external: id => isBuiltin(id) || (desktop && id === "electron"),
    plugins: [{
      // Vega has an optional native canvas backend. SVG and WASM need no native addons.
      name: "headless-svg",
      resolveId(id) {
        if (id === "canvas") return "\0no-canvas";
        if (desktop && id === "./creation-forms.js") return forms;
        if (id === "./create-validator.js") return validator;
        if (id === "./portrait-library.js") return join(import.meta.dirname, "mcp/portraits.ts");
      },
      load(id) { if (id === "\0no-canvas") return "export default null;"; },
    }],
  });
  try {
    const {output: files} = await build.write({
      file: output, format, codeSplitting: false, minify: !desktop,
      banner: desktop ? undefined : "import {createRequire as nodeRequire} from 'node:module'; const require = nodeRequire(import.meta.url);",
    });
    collect(files);
    for (const file of files) {
      if (file.type === "chunk" && file.imports.some(id => !isBuiltin(id) && !(desktop && id === "electron")))
        throw Error("Unexpected runtime import: " + file.imports.join(", "));
    }
  } finally { await build.close(); }
}

async function packPortraits() {
  const art = join(root, "src/diagrams/presenter/art");
  await mkdir(join(mcp, "art"), {recursive: true});
  for (const file of await readdir(art)) {
    if (!file.endsWith(".json")) continue;
    await writeFile(join(mcp, "art", file + ".gz"), gzipSync(await readFile(join(art, file))));
  }
}

async function packLibrary() {
  const library = join(editor, "library");
  const catalog = JSON.parse(await readFile(join(library, "index.json"), "utf8"));
  const rows = catalog.filter(r => r.editable);
  const documents = {};
  for (const {id, placement} of rows) {
    if (placement === "대표") documents[id] = JSON.parse(await readFile(join(library, id + ".json"), "utf8"));
  }
  if (!rows.length || new Set(rows.map(r => r.id)).size !== Object.keys(documents).length)
    throw Error("Missing primary reference in the library");
  await writeFile(join(mcp, "library.json.gz"), gzipSync(JSON.stringify({rows, documents})));
}

await schemaValidator();
if (!mcpOnly) {
  await vite({
    configFile: join(root, "editor/vite.config.ts"), mode: "desktop",
    plugins: [{name: "license-notices", generateBundle(_, bundle) { collect(Object.values(bundle)); }}],
    resolve: {alias: {"./create-validator.js": validator, "./vega-view": join(import.meta.dirname, "view.ts")}},
    build: {outDir: editor, reportCompressedSize: false}, logLevel: "warn",
  });
  await rename(join(editor, "chatgpt-forms.mjs"), forms);
}
await mkdir(mcp, {recursive: true});
await Promise.all([
  bundle("mcp/server.ts", join(mcp, "server.mjs")),
  bundle("mcp/renderer.ts", join(mcp, "renderer.mjs")),
  packLibrary(),
  packPortraits(),
  copyFile(join(root, "schema/figure-v1.schema.json"), join(mcp, "figure-v1.schema.json")),
  copyFile(require.resolve("@resvg/resvg-wasm/index_bg.wasm"), join(mcp, "resvg.wasm")),
  copyFile(join(root, "node_modules/pretendard/dist/public/static/Pretendard-Regular.otf"), join(mcp, "Pretendard-Regular.otf")),
  copyFile(join(root, "node_modules/pretendard/dist/LICENSE.txt"), join(mcp, "Pretendard-LICENSE.txt")),
  ...["FigureStudioSymbols.ttf", "FigureStudioSymbols-OFL.txt"].map(file =>
    copyFile(join(import.meta.dirname, "fonts", file), join(mcp, file))),
  copyFile(join(root, "vendor/kicedraw/NOTICE.txt"), join(mcp, "KICEDraw-NOTICE.txt")),
  copyFile(join(root, "THIRD_PARTY_NOTICES.md"), join(mcp, "THIRD_PARTY_NOTICES.md")),
  copyFile(join(import.meta.dirname, "MCP.md"), join(mcp, "README.md")),
]);
if (!mcpOnly) {
  await mkdir(shell, {recursive: true});
  const {name, version, author, description, productName} = pkg;
  await writeFile(join(shell, "package.json"), JSON.stringify({name, version, author, description, productName, main: "main.cjs"}));
  await bundle("main.ts", join(shell, "main.cjs"), "cjs");
  await bundle("preload.ts", join(shell, "preload.cjs"), "cjs");
}
await notices(mcp);

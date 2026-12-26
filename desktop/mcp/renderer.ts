import { t } from "../../src/i18n/index";
import {readFile} from "node:fs/promises";
import {parentPort} from "node:worker_threads";
import {initWasm, Resvg} from "@resvg/resvg-wasm";
import {loader} from "vega";
import {figureView} from "../view.js";
import {compileFigureInput} from "../../src/compile.js";
import {applyTypography, renderPrintView, withTypographyMeasurement} from "../../src/print/typography.js";
import {limit} from "../shared.js";
import {edit, inspect, type Edit} from "./editing.js";
import {compose, type Composition} from "./author.js";

export type Task = {operation: "validate" | "compile" | "svg" | "png"; figure: unknown}
  | {operation: "inspect"; figure: unknown; layer?: string; offset: number; count: number}
  | {operation: "edit"; figure: unknown; change: Edit; hidden?: string[]}
  | {operation: "compose"; figure: Composition};
export type Reply = ({value: string} | {error: string}) & {recycle?: boolean};

let fonts: Buffer[] | undefined;
async function preview(svg: string) {
  if (!fonts) {
    await initWasm(await readFile(new URL("resvg.wasm", import.meta.url)));
    fonts = await Promise.all(["Pretendard-Regular.otf", "FigureStudioSymbols.ttf"].map(file =>
      readFile(new URL(file, import.meta.url))));
  }
  const page = new Resvg(svg, {
    font: {fontBuffers: fonts, defaultFontFamily: "Pretendard", sansSerifFamily: "Pretendard", serifFamily: "Pretendard"},
    background: "white",
    fitTo: {mode: "zoom", value: 1},
  });
  try {
    if (!page.width || !page.height || page.width > 4096 || page.height > 4096 || page.width * page.height > 8_000_000)
      throw Error(t('미리보기는 가로·세로 4,096px, 총 800만 화소까지 지원합니다. SVG로 요청하세요.'));
    const image = page.render();
    try { return Buffer.from(image.asPng()).toString("base64"); }
    finally { image.free(); }
  } finally { page.free(); }
}

// Synchronous compilation uses the bundled formula cache and local MathJax.
// Never let a figure supply a data loader, filesystem location or fetch URL.
async function draw(task: Task) {
  if (task.operation === "inspect") return JSON.stringify(inspect(task.figure, task.layer, task.offset, task.count));
  if (task.operation === "edit") return JSON.stringify(edit(task.figure, task.change, new Set(task.hidden)));
  const {operation, figure} = task;
  if (operation === "compose") return JSON.stringify(compose(figure));
  const spec = compileFigureInput(figure);
  let failure: unknown;
  const local = loader();
  const deny = async (): Promise<never> => {
    failure = Error(t('MCP에서는 내장 PNG, JPEG, WebP 이미지만 사용할 수 있습니다.'));
    throw failure;
  };
  local.load = deny;
  local.sanitize = async uri =>
    /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/i.test(uri) ? {href: uri} : deny();
  const view = figureView(spec, local);
  Object.assign(view, {error: (error: unknown) => { failure = error; return view; }});
  try {
    const raw = await withTypographyMeasurement(spec, () => renderPrintView(view, spec));
    if (failure) throw failure;
    if (operation === "compile") return JSON.stringify(spec);
    if (operation === "validate") return JSON.stringify({valid: true, width: view.width(), height: view.height()});
    const svg = applyTypography(raw, spec);
    return operation === "png" ? preview(svg) : svg;
  } finally { view.finalize(); }
}

parentPort!.on("message", async (task: Task) => {
  let reply: Reply;
  try {
    const value = await draw(task);
    if (Buffer.byteLength(value) > limit) throw Error(t('결과가 8 MiB를 넘습니다. 도판을 나누어 요청하세요.'));
    reply = {value};
  } catch (e) {
    reply = {error: String(e instanceof Error ? e.message : e).slice(0, 1200)};
  }
  // Leave room for the next projection, even after a long run of atlases.
  reply.recycle = process.memoryUsage().heapUsed > 544 * 1024 * 1024;
  parentPort!.postMessage(reply);
});

import { t } from "../i18n/index.js";
import {
  checkSuneungDsl,
  exportSvgFromString,
  checkSuneungDslAsync,
  exportSvgFromStringAsync,
  MissingFormula,
} from "./engine.js";
import type {MathDiagramMark, MathScene, Diagnostic, Frame} from "./types.js";
import {checkWidth, engineInput, maxSourceLength, readSource, unquote} from "./source.js";
import {fitRelationLabels} from "./relations/labels.js";
import {resolveRelations} from "./relations/solve.js";
import {regionLights} from "./lighting.js";
import {vectors} from "./vectors.js";
type Options = Parameters<typeof exportSvgFromString>[1];
type Report = ReturnType<typeof checkSuneungDsl>;
type Svg = ReturnType<typeof exportSvgFromString>;
export type MathResult = {scene: MathScene; svg: string; labels: Frame[]; autoFrame?: Frame; solvedDsl?: string};

export class ConstructionError extends Error {
  constructor(readonly errors: Diagnostic[]) {
    super(
      errors
        .slice(0, 4)
        .map((q) => (q.line > 0 ? t("{0}행", q.line) + " · " : "") + (q.objectId ? q.objectId + " · " : "") + q.message)
        .join("\n"),
    );
  }
}
export function settings(m: MathDiagramMark) {
  if (m.dsl.length > maxSourceLength) throw Error(t('수학 도면의 원문은 60,000자까지 지원합니다.'));
  if (!(m.width > 0 && Number.isFinite(m.width))) throw Error(t('수학 도면의 너비를 확인하세요.'));
  const source = readSource(m.dsl),
    mm = checkWidth(source.mm);
  const renderer = unquote(source.meta.get("mathRenderer")?.value) || "upmath";
  if (renderer !== "mathjax" && renderer !== "upmath") throw Error(t('수식 조판은 upmath 또는 mathjax를 선택하세요.'));
  const options: Options = {printPreset: "suneung", outputWidthMm: mm, includeBackground: false, hatchAsLines: true};
  if (source.frame && source.frame.height / source.frame.width > 30)
    throw Error(t('도면이 너무 깁니다. 프레임 비율을 조정하세요.'));
  const resolved = resolveRelations(source);
  return {
    source: resolved,
    renderer,
    options,
    solvedDsl: resolved === source ? undefined : resolved.lines.join("\n"),
  } as const;
}
function issues(arr: Diagnostic[], extra: number) {
  return arr.map((q) => ({...q, line: Math.max(1, q.line - extra)}));
}
function check(report: Report, extra: number) {
  if (!report.ok) throw new ConstructionError(issues(report.errors, extra));
}
function result(
  m: MathDiagramMark,
  report: Report,
  out: Svg,
  extra: number,
  renderer: MathScene["renderer"],
  solvedDsl?: string,
  fallback = false,
): MathResult {
  const {width} = m;
  const height = (width * out.height) / out.width;
  if (!(height > 0 && Number.isFinite(height) && height / width <= 31))
    throw Error(t('프레임의 가로세로 비율을 확인하세요.'));
  const {items, labels, svg} = vectors(
    out.svg,
    width,
    undefined,
    /(?:start|end)Mark\s*=\s*["']?open/.test(m.dsl),
    regionLights(m.dsl),
  );
  const v = out.viewport;
  const autoFrame =
    v && v.scale > 0 && !/^\s*@frame\s*:/m.test(m.dsl)
      ? {
          x: v.centerX - out.width / (2 * v.scale),
          y: v.centerY - out.height / (2 * v.scale),
          width: out.width / v.scale,
          height: out.height / v.scale,
        }
      : undefined;
  return {
    svg,
    labels,
    ...(solvedDsl && {solvedDsl}),
    ...(autoFrame && {autoFrame}),
    scene: {
      width,
      height,
      widthMm: out.widthMm,
      heightMm: out.heightMm,
      count: report.objectCount,
      ...(labels.length === 1 && {singleLabel: labels[0]}),
      items,
      warnings: issues(report.warnings, extra),
      renderer,
      ...(fallback && {fallback: true}),
    },
  };
}

/** A valid, explicitly framed work surface has no printable ink until
 * the first tool is used. Still check it so malformed input isn't hidden. */
function emptySheet(source: ReturnType<typeof readSource>, report: Report): Svg | undefined {
  if (!source.frame || report.objectCount || source.meta.has("axes") || source.rows.length) return;
  const width = source.frame.width,
    height = source.frame.height,
    widthMm = source.mm,
    heightMm = (widthMm * height) / width;
  const svg =
    '<svg xmlns="http://www.w3.org/2000/svg" width="' +
    widthMm +
    'mm" height="' +
    heightMm +
    'mm" viewBox="0 0 ' +
    width +
    " " +
    height +
    '"/>';
  return {svg, width, height, widthMm, heightMm};
}

/** For synchronous Vega compilation use the Upmath assets already shipped or
 * fetched by ClassGeo. The editor and CLI use renderMath for first use. */
export function renderMathSync(m: MathDiagramMark, localFallback = false): MathResult {
  return fitRelationLabels(m, renderPass(m, localFallback), renderPass);
}

function renderPass(m: MathDiagramMark, localFallback: boolean): MathResult {
  const {source, renderer, options, solvedDsl} = settings(m);
  const engine = localFallback ? "mathjax" : renderer;
  const {dsl, extra} = engineInput(source, engine);
  try {
    const report = checkSuneungDsl(dsl, options);
    check(report, extra);
    return result(
      m,
      report,
      emptySheet(source, report) ?? exportSvgFromString(dsl, options),
      extra,
      engine,
      solvedDsl,
      localFallback,
    );
  } catch (e) {
    if (engine === "upmath" && e instanceof MissingFormula) return renderPass(m, true);
    throw e;
  }
}

export async function renderMath(m: MathDiagramMark): Promise<MathResult> {
  const {source, renderer, options, solvedDsl} = settings(m);
  if (renderer === "mathjax") return renderMathSync(m);
  const {dsl, extra} = engineInput(source, "upmath");
  try {
    const report = await checkSuneungDslAsync(dsl, options);
    check(report, extra);
    const out = emptySheet(source, report) ?? (await exportSvgFromStringAsync(dsl, options));
    return fitRelationLabels(m, result(m, report, out, extra, "upmath", solvedDsl), renderPass);
  } catch (e) {
    // Invalid constructions are not typesetting failures. Keep the exact
    // object and line, never ask the model for an automatic second attempt.
    if (e instanceof ConstructionError) throw e;
    return renderMathSync(m, true);
  }
}

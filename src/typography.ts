import type {AsyncLocalStorage} from "node:async_hooks";
import {DOMParser, XMLSerializer, type Element} from "@xmldom/xmldom";
import {textMetrics, type Config, type Scene, type SceneText, type Scope, type Spec,
  type TextMeasurementItem, type TextWidth, type View} from "vega";
import type {TypographyPreset} from "./types.js";

// Font stacks and optical adjustments adapted from kice-chart's core/theme.ts
// and core/text.ts. Copyright (c) 2026 Junhan2, MIT. See THIRD_PARTY_NOTICES.md.
const families: Record<string, string> = {
  "kice:gothic": "SM JGothic Std, SM중고딕 Std, SM중고딕, 신명중고딕, HY중고딕, AppleGothic, KoPubWorldDotum, Hakgyoansim Bareondotum, Apple SD Gothic Neo, Noto Sans KR, Malgun Gothic, sans-serif",
  "kice:serif": "SM JMyungJo Std, SM중명조 Std, SM중명조, 신명중명조, KoPubWorldBatang, Hakgyoansim Bareonbatang, AppleMyungjo, Nanum Myeongjo, Noto Serif KR, Batang, serif",
  "kice:math": "Latin Modern Math, Latin Modern Roman, CMU Serif, STIX Two Text, Times New Roman, Georgia, serif"
};
const gothic = families["kice:gothic"];
const serif = families["kice:serif"];
const math = families["kice:math"];
const italic = "STIX Two Text, CMU Serif, Times New Roman, Georgia, serif";
// A combined default stack distinguishes automatic routing from an explicit
// font on a mark, a guide or a style, after Vega has resolved its encodings.
const automatic = math.replace(/, serif$/, ", ") + gothic;
const printFamilies = new Set([...Object.values(families), automatic]);
const svgNamespace = "http://www.w3.org/2000/svg";
type Subscript = {size: number; dropEm: number};
type NumberFont = NonNullable<Exclude<TypographyPreset, string>["numberFont"]>;
type PrintMetadata = {kiceFigureTypography?: string; kiceFigureSubscript?: Subscript; kiceFigureNumberFont?: NumberFont};
type NumericFace = {font: string; marker: string; optical: boolean};
type PrintSettings = {subscript: Subscript; number?: NumericFace};
type GlyphRun = {data: string; family: string; script?: string; slant?: string};
const defaultSubscript: Subscript = {size: 0.72, dropEm: 0.24};
const horizontalScale = 0.92;
const mathTracking = -0.03;

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function readSubscript(input: unknown): Subscript {
  if (!isRecord(input) ||
      Object.keys(input).some(key => !Object.hasOwn(defaultSubscript, key))) {
    throw new TypeError("typography.subscript accepts size and dropEm");
  }
  const subscript = {...defaultSubscript, ...input};
  if (!Number.isFinite(subscript.size) || subscript.size <= 0 ||
      !Number.isFinite(subscript.dropEm) || subscript.dropEm < 0) {
    throw new TypeError("typography.subscript needs a positive finite size and a nonnegative finite dropEm");
  }
  return subscript;
}

function resolveFont(font: unknown): unknown {
  if (typeof font === "string" && Object.hasOwn(families, font)) return families[font];
  if (Array.isArray(font)) return font.map(resolveFont);
  if (isRecord(font) && typeof font.value === "string") return {...font, value: resolveFont(font.value)};
  return font;
}

function numberFace(input: NumberFont): NumericFace {
  const option = typeof input === "string" ? {font: input, metrics: "native"} : input;
  if (!isRecord(option) || typeof option.font !== "string" || !option.font.trim() ||
      (option.metrics !== "native" && option.metrics !== "print") ||
      Object.keys(option).some(key => key !== "font" && key !== "metrics")) {
    throw new TypeError('typography.numberFont needs a font family or {font, metrics: "native" | "print"}');
  }
  const name = option.font.trim();
  const font = Object.hasOwn(families, name) ? families[name] : name;
  // The headless scene carries this marker until serialization. The SVG pass
  // restores the selected CSS family even when it equals an explicit mark's.
  return {font, marker: "KICE Figure Number, " + font, optical: option.metrics === "print"};
}

function resolveDeclarations(object: unknown): void {
  if (Array.isArray(object)) {
    object.forEach(resolveDeclarations);
    return;
  }
  if (!isRecord(object)) return;
  for (const [key, value] of Object.entries(object)) {
    if (["font", "labelFont", "titleFont", "subtitleFont"].includes(key)) {
      object[key] = resolveFont(value);
    } else if (key !== "value") {
      resolveDeclarations(value);
    }
  }
}

function resolveScope(scope: Scope): void {
  resolveDeclarations(scope.title);
  resolveDeclarations(scope.axes);
  resolveDeclarations(scope.legends);
  for (const mark of scope.marks ?? []) {
    resolveDeclarations(mark.encode);
    if (mark.type === "group") resolveScope(mark);
  }
}

export function configureTypography(vegaSpec: Spec, preset?: TypographyPreset): Spec {
  if (preset === undefined) return vegaSpec;
  if ((typeof preset === "object" ? preset?.preset : preset) !== "kice-print") throw new TypeError('typography preset must be "kice-print"');
  if (typeof preset === "object" && Object.keys(preset).some(k => !["preset", "subscript", "numberFont"].includes(k))) {
    throw new TypeError("Unknown typography option");
  }
  const numberFont = typeof preset === "object" ? preset.numberFont : undefined;
  if (numberFont !== undefined) numberFace(numberFont);

  const spec = structuredClone(vegaSpec);
  const config: Config = spec.config ??= {};
  const defaultFont = numberFont ? automatic : gothic;
  config.text = {font: defaultFont, ...config.text};
  const style: NonNullable<Config["style"]> = config.style ??= {};
  for (const name of ["guide-label", "guide-title", "group-title", "group-subtitle"]) {
    style[name] = {font: defaultFont, ...style[name]};
  }
  resolveDeclarations(config);
  resolveScope(spec);
  spec.usermeta = {...spec.usermeta, kiceFigureTypography: "kice-print"};
  if (numberFont) spec.usermeta = {...spec.usermeta, kiceFigureNumberFont: numberFont};
  if (typeof preset === "object" && preset.subscript !== undefined) {
    spec.usermeta = {...spec.usermeta, kiceFigureSubscript: readSubscript(preset.subscript)};
  }
  return spec;
}

// configureTypography writes the print settings alongside Vega's user metadata.
function printSettings(spec: Spec): PrintSettings | undefined {
  const meta: PrintMetadata | undefined = spec.usermeta;
  if (meta?.kiceFigureTypography === "kice-print") {
    const number = meta.kiceFigureNumberFont === undefined ? undefined : numberFace(meta.kiceFigureNumberFont);
    return {subscript: meta.kiceFigureSubscript ?? defaultSubscript, number};
  }
}

// Decide from the complete label, before Vega truncates or splits it. This
// keeps digits inside formulas, Korean text and identifiers in their own runs.
const numberLabel = /^[+−-]?(?:(?:\d{1,3}(?:[,\u00a0\u202f]\d{3})+|\d+)(?:\.\d+)?|\.\d+)(?:\s?%)?$/u;
function usesNumberFont(item: TextMeasurementItem, line?: string): boolean {
  if (item.font !== automatic) return false;
  const value = item.text ?? line;
  const lines = Array.isArray(value) ? value : item.lineBreak ? String(value).split(item.lineBreak) : [value];
  return lines.length > 0 && lines.every(s => numberLabel.test(String(s).trim()));
}

// Scene items retain the original text even if the SVG will contain just an
// ellipsis. A render owns this View and finalizes it after SVG serialization.
export async function renderPrintView(view: View, spec: Spec): Promise<string> {
  const number = printSettings(spec)?.number;
  if (number) {
    await view.runAsync();
    // Vega's declaration types the scenegraph wrapper as the root mark itself.
    const {root} = view.scenegraph() as unknown as {root: Scene};
    const visit = (mark: Scene): void => {
      if (mark.marktype === "group") {
        for (const group of mark.items) group.items.forEach(visit);
      } else if (mark.marktype === "text") {
        for (const item of mark.items as unknown as SceneText[]) {
          if (usesNumberFont(item)) item.font = number.marker;
        }
      }
    };
    visit(root);
  }
  return view.toSVG();
}

const circled = /^[\u2460-\u24ff\u3260-\u327f]$/u;
const serifTags = /\([가나다라마바사아자차카타파하ㄱ-ㅎ]\)|[\u2160-\u217f\u2460-\u24ff\u3260-\u327f]/gu;
const needsCjkFace = /[\p{Script=Hangul}\p{Script=Han}℃％]/u;
const mathChar = /[a-zA-Z0-9\p{Script=Greek}\p{Sm}\u{1d400}-\u{1d7ff}%∣|·]/u;

function appendRun(parent: Element, {data, family, script, slant}: GlyphRun, subscript: Subscript, opticalNumber = false): void {
  const doc = parent.ownerDocument;
  if (!doc) throw new Error("Expected an SVG element attached to its document");
  const span = doc.createElementNS(svgNamespace, "tspan");
  span.setAttribute("font-family", family);
  if (opticalNumber || family === math || family === italic) {
    span.setAttribute("letter-spacing", mathTracking + "em");
    span.setAttribute("baseline-shift", "-0.035em");
  } else if (family === gothic) {
    span.setAttribute("baseline-shift", "-0.05em");
  }
  if (slant) span.setAttribute("font-style", slant);
  if (script) {
    // baseline-shift is relative to the smaller run's em, positive upward.
    // A local shift also restores the normal baseline for the next Vega line.
    const raise = script === "^" ? 0.34 : -subscript.dropEm;
    const size = script === "^" ? 0.72 : subscript.size;
    span.setAttribute("font-size", Number((100 * size).toFixed(5)) + "%");
    span.setAttribute("baseline-shift", Number((raise / size - 0.035).toFixed(5)) + "em");
  }
  span.appendChild(doc.createTextNode(data));
  parent.appendChild(span);
}

function addPlain(add: (data: string, family: string) => void, text: string, bodyFamily: string): void {
  const useBody = needsCjkFace.test(text);
  let last = 0;
  function writeChunk(chunk: string): void {
    if (!useBody) return add(chunk, math);
    let current = bodyFamily;
    let run = "";
    for (const ch of chunk) {
      const isDecimal = ch === "." && current === math;
      const family = mathChar.test(ch) || isDecimal ? math : bodyFamily;
      if (family !== current) {
        add(run, current);
        current = family;
        run = "";
      }
      run += ch;
    }
    add(run, current);
  }
  for (const tag of text.matchAll(serifTags)) {
    writeChunk(text.slice(last, tag.index));
    add(tag[0], serif);
    last = tag.index + tag[0].length;
  }
  writeChunk(text.slice(last));
}

function mathItalic(text: string): string {
  return Array.from(text, ch => {
    const cp = ch.charCodeAt(0);
    if (ch === "h") return "ℎ";
    if (ch >= "A" && ch <= "Z") return String.fromCodePoint(0x1d434 + cp - 65);
    if (ch >= "a" && ch <= "z") return String.fromCodePoint(0x1d44e + cp - 97);
    if (ch >= "α" && ch <= "ω") return String.fromCodePoint(0x1d6fc + cp - 0x03b1);
    return ch;
  }).join("");
}

function lineRuns(rawText: string, face?: string): GlyphRun[] {
  const bodyFamily = face === gothic || face === automatic ? gothic : serif;
  const runs: GlyphRun[] = [];
  function add(data: string, family: string, script?: string, slant?: string): void {
    if (data) runs.push({data, family, script, slant});
  }
  const text = rawText.normalize("NFC");
  const hasHangul = /\p{Script=Hangul}/u.test(text);
  const tokens = /\*([^*]+)\*|([_^])(?:\{([^}]+)\}|([a-zA-Z0-9+−-]))/gu;
  let last = 0;
  for (const token of text.matchAll(tokens)) {
    addPlain(add, text.slice(last, token.index), bodyFamily);
    const [, emphasis, script, braced, single] = token;
    const value = emphasis ?? braced ?? single;
    const slanted = emphasis !== undefined || (script === "_" && /^[A-Za-z]+$/.test(value));
    const glyphs = slanted && !hasHangul ? mathItalic(value) : value;
    const useItalicFace = slanted && glyphs === value;
    add(glyphs, useItalicFace ? italic : math, script,
      useItalicFace ? "italic" : glyphs !== value ? "normal" : undefined);
    last = token.index + token[0].length;
  }
  addPlain(add, text.slice(last), bodyFamily);
  return runs;
}

// If Vega has no canvas, approximate advance in em using the visible glyphs.
// CJK, enclosed symbols and Roman numerals need more space than Latin digits.
function estimatedAdvance(text: string, size: number): number {
  let em = 0;
  for (const ch of text) {
    if (circled.test(ch)) em += 0.96;
    else if (/[\u2160-\u217f]/u.test(ch)) em += 0.72;
    else if (needsCjkFace.test(ch)) em += 0.92;
    else if (/\s/u.test(ch)) em += 0.26;
    else if (/[ilIj.,:;|!()[\]']/u.test(ch)) em += 0.34;
    else if (/[mwMW%]/u.test(ch)) em += 0.84;
    else if (/[A-Z]/u.test(ch)) em += 0.68;
    else if (/[0-9]/u.test(ch)) em += 0.45;
    else em += 0.52;
  }
  return em * size;
}

function printAdvance(item: TextMeasurementItem, line: string, subscript: Subscript, measure: TextWidth, numberFont?: string): number {
  const size = Number(item.fontSize ?? 11);
  const text = String(line ?? "").trim();
  if (!text || !(size > 0)) return 0;
  let width = 0;
  const runs: GlyphRun[] = numberFont ? [{data: text, family: numberFont}] : lineRuns(text, item.font);
  for (const {data, family, script, slant} of runs) {
    const runSize = size * (script === "_" ? subscript.size : script === "^" ? 0.72 : 1);
    if (measure === textMetrics.estimateWidth) {
      width += estimatedAdvance(data, runSize);
    } else {
      const runItem = {...item, font: family, fontStyle: slant ?? item.fontStyle, fontSize: runSize, limit: 0};
      // Vega trims strings before calling canvas.measureText. Zero-width spaces
      // keep real word spaces at script boundaries in its cached measurement.
      const padded = measure === textMetrics.measureWidth && /^\s|\s$/u.test(data)
        ? "\u200b" + data + "\u200b" : data;
      width += measure.call(textMetrics, runItem, padded);
    }
    if (numberFont || family === math || family === italic) width += Array.from(data).length * mathTracking * runSize;
  }
  const allLines = Array.isArray(item.text) ? item.text.join("") : String(item.text ?? text);
  const standaloneCircle = circled.test(text) && circled.test(
    (item.lineBreak ? allLines.split(item.lineBreak).join("") : allLines).trim());
  return Math.max(0, width * (standaloneCircle ? 1 : horizontalScale));
}

let measurementScope: Promise<AsyncLocalStorage<PrintSettings>> | undefined;
async function installMeasurementScope(): Promise<AsyncLocalStorage<PrintSettings>> {
  // Headless Vega exposes one process-wide callback. Return the application's
  // original callback outside this async rendering scope, including its identity
  // (Vega uses identity to choose its built-in ellipsis algorithm).
  const {AsyncLocalStorage} = await import("node:async_hooks");
  const scope = new AsyncLocalStorage<PrintSettings>();
  let delegate = textMetrics.width;
  const scopedWidth: TextWidth = (item, text) => {
    const settings = scope.getStore();
    const number = settings?.number;
    if (settings && number && (item.font === number.marker || usesNumberFont(item, text))) {
      return number.optical ? printAdvance(item, text, settings.subscript, delegate, number.font)
        : delegate.call(textMetrics, {...item, font: number.font, limit: 0}, text);
    }
    if (settings && item.font && printFamilies.has(item.font)) return printAdvance(item, text, settings.subscript, delegate);
    // A custom width callback is also called by Vega *during* truncation.
    // Passing the same limit back to its built-in function re-enters truncation.
    const builtin = delegate === textMetrics.measureWidth || delegate === textMetrics.estimateWidth;
    return delegate.call(textMetrics, builtin && (item.limit ?? 0) > 0 ? {...item, limit: 0} : item, text);
  };
  Object.defineProperty(textMetrics, "width", {
    configurable: true, enumerable: true,
    get: () => scope.getStore() ? scopedWidth : delegate,
    set: (fn: TextWidth) => { delegate = fn; }
  });
  return scope;
}

export async function withTypographyMeasurement<T>(vegaSpec: Spec, render: () => T | Promise<T>): Promise<T> {
  if (!globalThis.process?.versions?.node) return render();
  const settings = printSettings(vegaSpec);
  if (!settings) {
    return measurementScope ? (await measurementScope).exit(render) : render();
  }
  const scope = await (measurementScope ??= installMeasurementScope());
  return scope.run(settings, render);
}

function typeset(text: Element, settings: PrintSettings): void {
  const face = text.getAttribute("font-family");
  const number = settings.number && face === settings.number.marker ? settings.number : undefined;
  if (number) {
    text.setAttribute("font-family", number.font);
    if (!number.optical) return;
  } else if (!face || !printFamilies.has(face)) return;
  const compress = !circled.test((text.textContent ?? "").trim());
  // Vega emits one tspan per line, with x and dy on successive lines.
  // Keep these outer nodes so their original anchor and line spacing still apply.
  const lines = Array.from(text.childNodes).filter(
    (child): child is Element => child.nodeType === 1 && child.localName === "tspan");
  for (const line of lines.length ? lines : [text]) {
    const content = line.textContent ?? "";
    line.textContent = "";
    const runs = number ? [{data: content, family: number.font}] : lineRuns(content, face ?? undefined);
    for (const run of runs) appendRun(line, run, settings.subscript, number?.optical);
  }
  if (compress) {
    // Vega translates the local origin to the text anchor before rotation/dx/dy.
    const transform = text.getAttribute("transform") ?? "";
    text.setAttribute("transform", (transform + ` scale(${horizontalScale},1)`).trim());
  }
}

export function applyTypography(svg: string, vegaSpec: Spec): string {
  const settings = printSettings(vegaSpec);
  if (!settings) return svg;
  const doc = new DOMParser().parseFromString(svg, "image/svg+xml");
  for (const text of Array.from(doc.getElementsByTagNameNS(svgNamespace, "text"))) typeset(text, settings);
  return new XMLSerializer().serializeToString(doc);
}

import {promoteGroupBlends} from "./blend.js";
import type {AsyncLocalStorage} from "node:async_hooks";
import {DOMParser, XMLSerializer, type Element} from "@xmldom/xmldom";
import {positionScriptRuns} from "./script-runs.js";
import {textMetrics, type Config, type Scene, type SceneText, type Scope, type Spec,
  type TextMeasurementItem, type TextWidth, type View} from "vega";
import type {TypographyPreset} from "../types.js";

// Font stacks and optical adjustments adapted from kice-chart's core/theme.ts
// and core/text.ts. Copyright (c) 2026 Junhan2, MIT. See THIRD_PARTY_NOTICES.md.
const gothicFamilies = ["SM JGothic10 Std", "AppleGothic", "Pretendard", "SM중고딕10 Std", "SM JGothic Std",
  "SM중고딕 Std", "SM중고딕", "신명중고딕", "HY중고딕", "KoPubWorldDotum", "Hakgyoansim Bareondotum",
  "Apple SD Gothic Neo", "Noto Sans KR", "Malgun Gothic", "sans-serif"];
const families: Record<string, string> = {
  "kice:gothic": gothicFamilies.join(", "),
  "kice:serif": "SM JMyungJo Std, SM중명조 Std, SM중명조, 신명중명조, KoPubWorldBatang, Hakgyoansim Bareonbatang, AppleMyungjo, Nanum Myeongjo, Noto Serif KR, Batang, serif",
  "kice:math": "Latin Modern Math, Latin Modern Roman, CMU Serif, STIX Two Text, Times New Roman, Georgia, serif"
};
const gothic = families["kice:gothic"];
// mg.ttf is a Wansung-only face. Explicit runs keep SVG readers and the
// print exporter from choosing different substitutes for punctuation.
function wansungSyllables() {
  const decoder = new TextDecoder("euc-kr", {fatal: true});
  const chars = new Set<string>();
  for (let row = 0xb0; row <= 0xc8; row++) for (let col = 0xa1; col <= 0xfe; col++) {
    chars.add(decoder.decode(Uint8Array.of(row, col)));
  }
  return chars;
}
let wansung: Set<string> | undefined;
const serif = families["kice:serif"];
const math = families["kice:math"];
const italic = "STIX Two Text, CMU Serif, Times New Roman, Georgia, serif";
// A combined default stack distinguishes automatic routing from an explicit
// font on a mark, a guide or a style, after Vega has resolved its encodings.
function printFaces(font?: string) {
  if (font !== undefined && (typeof font !== "string" || !font.trim())) throw new TypeError("typography.gothicFont needs a font family");
  const body = font ? [...new Set([font.trim(), ...gothicFamilies])].join(", ") : gothic;
  const automatic = math.replace(/, serif$/, ", ") + body;
  // Explicit full-width labels use the document's Hangul face but skip
  // print compression, baseline shifts and math substitution. Like the
  // number marker below, this survives nested Vega scopes until SVG export.
  const native = "KICE Figure Gothic, " + body;
  return {body, native, automatic, roles: {...families, "kice:gothic": body, "kice:gothic-native": native} as Record<string, string>,
    printFamilies: new Set([body, automatic, math, serif])};
}
type PrintFaces = ReturnType<typeof printFaces>;
const svgNamespace = "http://www.w3.org/2000/svg";
type Subscript = {size: number; dropEm: number};
type NumberFont = NonNullable<Exclude<TypographyPreset, string>["numberFont"]>;
type PrintMetadata = {kiceFigureTypography?: string; kiceFigureGothicFont?: string; kiceFigureSubscript?: Subscript; kiceFigureNumberFont?: NumberFont};
type NumericFace = {font: string; marker: string; optical: boolean};
type PrintSettings = {faces: PrintFaces; subscript: Subscript; number?: NumericFace};
type GlyphRun = {data: string; family: string; script?: string; slant?: string};
type StyledRun = {
  data: string; fontFamily: string; letterSpacing?: string; baselineShift?: string; fontStyle?: string; fontSize?: string;
};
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

function resolveFont(font: unknown, faces: PrintFaces): unknown {
  if (typeof font === "string" && Object.hasOwn(faces.roles, font)) return faces.roles[font];
  if (Array.isArray(font)) return font.map(v => resolveFont(v, faces));
  if (isRecord(font) && typeof font.value === "string") return {...font, value: resolveFont(font.value, faces)};
  return font;
}

function numberFace(input: NumberFont, faces: PrintFaces): NumericFace {
  const option = typeof input === "string" ? {font: input, metrics: "native"} : input;
  if (!isRecord(option) || typeof option.font !== "string" || !option.font.trim() ||
      (option.metrics !== "native" && option.metrics !== "print") ||
      Object.keys(option).some(key => key !== "font" && key !== "metrics")) {
    throw new TypeError('typography.numberFont needs a font family or {font, metrics: "native" | "print"}');
  }
  const name = option.font.trim();
  const font = name === "kice:gothic-native" ? faces.body : Object.hasOwn(faces.roles, name) ? faces.roles[name] : name;
  // The headless scene carries this marker until serialization. The SVG pass
  // restores the selected CSS family even when it equals an explicit mark's.
  return {font, marker: "KICE Figure Number, " + font, optical: option.metrics === "print"};
}

function resolveDeclarations(object: unknown, faces: PrintFaces): void {
  if (Array.isArray(object)) {
    object.forEach(v => resolveDeclarations(v, faces));
    return;
  }
  if (!isRecord(object)) return;
  for (const [key, value] of Object.entries(object)) {
    if (["font", "labelFont", "titleFont", "subtitleFont"].includes(key)) {
      object[key] = resolveFont(value, faces);
    } else if (key !== "value") {
      resolveDeclarations(value, faces);
    }
  }
}

function resolveScope(scope: Scope, faces: PrintFaces): void {
  resolveDeclarations(scope.title, faces);
  resolveDeclarations(scope.axes, faces);
  resolveDeclarations(scope.legends, faces);
  for (const mark of scope.marks ?? []) {
    resolveDeclarations(mark.encode, faces);
    if (mark.type === "group") resolveScope(mark, faces);
  }
}

export function configureTypography(vegaSpec: Spec, preset?: TypographyPreset): Spec {
  if (preset === undefined) return vegaSpec;
  if ((typeof preset === "object" ? preset?.preset : preset) !== "kice-print") throw new TypeError('typography preset must be "kice-print"');
  if (typeof preset === "object" && Object.keys(preset).some(k => !["preset", "subscript", "numberFont", "gothicFont"].includes(k))) {
    throw new TypeError("Unknown typography option");
  }
  const numberFont = typeof preset === "object" ? preset.numberFont : undefined;
  const gothicFont = typeof preset === "object" ? preset.gothicFont : undefined;
  const faces = printFaces(gothicFont);
  if (numberFont !== undefined) numberFace(numberFont, faces);

  const spec = structuredClone(vegaSpec);
  const config: Config = spec.config ??= {};
  const defaultFont = numberFont ? faces.automatic : faces.body;
  config.text = {font: defaultFont, ...config.text};
  const style: NonNullable<Config["style"]> = config.style ??= {};
  for (const name of ["guide-label", "guide-title", "group-title", "group-subtitle"]) {
    style[name] = {font: defaultFont, ...style[name]};
  }
  resolveDeclarations(config, faces);
  resolveScope(spec, faces);
  spec.usermeta = {...spec.usermeta, kiceFigureTypography: "kice-print"};
  if (gothicFont) spec.usermeta = {...spec.usermeta, kiceFigureGothicFont: gothicFont};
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
    const faces = printFaces(meta.kiceFigureGothicFont);
    const number = meta.kiceFigureNumberFont === undefined ? undefined : numberFace(meta.kiceFigureNumberFont, faces);
    return {faces, subscript: meta.kiceFigureSubscript ?? defaultSubscript, number};
  }
}

// Decide from the complete label, before Vega truncates or splits it. This
// keeps digits inside formulas, Korean text and identifiers in their own runs.
const numberLabel = /^[+−-]?(?:(?:\d{1,3}(?:[,\u00a0\u202f]\d{3})+|\d+)(?:\.\d+)?|\.\d+)(?:\s?%)?$/u;
function usesNumberFont(item: TextMeasurementItem, automatic: string, line?: string): boolean {
  if (item.font !== automatic) return false;
  const value = item.text ?? line;
  const lines = Array.isArray(value) ? value : item.lineBreak ? String(value).split(item.lineBreak) : [value];
  return lines.length > 0 && lines.every(s => numberLabel.test(String(s).trim()));
}

// Scene items retain the original text even if the SVG will contain just an
// ellipsis. A render owns this View and finalizes it after SVG serialization.
export async function renderPrintView(view: View, spec: Spec): Promise<string> {
  if (printSettings(spec)?.number) {
    await view.runAsync();
    preparePrintScene(view, spec);
  }
  return promoteGroupBlends(await view.toSVG());
}

/** Apply the numeric face to the evaluated scene before SVG serialization. */
function preparePrintScene(view: View, spec: Spec): void {
  const settings = printSettings(spec);
  if (settings?.number) {
    const {number, faces} = settings;
    // Vega's declaration types the scenegraph wrapper as the root mark itself.
    const {root} = view.scenegraph() as unknown as {root: Scene};
    const visit = (mark: Scene): void => {
      if (mark.marktype === "group") {
        for (const group of mark.items) group.items.forEach(visit);
      } else if (mark.marktype === "text") {
        for (const item of mark.items as unknown as SceneText[]) {
          if (usesNumberFont(item, faces.automatic)) item.font = number.marker;
        }
      }
    };
    visit(root);
  }
}

const circled = /^[\u2460-\u24ff\u3260-\u327f]$/u;
const serifTags = /\([가나다라마바사아자차카타파하ㄱ-ㅎ]\)|[\u2160-\u217f\u2460-\u24ff\u3260-\u327f]/gu;
const needsCjkFace = /[\p{Script=Hangul}\p{Script=Han}℃％]/u;
const mathChar = /[a-zA-Z0-9\p{Script=Greek}\p{Sm}\u{1d400}-\u{1d7ff}%∣|·]/u;

function styleRun({data, family, script, slant}: GlyphRun, {subscript, faces}: PrintSettings, opticalNumber: boolean): StyledRun {
  let letterSpacing: string | undefined, baselineShift: string | undefined, fontSize: string | undefined;
  if (opticalNumber || family === math || family === italic) {
    letterSpacing = mathTracking + "em";
    baselineShift = "-0.035em";
  } else if (family === faces.body && family !== gothic) {
    baselineShift = "-0.05em";
  }
  if (script) {
    // baseline-shift is relative to the smaller run's em, positive upward.
    // A local shift also restores the normal baseline for the next Vega line.
    const raise = script === "^" ? 0.34 : -subscript.dropEm;
    const size = script === "^" ? 0.72 : subscript.size;
    fontSize = Number((100 * size).toFixed(5)) + "%";
    baselineShift = Number((raise / size - 0.035).toFixed(5)) + "em";
  }
  return {data, fontFamily: family, letterSpacing, baselineShift, fontStyle: slant, fontSize};
}

function appendRun(parent: Element, {data, fontFamily, letterSpacing, baselineShift, fontStyle, fontSize}: StyledRun): void {
  const doc = parent.ownerDocument!;
  const span = doc.createElementNS(svgNamespace, "tspan");
  span.setAttribute("font-family", fontFamily);
  if (letterSpacing) span.setAttribute("letter-spacing", letterSpacing);
  if (baselineShift) span.setAttribute("baseline-shift", baselineShift);
  if (fontStyle) span.setAttribute("font-style", fontStyle);
  if (fontSize) span.setAttribute("font-size", fontSize);
  span.appendChild(doc.createTextNode(data));
  parent.appendChild(span);
}

function addPlain(add: (data: string, family: string) => void, text: string, bodyFamily: string): void {
  // Answer boxes can split a title into standalone CJK punctuation runs.
  // Keep their width and export face independent of adjacent Hangul.
  const cjkPunctuation = /[\u3001-\u301f\uff01-\uff60]/u;
  const useBody = needsCjkFace.test(text) || cjkPunctuation.test(text);
  let last = 0;
  function writeChunk(chunk: string): void {
    if (!useBody) return add(chunk, math);
    const dotum = /^(?:Munchebu Dotum|문체부 돋움체),/u.test(bodyFamily);
    let current = bodyFamily;
    let run = "";
    for (const ch of chunk) {
      const isDecimal = ch === "." && current === math;
      // Fullwidth operators (＝, ＋, －) are math symbols in Unicode but
      // require the CJK face, even in an otherwise numeric expression.
      const family = (mathChar.test(ch) && !cjkPunctuation.test(ch)) || isDecimal ? math :
        dotum && !(wansung ??= wansungSyllables()).has(ch) ? gothic : bodyFamily;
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

function lineRuns(rawText: string, faces: PrintFaces, face?: string): GlyphRun[] {
  const bodyFamily = face === faces.body || face === faces.automatic ? faces.body : serif;
  const runs: GlyphRun[] = [];
  function add(data: string, family: string, script?: string, slant?: string): void {
    if (data) runs.push({data, family, script, slant});
  }
  const text = rawText.normalize("NFC");
  const hasHangul = /\p{Script=Hangul}/u.test(text);
  // Exam footnotes often start with "* " or "* * ". Only delimit actual emphasis.
  const tokens = /\*([^\s*](?:[^*\r\n]*[^\s*])?)\*|([_^])(?:\{([^}]+)\}|([a-zA-Z0-9+−-]))/gu;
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

// Canvas parses font shorthand more strictly than SVG font-family. For example,
// setting "38px Bodoni 72" can silently retain the preceding canvas font, and
// Vega then caches that unrelated measurement under the requested family.
const familyEntries = /(?:"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\\.|[^,])+/gu;
const familyIdentifier = /^(?:--|-?[_a-zA-Z\u0080-\u{10FFFF}])[-_a-zA-Z0-9\u0080-\u{10FFFF}]*$/u;
function measureRun(measure: TextWidth, item: TextMeasurementItem, text: string): number {
  if (measure === textMetrics.measureWidth && item.font) {
    const font = item.font.replace(familyEntries, entry => {
      const name = entry.trim();
      if (!name || /^["']/u.test(name) || name.includes("\\") || name.split(/\s+/u).every(word => familyIdentifier.test(word))) return entry;
      return entry.replace(name, () => JSON.stringify(name));
    });
    if (font !== item.font) item = {...item, font};
  }
  return measure.call(textMetrics, item, text);
}

// Include per-glyph tracking and actual word spaces in both Vega layout and the
// advances of independently positioned SVG glyph runs.
function glyphAdvance(item: TextMeasurementItem, data: string, trackingPx: number, measure = textMetrics.width): number {
  const size = item.fontSize ?? 11;
  const padded = measure === textMetrics.measureWidth && /^\s|\s$/u.test(data) ? "\u200b" + data + "\u200b" : data;
  const advance = measure === textMetrics.estimateWidth ? estimatedAdvance(data, size) : measureRun(measure, item, padded);
  return advance + Array.from(data).length * trackingPx;
}

function printAdvance(item: TextMeasurementItem, line: string, {subscript, faces}: PrintSettings, measure: TextWidth, numberFont?: string): number {
  const size = Number(item.fontSize ?? 11);
  const text = String(line ?? "").trim();
  if (!text || !(size > 0)) return 0;
  let width = 0;
  const runs: GlyphRun[] = numberFont ? [{data: text, family: numberFont}] : lineRuns(text, faces, item.font);
  for (const {data, family, script, slant} of runs) {
    const runSize = size * (script === "_" ? subscript.size : script === "^" ? 0.72 : 1);
    const runItem = {...item, font: family, fontStyle: slant ?? item.fontStyle, fontSize: runSize, limit: 0};
    const tracking = numberFont || family === math || family === italic ? mathTracking * runSize : 0;
    width += glyphAdvance(runItem, data, tracking, measure);
  }
  const allLines = Array.isArray(item.text) ? item.text.join("") : String(item.text ?? text);
  const standaloneCircle = circled.test(text) && circled.test(
    (item.lineBreak ? allLines.split(item.lineBreak).join("") : allLines).trim());
  return Math.max(0, width * (standaloneCircle ? 1 : horizontalScale));
}

/** Print advance for locally composed labels before Vega layout. */
export function printLabelWidth(text: string, fontSize: number, font: "kice:gothic" | "kice:gothic-native" | "kice:serif" | "kice:math" = "kice:gothic"): number {
  const faces = printFaces();
  if (font === "kice:gothic-native") return glyphAdvance({font: faces.body, fontSize}, text, 0);
  return printAdvance({font: faces.roles[font] ?? faces.body, fontSize}, text, {faces, subscript: defaultSubscript}, textMetrics.width);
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
    if (settings && number && (item.font === number.marker || usesNumberFont(item, settings.faces.automatic, text))) {
      return number.optical ? printAdvance(item, text, settings, delegate, number.font)
        : measureRun(delegate, {...item, font: number.font, limit: 0}, text);
    }
    if (settings && item.font === settings.faces.native) {
      return measureRun(delegate, {...item, font: settings.faces.body, limit: 0}, text);
    }
    if (settings && item.font && settings.faces.printFamilies.has(item.font)) return printAdvance(item, text, settings, delegate);
    // A custom width callback is also called by Vega *during* truncation.
    // Passing the same limit back to its built-in function re-enters truncation.
    const builtin = delegate === textMetrics.measureWidth || delegate === textMetrics.estimateWidth;
    return measureRun(delegate, builtin && (item.limit ?? 0) > 0 ? {...item, limit: 0} : item, text);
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

function labelFace(face: string, settings: PrintSettings): {font: string; runs?: (content: string) => StyledRun[]} {
  if (face === settings.faces.native) return {font: settings.faces.body};
  const number = settings.number && face === settings.number.marker ? settings.number : undefined;
  if (number ? !number.optical : !settings.faces.printFamilies.has(face)) return {font: number?.font ?? face};
  return {
    font: number?.font ?? face,
    runs(content: string) {
      const runs = number ? [{data: content, family: number.font}] : lineRuns(content, settings.faces, face);
      return runs.map(run => styleRun(run, settings, !!number));
    }
  };
}

function labelScale(text: string) {
  return circled.test(text.trim()) ? 1 : horizontalScale;
}

/** Resolve a single live label using the same runs as SVG export, without a Vega render. */
export function labelTypesetter(font: string, preset?: TypographyPreset) {
  const settings = preset && printSettings(configureTypography({}, preset));
  const base = settings && Object.hasOwn(settings.faces.roles, font) ? settings.faces.roles[font] : font;
  return (lines: string[]) => {
    const family = settings?.number && usesNumberFont({font, text: lines}, settings.faces.automatic)
      ? settings.number.marker : base;
    const face = settings ? labelFace(family, settings) : {font};
    const scale = face.runs ? labelScale(lines.join("")) : 1;
    const rows: StyledRun[][] = lines.map(line => face.runs?.(line) ?? [{data: line, fontFamily: face.font}]);
    return {font: face.font, scale, lines: rows};
  };
}

function typeset(text: Element, settings: PrintSettings): void {
  const face = text.getAttribute("font-family");
  if (!face) return;
  const layout = labelFace(face, settings);
  if (layout.font !== face) text.setAttribute("font-family", layout.font);
  if (!layout.runs) return;
  const scale = labelScale(text.textContent ?? "");
  // Vega emits one tspan per line. Format the runs within each line before
  // making the individual baselines explicit in the exported document.
  const lines = Array.from(text.childNodes).filter(
    (child): child is Element => child.nodeType === 1 && child.localName === "tspan");
  for (const line of lines.length ? lines : [text]) {
    const content = line.textContent ?? "";
    line.textContent = "";
    for (const run of layout.runs(content)) appendRun(line, run);
  }
  if (scale !== 1) {
    // Vega translates the local origin to the text anchor before rotation/dx/dy.
    const transform = text.getAttribute("transform") ?? "";
    text.setAttribute("transform", (transform + ` scale(${scale},1)`).trim());
  }
}

function positionLines(text: Element, lines: Element[]): Element[] {
  const doc = text.ownerDocument!, block = doc.createElementNS(svgNamespace, "g");
  // The transform (including rotation about the anchor) belongs to the whole
  // label. Apply element-level opacity and accessibility metadata only once.
  const template = text.cloneNode(false) as Element;
  for (const attr of Array.from(template.attributes)) {
    if (["transform", "opacity", "class", "id", "role"].includes(attr.name) || attr.name.startsWith("aria-")) {
      block.setAttributeNodeNS(template.removeAttributeNode(attr));
    }
  }
  text.parentNode!.replaceChild(block, text);
  let baseline = 0;
  return lines.map(line => {
    const row = template.cloneNode(false) as Element;
    baseline += Number(line.getAttribute("dy") ?? 0);
    row.setAttribute("x", "0");
    row.setAttribute("y", String(baseline));
    while (line.firstChild) row.appendChild(line.firstChild);
    block.appendChild(row);
    return row;
  });
}

function setUniformFamily(text: Element): void {
  const runs = Array.from(text.children);
  const family = runs[0]?.getAttribute("font-family");
  if (family && runs.length === text.childNodes.length && runs.every(run => run.getAttribute("font-family") === family)) {
    text.setAttribute("font-family", family);
  }
}

export function applyTypography(svg: string, vegaSpec: Spec): string {
  const settings = printSettings(vegaSpec);
  const measurementMarks: unknown = isRecord(vegaSpec.usermeta) && vegaSpec.usermeta.kiceFigureMeasurementMarks;
  const names = Array.isArray(measurementMarks) ? measurementMarks : [];
  if (!names.length && (!svg.includes("<text") || (!settings && !svg.includes('<tspan x="0" dy="')))) return svg;
  const doc = new DOMParser().parseFromString(svg, "image/svg+xml");
  // Vega needs these nodes' live bounds for layout. Once positions are final,
  // omit the duplicate text from document search, copy/paste and SVG imports.
  if (names.length) {
    const layers = new Set(names.map(name => "mark-text role-mark " + name));
    for (const group of Array.from(doc.getElementsByTagNameNS(svgNamespace, "g"))) {
      if (layers.has(group.getAttribute("class") ?? "")) group.parentNode!.removeChild(group);
    }
  }
  for (const text of Array.from(doc.getElementsByTagNameNS(svgNamespace, "text"))) {
    const lines = Array.from(text.children);
    // Only the successive tspans generated by Vega carry these positions.
    const multiline = lines.length > 1 && lines.slice(1).every(line =>
      line.localName === "tspan" && line.getAttribute("x") === "0" && line.hasAttribute("dy"));
    if (settings) typeset(text, settings);
    // Some native SVG readers ignore x/dy on tspans, stacking or concatenating
    // the lines. An editable text element per baseline works in those readers.
    for (const row of multiline ? positionLines(text, lines) : [text]) setUniformFamily(row);
  }
  if (settings) {
    for (const text of Array.from(doc.getElementsByTagNameNS(svgNamespace, "text"))) positionScriptRuns(text, glyphAdvance);
  }
  return new XMLSerializer().serializeToString(doc);
}

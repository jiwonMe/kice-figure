import assert from "node:assert/strict";
import test from "node:test";
import {DOMParser, type Document, type Element} from "@xmldom/xmldom";
import {parse, textMetrics, View, type Bounds, type Spec, type TextEncodeEntry,
  type TextMark, type TextMeasurementItem, type TextWidth} from "vega";
import {sceneRoot} from "../scene.js";
import {compileFigure, renderSVG} from "../../src/index.js";
import type {FigureSpec, TypographyPreset} from "../../src/types.js";
import {applyTypography, configureTypography, withTypographyMeasurement} from "../../src/print/typography.js";

const documentOf = (svg: string) => new DOMParser().parseFromString(svg, "image/svg+xml");
const elements = (node: Document | Element, tag: string) => Array.from(node.getElementsByTagName(tag));

function attribute(node: Element, name: string): string {
  const value = node.getAttribute(name);
  assert.ok(value !== null, "Expected " + name + " on " + node.tagName);
  return value;
}

function printFont(spec: Spec): string {
  const font = spec.config?.text?.font;
  assert.ok(typeof font === "string");
  return font;
}

function textMark(value: string | string[], extra: TextEncodeEntry = {}): TextMark {
  return {type: "text", encode: {update: {text: {value}, ...extra}}};
}

async function render(spec: Spec): Promise<string> {
  const view = new View(parse(spec), {renderer: "none"});
  try {
    return await view.toSVG();
  } finally {
    view.finalize();
  }
}

test("isolated fullwidth punctuation in a footnote uses the same face as a Korean caption", async () => {
  const svg = await renderSVG(compileFigure({figureVersion:1, page:{width:130,height:46},
    marks:["＊＊","＊각주","（", "）","값＝기온－평균","＜＋＞"].map((v,i)=>textMark(v,{x:{value:i*32},y:{value:25}}))}));
  const spans = elements(documentOf(svg),"tspan");
  for (const label of ["＊＊","＊각주","（","）","값＝기온－평균","＜＋＞"]) {
    const run=spans.find((el)=>el.textContent===label);
    assert.ok(run,label);
    assert.doesNotMatch(attribute(run,"font-family"),/Latin Modern/);
  }
});

test("static SVG retains Vega's laid-out labels and author-hidden text without duplicate measuring layers", async () => {
  const figure: FigureSpec = {
    figureVersion: 1, width: 320, height: 200,
    data: [{name: "rows", values: [{id: "A", n: 2, m: 3}]}],
    scales: [{name: "slot", type: "band", domain: ["A"], range: [0, 100]},
      {name: "value", type: "linear", domain: [0, 5], range: [0, 80]}],
    marks: [
      {type: "sarcomere", x: 15, y: 20, width: 100, height: 40, thin: .4, thick: .6, endLabels: ["왼끝", "오른끝"]},
      {type: "group", marks: [
        {type: "barSeries", from: {data: "rows"}, category: {scale: "slot", field: "id"}, valueScale: "value",
          series: [{field: "n", label: "화학 제품"}, {field: "m", label: "기타"}], legend: {x: 10, y: 80}},
        {type: "table", x: 10, y: 20, columns: [{width: 24}],
          rows: [{cells: [{text: "긴 문자열", fit: true}]}, {cells: [{text: "가", font: "serif", fit: true}]}]},
        {type: "ordinalCube", x: 60, y: 80, size: 30, from: {data: "rows"},
          xField: "n", yField: "n", zField: "m", labelField: "id",
          legend: {x: 150, y: 10, width: 130, criteria: {x: "높은 값", y: "기준", z: "값의 차이"}}}
      ]},
      {...textMark("저자 메모", {opacity: {value: 0}}), name: "__kice_endText_0", aria: false, interactive: false}
    ]
  };
  const spec = compileFigure(figure);
  const live = elements(documentOf(await render(spec)), "text");
  const saved = elements(documentOf(await renderSVG(JSON.parse(JSON.stringify(spec)))), "text");
  assert.ok(live.length > saved.length);
  assert.deepEqual(saved.map(label => label.toString()), live
    .filter(label => label.getAttribute("opacity") !== "0" || label.textContent === "저자 메모")
    .map(label => label.toString()));
  for (const label of ["왼끝", "오른끝", "화학 제품", "기타", "긴 문자열", "가", "저자 메모"]) {
    assert.equal(saved.filter(node => node.textContent === label).length, 1, label);
  }
});

test("print typography compiles to standard Vega families and preserves author overrides", async () => {
  const original: Spec = {
    width: 140, height: 40, usermeta: {edition: 5},
    config: {text: {fill: "navy"}, style: {"guide-title": {font: "Georgia"}}},
    data: [{name: "sample", values: [{font: "kice:serif"}]}],
    marks: [{type: "group", marks: [
      textMark("(가)", {font: {value: "kice:serif"}}),
      textMark("수학", {font: [{test: "true", value: "kice:math"}, {value: "Georgia"}]})
    ]}]
  };
  const spec = configureTypography(original, "kice-print");
  assert.deepEqual(spec.usermeta, {edition: 5, kiceFigureTypography: "kice-print"});
  const style = spec.config?.style;
  assert.ok(style && spec.config?.text);
  assert.equal(style["guide-title"].font, "Georgia");
  assert.equal(spec.config.text.fill, "navy");
  assert.match(printFont(spec), /^SM JGothic10 Std, AppleGothic, Pretendard,/);
  assert.match(String(style["guide-label"].font), /^SM JGothic10 Std, AppleGothic, Pretendard,/);
  const group = spec.marks?.[0];
  assert.ok(group?.type === "group" && group.marks);
  const [serif, math] = group.marks;
  assert.ok(serif.type === "text" && math.type === "text");
  const serifFont = serif.encode?.update?.font;
  const mathFonts = math.encode?.update?.font;
  assert.ok(serifFont && "value" in serifFont && Array.isArray(mathFonts));
  assert.match(String(serifFont.value), /^SM JMyungJo Std,/);
  assert.ok("value" in mathFonts[0] && "value" in mathFonts[1]);
  assert.match(String(mathFonts[0].value), /^Latin Modern Math,/);
  assert.equal(mathFonts[1].value, "Georgia");
  assert.deepEqual(spec.data, [{name: "sample", values: [{font: "kice:serif"}]}]);
  const originalGroup = original.marks?.[0];
  assert.ok(originalGroup?.type === "group" && originalGroup.marks?.[0].type === "text");
  assert.deepEqual(originalGroup.marks[0].encode?.update?.font, {value: "kice:serif"});
  assert.match(await render(spec), /font-family="SM JMyungJo Std,/);
});

test("gothicFont selects the document's Hangul face without changing math, numbers or handwriting", async () => {
  await Promise.all(["Toss Product Sans", "Pretendard"].map(async gothicFont => {
    const spec = compileFigure({figureVersion: 1, page: {width: 400, height: 100},
      typography: {preset: "kice-print", gothicFont, numberFont: "Georgia"},
      marks: [textMark("농도 2"), textMark("제목", {font: {value: "kice:gothic"}}),
        textMark("42"), textMark("손글씨", {font: {value: "Nanum GgocNaeEum"}})]});
    const [mixed, title, digits, handwriting] = elements(documentOf(await renderSVG(JSON.parse(JSON.stringify(spec)))), "text");
    const [hangul, math] = elements(mixed, "tspan");
    assert.equal(attribute(hangul, "font-family").split(",")[0], gothicFont);
    assert.match(attribute(math, "font-family"), /^Latin Modern Math,/);
    assert.equal(attribute(title, "font-family").split(",")[0], gothicFont);
    assert.equal(attribute(digits, "font-family"), "Georgia");
    assert.equal(attribute(handwriting, "font-family"), "Nanum GgocNaeEum");
  }));
  assert.throws(() => compileFigure({figureVersion: 1, typography: {preset: "kice-print", gothicFont: " "}}), TypeError);
});

test("native-width text follows the document face without altering regular labels or exposing Vega markers", async () => {
  const spec = compileFigure({figureVersion: 1, page: {width: 400, height: 100},
    typography: {preset: "kice-print", gothicFont: "AppleGothic", numberFont: "Georgia"},
    marks: [textMark("축 12", {font: {value: "kice:gothic-native"}}), textMark("축 12"),
      {type: "group", marks: [textMark("열 1\n열 2", {font: {value: "kice:gothic-native"}, lineBreak: {value: "\n"}})]},
      textMark("23")]});
  const svg = await renderSVG(JSON.parse(JSON.stringify(spec)));
  assert.doesNotMatch(svg, /KICE Figure Gothic|kice:gothic-native/);
  const [native, regular, row1, row2, digits] = elements(documentOf(svg), "text");
  for (const label of [native, row1, row2]) {
    assert.match(attribute(label, "font-family"), /^AppleGothic, SM JGothic10 Std,/);
    assert.doesNotMatch(label.getAttribute("transform") ?? "", /scale/);
    assert.equal(elements(label, "tspan").length, 0);
  }
  assert.equal(native.textContent, "축 12");
  assert.match(attribute(regular, "transform"), /scale\(0\.92,1\)/);
  assert.equal(attribute(digits, "font-family"), "Georgia");
});

test("Gothic Hangul, serif identifiers and math numerals use their own runs in SVG", async () => {
  const spec = configureTypography({width: 140, height: 50,
    marks: [textMark("(가) 농도 34.8% ㉠Ⅰ"), textMark("㉠"),
      textMark("자유 A", {font: {value: "Georgia"}}), textMark("(％)")]
  }, "kice-print");
  const originalSvg = await render(spec);
  const [mixed, circled, explicit, unit] = elements(documentOf(applyTypography(originalSvg, spec)), "text");
  const runs = elements(mixed, "tspan");
  function runFor(value: string): Element {
    const run = runs.find(run => run.textContent?.includes(value));
    assert.ok(run, "Expected a glyph run containing " + value);
    return run;
  }
  assert.match(attribute(runFor("(가)"), "font-family"), /^SM JMyungJo Std,/);
  assert.match(attribute(runFor("㉠"), "font-family"), /^SM JMyungJo Std,/);
  assert.match(attribute(runFor("Ⅰ"), "font-family"), /^SM JMyungJo Std,/);
  assert.match(attribute(runFor("농도"), "font-family"), /^SM JGothic10 Std, AppleGothic, Pretendard,/);
  assert.equal(runFor("농도").hasAttribute("baseline-shift"), false);
  assert.match(attribute(runFor("34.8%"), "font-family"), /^Latin Modern Math,/);
  assert.match(attribute(elements(unit, "tspan")[0], "font-family"), /^SM JGothic10 Std,/);
  assert.equal(runFor("34.8%").getAttribute("letter-spacing"), "-0.03em");
  assert.match(attribute(mixed, "transform"), /scale\(0.92,1\)$/);
  assert.doesNotMatch(attribute(circled, "transform"), /scale/);
  assert.match(attribute(circled, "font-family"), /^SM JMyungJo/);
  assert.equal(mixed.textContent, "(가) 농도 34.8% ㉠Ⅰ");
  assert.equal(explicit.toString(), elements(documentOf(originalSvg), "text")[2].toString());
});

test("rotated multiline text retains its anchor and line positions while setting italic subscripts", async () => {
  const spec = configureTypography({width: 100, height: 100, marks: [
    textMark(["X_{a}Y", "YZ_{b}", "X_{b}Z", "*a*^2", "질량 *m*"], {
      x: {value: 30}, y: {value: 42}, angle: {value: 26}, align: {value: "center"},
      font: {value: "kice:math"}, lineHeight: {value: 13}
    })
  ]}, "kice-print");
  const raw = await render(spec);
  const [before] = elements(documentOf(raw), "text");
  const output = documentOf(applyTypography(raw, spec));
  const transform = attribute(before, "transform") + " scale(0.92,1)";
  const block = elements(output, "g").find(group => group.getAttribute("transform") === transform)!;
  const lines = Array.from(block.children);
  assert.deepEqual(lines.map(line => line.textContent), ["X𝑎Y", "YZ𝑏", "X𝑏Z", "𝑎2", "질량 m"]);
  assert.equal(attribute(lines[4], "text-anchor"), "middle");
  assert.equal(attribute(lines[4], "y"), "52");
  for (const [index, line] of lines.slice(0, 4).entries()) {
    const runs = elements(line, "text");
    const script = runs[1];
    assert.match(attribute(script, "font-family"), /^Latin Modern Math/);
    assert.ok(parseFloat(attribute(script, "font-size")) < parseFloat(attribute(runs[0], "font-size")));
    assert.ok(index === 3 ? Number(attribute(script, "y")) < Number(attribute(runs[0], "y"))
      : Number(attribute(script, "y")) > Number(attribute(runs[0], "y")));
  }
  const mixedItalic = elements(lines[4], "tspan").find(span => span.textContent === "m");
  assert.ok(mixedItalic);
  assert.equal(mixedItalic.getAttribute("font-style"), "italic");
  assert.match(attribute(mixedItalic, "font-family"), /^STIX Two Text,/);
});

test("each line retains its editable text, right anchor and spacing through an empty line", async () => {
  const native: Spec = {marks: [textMark(["하나", "", "셋"], {font: {value: "Georgia"},
    x: {value: 90}, y: {value: 17}, align: {value: "right"}, lineHeight: {value: 18.5},
    description: {value: "세 줄"}}), textMark("기존 글꼴", {font: {value: "Georgia"}})]};
  for (const spec of [native, configureTypography(native, "kice-print")]) {
    const raw = documentOf(await render(spec));
    const output = documentOf(await renderSVG(spec));
    const [first, empty, last, single] = elements(output, "text");
    assert.deepEqual([first, empty, last].map(line => [line.textContent, line.getAttribute("x"), line.getAttribute("y")]),
      [["하나", "0", "0"], ["", "0", "18.5"], ["셋", "0", "37"]]);
    const block = first.parentNode as Element;
    assert.equal(attribute(block, "transform"), attribute(elements(raw, "text")[0], "transform"));
    assert.equal(attribute(block, "aria-label"), "세 줄");
    for (const line of [first, empty, last]) {
      assert.equal(attribute(line, "text-anchor"), "end");
      assert.equal(attribute(line, "font-family"), "Georgia");
      assert.equal(line.getAttribute("aria-label"), null);
    }
    assert.equal(single.toString(), elements(raw, "text")[1].toString());
  }
});

test("native Vega bypasses typography and unsupported presets report an error", async () => {
  const native = {width: 100, height: 20, marks: [textMark("X_{a}Y")]};
  assert.equal(configureTypography(native), native);
  assert.throws(() => configureTypography(native, "unknown" as TypographyPreset), /typography/);
  const svg = await render(native);
  assert.equal(applyTypography(svg, native), svg);
});

test("a print view uses the same glyph runs for SVG and measured advance", async () => {
  const spec = configureTypography({}, "kice-print");
  const item = {font: printFont(spec), fontSize: 20};
  const original = textMetrics.width;
  const calls: [string, string, number][] = [];
  const hook: TextWidth = (run, value) => {
    assert.ok(run.font && run.fontSize !== undefined);
    calls.push([run.font.split(",")[0], value, run.fontSize]);
    return Array.from(value).length * run.fontSize;
  };
  textMetrics.width = hook;
  try {
    await withTypographyMeasurement(spec, async () => {
      const value = textMetrics.width(item, "농도 X_{a}");
      assert.deepEqual(calls, [
        ["SM JGothic10 Std", "농도 ", 20], ["Latin Modern Math", "X", 20],
        ["STIX Two Text", "a", 20 * 0.72]
      ]);
      assert.ok(Math.abs(value - (60 + 20 * 0.97 + 14.4 * 0.97) * 0.92) < 1e-8);
      assert.equal(textMetrics.width(item, ""), 0);
      assert.equal(textMetrics.width({...item, font: "Georgia"}, "*a*"), 60);
      assert.equal(textMetrics.width(item, "㉠"), 20);
      await withTypographyMeasurement({}, () => assert.equal(textMetrics.width, hook));
    });
    assert.equal(textMetrics.width, hook);
  } finally {
    textMetrics.width = original;
  }
});

test("canvas measures a family containing a number independently of the preceding font", async t => {
  if (textMetrics.width !== textMetrics.measureWidth) return t.skip("Canvas measurement is unavailable");
  const font = '"Uninstalled Font, 2", Bodoni 72, serif';
  const quoted = '"Uninstalled Font, 2", "Bodoni 72", serif';
  for (const [index, size] of [37.125, 42.125].entries()) {
    const settings = configureTypography({marks: [textMark("XYZ", {font: {value: font}})]}, "kice-print");
    const item = {font, fontSize: size};
    const expected = textMetrics.measureWidth({...item, font: quoted}, "XYZ");
    textMetrics.measureWidth({font: "monospace", fontSize: 6 + index}, "warm canvas " + index);
    const actual = await withTypographyMeasurement(settings, () => textMetrics.width(item, "XYZ"));
    assert.equal(actual, expected);
    assert.equal(attribute(elements(documentOf(await renderSVG(settings)), "text")[0], "font-family"), font);
  }
});

test("numberFont applies to complete numeric labels after data encodings and font overrides resolve", async () => {
  const font = "Times New Roman, serif";
  const spec = configureTypography({
    data: [{name: "rows", values: [{n: 1250}, {n: 10}]}],
    marks: [{type: "group", marks: [
      {type: "text", from: {data: "rows"}, encode: {update: {text: {field: "n"}}}},
      textMark("−1,234.5%"), textMark(["+2", ".5"]), textMark("농도 2.5%"),
      textMark("X_2"), textMark("㉠Ⅰ"), textMark("12345", {font: {value: "kice:math"}}),
      textMark("40", {font: [{test: "true", value: "Georgia"}, {value: "kice:math"}]}),
      textMark("12345", {limit: {value: 8}}), textMark("12345개", {limit: {value: 8}})
    ]}]
  }, {preset: "kice-print", numberFont: font});
  const doc = documentOf(await renderSVG(spec));
  const marks = elements(doc, "g").filter(mark => mark.getAttribute("class")?.includes("mark-text"));
  const [data, number, twoLines, mixed, formula, circled, mathMark, override, shortNumber, shortUnit] = marks;
  for (const group of [data, number, twoLines, shortNumber]) {
    for (const node of elements(group, "text")) {
      assert.equal(attribute(node, "font-family"), font);
      assert.doesNotMatch(node.getAttribute("transform") ?? "", /scale/);
    }
  }
  assert.deepEqual(elements(twoLines, "text").map(line => line.textContent), ["+2", ".5"]);
  assert.match(shortNumber.textContent!, /…/);
  assert.match(attribute(elements(mixed, "tspan")[0], "font-family"), /^SM JGothic10 Std,/);
  assert.match(attribute(elements(formula, "text")[1], "font-family"), /^Latin Modern Math/);
  assert.match(attribute(elements(circled, "text")[0], "font-family"), /^SM JMyungJo/);
  assert.match(attribute(elements(mathMark, "text")[0], "font-family"), /^Latin Modern Math/);
  assert.match(attribute(elements(mathMark, "text")[0], "transform"), /scale/);
  assert.equal(attribute(elements(override, "text")[0], "font-family"), "Georgia");
  assert.notEqual(attribute(elements(shortUnit, "text")[0], "font-family"), font);
  const alias = configureTypography({marks: [textMark("24")]}, {preset: "kice-print", numberFont: "kice:serif"});
  const [aliased] = elements(documentOf(await renderSVG(alias)), "text");
  assert.match(attribute(aliased, "font-family"), /^SM JMyungJo Std,/);
  assert.doesNotMatch(attribute(aliased, "transform"), /scale/);
  const optical = configureTypography({marks: [textMark("24")]},
    {preset: "kice-print", numberFont: {font: "kice:serif", metrics: "print"}});
  const [condensed] = elements(documentOf(await renderSVG(optical)), "text");
  assert.equal(attribute(condensed, "font-family"), attribute(aliased, "font-family"));
  assert.match(attribute(condensed, "transform"), /scale\(0.92,1\)/);
  assert.equal(attribute(elements(condensed, "tspan")[0], "letter-spacing"), "-0.03em");
  const measure = (spec: Spec) => withTypographyMeasurement(spec, () =>
    textMetrics.width({font: printFont(spec), fontSize: 20, text: "24"}, "24"));
  const saved = textMetrics.width;
  try {
    textMetrics.width = item => { assert.match(item.font!, /^SM JMyungJo Std,/); return 26; };
    assert.equal(await measure(alias), 26);
    assert.equal(await measure(optical), (26 - 2 * 20 * 0.03) * 0.92);
  } finally { textMetrics.width = saved; }
  for (const numberFont of ["", " ", 3, null, {font, metrics: "other"}, {font}, {font, metrics: "print", size: 15}]) {
    assert.throws(() => configureTypography({}, {preset: "kice-print", numberFont} as TypographyPreset), /numberFont/);
  }
});

test("numeric guide labels and their Vega bounds use the same native font as explicit labels", async () => {
  const font = "Georgia";
  const spec: Spec = {width: 200, height: 50, scales: [{name: "x", type: "linear", domain: [0, 200], range: "width"}],
    axes: [{orient: "bottom", scale: "x", values: [0, 100, 200]}]};
  const automaticSpec = configureTypography(spec, {preset: "kice-print", numberFont: font});
  const explicitSpec = configureTypography({...spec, config: {axis: {labelFont: font}}}, "kice-print");
  async function bounds(configured: Spec): Promise<number[][]> {
    const view = new View(parse(configured), {renderer: "none"});
    try {
      await withTypographyMeasurement(configured, () => view.runAsync());
      const root = sceneRoot(view);
      const axis = root.items[0].items.find(s => s.role === "axis");
      const labels = axis?.items[0].items.find(s => s.role === "axis-label");
      assert.ok(labels);
      return labels.items.map(({bounds: b}) => [b.x1, b.y1, b.x2, b.y2]);
    } finally { view.finalize(); }
  }
  assert.deepEqual(await bounds(automaticSpec), await bounds(explicitSpec));
  const labels = elements(documentOf(await renderSVG(automaticSpec)), "text");
  assert.deepEqual(labels.map(label => attribute(label, "font-family")), [font, font, font]);
});

test("dependent label backgrounds and unit positions follow the selected numeric metrics", async () => {
  const figure = (numberFont: string | {font: string; metrics: "native" | "print"}, explicit = false): FigureSpec => ({
    figureVersion: 1, page: {width: 200, height: 40}, typography: {preset: "kice-print", numberFont},
    marks: [
      {name: "digits", type: "text", encode: {update: {text: {value: "250"}, x: {value: 10}, y: {value: 20},
        ...(explicit ? {font: {value: "Georgia"}} : {})}}},
      {name: "paper", type: "rect", anchor: {mark: "digits", at: "bounds", padding: 1}},
      {name: "suffix", type: "text", anchor: {mark: "digits", gap: 2}, encode: {update: {text: {value: "명"}}}}
    ]
  });
  async function geometry(doc: FigureSpec) {
    const groups = elements(documentOf(await renderSVG(compileFigure(doc))), "g");
    const mark = (name: string) => groups.find(g => g.getAttribute("class")?.endsWith(" " + name))!;
    return [attribute(elements(mark("paper"), "path")[0], "d"), attribute(elements(mark("suffix"), "text")[0], "transform")];
  }
  const expected = await geometry(figure("Georgia", true));
  assert.deepEqual(await geometry(figure({font: "Georgia", metrics: "native"})), expected);
  const printed = await geometry(figure({font: "Georgia", metrics: "print"}));
  assert.notEqual(printed[0], expected[0]);
  assert.notEqual(printed[1], expected[1]);
});

test("concurrent documents keep their own subscript size and vertical offset", async () => {
  const figure = {width: 100, height: 50, marks: [textMark("X_{a}Y")]};
  const base = configureTypography(figure, "kice-print");
  const fine = configureTypography(figure, {preset: "kice-print", subscript: {size: 0.55, dropEm: 0.12}});
  assert.deepEqual(base.usermeta, {kiceFigureTypography: "kice-print"});
  assert.deepEqual(configureTypography({}, {preset: "kice-print", subscript: {dropEm: 0.1}})
    .usermeta, {kiceFigureTypography: "kice-print", kiceFigureSubscript: {size: 0.72, dropEm: 0.1}});
  for (const subscript of [{size: -1}, {size: 0}, {size: Infinity}, {dropEm: -0.1}, {dropEm: NaN}, null]) {
    assert.throws(() => configureTypography({}, {preset: "kice-print", subscript} as TypographyPreset), /subscript/);
  }
  const item = {font: printFont(base), fontSize: 26};
  const original = textMetrics.width;
  textMetrics.width = textMetrics.estimateWidth;
  try {
    const outputs = await Promise.all([base, fine].map(spec => withTypographyMeasurement(spec, async () => {
      await new Promise(resolve => setImmediate(resolve));
      const width = textMetrics.width(item, "X_{a}Y");
      assert.equal(width, textMetrics.width(item, "X_aY"));
      const svg = applyTypography(await render(spec), spec);
      const sub = elements(documentOf(svg), "text").find(el => el.textContent === "𝑎");
      assert.ok(sub);
      return [width, parseFloat(attribute(sub, "font-size")), Number(attribute(sub, "y"))] as const;
    })));
    assert.ok(outputs[0][0] > outputs[1][0]);
    assert.ok(Math.abs(outputs[0][1] - 11 * .72) < .001);
    assert.ok(Math.abs(outputs[1][1] - 11 * .55) < .001);
    assert.ok(outputs[0][2] > outputs[1][2]);
    assert.equal(textMetrics.width, textMetrics.estimateWidth);
  } finally {
    textMetrics.width = original;
  }
});

test("Vega can truncate print-view labels and native-view labels concurrently", async () => {
  const raw = {width: 100, height: 50, marks: [
    textMark("1234567890123456", {limit: {value: 32}}),
    textMark("ABCDEFGHIJKLMNO", {font: {value: "Georgia"}, limit: {value: 32}})
  ]};
  const print = configureTypography(raw, "kice-print");
  const native = await render(raw);
  const [a,b] = await Promise.all([withTypographyMeasurement(print, () => render(print)), render(raw)]);
  assert.equal(native, b);
  for (const node of elements(documentOf(a), "text")) assert.match(node.textContent ?? "", /…$/u);
});

test("axis and legend bounds reserve the measured formula width", async t => {
  const domain = ["X_{a}Y"];
  const spec = configureTypography({
    width: 100, height: 60,
    scales: [
      {name: "x", type: "band", domain, range: "width"},
      {name: "ink", type: "ordinal", domain, range: ["#333"]}
    ],
    axes: [{scale: "x", orient: "bottom", labelFontSize: 25}],
    legends: [{fill: "ink", labelFontSize: 25}]
  }, "kice-print");
  const view = new View(parse(spec), {renderer: "none"});
  t.after(() => view.finalize());
  await withTypographyMeasurement(spec, async () => {
    await view.runAsync();
    interface MeasuredNode extends TextMeasurementItem {
      bounds: Bounds;
      items?: MeasuredNode[];
      mark?: {role: string};
    }
    const labels: MeasuredNode[] = [];
    function visit(item: MeasuredNode): void {
      if (item.text === domain[0]) labels.push(item);
      item.items?.forEach(visit);
    }
    visit(sceneRoot(view));
    assert.deepEqual(labels.map(label => label.mark?.role).sort(), ["axis-label", "legend-label"]);
    for (const label of labels) {
      assert.ok(Math.abs(label.bounds.width() - textMetrics.width(label, "X_aY")) < 0.001);
    }
  });
});
test("spaced footnote stars stay visible alongside italic variables", async () => {
  const figure: FigureSpec = {
    figureVersion: 1,
    page: {width: 430, height: 100},
    typography: "kice-print",
    marks: ["* * 사업체가 2개 이하인 경우에는 제외함.", "* 가로축 *x*의 단위", "* * * 기타"].map((v, i) =>
      textMark(v, {x: {value: 4}, y: {value: i * 28 + 20}})),
  };
  const labels = elements(documentOf(await renderSVG(compileFigure(figure))), "text");
  assert.deepEqual(labels.map((label) => label.textContent), [
    "* * 사업체가 2개 이하인 경우에는 제외함.", "* 가로축 x의 단위", "* * * 기타",
  ]);
  assert(elements(labels[1], "tspan").some((s) => s.textContent === "x" && s.getAttribute("font-style") === "italic"));
});

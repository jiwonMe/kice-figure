import test from "node:test";
import assert from "node:assert/strict";
import {formatCardText} from "../../src/diagrams/card-text.js";
import {cardLayout, makeExamCard} from "../../src/diagrams/card-layout.js";
import {compileFigureInput} from "../../src/compile.js";
import {renderSVG} from "../../src/index.js";
import {textAlignmentMode, type TextSources} from "../../src/print/text-source.js";
test("card text reflows by width, preserves intentional breaks and keeps answer boxes atomic", () => {
  const m = makeExamCard(120, 120);
  const text = "이 사건은 [[(가)]]에서 일어났다.\n두 번째 단서";
  const small = cardLayout({...m, width: 108}, text, 16);
  const wide = cardLayout({...m, width: 500}, text, 16);
  assert.equal(wide.rows.length, 2);
  assert.ok(small.rows.length > 2 && small.height > wide.height);
  assert.deepEqual(
    small.rows.flatMap((l) => l.runs.filter((q) => q.blank).map((q) => q.text)),
    ["(가)"],
  );
  const one = cardLayout({...m, width: 90, wrap: false}, "수도와 주변 지역의 관계");
  assert.equal(one.rows.length, 1);
  assert.ok(one.width > 90);
  const literal = cardLayout(m, "보통 [괄호]와 (가)");
  assert.equal(
    literal.rows[0].runs.some((q) => q.blank),
    false,
  );
});
test("formatting a phrase toggles in place, wraps the underline, and preserves math subscripts", async () => {
  assert.equal(formatCardText("앞 [[정답]] 뒤", 0, 5, "underline").text, "__앞 정답__ 뒤");
  assert.equal(formatCardText("앞 [[정답]] 뒤", 5, 10, "underline").text, "앞 __정답 뒤__");
  const first = formatCardText("㉠ 사건 다음 x_1", 0, 4, "underline");
  assert.equal(first.text, "__㉠ 사건__ 다음 x_1");
  assert.equal(formatCardText(first.text, first.start, first.end, "underline").text, "㉠ 사건 다음 x_1");
  assert.equal(formatCardText(first.text, first.start, first.end, "blank").text, "[[㉠ 사건]] 다음 x_1");
  const small = cardLayout({width: 56}, "__나라의 수도__에 [[A]]", 16);
  assert.ok(small.rows.filter((r) => r.runs.some((s) => s.underline)).length >= 2);
  assert.equal(small.rows.flatMap((r) => r.runs.filter((s) => s.underline).map((s) => s.text)).join(""), "나라의수도");
  const m = {...makeExamCard(150, 85), text: first.text};
  const svg = await renderSVG(compileFigureInput({figureVersion: 1, page: {width: 350, height: 200}, marks: [m]}));
  assert.match(svg, /사건/);
  assert.doesNotMatch(svg, /__|NaN|Infinity/);
});
test("word gaps, answer padding and justified lines are measured before wrapping", () => {
  const card = {width: 156, paddingX: 8};
  const lines = cardLayout({...card, align: "justify"}, "도시 [[A]]와 수도\n마지막 줄", 16);
  const [first, last] = lines.rows;
  assert.ok(first.runs[1].gap > 0 && first.runs[2].gap > 0);
  assert.equal(first.width, 140);
  const margin = {...card, paddingX: 30, paddingRight: 7};
  const inset = cardLayout(margin, "가", 16);
  assert.equal(inset.rows[0].x, -48);
  const far = cardLayout({...margin, align: "right"}, "가", 16).rows[0];
  assert.equal(far.x + far.width, 71);
  const mid = cardLayout({...margin, align: "center"}, "가", 16).rows[0];
  assert.equal(mid.x + mid.width / 2, 11.5);
  assert.ok(last.width < 140);
  const natural = cardLayout({...card, width: 300}, "서쪽 동쪽", 16);
  const unspaced = cardLayout({...card, width: 300}, "서쪽동쪽", 16);
  assert.ok(natural.rows[0].width > unspaced.rows[0].width + 2);
  assert.equal(cardLayout({...card, width: unspaced.rows[0].width + 17}, "서쪽 동쪽", 16).rows.length, 2);
});
test("bare title brackets around an inline answer stay on a CJK print face", async () => {
  const m = {...makeExamCard(200, 80), text: "〈[[(가)]]〉"};
  const svg = await renderSVG(compileFigureInput({figureVersion: 1, page: {width: 400, height: 220}, marks: [m]}));
  for (const ch of ["〈", "〉"]) {
    const run = svg.match(new RegExp("<tspan[^>]*>" + ch + "</tspan>"))?.[0];
    assert.ok(run && /JGothic|AppleGothic/.test(run), run);
    assert.doesNotMatch(run, /Latin Modern/);
  }
});

test("boxed fragments and badge resolve back to separate editable source fields", async () => {
  const m = {...makeExamCard(260, 130), text: "[[A]]는 항구가 있다.\n[[B]]는 제철소가 있다."};
  const doc = {figureVersion: 1, page: {width: 550, height: 340}, marks: [m]};
  const labels: TextSources = new Map();
  const spec = compileFigureInput(doc, undefined, labels);
  const parts = [...labels.values()];
  assert.ok(parts.some((q) => q.join("/") === "marks/0/badge"));
  assert.ok(parts.filter((q) => q.join("/") === "marks/0/text" && textAlignmentMode(q) === "block").length >= 4);
  const svg = await renderSVG(spec);
  assert.doesNotMatch(svg, /NaN|Infinity|\[\[|<image/);
  assert.match(svg, /항구/);
});
test("a first-line heading uses a separate size and gap, keeps the body editable and clears the leader", async () => {
  const m = {
    ...makeExamCard(300, 130),
    width: 195,
    titleSize: 22,
    titleGap: 8,
    titleAlign: "center" as const,
    titleRule: true,
    text: "10대\n[[A]]에서 활동함.",
    connector: "dashed" as const,
    leaderHalo: 1.4,
    pointer: {x: -140, y: 60, radius: 3, strokeWidth: 1.2},
  };
  const layout = cardLayout(m, m.text, 16);
  assert.equal(layout.title?.size, 22);
  assert.ok(layout.title && layout.titleGrip && layout.dividerY != null);
  assert.equal(layout.title.runs[0].text, "10대");
  assert.ok(layout.title.y < layout.dividerY && layout.dividerY < layout.rows[0].y);
  assert.equal(layout.titleGrip.gap, 8);
  assert.equal(layout.rows.length, 1);
  assert.ok(layout.rows[0].runs[0].blank);
  const larger = cardLayout({...m, titleGap: 20}, m.text, 16);
  assert.ok(Math.abs(larger.height - layout.height - 12) < 1e-6);
  assert.ok(Math.abs(larger.titleGrip!.y - layout.titleGrip.y - 6) < 1e-6);
  const one = cardLayout(m, "10대\r\n행적", 16, {lines: ["동경 10°"], size: 12});
  assert.equal(one.title?.runs[0].text, "10대");
  assert.ok(one.footerRows![0].y > one.rows[0].y);
  const solo = cardLayout(m, "시대", 16);
  assert.equal(solo.title?.y, 0);
  assert.equal(solo.rows.length, 0);
  assert.equal(solo.titleGrip, undefined);
  assert.equal(solo.dividerY, undefined);
  const sources: TextSources = new Map();
  const spec = compileFigureInput({figureVersion: 1, page: {width: 600, height: 360}, marks: [m]}, undefined, sources);
  const svg = await renderSVG(spec);
  assert.match(svg.replace(/<[^>]+>/g, ""), /10대A에서 활동함/);
  assert.match(svg, /stroke-width="4"/);
  assert.match(svg, /stroke-dasharray/);
  assert.doesNotMatch(svg, /NaN|Infinity|\[\[/);
  assert.ok(
    [...sources.values()].filter((p) => p.join("/") === "marks/0/text" && textAlignmentMode(p) === "block").length >= 3,
  );
});
test("hard line fitting reduces gaps first and preserves badge clearances, inline answers and automatic wrapping", () => {
  const c = {width: 560, wrap: false, align: "justify" as const, paddingX: 5, blankWidth: 46};
  const text = "[[A]]에서 __외교 사절__로 파견됨.";
  const nat = cardLayout(c, text, 18).rows[0];
  const short = cardLayout({...c, width: nat.width + 9, fitLines: true}, text, 18);
  assert.ok(short.rows[0].width < nat.width);
  assert.equal(short.rows[0].inkSize, undefined);
  const width = nat.width - nat.runs.reduce((total, r) => total + r.gap, 0) + 5;
  const fit = cardLayout({...c, width, fitLines: true}, text, 18);
  assert.ok(Math.abs(fit.width - width) < 0.01);
  assert.ok(fit.rows[0].inkSize && fit.rows[0].inkSize < 18);
  assert.equal(fit.rows[0].runs[0].width, 46);
  assert.ok(fit.rows[0].runs.some((run) => run.underline));
  const tiny = cardLayout({...c, width: 45, fitLines: true}, text, 18);
  assert.ok(tiny.width > 45);
  assert.equal(tiny.rows[0].inkSize, 18 * 0.8);
  const auto = {...c, width: 94, wrap: true};
  assert.deepEqual(cardLayout({...auto, fitLines: true}, text, 18), cardLayout(auto, text, 18));
  const b = cardLayout({...c, width, fitLines: true, badge: "1", badgeX: 12, badgeY: 12}, text + "\n끝", 18);
  assert.ok(b.rows[0].x > b.rows[1].x);
  assert.equal(b.rows[1].inkSize, undefined);
});

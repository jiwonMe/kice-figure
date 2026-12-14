import assert from "node:assert/strict";
import test from "node:test";
import {operationGuide, signature} from "../../src/assistant/guide.js";
import {applyResult, parseResult} from "../../src/assistant/patch.js";
import {requestBody} from "../../src/assistant/protocol.js";
import {relatedPresets} from "../../src/assistant/native.js";
import type {FigureSpec} from "../../src/types.js";
const blank: FigureSpec = {figureVersion: 1, page: {width: 660, height: 353}, marks: []};
const create = (kind: string) =>
  kind === "fraction"
    ? {type: "fraction", x: 45, y: 35, numerator: "가", denominator: "나"}
    : kind === "trajectory"
      ? {type: kind, x: 5}
      : undefined;
test("named templates distinguish equipment configurations and chart variants", () => {
  assert.equal(relatedPresets("지역별 교육 기관 수를 대각선 머리글로 교차표에 정리")[0], "crossTable");
  assert.equal(relatedPresets("강수 집중률과 최한월 평균 기온 편차를 산점도로")[0], "deviationPlot");
  assert.equal(relatedPresets("기온과 강수량 차이를 사분면 산점도로")[0], "quadrantPlot");
  assert.equal(relatedPresets("연도별 추이를 선으로 그려")[0],"annualChart");
  assert.equal(relatedPresets("지역별 남녀를 묶음 누적 막대로")[0],"groupedChart");
  assert.equal(relatedPresets("월평균 기온을 세 선으로 비교")[0], "monthlyChart");
  assert.equal(relatedPresets("1월과 7월 기온, 강수량 차이를 두 축에 표시")[0], "climateDelta");
  assert.equal(relatedPresets("월평균 기온과 월 강수량을 함께 그려 줘")[0], "climateChart");
  assert.equal(relatedPresets("여름 기온과 강수량을 그려 줘")[0],"climateChart");
  assert.equal(relatedPresets("연령층별 인구 비율과 아파트 비율")[0],"compositionChart");
  assert.equal(relatedPresets("연령별 인구와 성비를 이중축으로")[0],"demographicChart");
  assert.equal(relatedPresets("비커 세 개와 눈금")[0], "beakers");
  assert.equal(relatedPresets("수질 자료로 계단형 그래프를 그려줘")[0], "stepPlot");
  assert.equal(relatedPresets("가로형으로 기울어진 inclineTrack")[0], "inclineTrack");
  assert.deepEqual(relatedPresets("화살표를 그려줘"), []);
  assert.equal(relatedPresets("우리나라 지도 위에 표시해 줘")[0], "koreaMap");
});
const input = {doc: blank, scope: {}, presets: ["trajectory", "fraction"], create, task: "분수"};
test("suggestions revalidate presets with the project's real figure schema", () => {
  const guide = operationGuide(input);
  assert.match(guide, /fraction → /);
  assert.doesNotMatch(guide, /trajectory/);
  const line = guide.split("\n").find((v) => v.startsWith("fraction → "))!;
  const {doc} = applyResult(blank, parseResult(line.split(" → ")[1]), {}, new Map(), create);
  assert.equal(doc.marks?.[0].type, "fraction");
  assert.ok(signature("trajectory").includes("*arcs"));
  assert.match(signature("strata"), /beds\[\].*\*bottom/);
});
test("path hints use actual selected indices and values, excluding inaccessible siblings", () => {
  const doc = applyResult(
    blank,
    parseResult(
      JSON.stringify({
        figure: {
          marks: ["secret A", "P", "secret B", "secret C"].map((text, i) => ({type: "text", x: 15, y: 15 * i, text})),
        },
      }),
    ),
  ).doc;
  doc.marks![3].locked = true;
  const scope = {selected: ["1", "2", "3"], hidden: new Set(["2"])};
  const guide = operationGuide({...input, doc, scope, review: true});
  assert.doesNotMatch(guide, /secret|fraction|\/marks\/(?:0|2|3)\//);
  assert.ok(guide.includes('/marks/1/encode/update/text/value = "P"'));
  const syntax = guide.split("\n")[0].split("): ")[1];
  assert.ok(applyResult(doc, parseResult(syntax), scope).doc.marks?.length);
});
test("system contract switches from creation to edit and contains only complete JSON examples", () => {
  const prompt = (blank: boolean, scope = "Entire artboard") =>
    requestBody(
      "example",
      {
        stage: "compose",
        task: "자연어",
        scope,
        current: "{}",
        blank,
        examples: [],
        guidance: "",
        feedback: "",
        review: 0,
        image: "data:image/png;base64,YQ==",
      },
      "responses",
      true,
    ).instructions!;
  assert.match(prompt(true), /artboard is empty/);
  assert.match(prompt(false), /current figure using patch only/);
  assert.match(prompt(false, "Only edit within these layers: /marks/1"), /ONLY paths/);
  assert.doesNotMatch(prompt(false), /\{\.\.\.\}|\[\.\.\.\]/);
});

test("a proposed insertion uses the next mark index and verifies a second edit against that exact result", () => {
  const doc = applyResult(blank, parseResult('{"preset":"fraction"}'), {}, new Map(), create).doc;
  const guide = operationGuide({...input, doc, task: "분모 변경"});
  const command = guide.split("\n").find((s) => s.startsWith("Insert then customize"))!;
  const edits = parseResult(command.slice(command.indexOf("{")));
  assert.equal(edits.patch.length, 2);
  assert.match(edits.patch[1].path, /^\/marks\/1\//);
  const result = applyResult(doc, edits, {}, new Map(), create);
  assert.deepEqual(result.doc.marks![0], doc.marks![0]);
  assert.notDeepEqual(result.doc.marks![1], doc.marks![0]);
});
test("source-specific commands exist only on empty artboards and use the exact registered base", () => {
  const doc = applyResult(blank, parseResult('{"preset":"fraction"}'), {}, new Map(), create).doc;
  const bases = new Map([["2023-SEP-earth1-Q19-F01", doc]]);
  const guide = operationGuide({...input, bases});
  const command = guide.split("\n").find((s) => s.startsWith("Optional alternative"))!;
  const edits = parseResult(command.slice(command.indexOf("{")));
  assert.equal(edits.base, [...bases.keys()][0]);
  assert.equal(edits.patch.length, 1);
  const next = applyResult(blank, edits, {}, bases, create);
  assert.notDeepEqual(next.doc.marks, doc.marks);
  assert.ok(!operationGuide({...input, doc, bases}).includes("2023-SEP"));
});
test("task mentions lift actual label and position paths above the first layers", () => {
  const marks = Array.from({length: 45}, (_, i) => ({
    type: "text",
    x: 10,
    y: 16 + i * 5,
    text: i === 42 ? "밀도" : "기호 " + i,
  }));
  const doc = applyResult(blank, parseResult(JSON.stringify({marks}))).doc;
  const guide = operationGuide({...input, doc, task: "밀도를 오른쪽으로 조금 이동", review: true});
  assert.match(guide.split("\n")[0], /\/marks\/42\/encode\/update\/x\/value/);
  assert.ok(guide.length <= 3600);
  assert.ok(!guide.includes("/marks/44/"));
  const scoped = operationGuide({...input, doc, task: "밀도 글씨를 오른쪽으로", scope: {selected: ["35"]}});
  assert.ok(!scoped.includes("/marks/42/"));
});
test("large preset bodies supply valid leaf pointers instead of a truncated specimen", () => {
  const create = (key: string) =>
    key === "fraction" ? {...input.create(key), numerator: "매우 길게".repeat(720)} : undefined;
  const guide = operationGuide({...input, create});
  assert.ok(guide.includes("/marks/0/denominator"));
  assert.ok(!guide.includes("매우 길게"));
});

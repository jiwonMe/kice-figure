import assert from "node:assert/strict";
import test from "node:test";
import {catalog} from "../../src/authoring/catalog.js";
import {exampleCall} from "../../src/authoring/model.js";
import {compose} from "../../src/authoring/compose.js";
import {creativeIntent, toolGuide, validCreation} from "../../src/assistant/creation.js";
import {requestBody, type FigureRequest} from "../../src/assistant/protocol.js";
import {applyResult, parseResult} from "../../src/assistant/patch.js";
import {visibleChange} from "../../src/assistant/engine.js";
import {compileFigureAsync, renderSVG, type FigureSpec} from "../../src/index.js";
import {assertFigureSchema} from "../../src/validate.js";

const blank: FigureSpec = {figureVersion: 1, page: {width: 660, height: 353}, marks: []};
const build = (tool: string, args: unknown) => compose({panels: [{tool, args}]});
const creation = {tools: ["motion", "market"], exclusive: true};
test("all advertised creation tool examples execute through the same bounded response decoder and compile as editable figures", async () => {
  const keys = new Set<string>();
  for (const tool of catalog) {
    assert(!keys.has(tool.id));
    keys.add(tool.id);
    const selection = {exclusive: true, tools: [tool.id]};
    const contract = toolGuide(selection),
      line = contract.split("\n").find((s) => s.startsWith(tool.id + " → "))!;
    const reply = parseResult(line.split(" → ")[1]);
    assert(visibleChange(reply));
    const {doc, work} = applyResult(blank, reply, {creation: selection});
    assert.equal(work!.plan.panels[0].tool, tool.id);
    assert.deepEqual(doc, compose(work!.plan).doc);
    assert.equal(
      doc.marks!.some((m) => m.type === "image" || m.type === "bitmapPlate"),
      false,
    );
    const svg = await renderSVG(await compileFigureAsync(assertFigureSchema(doc)));
    assert(!/<image |\b(?:NaN|Infinity)\b/.test(svg), tool.id);
  }
});
test("two panels maintain independent data, shared caption baselines and correct units", () => {
  const a = {
    tool: "motion",
    args: {
      data: [
        [0, 0],
        [1, 1],
        [4, -3],
      ],
    },
    caption: "(가)",
  };
  const b = {
    tool: "motion",
    args: {
      data: [
        [0, 2],
        [3, 3],
        [4, 1],
      ],
      values: false,
    },
    caption: "(나)",
  };
  const {doc, work} = compose({columns: 2, panels: [a, b]});
  const [u, v, s, w] = doc.marks!;
  assert(u.type === "signalPlot" && s.type === "signalPlot");
  assert(v.type === "text" && w.type === "text");
  assert.deepEqual(v.encode?.update?.y, w.encode?.update?.y);
  assert.equal(u.xAxis.ticks?.at(-1)?.label?.dy, -14);
  assert.equal(s.xAxis.ticks?.length, 0);
  assert(u.series[0].kind === "curve");
  assert.deepEqual(
    u.series[0].knots.map((p) => [p.x, p.y]),
    a.args.data,
  );
  assert(s.x > u.x + u.xAxis.max * u.xAxis.unit);
  assert.equal(work.plan.columns, 2);
});
test("invalid measurements fail before layout and cannot alter a selected sheet", () => {
  assert.throws(
    () =>
      build("motion", {
        data: [
          [0, 1],
          [0, 2],
        ],
      }),
    /시간/,
  );
  assert.throws(() => build("tokens", {labels: ["가", "나"], shaded: [3]}), /음영/);
  assert.throws(() => build("market", {a: 2, b: 3, c: 5, d: 1}), /양수/);
  assert.throws(() => build("tokens", {}), /labels/);
  assert.throws(() => build("tokens", {labels: ["1"], bad: "unknown"}), /지원하지/);
  assert.throws(() => build("toString", {}));
  assert.throws(() => compose({panels: Array(7).fill(exampleCall(catalog[0]))}));
  const reply = parseResult(JSON.stringify(exampleCall(catalog.find((t) => t.id === "tokens")!)));
  assert.throws(() => applyResult(blank, reply, {creation}), /선택한 창작/);
  const {doc} = applyResult(blank, reply);
  assert.throws(() => applyResult(doc, reply), /기존 도판/);
  assert.throws(() => applyResult(blank, reply, {selected: ["0"]}), /기존 도판/);
  assert.throws(
    () => applyResult(blank, parseResult('{"base":"found","patch":[]}'), {creation}, new Map([["found", doc]])),
    /창작/,
  );
  assert.throws(() => applyResult(blank, parseResult('{"tool":"tokens","args":{"labels":["<script>"]}}')), /실행 코드/);
  assert(!visibleChange(parseResult('{"panels":[],"columns":1,"summary":"측정값을 확인하세요.","done":true}')));
});
test("creation policy and strict schemas stay outside ordinary retrieval and review", () => {
  assert.equal(creativeIntent("2026-CSAT 수요 공급 기출 그대로"), undefined);
  assert.equal(creativeIntent("첨부한 공주머니에 3개가 있다", undefined, true), undefined);
  assert(creativeIntent("창작 문항에 맞는 시장 균형 그래프")?.tools.includes("market"));
  assert(!validCreation({tools: ["__proto__"]}));
  const req: FigureRequest = {
    stage: "compose",
    review: 0,
    task: "경제 문항 출제용 새 도표",
    creation,
    blank: true,
    current: JSON.stringify(blank),
    scope: "Entire artboard",
    image: "data:image/png;base64,YQ==",
    guidance: toolGuide(creation),
    feedback: "",
    examples: [],
  };
  const result = requestBody("gpt-5", req, "chat", true, "structured");
  const text = JSON.stringify(result);
  assert.match(text, /figure_composition/);
  assert(!text.includes("figure_labels"));
  assert(!text.includes("one supplied editable base"));
  assert(!text.includes("ballBag"));
  assert.throws(() => requestBody("gpt-5", {...req, blank: false}, "responses", false));
});

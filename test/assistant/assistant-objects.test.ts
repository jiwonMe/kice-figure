import {test} from "node:test";
import assert from "node:assert/strict";
import {objectTurn} from "../../src/assistant/objects.js";
import {describe, DraftError, generateFigure, type Version} from "../../src/assistant/engine.js";
import {validModelRequest, requestBody} from "../../src/assistant/protocol.js";
import {applyResult, parseResult} from "../../src/assistant/patch.js";
import {linkedObject, retune, isLinked, type LinkedGroup} from "../../src/authoring/custom/object.js";
import {dial, lensPair, markets} from "../../src/authoring/custom/examples.js";
import {readDesign} from "../../src/authoring/custom/generate.js";
import type {FigureMark, FigureSpec} from "../../src/types.js";
const blank: FigureSpec = {figureVersion: 1, page: {width: 660, height: 353}, marks: []};
const img = "data:image/png;base64,AQID";
const base = {doc: blank, scope: {}};
const dialTask = "홀수 칸에 음영을 넣고 4~12칸으로 조절할 수 있는 숫자 회전판을 그려 줘.";
test("the object adapter reuses a registered wheel, including range, shading and a dependent pointer", () => {
  const action = objectTurn({...base, task: dialTask})!;
  assert.equal(action.request.mode, "values");
  assert(!action.request.image);
  assert(!action.request.guidance.includes("Stage"));
  assert(validModelRequest(action.request));
  for (const wire of ["chat", "responses"] as const) {
    const payload = JSON.stringify(requestBody("test", action.request, wire, false, "structured"));
    assert(payload.includes("json_object"));
    assert(!payload.includes("figure_composition"));
  }
  const doc = action.apply('{"values":{"shading":"odd","target":10,"n":12}}')!.doc;
  const group = doc.marks![0];
  assert(isLinked(group));
  assert.equal(group.parameters.spec.elements.count.props!.min, 4);
  assert.equal(group.parameters.spec.elements.count.props!.max, 12);
  const [disk, hand, hub] = group.marks;
  assert(disk.type === "radialDiagram" && hand.type === "drawingGuide" && hub.type === "symbol");
  assert.equal(disk.bands[0].slices[0].fill, "#e3e3e3");
  assert.equal(disk.bands[0].slices[1].fill, "white");
  assert.equal(disk.x, hand.x);
  assert.equal(disk.y, hand.y);
  assert(!describe(doc).includes("$state"));
  assert.throws(() => action.apply('{"values":{"x":400}}'), /지원하지/);
  assert.throws(() => action.apply('{"values":{"n":14}}'), /칸 수/);
  assert.throws(() =>
    applyResult(doc, parseResult('{"patch":[{"op":"replace","path":"/marks/0/parameters/spec/state/n","value":4}]}')),
  );
});
test("only the intended object can change and unrelated data stays out of the values-only request", () => {
  const left = linkedObject(markets).mark;
  const right = linkedObject(dial).mark;
  left.name = "참고용 비공개 제목";
  const doc = {...blank, marks: [left, right]};
  const ctx = {doc, scope: {}, focus: ["1"], task: "선택한 회전판의 칸 수를 6으로 바꿔 줘."};
  const turn = objectTurn(ctx)!;
  assert.equal(turn.request.mode, "values");
  assert(!JSON.stringify(turn.request).includes(left.name));
  const v = turn.apply('{"values":{"n":6}}')!;
  assert.deepEqual(v.doc.marks![0], left);
  assert.deepEqual(v.changes, [{op: "replace", path: "/marks/1"}]);
  assert.equal(right.parameters.spec.state.n, 8);
  assert(!objectTurn({...ctx, focus: ["0", "1"]}));
  assert(!objectTurn({...ctx, task: "테두리를 진하게 해줘"}));
  assert(!objectTurn({...ctx, scope: {selected: ["1.1"]}}));
  assert.throws(() => objectTurn({...ctx, scope: {hidden: new Set(["1.0"])}}), /숨겨진/);
  right.locked = true;
  assert.throws(() => objectTurn(ctx), /잠기/);
});
test("reusable geometry accepts a model's direct state paths, keeps scope and checks both slider extremes", () => {
  const ctx = {
    ...base,
    task: "물체 거리를 연동한 볼록 렌즈의 광선과 장치를 비교해 줘.",
    attachments: [img],
    references: [{id: "exam", title: "시험", image: img}],
  };
  const turn = objectTurn(ctx)!;
  assert.equal(turn.request.mode, "create");
  assert.equal(turn.request.attachments?.length, 2);
  assert(turn.request.guidance.includes("thinLens"));
  assert(validModelRequest(turn.request));
  assert(!validModelRequest({...turn.request, attachments: [img, img, img, img, img]}));
  assert(!validModelRequest({...turn.request, apiKey: "unwanted"}));
  const sample = structuredClone(lensPair);
  sample.elements.distance = {
    type: "Slider",
    props: {label: "물체 거리", min: 11, max: 40, step: 0.5},
    ...{statePath: "/distance"},
  };
  const q = turn.apply(JSON.stringify(sample))!.doc.marks![0];
  assert(isLinked(q));
  assert(!("statePath" in q.parameters.spec.elements.distance));
  for (const distance of [11, 25, 40]) {
    const [a, , b]: FigureMark[] = retune(q, {distance}).mark.marks;
    assert(a.type === "opticalBench" && b.type === "opticalBench");
    assert.deepEqual(a.parts, b.parts);
    assert.equal(a.y, b.y);
  }
  assert.throws(
    () =>
      readDesign(
        JSON.stringify({
          ...sample,
          elements: {
            ...sample.elements,
            distance: {...sample.elements.distance, statePath: "/other", props: {value: {$state: "/distance"}}},
          },
        }),
      ),
    /서로 다른/,
  );
});
test("center pin and arrow are put in the wheel's local space only for an unambiguous misplaced pair", () => {
  const q = structuredClone(dial);
  q.elements.paper.children = ["wheel", "needle", "hub"];
  q.elements.wheel.children = ["disk"];
  const spec = readDesign(JSON.stringify(q));
  assert.deepEqual(spec.elements.wheel.children, ["disk", "needle", "hub"]);
  q.elements.hub.props!.x = 10;
  assert.deepEqual(readDesign(JSON.stringify(q)).elements.paper.children, ["wheel", "needle", "hub"]);
});
test("adding a property to an object does not lose its existing print layers, and ordinary work keeps the normal route", () => {
  const doc = {...blank, marks: [linkedObject(dial).mark]};
  const plan = objectTurn({doc, scope: {}, task: "바늘 길이를 조절하는 슬라이더를 추가해 줘."})!;
  assert.equal(plan.request.mode, "revise");
  const s = dial;
  const result = plan.apply(
    JSON.stringify({
      edits: [
        {path: "/state/size", value: 87},
        {path: "/elements/root/children", value: [...s.elements.root.children!, "size"]},
        {path: "/elements/size", value: {type: "Slider", props: {label: "바늘 길이", min: 50, max: 90, step: 1}}},
        {path: "/elements/needle/props/to", value: [{$calc: "size*sind(angle)"}, {$calc: "-size*cosd(angle)"}]},
      ],
    }),
  )!.doc.marks![0];
  assert(isLinked(result));
  assert.deepEqual(result.marks, doc.marks[0].marks);
  const short = retune(result, {size: 50}).mark;
  assert.notDeepEqual(short.marks[1], result.marks[1]);
  assert.throws(() => plan.apply('{"edits":[{"path":"/state/__proto__","value":23}]}'));
  for (const task of [
    "포물선을 그려 줘.",
    "속력-시간 그래프 두 개",
    "기출을 그대로 재현해 줘",
    "환핀대전 세계지도",
    "2025-CSAT 문항을 재현해 줘",
  ])
    assert(!objectTurn({...base, task}));
});
test("render feedback is sent only after success and a failed edit supports local correction without another call", async () => {
  const proposed: Version<string>[] = [];
  const before = {drawing: "", image: img, notes: [] as string[]};
  let calls = 0;
  const run = {
    task: dialTask,
    scope: {},
    source: blank,
    examples: [],
    editable: new Map<string, FigureSpec>(),
    reviews: 3,
    before,
    signal: new AbortController().signal,
    progress: () => {},
    guidance: "",
    generate: async () => {
      throw Error("unexpected fallback");
    },
    render: async () => ({drawing: "new", image: "data:image/png;base64,AQ==", notes: ["test-note"]}),
    propose: (v: Version<string>) => proposed.push(v),
  };
  const ok = await generateFigure({
    ...run,
    design: async (r) => {
      calls++;
      if (calls === 1) return {text: '{"values":{"n":6}}', input: 160, output: 12};
      assert(r.guidance.includes("test-note"));
      assert.equal(r.mode, "review");
      assert(r.image);
      return {text: '{"done":true}', input: 120, output: 6};
    },
  });
  assert.equal(ok.tokens, 298);
  assert.equal(proposed.length, 1);
  assert.equal(calls, 2);
  await assert.rejects(
    generateFigure({
      ...run,
      design: async () => {
        calls++;
        return {text: '{"values":{"n":99}}'};
      },
    }),
    (e) => {
      assert(e instanceof DraftError);
      assert.equal(e.recoverObject!('{"values":{"n":7}}')!.doc.marks!.length, 1);
      return true;
    },
  );
  assert.equal(calls, 3);
});
test("visual review sends a small field list and only accepts edits to those properties", () => {
  const mark = linkedObject(dial).mark;
  const turn = objectTurn({doc: {...blank, marks: [mark]}, task: dialTask, review: true, image: img, scope: {}})!;
  assert.equal(turn.request.mode, "review");
  assert(validModelRequest(turn.request));
  assert(!turn.request.current?.includes("$calc"));
  assert.equal(turn.apply('{"edits":[]}'), undefined);
  assert.throws(() => turn.apply('{"edits":[{"path":"/elements/needle/type","value":"Circle"}]}'));
  const changed = turn.apply('{"edits":[{"path":"/state/target","value":4}]}')!.doc.marks![0];
  assert(isLinked(changed));
  assert.equal(changed.parameters.spec.state.target, 4);
  assert.strictEqual(mark.parameters.spec.state.target, 2);
});
test("a new lens comparison reserves the optical axis and the full slider travel on blank paper", () => {
  const action = objectTurn({...base, task: "렌즈 장치와 광선 비교"})!;
  assert.equal(action.request.mode, "values");
  const doc = action.apply('{"values":{"distance":25}}')!.doc;
  const group = doc.marks![0];
  assert(isLinked(group));
  const [device] = group.marks;
  assert(device.type === "opticalBench");
  for (const profile of ["convex", "concave"])
    for (let distance = 15; distance <= 40; distance++) {
      const q: LinkedGroup = retune(group, {profile, distance, labels: distance % 2 === 0}).mark;
      assert.deepEqual(q.encode, group.encode);
      const [a, , b] = q.marks;
      assert(a.type === "opticalBench" && b.type === "opticalBench");
      assert.equal(a.y, device.y);
      assert.equal(b.y, device.y);
      assert.equal(a.x, device.x);
      const {height, width} = linkedObject(q.parameters.spec);
      assert.equal(height + 26, doc.page!.height);
      assert.equal(width + 26, doc.page!.width);
    }
});
test("two pendulums share their length and can be authored with a short values response", () => {
  const action = objectTurn({...base, task: "두 진자의 최대각 비교, 15°와 65°로 해줘"})!;
  assert.equal(action.request.mode, "values");
  const doc = action.apply('{"values":{"first":15,"second":65}}')!.doc;
  const group = doc.marks![0];
  assert(isLinked(group));
  const [a, , b] = group.marks;
  assert(a.type === "pendulum" && b.type === "pendulum");
  assert.equal(a.length, b.length);
  assert.equal(a.positions[0].angle, -15);
  assert.equal(b.positions[0].angle, -65);
  assert(!objectTurn({...base, task: "두 진자의 최대각 비교. 10°와 75°"}));
});

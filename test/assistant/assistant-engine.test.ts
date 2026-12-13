import assert from "node:assert/strict";
import test from "node:test";
import {Resvg} from "@resvg/resvg-js";
import {compileFigure, renderSVG, type FigureSpec} from "../../src/index.js";
import {describe, generateFigure, type Version, type ProgressEvent} from "../../src/assistant/engine.js";
import {validRequest, type FigureRequest} from "../../src/assistant/protocol.js";

const doc: FigureSpec = {figureVersion: 1, page: {width: 280, height: 160}, marks: []};
const move = (x: number) => ({
  summary: "위치 조정",
  patch: [{op: "replace", path: "/marks/0/encode/update/x/value", value: x}],
});
const rect = {
  summary: "사각형",
  patch: [{op: "add", path: "/marks/-", value: {type: "rect", x: 40, y: 36, width: 44, height: 27, fill: "#111"}}],
};
const done = {summary: "이미지 확인 완료", patch: [], done: true};
async function proof(f: FigureSpec) {
  const drawing = await renderSVG(compileFigure(f));
  const image = "data:image/png;base64," + new Resvg(drawing).render().asPng().toString("base64");
  return {drawing, image, notes: f.marks?.length ? ["render feedback"] : []};
}
async function scenario(...answers: unknown[]) {
  const requests: FigureRequest[] = [],
    drafts: Version<string>[] = [],
    progress: ProgressEvent[] = [];
  const ctl = new AbortController();
  const run: Parameters<typeof generateFigure<string>>[0] = {
    task: "사각형의 위치를 맞춰 줘.",
    source: doc,
    before: await proof(doc),
    scope: {},
    examples: [],
    editable: new Map(),
    guidance: "",
    reviews: 2,
    signal: ctl.signal,
    generate: async (r, notify) => {
      requests.push(r);
      assert.ok(validRequest(r));
      notify(9);
      const answer = answers.shift();
      assert.notEqual(answer, undefined);
      return {text: JSON.stringify(answer), input: 3, output: 8};
    },
    progress: (step) => progress.push(step),
    render: proof,
    propose: (d) => drafts.push(d),
  };
  return {run, ctl, requests, drafts, progress};
}
test("each visual review receives the last accepted render, editable JSON and local observations", async () => {
  const {run, requests, drafts, progress} = await scenario(rect, move(72), done);
  run.attachments = ["data:image/png;base64,ZXhhbXBsZQ=="];
  const report = await generateFigure(run);
  for (const r of requests) assert.deepEqual(r.attachments, run.attachments);
  assert.deepEqual(report, {attempt: 3, valid: 2, tokens: 33, report: done.summary});
  assert.deepEqual(
    requests.map((v) => v.stage),
    ["compose", "review", "review"],
  );
  assert.deepEqual(
    requests.map((v) => v.image),
    [run.before.image, ...drafts.map((d) => d.image)],
  );
  assert.equal(new Set(requests.map((v) => v.image)).size, 3);
  assert.equal(JSON.parse(requests[2].current).marks[0].encode.update.x.value, 72);
  assert.match(requests[2].feedback, /render feedback/);
  assert.equal(progress.filter((v) => v.characters === 9).length, 3);
  assert.equal(doc.marks?.length, 0);
});
test("failed review never triggers a billing retry and keeps the valid version", async () => {
  const {run, requests, drafts} = await scenario(rect, move(-12), move(68), {
    patch: [{op: "remove", path: "/marks/5"}],
  });
  run.render = async (d) => {
    if (JSON.stringify(d).includes("-12")) throw Error("아트보드 밖");
    return proof(d);
  };
  await assert.rejects(generateFigure(run), /아트보드 밖/);
  assert.deepEqual(
    requests.map((v) => v.stage),
    ["compose", "review"],
  );
  assert.equal(requests[1].image, drafts[0].image);
  assert.equal(drafts.length, 1);
});
test("stop at the review limit, including when the provider never indicates completion", async () => {
  const {run, requests} = await scenario(rect, move(50), move(60), move(70), move(80));
  run.reviews = 50;
  assert.equal((await generateFigure(run)).valid, 5);
  assert.equal(requests.length, 5);
  const {run: one} = await scenario(rect);
  one.reviews = 0;
  assert.equal((await generateFigure(one)).attempt, 1);
});
test("cancelling in flight prevents both late proposals and automatic reviews", async () => {
  const {run, ctl, requests, drafts} = await scenario(rect, move(63), done);
  run.render = async (f) => {
    const value = await proof(f);
    ctl.abort();
    return value;
  };
  await assert.rejects(generateFigure(run), {name: "AbortError"});
  assert.equal(drafts.length, 0);
  assert.equal(requests.length, 1);
});
test("the model sees the selected nested marks at their actual indices without private edit metadata", () => {
  const label = (name: string) => ({type: "text", name});
  const nested = {
    ...doc,
    marks: [label("hidden value"), {type: "group", marks: [label("other value"), label("selected value")]}],
    usermeta: {secret: "never send"},
  } as FigureSpec;
  const message = describe(nested, {hidden: new Set(["0"]), selected: ["1.1"]});
  assert.doesNotMatch(message, /hidden value|other value|never send/);
  assert.equal(JSON.parse(message).marks[1].marks[1].name, "selected value");
});

test("bad first response stops after one call with accounted usage; the user may explicitly request one correction", async () => {
  const {run, requests, progress} = await scenario(
    {patch: [{op: "replace", path: "/marks/5/x", value: 1}]},
    rect,
    move(60),
  );
  await assert.rejects(generateFigure(run), /항목/);
  assert.equal(requests.length, 1);
  assert.equal(progress.at(-1)?.tokens, 11);
  run.correction = "missing path";
  const final = await generateFigure(run);
  assert.equal(final.attempt, 1);
  assert.equal(requests[1].stage, "repair");
  assert.match(requests[1].feedback, /missing path/);
});
test("a final patch or return to an earlier rendering stops reviews without more requests", async () => {
  const a = await scenario({...rect, done: true}, done);
  assert.equal((await generateFigure(a.run)).attempt, 1);
  const b = await scenario(rect, move(72), move(40), move(72));
  b.run.reviews = 4;
  b.run.examples = [{id: "exam", title: "A", spec: "{}"}];
  const output = await generateFigure(b.run);
  assert.equal(output.valid, 2);
  assert.equal(output.attempt, 3);
  assert.equal(b.requests[1].examples.length, 0);
});

import assert from "node:assert/strict";
import test from "node:test";
import {operationGuide, signature} from "../src/assistant/guide.js";
import {applyResult, parseResult} from "../src/assistant/patch.js";
import {requestBody} from "../src/assistant/protocol.js";
import type {FigureSpec} from "../src/types.js";
const blank: FigureSpec = {figureVersion: 1, page: {width: 660, height: 353}, marks: []};
const create = (kind: string) =>
  kind === "fraction"
    ? {type: "fraction", x: 45, y: 35, numerator: "가", denominator: "나"}
    : kind === "trajectory"
      ? {type: kind, x: 5}
      : undefined;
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

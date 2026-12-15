import assert from "node:assert/strict";
import test from "node:test";
import {operationGuide} from "../../src/assistant/guide.js";
import {expandMark} from "../../src/assistant/patch.js";
import {relatedPresets} from "../../src/assistant/native.js";
import {portraitGuide, suggestPortraits} from "../../src/assistant/portraits.js";
import {makePresenter, poseInfo, presenterLayout} from "../../src/diagrams/presenter/geometry.js";
import type {ExamPresenterMark} from "../../src/diagrams/presenter/types.js";
import {assertFigureSchema} from "../../src/validate.js";

const create = (key: string, p?: {x: number; y: number}) =>
  key === "examPresenter" ? makePresenter(p?.x ?? 330, p?.y ?? 180) : undefined;

test("match source and role without sending hundreds of poses to the model", () => {
  for (const task of [
    "마이크를 든 기자와 뉴스 앵커",
    "두 사상가의 대화",
    "물리 실험을 설명하는 선생님과 학생 세 명",
    "한복을 입은 인물",
    "야구 선수의 동작",
  ]) {
    assert.ok(relatedPresets(task).includes("examPresenter"), task);
    const ids = suggestPortraits(task);
    assert.ok(ids.length > 0 && ids.length <= 7);
    assert.equal(new Set(ids).size, ids.length);
    const text = portraitGuide(task);
    assert.ok(text.length < 960);
    assert.doesNotMatch(text, /data:image|base64|<path/);
  }
  const [left, right] = suggestPortraits("두 사상가의 대화", 2).map((id) => poseInfo(id));
  assert.equal(left.source, right.source);
  assert.notEqual(left.facing, right.facing);
  assert.equal(suggestPortraits("인물", 4).length, 4);
  assert.equal(suggestPortraits("한복을 입은 인물")[0], "hanbok");
  assert.equal(suggestPortraits("야구 선수의 동작")[0], "athlete");
  assert.equal(suggestPortraits("2025-JUN-physics1-Q06-F01의 학생")[0].startsWith("wave"), true);
  assert.ok(suggestPortraits("두 사상가의 대화").every((id) => ["east", "west"].includes(poseInfo(id).group)));
  assert.ok(
    suggestPortraits("조선 선비 두 명이 마주 보고 토론하는 모습")
      .slice(0, 2)
      .every((id) => poseInfo(id).group === "east"),
  );
  assert.equal(poseInfo(suggestPortraits("과학 선생님과 실험을 설명하는 학생 세 명")[0]).group, "teaching");
  assert.ok(!relatedPresets("렌즈 장치와 광선 비교").includes("examPresenter"));
  const mixed = suggestPortraits("교사 한 명과 학생 세 명이 대화하는 삽화").map((p) => poseInfo(p).group);
  assert.ok(mixed.includes("teaching") && mixed.includes("class"));
  assert.equal(relatedPresets("학생 수가 많은 순서로 막대그래프").includes("examPresenter"), false);
});

test("valid example uses pose in set and changes the figure around its intended centre", () => {
  const guide = operationGuide({
    doc: {figureVersion: 1, page: {width: 660, height: 353}, marks: []},
    scope: {},
    presets: ["examPresenter"],
    create,
    task: "한복을 입은 인물",
  });
  assert.match(guide, /"set":\{"pose":"hanbok"/);
  for (const pose of ["한복을 입은 인물", "hanbok", "pupilA", "ANCHOR"]) {
    const raw = {preset: "examPresenter", at: {x: 213, y: 134}, set: {pose, height: 110}};
    const m = expandMark(raw, create) as ExamPresenterMark;
    const center = presenterLayout(m).center;
    assert.ok(Math.abs(m.x + center.x - 213) < 0.001 && Math.abs(m.y + center.y - 134) < 0.001);
    assert.equal(m.height, 110);
    assertFigureSchema({figureVersion: 1, marks: [m]});
  }
  const other = expandMark({preset: "examPresenter", set: {pose: "pupilA", x: 52}}, create) as ExamPresenterMark;
  assert.equal(other.x, 52);
  assert.equal(other.height, 94);
  assert.throws(() => expandMark({preset: "examPresenter", set: {pose: "unknown"}}, create), /등록된 인물/);
});

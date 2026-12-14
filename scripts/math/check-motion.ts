import {readFileSync} from "node:fs";
import {parseArgs} from "node:util";
import {mathLibrary} from "../../src/math/library.js";
import {inspectMath} from "../../src/math/inspect.js";
import {connectConstant, functionConstants} from "../../src/math/motion/constants.js";
import {pointMotions, type Drive} from "../../src/math/motion/inputs.js";
import {pointIntent} from "../../src/math/motion/intent.js";
import {solveMotion} from "../../src/math/motion/solve.js";
import {studyPoint} from "../../src/math/motion/study.js";
import {renderMathSync} from "../../src/math/render.js";
import {readSource} from "../../src/math/source.js";
import type {MathDiagramMark} from "../../src/math/types.js";
import {branches, checkBranches} from "./check-branches.js";
import {checkControls, controls} from "./check-controls.js";
import {checkCoverage, coverage, independentInputs} from "./check-coverage.js";
import {checkGuides, guides} from "./check-guides.js";
import {mathInventory} from "../math-references.js";

const {values} = parseArgs({
  options: {
    only: {type: "string"},
    all: {type: "boolean"},
    guides: {type: "boolean"},
    branches: {type: "boolean"},
    controls: {type: "boolean"},
  },
});
const examples = [
  ...mathLibrary.map((q) => ({...q, width: 709})),
  ...mathInventory(process.cwd()).flatMap(({id}) => {
    const file = JSON.parse(readFileSync("examples/reference/" + id + ".figure.json", "utf8"));
    return file.marks
      .filter((m: MathDiagramMark) => m.type === "mathDiagram")
      .map((m: MathDiagramMark) => ({code: id, dsl: m.dsl, width: m.width})) as {
      code: string;
      dsl: string;
      width: number;
    }[];
  }),
].filter((q) => !values.only || q.code === values.only);
if (!examples.length) throw Error("검사할 수학 작도 예제가 없습니다.");

// Use the editor's pointer-to-DSL conversion. Exercise the full printed
// construction after each trial, including hidden points and other curves.
// A short movement may be perpendicular to a locus or outside a valid branch.
function open(dsl: string, width = 760) {
  const mark: MathDiagramMark = {type: "mathDiagram", x: 0, y: 0, width, dsl};
  const print = renderMathSync(mark, true);
  const inspection = inspectMath(mark, print);
  const source = readSource(dsl);
  return {mark, source, motions: pointMotions(source), origin: {dsl, scene: print.scene, inspection}};
}

const locked: string[] = [];
const counts = {free: 0, constrained: 0, connected: 0, terms: 0, moves: 0, failed: 0};
function check(view: ReturnType<typeof open>, code: string, id: string, option?: Drive) {
  const {mark, source, motions, origin} = view;
  const start = origin.inspection.points[id];
  let problem = "점이 움직이지 않았습니다.";
  for (const [x, y] of [
    [7, -5],
    [-4, 7],
    [1, 1],
    [-1, -1],
    [0.25, -0.5],
    [-0.25, 0.5],
  ]) {
    try {
      const intent = pointIntent(
        source,
        motions,
        origin,
        {id, part: "point"},
        [id],
        option?.name,
        start,
        {x: start.x + x, y: start.y + y},
        false,
        0,
        1,
      );
      const dsl = typeof intent === "string" ? intent : solveMotion(mark, intent).dsl;
      if (dsl === mark.dsl) continue;
      const next = {...mark, dsl};
      const after = inspectMath(next, renderMathSync(next, true), false).points[id];
      if (after && Math.hypot(after.x - start.x, after.y - start.y) > 0.03) {
        counts.moves++;
        return;
      }
    } catch (error) {
      problem = (error instanceof Error ? error.message : String(error)).split("\n")[0];
    }
  }
  console.error(code, id, option?.name ?? "기본", problem);
  counts.failed++;
}

for (const {code, dsl, width} of examples) {
  const view = open(dsl);
  const inputs = values.all && values.controls ? independentInputs(view.source, view.motions) : undefined;
  const printed = values.guides ? open(dsl, width) : undefined;
  const {points, frame} = view.origin.inspection;
  if (values.branches && frame) checkBranches(code, {...view.mark, width}, frame);
  for (const id of view.motions.keys()) {
    if (!frame || !points[id]) throw Error(code + " · " + id + "의 위치가 누락되었습니다.");
    const menu =
      values.all && functionConstants(view.source, id).length ? {zoom: 1, inspectConstants: true} : undefined;
    const motion = studyPoint(view.mark, id, frame, menu)!;
    view.motions.set(id, motion);
    if (motion.fixed && !motion.constants?.length) {
      locked.push(code + " " + id);
      continue;
    }
    if (motion.constants?.length) {
      if (motion.fixed) counts.connected++;
      else counts.terms += motion.constants.length;
      for (const item of values.all ? motion.constants : motion.constants.slice(0, 1)) {
        const linked = open(connectConstant(dsl, item));
        const p = linked.origin.inspection.points[id];
        if (!p || Math.hypot(p.x - points[id].x, p.y - points[id].y) > 0.01)
          throw Error(code + " · " + id + "의 상수를 연결하면서 점이 바뀌었습니다.");
        const drive = linked.motions.get(id)?.drives.find((d) => d.name === "변수 " + item.variable);
        if (!drive) throw Error(code + " " + id + "에 상수가 연결되지 않았습니다.");
        check(linked, code, id, drive);
        if (values.controls) checkControls(code, linked.mark, linked.source, id, p, [drive]);
      }
      if (motion.fixed) continue;
    }
    if (motion.local === "free") counts.free++;
    else counts.constrained++;
    if (printed) checkGuides(code, printed.mark, printed.origin, motion);
    if (values.controls && motion.local !== "free")
      checkControls(
        code,
        view.mark,
        view.source,
        id,
        points[id],
        values.all ? motion.drives : motion.drives.slice(0, 1),
      );
    check(view, code, id, motion.drives[0]);
    if (values.all) for (const option of motion.drives.slice(1)) check(view, code, id, option);
  }
  if (inputs) checkCoverage(code, view.source, view.mark.width, frame, inputs, view.motions);
}
if (values.all && values.controls)
  console.log("입력 대조 · 작도점", coverage.points, "미표시 조합", coverage.tested, "누락", coverage.missing);
console.log(
  "자유점",
  counts.free,
  "작도점",
  counts.constrained,
  "상수 연결",
  counts.connected,
  "위치 고정",
  locked.length,
);
if (locked.length) console.log(locked.join(", "));
if (values.all) console.log("기존 이동 기준 외의 추가 상수", counts.terms);
console.log("이동 확인", counts.moves, "실패", counts.failed);
if (values.guides)
  console.log(
    "안내선 · 바로 적용",
    guides.direct,
    "여백 조절",
    guides.margin,
    "가까운 위치",
    guides.nearby,
    "화면 밖 또는 3px 미만",
    guides.skipped,
    "실패",
    guides.failed,
  );
if (values.controls)
  console.log("연결값 · 이동", controls.moved, "중복 제외", controls.repeated, "실패", controls.failed);
if (values.branches)
  console.log(
    "교점·접점 후보 · 검사",
    branches.indexed,
    "여러 위치",
    branches.points,
    "이동",
    branches.moves,
    "그중 맞바꾸기",
    branches.paired,
    "연결 불가",
    branches.guarded,
    "실패",
    branches.failed,
  );
if (branches.failed || counts.failed || guides.failed || controls.failed || coverage.missing) process.exitCode = 1;

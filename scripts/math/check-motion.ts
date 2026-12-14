import {readFileSync} from "node:fs";
import {parseArgs} from "node:util";
import {mathLibrary} from "../../src/math/library.js";
import {inspectMath} from "../../src/math/inspect.js";
import {connectConstant} from "../../src/math/motion/constants.js";
import {pointMotions, type Drive} from "../../src/math/motion/inputs.js";
import {pointIntent} from "../../src/math/motion/intent.js";
import {solveMotion} from "../../src/math/motion/solve.js";
import {studyPoint} from "../../src/math/motion/study.js";
import {renderMathSync} from "../../src/math/render.js";
import {readSource} from "../../src/math/source.js";
import type {MathDiagramMark} from "../../src/math/types.js";
import {mathInventory} from "../math-references.js";

const {values} = parseArgs({options: {only: {type: "string"}, all: {type: "boolean"}}});
const examples = [
  ...mathLibrary,
  ...mathInventory(process.cwd()).flatMap(({id}) => {
    const file = JSON.parse(readFileSync("examples/reference/" + id + ".figure.json", "utf8"));
    return file.marks
      .filter((m: MathDiagramMark) => m.type === "mathDiagram")
      .map((m: MathDiagramMark) => ({code: id, dsl: m.dsl})) as {code: string; dsl: string}[];
  }),
].filter((q) => !values.only || q.code === values.only);
if (!examples.length) throw Error("검사할 수학 작도 예제가 없습니다.");

// Use the editor's pointer-to-DSL conversion. Exercise the full printed
// construction after each trial, including hidden points and other curves.
// A short movement may be perpendicular to a locus or outside a valid branch.
function open(dsl: string) {
  const mark: MathDiagramMark = {type: "mathDiagram", x: 0, y: 0, width: 760, dsl};
  const print = renderMathSync(mark, true);
  const inspection = inspectMath(mark, print);
  const source = readSource(dsl);
  return {mark, source, motions: pointMotions(source), origin: {dsl, scene: print.scene, inspection}};
}

const locked: string[] = [];
const counts = {free: 0, constrained: 0, connected: 0, moves: 0, failed: 0};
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

for (const {code, dsl} of examples) {
  const view = open(dsl);
  const {points, frame} = view.origin.inspection;
  for (const id of view.motions.keys()) {
    if (!frame || !points[id]) throw Error(code + " · " + id + "의 위치가 누락되었습니다.");
    const motion = studyPoint(view.mark, id, frame)!;
    if (motion.fixed) {
      if (!motion.constants?.length) {
        locked.push(code + " " + id);
        continue;
      }
      counts.connected++;
      for (const item of values.all ? motion.constants : motion.constants.slice(0, 1)) {
        const linked = open(connectConstant(dsl, item));
        const p = linked.origin.inspection.points[id];
        if (!p || Math.hypot(p.x - points[id].x, p.y - points[id].y) > 0.01)
          throw Error(code + " · " + id + "의 상수를 연결하면서 점이 바뀌었습니다.");
        check(
          linked,
          code,
          id,
          linked.motions.get(id)?.drives.find((d) => d.name === "변수 " + item.variable),
        );
      }
      continue;
    }
    if (motion.local === "free") counts.free++;
    else counts.constrained++;
    view.motions.set(id, motion);
    check(view, code, id, motion.drives[0]);
    if (values.all) for (const option of motion.drives.slice(1)) check(view, code, id, option);
  }
}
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
console.log("이동 확인", counts.moves, "실패", counts.failed);
if (counts.failed) process.exitCode = 1;

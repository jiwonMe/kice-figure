import {length} from "../../src/math/coordinates.js";
import {expandFrame} from "../../src/math/edit.js";
import {inspectMath} from "../../src/math/inspect.js";
import {type Motion} from "../../src/math/motion/inputs.js";
import {pointIntent} from "../../src/math/motion/intent.js";
import {nearbyPointEdit} from "../../src/math/motion/nearby.js";
import {solveMotion} from "../../src/math/motion/solve.js";
import {studyPoint} from "../../src/math/motion/study.js";
import {ConstructionError, renderMathSync} from "../../src/math/render.js";
import {readSource} from "../../src/math/source.js";
import type {MathDiagramMark, Frame} from "../../src/math/types.js";

export const guides = {direct: 0, margin: 0, nearby: 0, skipped: 0, failed: 0};

function tryPrint(mark: MathDiagramMark, frame: Frame) {
  let attempt = mark;
  for (const extra of [0, 0.2, 0.5, 1]) {
    if (extra) attempt = {...mark, dsl: expandFrame(mark.dsl, frame, 1 + extra)};
    try {
      renderMathSync(attempt, true);
      return extra ? "margin" : "direct";
    } catch (e) {
      if (!(e instanceof ConstructionError && e.errors.every((issue) => ["SNG-E03", "SNG-E06"].includes(issue.code))))
        return;
    }
  }
}

/** Hit between actual probe samples, not exactly at the solver's knots.
 * The clicked position must resolve on the intended branch. Then check
 * the whole print, including all downstream projections and fills. */
export function checkGuides(
  code: string,
  mark: MathDiagramMark,
  origin: Parameters<typeof pointIntent>[2],
  motion: Motion,
) {
  const {id} = motion,
    {scene, inspection} = origin;
  const frame = inspection.frame!,
    p = inspection.points[id];
  const zoom = Math.min(1, 740 / scene.width, 645 / scene.height);
  for (const d of motion.drives) {
    if (!d.axis || d.inputs.length !== 1 || (motion.local && !d.support) || d.tracks?.length) continue;
    const drive = d.name;
    const studied = studyPoint(mark, id, frame, {drive, zoom})!;
    const locus = studied.drives.find((q) => q.name === drive)?.locus;
    if (!locus) continue;
    for (const arm of locus.arms) {
      const i = Math.max(1, Math.floor(arm.points.length * 0.72)),
        a = arm.points[i - 1],
        b = arm.points[i];
      const to = {x: a.x * 0.32 + b.x * 0.68, y: a.y * 0.32 + b.y * 0.68};
      if (length(p, to) * zoom < 3 || to.x < 0 || to.y < 0 || to.x > scene.width || to.y > scene.height) {
        guides.skipped++;
        continue;
      }
      try {
        const request = pointIntent(
          readSource(mark.dsl),
          new Map([[id, studied]]),
          origin,
          {id, part: "point"},
          [id],
          drive,
          p,
          to,
          false,
          0,
          zoom,
        );
        if (typeof request === "string" || !request.seed) throw Error("안내선에서 선택한 기준값이 없습니다.");
        const result = solveMotion(mark, request);
        if (!(result.error * zoom < 1.35)) throw Error("목표와의 거리 " + (result.error * zoom).toFixed(2) + "px");
        const kind = tryPrint({...mark, dsl: result.dsl}, frame);
        if (kind) {
          guides[kind]++;
          continue;
        }
        const near = nearbyPointEdit(mark.dsl, {ids: [id], proposed: result.dsl});
        if (!near) throw Error("작도 가능한 위치가 없습니다.");
        const shorter = {...mark, dsl: near};
        const at = inspectMath(shorter, renderMathSync(shorter, true), false).points[id];
        if (!at || length(at, p) * zoom < 0.5) throw Error("대안의 이동 거리가 너무 짧습니다.");
        guides.nearby++;
      } catch (e) {
        console.error("안내선", code, id, drive, e instanceof Error ? e.message.split("\n")[0] : String(e));
        guides.failed++;
      }
    }
  }
}

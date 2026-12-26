import { t } from "../i18n/index.js";
import {assertFigureSchema} from "../validate.js";
import {moveStudy, moveSource} from "../earth/seismic/edit.js";
import {section, study, studyWarning} from "../earth/seismic/geometry.js";
import type {Plate} from "../earth/seismic/parts.js";
import type {RecordNode} from "../workspace/figure-path.js";

/** Compact instruction shared by preset.set.source and a patch on an existing mark.
 * Only the underlying distance, side and angle fields reach the saved drawing. */
export function shiftSource(raw: RecordNode, command: unknown): Plate {
  const m = assertFigureSchema({figureVersion: 1, marks: [raw]}).marks![0] as Plate;
  if (command == null || typeof command !== "object" || Array.isArray(command))
    throw Error(t('source에는 위치나 깊이가 필요합니다.'));
  const keys = Object.keys(command);
  if (
    !keys.length ||
    keys.some((key) => !["x", "y", "dx", "dy", "depth"].includes(key)) ||
    !Object.values(command).every(Number.isFinite)
  )
    throw Error(t('source의 x, y, dx, dy, depth는 숫자로만 입력할 수 있습니다.'));
  const {x, y, dx, dy, depth} = command as Partial<Record<"x" | "y" | "dx" | "dy" | "depth", number>>;
  if (depth != null && depth < 0) throw Error(t('진원 깊이는 0 이상이어야 합니다.'));
  if (m.type === "seismicSection") {
    const g = section(m);
    if (depth != null && (y != null || dy != null)) throw Error(t('단면의 세로 위치는 y 또는 깊이 중 하나로 정하세요.'));
    const focus = {
      x: (x ?? g.source.x) + (dx ?? 0),
      y: depth == null ? (y ?? g.source.y) + (dy ?? 0) : depth * m.kmScale,
    };
    if (focus.y < 0) throw Error(t('진원은 지표면 아래에 놓으세요.'));
    return moveSource(m, focus);
  }
  const g = study(m);
  if (!g || (!g.point && (x == null || y == null)))
    throw Error(studyWarning(m) ?? t('거리 원 두 개 또는 세 개가 있어야 작도할 수 있습니다.'));
  if (depth != null && g.stations.length !== 3) throw Error(t('진원 깊이를 조절하려면 관측소 세 곳을 지정하세요.'));
  const point = {x: (x ?? g.point!.x) + (dx ?? 0), y: (y ?? g.point!.y) + (dy ?? 0)};
  const next = moveStudy(m, point, depth);
  if (!study(next)?.point) throw Error(studyWarning(next) ?? t('진앙을 작도할 수 없습니다.'));
  return next;
}
export function sourceState(m: Plate) {
  const round = (n: number) => +n.toFixed(5);
  if (m.type === "seismicSection") {
    const g = section(m);
    return {x: round(g.source.x), y: round(g.source.y), depth: round(g.depth)};
  }
  const g = study(m);
  if (g?.point) return {x: round(g.point.x), y: round(g.point.y), ...(g.depth != null && {depth: round(g.depth)})};
}

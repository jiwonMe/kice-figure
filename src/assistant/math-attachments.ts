import { t } from "../i18n/index.js";
import {axisPath} from "../math/axes.js";
import {attachPoint, type Attachment} from "../math/snapping/link.js";
import {pathKinds, readSource, type Source} from "../math/source.js";
import {entries} from "./math-contract.js";

export type PointAttachments = {id: string; options: readonly Attachment[]};

// Expose possibilities only for relationship edits. Moving to a different
// numbered intersection and changing a coefficient have their own controls.
const detach =
  /(?:자유점|자유로운\s*점|독립된?\s*점)(?:으로|로|이\s*되|\s*전환)|(?:연결|종속|관계|구속|제약).{0,6}(?:풀|떼|끊|해제|삭제|없애)|(?:점|교점|선분|곡선|경로|직선|그래프|원|[A-Z]).{0,10}(?:분리|떼어|떼\s*줘)|\b(?:detach|unlink)\b|make .*free point/i;
const attach =
  /(?:교점|절편|교차점|경로|곡선|직선|선분|원(?:\s*[a-zA-Z_]\w*)?\s*(?:위|에|을)|그래프|도형).{0,26}(?:연결|따라|붙|묶|고정|구속|종속|연동)|(?:연결|묶|따라).{0,18}(?:교점|절편|경로|직선|그래프)|attach|link to|bind to/i;
export function requestedAttachment(task: string): Attachment["kind"] | undefined {
  if (detach.test(task) && !/(?:라벨|레이블|이름|문자|label).{0,10}(?:떼|분리)/i.test(task)) return "FreePoint";
  if (!attach.test(task)) return;
  return /교점|교차점|절편|intersection|intercept/i.test(task) ? "Intersect" : "PointOnPath";
}
export function editAttachment(dsl: string, raw: unknown, known?: PointAttachments) {
  const changes = entries(raw);
  if (!known || changes.length !== 1 || changes[0][0] !== known.id)
    throw Error(t('선택한 점에 현재 연결할 수 있는 후보가 없습니다. 맞출 위치와 점을 확인하세요.'));
  const value = changes[0][1];
  if (typeof value !== "number" || !Number.isInteger(value) || value < 1 || value > known.options.length)
    throw Error(t('선택한 점의 연결 후보 번호를 확인하세요.'));
  return attachPoint(readSource(dsl), known.id, known.options[value - 1]);
}

export function attachmentGuide(dsl: string, offer: PointAttachments) {
  const s = readSource(dsl);
  const paths = (v: Attachment) => v.paths.map((key) => axisPath(s, key)?.label ?? key).join(" × ");
  const choices = offer.options.map(
    (v, i) =>
      i +
      1 +
      "=" +
      (v.kind === "FreePoint" ? "detach" : v.kind === "Intersect" ? "intersection " + paths(v) : "on " + paths(v)),
  );
  return `Verified connections for ${offer.id} in order: ${choices.join(", ")}. Use "attach" alone, mapping this point ID to the requested 1-based choice number. Preserve its position and labels. If no choice matches, leave the point unchanged.`;
}

/** Emit a validated example only when the choice is unambiguous. */
export function attachmentExample(s: Source, task: string, ids: string[], offer?: PointAttachments) {
  const desired = requestedAttachment(task);
  if (!offer || !ids.includes(offer.id) || !desired) return;
  const names = new Set(desired === "FreePoint" ? [] : task.match(/[a-zA-Z_]\w*/g));
  const required = [...names].filter((name) => pathKinds.has(s.byId.get(name)?.kind ?? ""));
  for (const name of ["@axis:x", "@axis:y"]) {
    const axis = axisPath(s, name);
    if (desired !== "FreePoint" && axis && task.includes(axis.label)) required.push(name);
  }
  const hits = offer.options
    .map((link, i) => ({link, n: i + 1}))
    .filter(({link}) => link.kind === desired && required.every((name) => link.paths.some((path) => path === name)));
  return hits.length === 1 ? {attach: {[offer.id]: hits[0].n}} : null;
}

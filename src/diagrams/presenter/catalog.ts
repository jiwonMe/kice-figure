import {t} from "../../i18n/index.js";
import {libraryIndex} from "../../workspace/figure-search.js";
import {poseInfo, poses} from "./geometry.js";
import type {PresenterPose} from "./types.js";

export const portraitGroups = {
  teaching: "교사",
  class: "학생",
  talkers: "대화",
  studio: "방송·취재",
  speech: "연설",
  east: "동양 인물",
  west: "서양 인물",
  life: "일상·운동",
} as const;

export type PortraitGroup = keyof typeof portraitGroups;
const terms: Record<PortraitGroup, string> = {
  teaching: "발표자 강의 설명 교실 선생님 칠판 수업",
  class: "학생 학교 교실 수업",
  talkers: "발언 대화 토론",
  studio: "방송 보도 취재 진행",
  speech: "발표 연단 연설 강연 발언",
  east: "동양 역사 사상",
  west: "서양 역사 사상",
  life: "생활 일상",
};
const tests: Record<string, string> = {CSAT: "수능", JUN: "6월 모의평가", SEP: "9월 모의평가"};

export function portraitEntry(id: PresenterPose) {
  const p = poseInfo(id);
  const [year, exam, , q] = p.source.split("-");
  const number = Number(q.slice(1));
  const mode = p.group as PortraitGroup;
  const sub = portraitGroups[mode];
  const keywords = [terms[mode], p.keywords, t(p.title), t(p.subject), p.source, p.hand ? "가리키기 손짓 손끝" : ""].join(" ");
  return {
    id,
    mode,
    sub,
    title: p.title,
    subject: p.subject,
    year: Number(year),
    exam,
    number,
    sourceCaption: t("{0} {1} · {2} {3}번", year, t(tests[exam]), t(p.subject), number),
    terms: keywords,
    editable: true,
    placement: "인물",
    evidence: p.title,
  };
}
let index: ReturnType<typeof libraryIndex<ReturnType<typeof portraitEntry>>> | undefined;

/** Reuse question, subject aliases and Hangul initial matching from the
 * reference library. Keep poses from one conversation next to each other. */
export function findPortraits(query = "", group?: string, only: readonly PresenterPose[] = poses) {
  if (!query.trim() && !group) return only;
  index ??= libraryIndex(poses.map(portraitEntry), () => ["인물 삽화 사람"]);
  return index({query, mode: group, only}).map((p) => p.id);
}

export function isPresenterPose(value: unknown): value is PresenterPose {
  return typeof value === "string" && poses.includes(value as PresenterPose);
}

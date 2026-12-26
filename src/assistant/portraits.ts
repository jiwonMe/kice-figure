import { t } from "../i18n/index.js";
import {findPortraits, isPresenterPose, portraitEntry, type PortraitGroup} from "../diagrams/presenter/catalog.js";
import {poseInfo, poses, presenterHeight, presenterLayout} from "../diagrams/presenter/geometry.js";
import type {ExamPresenterMark, PresenterPose} from "../diagrams/presenter/types.js";
import type {RecordNode} from "../workspace/figure-path.js";

export const asksForPortrait =
  /발표자|인물(?:삽화|그림|벡터|일러스트|이미지)|교사|선생님|선생이|학생(?:들)?(?:[이가의]|몇|[두세네한]|[2-5])?(?:대화|토론|모습|뒷모습|발표|말풍선|삽화|교복|명|사람|질문)|교복|강의하는|칠판앞|수업장면|수업모습|앵커|기자(?:가|의|와|를|인터뷰|회견|모습|$)|인터뷰하는|사상가|유학자|철학자|(?<!광)선비(?!교)|연설자|연단에서|야구선수|한복(?:을입은|인물)|토론자|사회자|아나운서|리포터/;
const compact = (s: string) =>
  s
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[\s.,·]/g, "");
const roles: [PortraitGroup, RegExp][] = [
  ["teaching", /교사|선생|칠판|강의|수업|발표자|회전판/],
  ["class", /학생|교복|뒷모습|청중|하복/],
  ["studio", /앵커|기자|뉴스|인터뷰|마이크|리포터|보도|아나운서/],
  ["east", /선비|갓을|동양|조선|유학|문신|불교|승려|동아시아/],
  ["west", /서양|고대그리스|서구|철학자/],
  ["speech", /연설|연단|강연|교탁|단상/],
  ["talkers", /사회자|설문|토론자/],
  ["life", /한복|야구|고민|턱을괴/],
];
const details = [
  "안경",
  "마이크",
  "연단",
  "원고",
  "묶은머리",
  "교복",
  "뉴스",
  "갓을",
  "회전판",
  "체크",
  "후드",
  "학생",
  "선비",
  "선생님",
  "동양",
  "서양",
  "뒷모습",
  "옆모습",
  "과학",
  "화학",
  "물리",
  "손을",
  "머리를묶",
  "가리키",
  "제복",
  "야구",
  "한복",
  "포니테일",
  "정장",
  "마스크",
  "단발",
  "책상",
  "카디건",
  "머리띠",
  "넥타이",
  "모자",
  "조끼",
  "턱을괴",
  "안경을쓴",
  "기자",
  "앵커",
  "검지",
  "사상가",
  "조선",
  "유학",
  "갓",
  "실험",
  "강의",
  "여학생",
  "남학생",
  "남성",
  "여성",
  "남교사",
  "여교사",
];

/** Keep the context small even when the local gallery grows. Reserve a
 * slot for each requested role before adding alternatives and classmates. */
export function suggestPortraits(task: string, limit = 7): PresenterPose[] {
  const query = compact(task);
  const groups = roles.filter(([, re]) => re.test(query)).map(([name]) => name);
  const anyScholar = /사상가|철학자/.test(query) && !groups.includes("east") && !groups.includes("west");
  if (anyScholar) groups.push("east", "west");
  if (!groups.length && /대화|토론|발언/.test(query)) groups.push("talkers");
  const traits = details.filter((v) => query.includes(v));
  const words: string[] = task.toLowerCase().match(/[a-z][a-z0-9]+/g) ?? [];
  const source = task.match(/20\d\d-(?:CSAT|JUN|SEP)-[a-z0-9]+-Q\d+(-[FST]\d+)?/i)?.[0];
  const ref = source ? new Set(findPortraits(source)) : undefined;
  const ranked = poses
    .map((id) => {
      const p = poseInfo(id),
        entry = portraitEntry(id);
      const text = compact(entry.terms + " " + entry.title + " " + entry.subject);
      let score = groups.includes(entry.mode) ? 30 : 0;
      if (words.includes(id.toLowerCase()) || query.includes(compact(entry.title))) score += 150;
      if (ref?.has(id)) score += 100;
      if (query.includes(String(entry.year)) && query.includes(entry.number + "번")) score += 4;
      if (query.includes(compact(entry.subject))) score += 9;
      if (p.hand && /가리키|손짓|손을/.test(query)) score += 5;
      if (entry.mode === "teaching" && /교사|선생/.test(query)) {
        if (/안경[^교선]{0,6}(?:교사|선생)/.test(query) && text.includes("안경")) score += 14;
        if (/교사|선생/.test(p.title)) score += 3;
        if (/실험|과학/.test(query) && text.includes("과학")) score += 11;
      }
      if (
        entry.mode === "class" &&
        /학생/.test(query) &&
        /교사|선생/.test(query) &&
        !/뒷모습|칠판|청중/.test(query) &&
        text.includes("뒷모습")
      )
        score -= 6;
      for (const trait of traits)
        if (text.includes(trait.replace("갓을", "갓")) && !(trait === "학생" && entry.mode === "teaching"))
          score += trait.length >= 3 ? 7 : 5;
      return {id, group: entry.mode, score};
    })
    .sort((a, b) => b.score - a.score);
  const chosen = new Set<PresenterPose>();
  if (ranked[0].score > 0) chosen.add(ranked[0].id);
  const reserve = (group: PortraitGroup) => {
    const top = ranked.find((p) => p.group === group);
    if (top) chosen.add(top.id);
  };
  // An unspecified pair should face one another in the same scene. When
  // roles are explicit, prioritise one example of each before looking for peers.
  for (const group of groups) if (!anyScholar || (group !== "east" && group !== "west")) reserve(group);
  if (/사상가|대화|마주|토론|두명|세명|두사람/.test(query)) {
    for (const key of [...chosen]) {
      const peer = ranked.find(
        (p) =>
          !chosen.has(p.id) &&
          poseInfo(p.id).source === poseInfo(key).source &&
          poseInfo(p.id).facing !== poseInfo(key).facing,
      );
      if (peer) chosen.add(peer.id);
    }
  }
  if (anyScholar) {
    reserve("east");
    reserve("west");
  }
  for (const {id, score} of ranked) {
    if (
      chosen.size >= limit ||
      (ranked[0].score > 0 && score <= 0) ||
      (ranked[0].score >= 100 && score < 100 && groups.length < 2)
    )
      break;
    chosen.add(id);
  }
  return [...chosen].slice(0, limit);
}

export function portraitGuide(task: string) {
  const ids = suggestPortraits(task);
  const options = ids
    .map((id) => {
      const p = poseInfo(id);
      return `${id}=${p.title} (${p.width}×${p.height}, ${p.facing}${p.hand ? ", hand " + p.hand.x + "," + p.hand.y : ""})`;
    })
    .join(", ");
  return (
    "Use native vector people. Example " +
    JSON.stringify({preset: "examPresenter", at: {x: 150, y: 190}, set: {pose: ids[0], height: 135}}) +
    ". at is the centre. Explicit set.x,y use the top left. Keep a distinct mark per person, examCard per bubble and table for data. Preserve aspect ratio. Set facing to left or right, shading 0–1, ink optional. Use the exact pose IDs. Original dimensions and hand offsets follow. " +
    options
  );
}

/** Changing pose or height must not displace the centre supplied in at.
 * Respect either explicit coordinate independently. */
export function positionPortrait(value: ExamPresenterMark, mark: RecordNode, set: RecordNode) {
  const id = mark.pose;
  const pose = isPresenterPose(id)
    ? id
    : typeof id === "string"
      ? poses.find((p) => poseInfo(p).title === id || p.toLowerCase() === id.toLowerCase())
      : undefined;
  if (!pose) throw Error(t('등록된 인물의 pose를 선택하세요. {0}', suggestPortraits(String(id), 3).join(", ")));
  const scale = value.height / presenterHeight(value.pose);
  mark.pose = pose;
  if (!Object.hasOwn(set, "height")) mark.height = Math.round(presenterHeight(pose) * scale * 1000) / 1000;
  if (!Number.isFinite(mark.height)) return;
  const a = presenterLayout(value).center;
  const b = presenterLayout(mark as ExamPresenterMark).center;
  for (const key of ["x", "y"] as const)
    if (!Object.hasOwn(set, key)) mark[key] = Math.round((value[key] + a[key] - b[key]) * 1000) / 1000;
}

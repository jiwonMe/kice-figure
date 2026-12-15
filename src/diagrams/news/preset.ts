import {newsLayout} from "./layout.js";
import type {NewsClipMark} from "./types.js";
export const sampleHeadline = "인구 감소 지역, 생활 기반 확충";
export const sampleMasthead = "○○ 신문  (2025년 ○월 ○일)";
export function makeNewsClip(cx: number, cy: number, unit = 1): NewsClipMark {
  const m: NewsClipMark = {
    type: "newsClip",
    name: "신문 스크랩",
    x: cx - 165 * unit,
    y: cy,
    width: 330 * unit,
    fontSize: 18 * unit,
    strokeWidth: unit,
    headline: sampleHeadline,
    masthead: sampleMasthead,
    text: "[[(가)]]은/는 인구 감소에 대응하기 위해 __생활 기반 시설__을 확충하기로 했다. 특히 주민들이 병원과 시장을 편리하게 오갈 수 있도록 버스 노선을 늘릴 계획이다.",
  };
  const g = newsLayout(m);
  m.x = cx - g.width / 2;
  m.y = cy - g.height / 2;
  return m;
}

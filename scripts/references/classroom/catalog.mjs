import {readFileSync} from "node:fs";
import {poses} from "./poses.mjs";

const read = (group) => JSON.parse(readFileSync(new URL(`./people/${group}.json`, import.meta.url)));
const original = {
  lecture: "설명 칠판 화면 선생님 여교사 발표",
  seminar: "안경 발표 화면 설명 선생님 남교사",
  discussion: "손짓 표 질문 선생님 여교사 강의",
  talk: "남교사 정장 칠판 강의 선생님 손짓 전신",
  spin: "회전판 돌리기 손가락 여교사 게임 경제",
  pupilA: "뒷모습 여학생 긴 머리 청중",
  pupilB: "뒷모습 남학생 청중",
  pupilC: "뒷모습 여학생 단발 안경 청중",
  pupilD: "뒷모습 남학생 짧은 머리 청중",
};
export function* catalog() {
  for (const [key, pose] of Object.entries(poses))
    yield [
      key,
      {
        ...pose,
        group: pose.hand ? "teaching" : "class",
        keywords: original[key],
        subject: key === "spin" ? "경제" : key === "discussion" ? "사회·문화" : "세계지리",
      },
    ];
  for (const group of ["teaching", "class", "talkers", "studio", "speech", "east", "west", "life"])
    for (const [key, pose] of Object.entries(read(group))) yield [key, {...pose, group}];
}

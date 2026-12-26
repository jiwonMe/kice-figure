import { t as tr } from "../i18n/index.js";
import type {DialogueTurn, ExamDialogueMark as Dialogue, FigureSlot} from "./exam-dialogue-types.js";
import type {Sheet} from "../workspace/sheet.js";
import type {Path} from "../workspace/figure-path.js";
import {dialogueLayout} from "./exam-dialogue-layout.js";

export function makeExamDialogue(cx: number, cy: number, k = 1): Dialogue {
  const m: Dialogue = {
    type: "examDialogue",
    name: "대화문",
    x: cx - 227 * k,
    y: cy,
    width: 454 * k,
    fontSize: 17 * k,
    strokeWidth: k,
    turns: [
      {speaker: "갑", text: "자료에서 [[(가)]]에 해당하는 지역을 찾았어."},
      {speaker: "을", text: "이 지역의 __위치와 지형__을 함께 살펴보자."},
    ],
  };
  m.y -= dialogueLayout(m).height / 2;
  return m;
}
export function makeReadingPassage(cx: number, cy: number, k = 1): Dialogue {
  const m: Dialogue = {
    type: "examDialogue",
    name: "설명문",
    x: cx - 185 * k,
    y: cy,
    width: 370 * k,
    fontSize: 17 * k,
    strokeWidth: k,
    firstIndent: 17 * k,
    turnGap: 5 * k,
    turns: [
      {text: "태양 에너지는 지구의 위도에 따라 다르게 분포한다. 이 차이는 대기와 해수의 이동에 영향을 준다."},
      {text: "자료에서 ㉠__위도__에 따른 변화를 읽고 [[(가)]] 지역의 특징을 설명하시오."},
    ],
  };
  m.y -= dialogueLayout(m).height / 2;
  return m;
}

export const isPassage = (m: Dialogue) => m.turns.every((t) => !t.speaker?.trim());
export function examDialoguePart(m: Dialogue, key: string) {
  if (key === "body") return {kind: "body", i: 0} as const;
  if (key === "slot" && m.slot) return {kind: "slot", i: 0} as const;
  const n = /^turn:(\d+)$/.exec(key);
  if (n && m.turns[+n[1]]) return {kind: "turn", i: +n[1]} as const;
}
export function removeExamDialoguePart(m: Dialogue, key: string): Dialogue {
  const part = examDialoguePart(m, key);
  if (part?.kind === "slot") {
    const {slot, ...next} = m;
    return next;
  }
  if (part?.kind !== "turn" || m.turns.length === 1) return m;
  return {...m, turns: m.turns.filter((_, i) => i !== part.i)};
}
export function addTurn(m: Dialogue, at = m.turns.length, copy?: DialogueTurn): Dialogue {
  const used = new Set(m.turns.map((t) => t.speaker));
  const speaker = [..."갑을병정무기경신임계"].find((q) => !used.has(q)) ?? "학생 " + (m.turns.length + 1);
  const t = copy ? {...copy} : isPassage(m) ? {text: "새 문단을 입력하세요."} : {speaker, text: "발언을 입력하세요."};
  const turns = m.turns.slice();
  turns.splice(at, 0, t);
  return {...m, turns};
}
export function moveTurn(m: Dialogue, i: number, j: number): Dialogue {
  if (i === j || !m.turns[i] || !m.turns[j]) return m;
  const turns = m.turns.slice();
  turns.splice(j, 0, ...turns.splice(i, 1));
  return {...m, turns};
}
export function makeSlot(m: Dialogue, side: FigureSlot["side"] = "right"): FigureSlot {
  const {width, fs} = dialogueLayout(m);
  return {side, width: width * 0.31, height: fs * 3.75, gap: fs * 0.72};
}

export function dialogueSheet(m: Dialogue, path: Path): Sheet {
  const passage = isPassage(m);
  const replace = (v: Dialogue) => [[path, v]] as ReturnType<Sheet["write"]>;
  return {
    headers: passage ? ["문단"] : ["화자", "발언"],
    rows: m.turns.map((t) => (passage ? [{value: t.text}] : [{value: t.speaker ?? ""}, {value: t.text}])),
    append: () => replace(addTurn(m)),
    removeRow: (i) => replace(removeExamDialoguePart(m, "turn:" + i)),
    write({row, col}, data) {
      const turns = m.turns.map((t) => ({...t}));
      data.forEach((line, i) => {
        const index = row + i;
        if (col < 0 || col + line.length > (passage ? 1 : 2) || index < 0 || index > turns.length)
          throw Error(passage ? tr('한 열에 문단 하나씩 붙여 넣으세요.') : tr('화자와 발언 두 열을 확인하세요.'));
        const entry = turns[index] ?? (turns[index] = {text: ""});
        line.forEach((v, j) => (entry[!passage && col + j === 0 ? "speaker" : "text"] = v));
      });
      return replace({...m, turns});
    },
  };
}

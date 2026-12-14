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
  const t = copy ? {...copy} : {speaker, text: "발언을 입력하세요."};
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
  const replace = (v: Dialogue) => [[path, v]] as ReturnType<Sheet["write"]>;
  return {
    headers: ["화자", "발언"],
    rows: m.turns.map((t) => [{value: t.speaker ?? ""}, {value: t.text}]),
    append: () => replace(addTurn(m)),
    removeRow: (i) => replace(removeExamDialoguePart(m, "turn:" + i)),
    write({row, col}, data) {
      const turns = m.turns.map((t) => ({...t}));
      data.forEach((line, i) => {
        const index = row + i;
        if (col < 0 || col + line.length > 2 || index < 0 || index > turns.length)
          throw Error("화자와 발언 두 열을 확인하세요.");
        const entry = turns[index] ?? (turns[index] = {speaker: "", text: ""});
        line.forEach((v, j) => (entry[col + j === 0 ? "speaker" : "text"] = v));
      });
      return replace({...m, turns});
    },
  };
}

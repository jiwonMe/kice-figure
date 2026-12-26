import type {GroupMark} from "vega";
import type {FigureMark} from "../types.js";
import {dialogueLayout} from "./exam-dialogue-layout.js";
import type {ExamDialogueMark} from "./exam-dialogue-types.js";
import {paperBinding} from "./exam-paper-edit.js";
import {printLabelWidth} from "../print/typography.js";

/** One dashed entry. `label` is the ①–⑤ or ㉠–㉤ printed at the end of its leader. */
export type PlanEntry = {text: string; note?: string; label?: string};
export type PlanSection = {heading: string; entries: PlanEntry[]};
export interface PlanSheet {
  title?: string;
  sections: PlanSection[];
  /** Paper width without the leaders and their labels. */
  width?: number;
  fontSize?: number;
  /** Bullet before each entry. */
  bullet?: string;
  /** Tint behind the section headings, as used for the dates of a journal. */
  headingFill?: string;
}

const value = <T>(v: T) => ({value: v});
const r = (n: number) => Math.round(n * 100) / 100;

/** The wire-bound plan of a speech or a journal, as printed in the 2028 Korean
 * sample items 2 and 28. The paper and leaders follow the wrapped text, and
 * every layer remains an independent native element in the group. */
export function planSheet(sheet: PlanSheet, x = 0, y = 0): GroupMark {
  const {title, sections, width = 445, fontSize: fs = 17, bullet = "○", headingFill} = sheet;
  const left = fs * 1.95,
    inset = fs * 0.62,
    boxWidth = width - left - inset - fs * 0.9;
  const labelX = width + fs * 2.72;
  const layers: FigureMark[] = [];
  const text = (tx: number, ty: number, content: string, bold = true, align: "left" | "center" = "left", font = "kice:gothic") =>
    layers.push({
      type: "text",
      encode: {
        update: {
          x: value(r(tx)),
          y: value(r(ty)),
          text: value(content),
          fontSize: value(fs),
          font: value(font),
          align: value(align),
          baseline: value("middle" as const),
          fill: value("#111111"),
          ...(bold && {fontWeight: value("bold" as const)}),
        },
      },
    });

  let top = fs * 0.95;
  if (title) {
    text(width / 2 + fs * 0.4, top + fs * 0.5, title, true, "center");
    top += fs * 1.75;
  }
  sections.forEach((section, i) => {
    if (i) top += fs * 0.72;
    if (section.heading) {
      if (headingFill)
        layers.push({
          type: "rect",
          encode: {
            update: {
              x: value(r(left - fs * 0.3)),
              y: value(r(top - fs * 0.16)),
              width: value(r(printLabelWidth(section.heading, fs) + fs * 0.6)),
              height: value(r(fs * 1.32)),
              fill: value(headingFill),
            },
          },
        });
      text(left, top + fs * 0.5, section.heading);
      top += fs * 1.42;
    }
    for (const entry of section.entries) {
      const body: ExamDialogueMark = {
        type: "examDialogue",
        name: (entry.label ?? section.heading) + " 내용",
        x: r(left + inset),
        y: r(top),
        width: r(boxWidth),
        fontSize: fs,
        font: "kice:gothic",
        frame: false,
        separator: "none",
        indent: r(fs * 1.02),
        paddingX: r(fs * 0.34),
        paddingY: r(fs * 0.3),
        leading: r(fs * 1.32),
        turnGap: 0,
        turns: [{speaker: bullet, text: entry.text}, ...(entry.note ? [{speaker: "↳", text: entry.note}] : [])],
      };
      const height = dialogueLayout(body).height;
      if (entry.label) {
        const mid = r(top + height / 2);
        layers.push({
          type: "rect",
          name: entry.label + " 점선 칸",
          encode: {
            update: {
              x: value(body.x),
              y: value(body.y),
              width: value(body.width),
              height: value(r(height)),
              stroke: value("#111111"),
              strokeWidth: value(r(fs * 0.045)),
              strokeDash: value([r(fs * 0.24), r(fs * 0.14)]),
            },
          },
        });
        layers.push({
          type: "rule",
          name: entry.label + " 지시선",
          encode: {
            update: {
              x: value(r(body.x + body.width + fs * 0.32)),
              y: value(mid),
              x2: value(r(labelX - fs * 0.78)),
              y2: value(mid),
              stroke: value("#111111"),
              strokeWidth: value(r(fs * 0.09)),
              strokeCap: value("round" as const),
              strokeDash: value([0.01, r(fs * 0.25)]),
            },
          },
        });
        text(labelX, mid, entry.label, false, "center", "kice:serif");
      }
      layers.push(body);
      top += height + fs * 0.26;
    }
  });
  const height = r(top + fs * 0.6);
  return {
    type: "group",
    name: "발표 계획지",
    encode: {update: {x: value(r(x)), y: value(r(y))}},
    marks: [
      {
        ...paperBinding(
          {type: "examPaper", name: "철사 제본 종이", x: 0, y: 0, width, height, fontSize: fs, strokeWidth: r(fs * 0.055)},
          "wire",
        ),
        edge: "left",
        corner: r(fs * 0.5),
        size: r(fs * 1.5),
        offset: r(fs * 0.17),
      },
      ...layers,
    ],
  } as GroupMark;
}

/** Outer size of the sheet, including the binding on the left and the labels. */
export function planSheetBox(group: GroupMark, fontSize = 17) {
  const paper = group.marks![0] as unknown as {width: number; height: number};
  const labels = group.marks!.some((m) => m.name?.endsWith("지시선"));
  const left = fontSize * 0.62,
    right = labels ? fontSize * 3.3 : fontSize * 0.45;
  return {left, width: left + paper.width + right, height: paper.height + fontSize * 0.45};
}

export function makePlanSheet(cx: number, cy: number, k = 1) {
  const sheet: PlanSheet = {
    width: 445 * k,
    fontSize: 17 * k,
    sections: [
      {heading: "[도입]", entries: [{text: "발표의 화제와 화제를 고른 까닭을 소개해야겠어.", label: "①"}]},
      {
        heading: "[전개]",
        entries: [
          {text: "조사한 내용을 두 가지로 나누어 예를 중심으로 설명해야겠어.", label: "②"},
          {text: "자료를 제시하며 청중이 궁금해할 점을 풀어 주어야겠어.", label: "③"},
          {text: "청중의 경험과 관련지어 내용을 정리해야겠어.", label: "④"},
        ],
      },
      {heading: "[정리]", entries: [{text: "발표 내용을 요약하고 청중에게 바라는 점을 전해야겠어.", label: "⑤"}]},
    ],
  };
  const box = planSheetBox(planSheet(sheet), 17 * k);
  return planSheet(sheet, cx - box.width / 2 + box.left, cy - box.height / 2);
}

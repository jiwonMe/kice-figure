import { t } from "../../i18n/index.js";
import type {OffsetLabel} from "../../graphics/diagram-label.js";
import {labelBox} from "../../graphics/diagram-label.js";
import type {DiagramPoint as Point} from "../../graphics/diagram-types.js";
import {withTextOrigin} from "../../print/text-source.js";
import type {TerrainProfileMark as Profile} from "./types.js";
import {profileGeometry, labelHeight} from "./geometry.js";

export type ProfileCaption = {
  path: (string | number)[];
  anchor: Point;
  label: OffsetLabel;
  title: string;
  dx: number;
  dy: number;
  dot?: number;
  box: ReturnType<typeof labelBox>;
};
export const dotSize = (m: Profile) => m.dotRadius ?? (m.fontSize ?? 21) * 0.16;
export const hasDot = (m: Profile, i: number) => m.points[i].dot ?? !!m.points[i].label;
export function profileLabels(m: Profile, g = profileGeometry(m)) {
  const fs = m.fontSize ?? 21;
  const notes: ProfileCaption[] = [];
  function add(
    path: ProfileCaption["path"],
    value: OffsetLabel | undefined,
    title: string,
    anchor: Point,
    dx: number | "left" | "right",
    dy: number,
    elevation?: number,
    dot?: number,
  ) {
    if (!value?.text) return;
    const text =
      elevation == null
        ? value.text
        : value.text
            .replaceAll("{고도}", labelHeight(m, elevation))
            .replaceAll("{높이}", labelHeight(m, elevation - (m.datum ?? 0)));
    const label = text === value.text ? value : withTextOrigin(value, {...value, text});
    if (typeof dx !== "number") {
      const width = labelBox(label, anchor, fs).width;
      dx = (dx === "left" ? -1 : 1) * (width / 2 + fs * 0.18);
    }
    notes.push({path, anchor, label, title, dx, dy, dot, box: labelBox(label, anchor, fs, dx, dy)});
  }
  for (const [i, p] of m.points.entries()) {
    const a = g.knots[i];
    const valley = (g.knots[i - 1]?.y ?? Infinity) < a.y && (g.knots[i + 1]?.y ?? Infinity) < a.y;
    const gap = hasDot(m, i) ? dotSize(m) : 0;
    const sign = valley ? 1 : -1;
    add(["points", i, "label"], p.label, t("{0} 이름", p.id), a, 0, sign * (fs * 0.61 + gap), p.elevation, gap);
    add(["points", i, "note"], p.note, t("{0} 관측값", p.id), a, 0, -sign * fs * 1.1, p.elevation, gap);
    if (p.measure && p.elevation > (m.datum ?? 0))
      add(
        ["points", i, "measure", "label"],
        p.measure.label,
        t("{0} 높이", p.id),
        {x: a.x, y: (a.y + m.height) / 2},
        p.measure.kind === "drop" ? fs * 0.88 : 0,
        0,
        p.elevation,
      );
  }
  for (const [i, l] of g.levels.entries()) {
    const label = l.guide.label;
    add(["levels", i, "label"], label, t("고도선 {0}", i + 1), {x: 0, y: l.y}, "left", 0, l.value);
  }
  add(["axis", "title"], m.axis?.title, t("고도축 제목"), {x: 0, y: 0}, -fs * 1.65, fs * 0.76);
  add(["axis", "zero"], m.axis?.zero, t("고도축 기준값"), {x: 0, y: m.height}, -fs * 0.56, 0, m.datum ?? 0);
  add(["groundLabel"], m.groundLabel, t("기준선 설명"), {x: m.width, y: m.height}, "right", 0, m.datum ?? 0);
  return notes;
}

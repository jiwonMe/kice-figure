import { t } from "../i18n/index.js";
import {setAxes, setFrame} from "./edit.js";
import {pathKinds, pointKinds, readSource, setAnnotation, setDirective, setFields, tidy, type Source} from "./source.js";
import type {Vec} from "./types.js";

type Size = {width: number; height: number};

/** One sheet for the full reference. Only its aspect and 300 dpi print width enter the drawing. */
export function tracingSheet(blank: string, {width, height}: Size) {
  const h = (10 * height) / width;
  const mm = Math.max(10, Math.min(300, (width * 25.4) / 300));
  return setFrame(setDirective(blank, "printWidthMm", Number(mm.toFixed(2))), {
    x: -5, y: -h / 2, width: 10, height: h,
  });
}

/** Register isotropic coordinates from two paper clicks. Ignore small deviations across the chosen axis. */
export function registerAxes(dsl: string, paper: Size, origin: Vec, unit: Vec) {
  if (readSource(dsl).rows.length) throw Error(t('도형을 그리기 전에 축을 맞춰 주세요.'));
  const dx = Math.abs(unit.x - origin.x), dy = Math.abs(unit.y - origin.y);
  const px = Math.max(dx, dy);
  if (!Number.isFinite(px) || px < Math.min(paper.width, paper.height) / 80)
    throw Error(t('원점에서 한 단위 떨어진 곳을 다시 클릭하세요.'));
  const x = -origin.x / px, y = (origin.y - paper.height) / px;
  const width = paper.width / px, height = paper.height / px;
  const pad = Math.min(width, height) * 0.03;
  // The default labels sit beyond the arrowheads and have a fixed print size.
  const within = (v: number, arrow = false) => Math.min(Math.max(pad, arrow ? 54 / px : 0), v * 0.5);
  return setAxes(setFrame(dsl, {x, y, width, height}), true, {
    xMin: tidy(x + within(-x)), xMax: tidy(x + width - within(x + width, true)),
    yMin: tidy(y + within(-y)), yMax: tidy(y + height - within(y + height, true)),
  });
}

/** Apply print defaults to newly drawn elements only, never to an import, undo or an existing style. */
export function tracingStyles(previous: Source, dsl: string) {
  const next = readSource(dsl);
  for (const row of next.rows) {
    const {id, kind} = row;
    if (previous.byId.has(id)) continue;
    const note = next.notes.get(id)?.fields;
    if (note?.visible === "false" || note?.isGuide === "true") continue;
    if (pointKinds.has(kind) && note?.label) {
      dsl = setAnnotation(dsl, id, {pointSize: 0, labelDistance: 9, labelSize: 34});
    } else if (pathKinds.has(kind) && !note?.lineWidth) {
      dsl = setAnnotation(dsl, id, {lineWidth: note?.lineDash ? 1.1 : 2.1});
    } else if (kind === "Text" && !row.fields.fontSize) {
      dsl = setFields(dsl, id, {fontSize: 16});
    }
  }
  return dsl;
}

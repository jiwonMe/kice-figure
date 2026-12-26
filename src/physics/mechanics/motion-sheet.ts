import { t } from "../../i18n/index.js";
import type {Path} from "../../workspace/figure-path.js";
import type {MotionTrackMark} from "./motion-types.js";
import {motionLayout} from "./motion-geometry.js";
import {scienceSheet} from "../../science-edit.js";
import type {Sheet} from "../../workspace/sheet.js";

export function motionSheet(m: MotionTrackMark, base: Path): Sheet {
  const rows = motionLayout(m).positions.map(({body: b, box}) => ({
    id: b.id,
    x: box.x,
    support: typeof b.at === "number" ? "" : b.at.body,
    lift: b.lift ?? 0,
    width: box.width,
    height: box.height,
    label: b.label?.text,
    title: b.title?.text,
    length: b.arrow?.length,
    arrow: b.arrow?.label?.text,
  }));
  const sheet = scienceSheet(rows, base, [
    {key: "id", name: "물체", locked: true},
    {key: "x", name: "위치 X", numeric: true},
    {key: "support", name: "연결", locked: true},
    {key: "lift", name: "높이", numeric: true},
    {key: "width", name: "너비", numeric: true},
    {key: "height", name: "세로", numeric: true},
    {key: "label", name: "안쪽", optional: true},
    {key: "title", name: "위쪽", optional: true},
    {key: "length", name: "화살표", numeric: true, optional: true},
    {key: "arrow", name: "표기", optional: true},
  ]);
  return {
    ...sheet,
    write(at, matrix) {
      const values = sheet.write(at, matrix)[0][1] as typeof rows;
      const next = structuredClone(m);
      next.bodies.forEach((b, i) => {
        const r = values[i],
          old = rows[i];
        if (r.x !== old.x) {
          if (r.support) throw Error(t('붙어 있는 물체는 {0}의 위치를 변경하거나 접촉을 해제하세요.', r.support));
          b.at = r.x;
        }
        if (r.width <= 0 || r.height <= 0) throw Error(t('물체의 너비와 세로 크기는 양수입니다.'));
        if (r.lift !== old.lift) b.lift = r.lift;
        if (r.width !== old.width) b.width = r.width;
        if (r.height !== old.height || (r.width !== old.width && !b.height)) b.height = r.height;
        for (const key of ["label", "title"] as const) {
          const text = r[key];
          if (text) b[key] = {...b[key], text};
          else delete b[key];
        }
        if (r.length === 0) throw Error(t('화살표를 없애려면 길이를 비우세요.'));
        if (r.length === undefined) {
          if (r.arrow && r.arrow !== old.arrow) throw Error(t('화살표 길이를 먼저 입력하세요.'));
          delete b.arrow;
        } else {
          b.arrow = {...b.arrow, length: r.length};
          if (r.arrow) b.arrow.label = {...b.arrow.label, text: r.arrow};
          else delete b.arrow.label;
        }
      });
      motionLayout(next);
      return [[base, next]];
    },
  };
}

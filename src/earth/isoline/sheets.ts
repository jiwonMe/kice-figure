import { t } from "../../i18n/index.js";
import {address, type Sheet} from "../../workspace/sheet.js";
import type {Path} from "../../workspace/figure-path.js";
import type {IsolineMapMark as Field} from "./types.js";
import {labelsOf} from "./layout.js";
import {isoKnot, removeIsolinePart} from "./edit.js";

export function lineSheet(m: Field, base: Path): Sheet {
  return {
    headers: [t("수치"), t("표시 위치 (%)"), t("굵기")],
    rows: m.lines.map((q) => [
      {value: q.value},
      {
        value: q.value
          ? labelsOf(q)
              .map((v) => +(v * 100).toFixed(3))
              .join(", ")
          : "",
      },
      {value: q.strokeWidth ?? m.strokeWidth ?? 1.25},
    ]),
    write({row, col}, rows) {
      if (row + rows.length > m.lines.length || rows.some((r) => r.length + col > 3))
        throw Error(t('그려진 선의 개수와 표의 열 수를 확인해 주세요.'));
      const lines = m.lines.slice();
      rows.forEach((r, k) => {
        const i = row + k,
          q = {...lines[i]};
        lines[i] = q;
        r.forEach((raw, j) => {
          const text = raw.trim(),
            c = col + j;
          if (!c) {
            q.value = text;
            return;
          }
          if (c === 1) {
            const values = text ? text.split(/[,，;\s]+/).map((s) => Number(s.replace(/[%％]$/, "")) / 100) : [];
            if (values.some((v) => !Number.isFinite(v) || v < 0 || v > 1))
              throw Error(t('{0}에 0~100 범위의 위치를 쉼표로 구분해 입력하세요.', address(i, c)));
            q.labels = values;
            return;
          }
          if (!text) {
            delete q.strokeWidth;
            return;
          }
          const pen = Number(text);
          if (!(pen > 0 && Number.isFinite(pen))) throw Error(t('{0}에 0보다 큰 굵기를 입력하세요.', address(i, c)));
          q.strokeWidth = pen;
        });
      });
      return [[[...base, "lines"], lines]];
    },
  };
}
export function knotSheet(m: Field, i: number, base: Path): Sheet {
  const q = m.lines[i],
    path = [...base, "lines", i, "knots"];
  const append = () => {
    const last = q.knots.at(-1)!;
    return {x: last.x + (m.fontSize ?? 20), y: last.y};
  };
  return {
    headers: ["X", "Y"],
    rows: q.knots.map((p) => [{value: p.x}, {value: p.y}]),
    append: () => [[path, [...q.knots, append()]]],
    removeRow: q.knots.length > 2 ? (j) => [[base, removeIsolinePart(m, isoKnot(i, j))!]] : undefined,
    write({row, col}, rows) {
      if (row + rows.length > 4096 || rows.some((r) => r.length + col > 2))
        throw Error(t('좌표는 X와 Y 두 열에 입력하세요. 최대 4096행입니다.'));
      const knots = [...q.knots];
      rows.forEach((r, k) => {
        const i = row + k,
          p = {...(q.knots[i] ?? append())};
        knots[i] = p;
        r.forEach((raw, j) => {
          const v = Number(raw);
          if (!raw.trim() || !Number.isFinite(v)) throw Error(t('{0}에 좌표를 숫자로 입력하세요.', address(i, col + j)));
          p[j + col ? "y" : "x"] = v;
        });
      });
      return [[path, knots]];
    },
  };
}

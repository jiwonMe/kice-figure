import {fractionsInLabel} from "../print/label-format.js";
import {printLabelWidth} from "../print/typography.js";

/** Typeset captions like "녹인 A(*s*)의 질량(g)" as one editable field.
 * Keep spaces explicit so that trimming at the ends of SVG runs cannot lose them. */
export function mixedCaption(text: string, size: number, mathSize?: number) {
  if (!mathSize || !/\p{Script=Hangul}/u.test(text) || !/\*\w+\*/u.test(text)) return;
  const [fraction] = text.matchAll(fractionsInLabel());
  if (fraction ? fraction[0] !== text : /[\\\t]/u.test(text)) return;
  const lines = fraction ? [fraction[1], fraction[2]] : [text];
  if (lines.some((line) => !/\p{Script=Hangul}/u.test(line) || /\([^)]*\p{Script=Hangul}/u.test(line))) return;
  const rows = lines.map((line, i) => {
    const dy = fraction ? (i ? 1 : -1) * Math.max(mathSize, size) * 0.62 : 0;
    let width = 0;
    const runs = [];
    for (const [part] of line.matchAll(/\p{Script=Hangul}+(?: \p{Script=Hangul}+)*|\s+|[^\s\p{Script=Hangul}]+/gu)) {
      if (!part.trim()) {
        width += part.length * size * 0.35;
        continue;
      }
      const fontSize = /\p{Script=Hangul}/u.test(part) ? size : mathSize;
      const w = printLabelWidth(part, fontSize);
      runs.push({text: part, dx: width + w / 2, dy, fontSize});
      width += w;
    }
    return {runs, width};
  });
  const width = Math.max(...rows.map((r) => r.width)) + (fraction ? mathSize * 0.28 : 0);
  const runs = rows.flatMap((row) => row.runs.map((r) => ({...r, dx: r.dx - row.width / 2})));
  return {width, runs, rule: fraction ? size * 0.04 : 0};
}

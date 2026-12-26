import { t as tr } from "../../i18n/index.js";
import type {Kit} from "../../probability/types.js";
import {defineTool} from "../model.js";
import {choice, ensure, integer, names, numbers, optional} from "../fields.js";

export const tokens = defineTool({
  id: "tokens",
  title: "공·카드·타일 배열",
  subject: "math",
  topic: "확률과 통계",
  description:
    "항목을 순서대로 배치합니다. 같은 값도 서로 다른 물체입니다. 빈칸은 빈 문자열, 음영은 1부터 센 번호입니다.",
  match: /공주머니|주머니.{0,14}공|공.{0,10}주머니|공[0-9한두세네다섯여섯]+개|카드|타일|원탁|자리배치|원순열/,
  example: "한 주머니에 1, 1, 2, 3, 4가 적힌 공이 있다. 왼쪽부터 두 번째와 네 번째 공만 회색이다.",
  scenario: {shaded: [2, 4]},
  fields: {
    kind: choice("물체", {ball: "공 주머니", card: "카드", tile: "타일", seat: "원탁 좌석"}, "ball"),
    labels: names("각 물체의 글자", ["1", "1", "2", "3", "4"], 1, 36, 4),
    shaded: optional(numbers("음영 번호", [], 0, 36)),
    columns: optional(integer("한 줄 개수 · 0은 자동", 0, 0, 12)),
  },
  draw({kind, labels, shaded, columns}) {
    ensure(
      shaded.every((n) => Number.isInteger(n) && n >= 1 && n <= labels.length),
      tr('음영 번호는 첫 번째부터 마지막 물체 사이여야 합니다.'),
    );
    const n = labels.length,
      ring = kind === "seat",
      bag = kind === "ball",
      tile = kind === "tile";
    ensure(!ring || (n >= 3 && n <= 18), tr('원탁은 좌석을 3~18개 배치할 수 있습니다.'));
    const cols = Math.min(n, columns || (bag || tile ? Math.ceil(Math.sqrt(n)) : Math.min(n, 8)));
    const rows = Math.ceil(n / cols);
    const max = Math.max(...labels.map((t) => [...t].length)),
      size = (bag || ring ? 37 : 43) + Math.max(max - 1, 0) * 9;
    const gap = tile ? 0 : bag ? 10 : 13;
    const w = (size + gap) * cols - gap,
      h = (size * (kind === "card" ? 1.31 : 1) + gap) * rows - gap;
    const radius = Math.max(size * 1.65, ((size + gap) * n) / (2 * Math.PI));
    const side = Math.max(176, w * 1.5, h * 2.03);
    const width = ring ? Math.ceil(radius * 2 + size + 8) : bag ? Math.ceil(side * 1.06) : w + 6;
    const height = ring ? width : bag ? Math.ceil(side * 1.1) : Math.ceil(h) + 6;
    const m: Kit = {
      type: "probabilityKit",
      name: {ball: "공 주머니", card: "카드", tile: "타일", seat: "원탁"}[kind],
      kind,
      x: width / 2,
      y: height / 2,
      columns: cols,
      size,
      fontSize: max > 2 ? 16 : 19.6,
      gapX: gap,
      gapY: gap,
      centerLast: bag,
      strokeWidth: 1.22,
      items: labels.map((text, i) => ({text, shade: shaded.includes(i + 1) ? "gray" : "white"})),
      ...(tile && {corner: 0}),
      ...(bag && {container: "bag", width: side, height: side * 1.04}),
      ...(ring && {container: "table", layout: "ring", radius, width: radius * 2 - size * 1.65}),
    };
    return {marks: [m], width, height, checks: [m.name + " " + n + "개 · 음영 " + new Set(shaded).size + "개"]};
  },
});

import {round} from "./layout.js";
import type {Kit, Token, TokenKind} from "./types.js";
export const kitPresets = {
  probabilityKit: ["행·열 카드", "빈 카드 배열 순열 제1행 제1열 자리 바꾸기"],
  numberCards: ["숫자 카드", "수 카드 뒤집기 앞면 뒷면 분수"],
  tileGrid: ["타일 배치", "정사각형 타일 배열 격자 칠하기 색칠 바둑판 체스판"],
  ballBag: ["공 주머니", "공 뽑기 흰 공 검은 공 구슬 복원추출"],
  cardBag: ["카드 주머니", "쪽지 뽑기 번호표"],
  ballBox: ["상자와 공", "구슬 추첨 상자 뽑기"],
  looseBalls: ["번호 공", "흰 공 검은 공 구슬 나열"],
  coinRow: ["동전 던지기", "앞면 뒷면 오백원 500원"],
  dice: ["주사위", "눈 정육면체 던지기"],
  roundSeats: ["원탁 좌석", "의자 원순열 자리 배치"],
  foldingChairs: ["접이식 의자", "캠핑 의자 원형 좌석"],
} as const;
export type KitPreset = keyof typeof kitPresets;
export const kitPresetIds = Object.keys(kitPresets) as KitPreset[];
export function isKitPreset(id: string): id is KitPreset {
  return Object.hasOwn(kitPresets, id);
}
export const kitNames: Record<TokenKind, string> = {
  card: "카드",
  tile: "타일",
  ball: "공",
  seat: "좌석",
  chair: "의자",
  die: "주사위",
  coin: "동전",
};
export function makeKit(id: KitPreset, x: number, y: number, unit: number): Kit {
  const v = (n: number) => round(unit * n),
    n = (i: number) => ({text: String(i + 1)}),
    arr = (k: number, fn: (i: number) => Token = n) => Array.from({length: k}, (_, i) => fn(i));
  const base = (kind: TokenKind, w: number, items: Token[], props: Partial<Kit>): Kit => ({
    type: "probabilityKit",
    x,
    y,
    name: kitPresets[id][0],
    kind,
    size: v(w),
    items,
    strokeWidth: v(1.12),
    ...props,
  });
  switch (id) {
    case "probabilityKit":
      return base(
        "card",
        43,
        arr(9, () => ({text: ""})),
        {
          columns: 3,
          gapX: v(22),
          gapY: v(13),
          indexSize: v(15),
          offsetX: v(32),
          offsetY: -v(21),
          rowLabels: indexLabels("rowLabels", 3),
          columnLabels: indexLabels("columnLabels", 3),
        },
      );
    case "numberCards":
      return base("card", 55, arr(6), {columns: 6, gapX: v(18)});
    case "tileGrid":
      return base(
        "tile",
        48,
        arr(16, (i) => ({text: "", shade: (i + Math.floor(i / 4)) % 2 ? "pale" : "white"})),
        {columns: 4, gapX: 0, gapY: 0, corner: 0},
      );
    case "ballBag":
      return base("ball", 48, arr(3), {
        container: "bag",
        width: v(225),
        height: v(234),
        offsetY: v(36),
        columns: 2,
        centerLast: true,
        gapX: v(28),
        gapY: v(12),
        label: "A",
        labelSize: v(25),
      });
    case "cardBag":
      return base("card", 36, arr(5), {
        container: "bag",
        width: v(236),
        height: v(246),
        columns: 3,
        centerLast: true,
        border: "stud",
        gapX: v(20),
        gapY: v(10),
        label: "B",
        labelSize: v(25),
      });
    case "ballBox":
      return base(
        "ball",
        32,
        arr(6, (i) => ({text: String((i % 3) + 1), shade: i < 3 ? "white" : "ink"})),
        {
          container: "box",
          width: v(165),
          height: v(114),
          depthX: v(77),
          depthY: v(103),
          gapX: v(12),
          gapY: v(5),
          skew: -v(28),
          offsetX: v(39),
          offsetY: -v(107),
          columns: 3,
          label: "A",
          labelSize: v(26),
          x: x - v(38.5),
          y: y + v(51.5),
        },
      );
    case "looseBalls":
      return base(
        "ball",
        50,
        arr(6, (i) => ({text: String((i % 3) + 1), shade: i < 3 ? "white" : "ink"})),
        {columns: 6},
      );
    case "coinRow":
      return base(
        "coin",
        79,
        arr(4, (i) => (i === 3 ? {back: true, text: "500", caption: "뒷면"} : {text: "오백원", caption: "앞면"})),
        {gapX: v(30), captionGap: v(9), indexSize: v(20), year: "2025"},
      );
    case "dice":
      return base("die", 114, [{}], {aspect: 1.18, faces: [1, 4, 5]});
    case "roundSeats":
      return base(
        "seat",
        39,
        arr(7, () => ({text: "", shade: "silver"})),
        {container: "table", layout: "ring", radius: v(112), width: v(157), strokeWidth: v(1.6)},
      );
    case "foldingChairs":
      return base("chair", 55, arr(6), {
        layout: "ring",
        radius: v(116),
        start: -120,
        squash: 0.67,
        fontSize: v(20),
        strokeWidth: v(0.8),
      });
  }
}
export type IndexAxis = "rowLabels" | "columnLabels";
export function indexLabels(axis: IndexAxis, count: number) {
  return Array.from({length: count}, (_, i) => ({text: "제" + (i + 1) + (axis === "rowLabels" ? "행" : "열")}));
}

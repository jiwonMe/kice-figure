import { t as tr } from "../../i18n/index.js";
import {defineTool, clean} from "../model.js";
import {choice, ensure, numberField, optional, flag} from "../fields.js";
import {label, plot} from "../plot.js";
import type {SampleTrace, SignalKnot} from "../../charts/signal-types.js";

export const market = defineTool({
  id: "market",
  subject: "social",
  topic: "경제",
  title: "수요와 공급의 균형",
  description:
    "수요 P=a−bQ, 공급 P=c+dQ. 이동량 delta는 같은 수량에서의 가격 변화입니다. 수요 증가는 양수, 공급 증가는 음수입니다. 초기 균형에서만 보조선을 그릴 수 있습니다.",
  match: /수요.{0,24}공급|공급.{0,24}수요|시장균형|균형가격|균형거래량|수요곡선|공급곡선/,
  example:
    "수요와 공급이 각각 P=12−2Q, P=2+Q인 시장에서 수요 곡선이 위로 3만큼 이동하였다. 초기 균형에만 보조선을 긋고 수치는 숨겨 줘.",
  scenario: {shift: "demand", delta: 3},
  fields: {
    a: numberField("수요 가격 절편 a", 12, 0.01, 10000),
    b: numberField("수요 기울기의 절댓값 b", 2, 0.01, 10000),
    c: numberField("공급 가격 절편 c", 2, -10000, 10000),
    d: numberField("공급 기울기 d", 1, 0.01, 10000),
    shift: choice("이동 곡선", {none: "없음", demand: "수요", supply: "공급"}, "none"),
    delta: optional(numberField("수직 이동량", 0, -10000, 10000)),
    shared: flag("초기 시장이 같으면 축 맞춤", true),
    projection: choice("초기 균형 눈금", {symbol: "기호", number: "수치", none: "없음"}, "symbol"),
  },
  draw({a, b, c, d, shift, delta, projection, shared}, peers) {
    if (!delta) shift = "none";
    ensure(shift !== "none" || delta === 0, tr('수직 이동을 적용할 곡선을 선택하세요.'));
    const f = a + (shift === "demand" ? delta : 0),
      g = c + (shift === "supply" ? delta : 0);
    const x = (a - c) / (b + d),
      y = a - b * x,
      x1 = (f - g) / (b + d),
      y1 = f - b * x1;
    ensure(Math.min(x, x1, y, y1) > 0, tr('두 곡선이 만나는 곳의 가격과 수량이 모두 양수여야 합니다.'));
    const related = shared ? peers.filter((p) => p.shared && p.a === a && p.b === b && p.c === c && p.d === d) : [];
    const bounds = related.map((p) => {
      const z = a + (p.shift === "demand" ? p.delta : 0);
      const q = (z - c - (p.shift === "supply" ? p.delta : 0)) / (b + d);
      return {q, price: z - b * q};
    });
    const X = Math.max(x, x1, ...bounds.map((p) => p.q)) * 1.76,
      Y = Math.max(y, y1, ...bounds.map((p) => p.price)) * 1.86;
    const series: SampleTrace[] = [];
    function curve(demand: boolean, current: boolean, intercept: number) {
      const slope = demand ? -b : d;
      const bottom = demand ? Math.min(Y * 0.095, y * 0.5, y1 * 0.5) : 0;
      const ends = [(bottom - intercept) / slope, (Y * 0.84 - intercept) / slope].sort((s, t) => s - t);
      const left = Math.max(0, ends[0]),
        right = Math.min(X * 0.81, ends[1]);
      const point = (u: number): SignalKnot => ({x: clean(u), y: clean(intercept + slope * u)});
      const name = demand ? "D" : "S";
      const knots = [point(left)];
      if (current && !demand) knots.push(point(x));
      if (current && demand) {
        const value = (v: number, s: string) => (projection === "symbol" ? s : String(clean(v)));
        knots.push({
          ...point(x),
          ...(projection !== "none" && {
            dot: 3.3,
            xGuide: {label: label(value(x, "Q_{0}"), 0, 16), dash: [4.5, 3]},
            yGuide: {label: label(value(y, "P_{0}"), -20, 0), dash: [4.5, 3]},
          }),
        });
      }
      knots.push(point(right));
      const shifted = shift === (demand ? "demand" : "supply");
      series.push({
        id: current ? name : name + "1",
        kind: "curve",
        knots,
        strokeWidth: 1.9,
        ...(!current && {dash: [6, 3]}),
        label: label(name + (shifted ? (current ? "_{0}" : "_{1}") : ""), 18, 0, 20),
      });
    }
    curve(true, true, a);
    curve(false, true, c);
    if (shift !== "none") curve(shift === "demand", false, shift === "demand" ? f : g);
    // Separate endpoint labels for small shifts without moving the data.
    if (shift !== "none") {
      const old = series[shift === "demand" ? 0 : 1],
        moved = series[2];
      const u = old.knots.at(-1)!,
        v = moved.knots.at(-1)!;
      const sep = (Math.abs(u.y - v.y) * 215) / Y;
      if ((Math.abs(u.x - v.x) * 326) / X < 26 && sep < 23) {
        const offset = (Math.sign(delta) * (23 - sep)) / 2;
        old.label!.dy = clean(offset);
        moved.label!.dy = clean(-offset);
      }
    }
    const panel = plot(
      "수요와 공급",
      {max: X, title: label("수량", -3, 17)},
      {max: Y, title: label("가격", 0, -18)},
      series,
      {},
      326,
      215,
    );
    return {
      ...panel,
      checks: [
        "가격·수량 모두 양수",
        projection === "number" ? "초기 균형값 표시" : "균형 수치 비공개",
        ...(related.length > 1 ? ["같은 시장의 축척 통일"] : []),
      ],
    };
  },
});

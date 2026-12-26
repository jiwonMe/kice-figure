import { t as tr } from "../../i18n/index.js";
import {defineTool, clean} from "../model.js";
import {choice, ensure, flag, numberField, optional, shortText} from "../fields.js";
import {dash, distinct, letters, letValue, segment, shade, sheet, valueLabel} from "./construction.js";
import {curve, graphArea, printCurve, functionLabel} from "./graphs.js";
import type {XY} from "./placement.js";

export const parabolaTangent = defineTool({
  id: "parabolaTangent",
  title: "포물선과 외부점의 접선",
  subject: "math",
  topic: "미분·접선",
  description:
    "y=a(x−h)²+k 위에 외부점 P를 지나는 접선을 긋습니다. 왼쪽과 오른쪽은 접점의 x좌표 순입니다. 접점 좌표는 쓰지 않습니다.",
  match:
    /포물선.{0,28}접선|접선.{0,18}포물선|외부점.{0,22}이차함수|이차함수.{0,30}(접선|접점)|도함수.{0,12}접선|접선.{0,12}도함수/,
  example:
    "점 P(0, −2)에서 y=x²/2에 그은 두 접선의 접점은 왼쪽부터 A, B이다. 두 접선과 포물선으로 둘러싸인 영역에 음영을 넣는다.",
  fields: {
    a: numberField("이차항 계수 a", 0.5, -1000, 1000),
    h: optional(numberField("꼭짓점 x좌표 h", 0, -1000, 1000)),
    k: optional(numberField("꼭짓점 y좌표 k", 0, -1000, 1000)),
    px: numberField("외부점 x좌표", 0, -1000, 1000),
    py: numberField("외부점 y좌표", -2, -1000, 1000),
    side: choice("그릴 접선", {both: "두 개", left: "왼쪽", right: "오른쪽"}, "both"),
    names: letters("외부점·왼쪽·오른쪽 접점", "PAB"),
    area: flag("두 접선 사이 음영", false),
    labels: flag("함수 이름 표시", true),
  },
  scenario: {area: true},
  draw({a, h, k, px, py, side, names, area, labels}) {
    ensure(Math.abs(a) > 0.0001, tr('이차항의 계수는 0이 아닌 수를 넣어 주세요.'));
    const [p, l, r] = distinct(names);
    const y = (x: number) => a * (x - h) ** 2 + k;
    const delta = (y(px) - py) / a;
    ensure(delta > 1e-5, tr('선택한 점에서 포물선에 서로 다른 두 실접선을 그을 수 없습니다.'));
    ensure(!area || side === "both", tr('두 접선 사이에 음영을 넣으려면 두 접선을 모두 표시하세요.'));
    const gap = Math.sqrt(delta),
      left = px - gap,
      right = px + gap;
    const min = clean(Math.min(left, h) - gap * 0.35),
      max = clean(Math.max(right, h) + gap * 0.35);
    const c = curve("f", "(" + a + ")*(x-(" + h + "))^2+(" + k + ")", min, max);
    const {view, axes, layout} = graphArea([c], [[px, py]]);
    ensure(gap > view[2] * 0.06, tr('접점이 인쇄 크기에서 너무 가깝습니다. 계수와 외부점 좌표를 조정하세요.'));
    const objects = [
      'f: Function("(${a})*(x-(${h}))^2+(${k})", xMin=' + min + ", xMax=" + max + ")",
      "P: FreePoint(${px}, ${py})",
    ];
    const notes: string[] = [];
    const contacts = [
      {x: left, id: "A", name: l},
      {x: right, id: "B", name: r},
    ];
    for (const [i, {x, id}] of contacts.entries()) {
      if ((i === 0 && side === "right") || (i === 1 && side === "left")) continue;
      layout.path([
        [px, py],
        [x, y(x)],
      ]);
      objects.push(`${id}: FuncTangent(P, f, index=${i})`, segment("P", id));
    }
    if (area) {
      layout.avoid(
        (x, v) =>
          Math.abs(x - px) < gap && (v - y(x)) * (v - py - 2 * a * ((x < px ? left : right) - h) * (x - px)) < 0,
      );
      // A tangent touches the analytic curve between polyline samples. End a
      // second, unprinted boundary at the exact tangencies so the face is closed.
      objects.push('cut: Function("(${a})*(x-(${h}))^2+(${k})", xMin=${px-gap}, xMax=${px+gap})');
      notes.push(
        "ann_cut: Annotation(cut, visible=true, opacity=0)",
        shade("face", "${px}", "${(py+a*(px-h)^2+k)/2}", "cut PA PB"),
      );
    }
    notes.push(layout.origin());
    if (px !== 0 || py !== 0) notes.push(layout.point("P", [px, py], p, a > 0 ? "bottom-left" : "top-left", 2.4));
    for (const [i, {id, name, x}] of contacts.entries()) {
      if ((i === 0 && side === "right") || (i === 1 && side === "left")) continue;
      if (Math.hypot(x, y(x)) < 1e-6) continue;
      notes.push(layout.point(id, [x, y(x)], name, i ? "right" : "left", 2.2));
    }
    if (labels) notes.push(functionLabel(layout, c));
    return sheet({
      name: "포물선의 접선",
      frame: view,
      declarations: [
        axes,
        letValue("a", a),
        letValue("h", h),
        letValue("k", k),
        "# drag P: px, py",
        letValue("px", px),
        letValue("py", py),
        "@let: gap = sqrt((px-h)^2+(k-py)/a)",
      ],
      objects,
      notes,
      checks: [
        "포물선 밖의 점 확인",
        side === "both" ? "접점 두 개 · 접선 두 개" : side === "left" ? "왼쪽 접점" : "오른쪽 접점",
      ],
    });
  },
});

export const projection = defineTool({
  id: "functionPoint",
  title: "곡선 위의 점과 좌표",
  subject: "math",
  topic: "함수·좌표",
  description: "연속인 함수의 그래프에 x가 정해진 점을 놓고 축에 수선을 내립니다. 좌표 표시는 필요한 경우에만 켭니다.",
  match:
    /함수.{0,16}(점[apqb]|수선|좌표축|수직선)|곡선위의?점|그래프위의?점|그래프.{0,16}(점[apqb]|수선|좌표축)|x축에내린수선|함숫값/,
  example: "y=2^x, −2≤x≤2의 그래프 위에 x좌표가 1인 점 P를 놓고, 두 축에 내린 수선의 발에 a와 f(a)를 표시한다.",
  fields: {
    f: shortText("f(x)", "2^x", 118, 1),
    minX: numberField("왼쪽 경계 x", -2, -1000, 999),
    maxX: numberField("오른쪽 경계 x", 2, -999, 1000),
    x: numberField("점의 x좌표", 1, -999, 999),
    name: letters("점 이름", "P"),
    feet: choice("보조선", {both: "두 축", x: "x축까지", y: "y축까지", none: "없음"}, "both"),
    labels: choice("좌표", {symbol: "a, f(a)", number: "수치", none: "없음"}, "none"),
  },
  scenario: {labels: "symbol"},
  draw({f, minX, maxX, x, name, feet, labels}) {
    const [letter] = distinct(name);
    ensure(x >= minX && x <= maxX, tr('점의 x좌표가 표시 구간에 있어야 합니다.'));
    const graph = curve("f", f, minX, maxX),
      y = graph.value(x);
    ensure(Number.isFinite(y), tr('그 점에서는 함수값이 정의되지 않습니다.'));
    const p: XY = [x, y];
    const {view, axes, layout} = graphArea([graph], [p]);
    const show = labels !== "none";
    const vertical = feet === "x" || feet === "both",
      horizontal = feet === "y" || feet === "both";
    ensure(!show || vertical || horizontal, tr('좌표를 표시하려면 보조선을 선택하세요.'));
    ensure(
      !(vertical || horizontal) || Math.min(Math.abs(x), Math.abs(y)) > view[2] * 0.064,
      tr('축과 점의 간격이 좁습니다. 구간을 바꾸거나 보조선을 숨겨 주세요.'),
    );
    const t = (x - minX) / (maxX - minX);
    const numeric = labels === "number";
    const parameters = numeric
      ? [
          "# drag P: inputX",
          letValue("inputX", x),
          "@let: inputY = " + graph.expression.replace(/\bx\b/g, "inputX"),
          "@let: fraction = (inputX-(" + minX + "))/(" + maxX + "-(" + minX + "))",
        ]
      : [];
    const objects = [printCurve(graph), "P: PointOnPath(f, t=" + (numeric ? "${fraction}" : t) + ")"];
    const notes: string[] = [];
    for (const [id, axis, on, at, delta, text] of [
      ["H", "x", vertical, [x, 0], [0, y > 0 ? -15 : 15], "a"],
      ["K", "y", horizontal, [0, y], [x > 0 ? -24 : 24, 0], "f(a)"],
    ] as const) {
      if (!on) continue;
      const foot: XY = [...at];
      objects.push(`${id}: Projection(P onto Axis(${axis}))`, segment("P", id));
      layout.path([p, foot]);
      notes.push(dash("P" + id));
      if (show) {
        const n = axis === "x" ? x : y;
        ensure(
          labels !== "number" || (clean(n) === n && String(n).length <= 6),
          tr('좌표를 반올림하지 않도록 기호 표시를 선택하세요.'),
        );
        notes.push(
          valueLabel(
            id,
            numeric ? (axis === "x" ? "${inputX}" : "${inputY}") : text,
            axis === "x" ? (y > 0 ? "bottom" : "top") : x > 0 ? "left" : "right",
          ),
        );
        layout.reserve(
          [foot[0] + (delta[0] * view[2]) / 354, foot[1] + (delta[1] * view[2]) / 354],
          axis === "x" ? 19 : 42,
          20,
        );
      }
    }
    notes.push(layout.origin());
    if (Math.hypot(x, y) > 1e-6) notes.push(layout.point("P", p, letter, "top-left", 2.8));
    notes.push(functionLabel(layout, graph));
    return sheet({
      name: "함수 위의 점",
      frame: view,
      declarations: [axes, ...parameters],
      objects,
      notes,
      checks: ["곡선 위의 점 · 정의역 확인", ...(feet !== "none" ? ["좌표축에 수직인 보조선"] : [])],
    });
  },
});

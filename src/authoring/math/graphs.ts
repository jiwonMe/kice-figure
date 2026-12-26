import { t } from "../../i18n/index.js";
import {sectionExpression} from "../../math/sections/expression.js";
import {choice, ensure, flag, numberField, optional, shortText} from "../fields.js";
import {clean, defineTool} from "../model.js";
import {printedGuide, distinct, letValue, shade, sheet, tag} from "./construction.js";
import {Placement, type XY} from "./placement.js";

export type Curve = {
  id: string;
  expression: string;
  xMin: number;
  xMax: number;
  value: (x: number) => number;
  samples: XY[];
};
function formula(raw: string) {
  // The same small vocabulary must work for both local range calculation
  // and ClassGeo. No raw TeX, DSL or unchecked expression parameters.
  ensure(!/\d[eE][+-]?\d/.test(raw), t('지수 표기 대신 소수 또는 10의 거듭제곱을 써 주세요.'));
  const s = raw
    .replaceAll("²", "^2")
    .replaceAll("³", "^3")
    .normalize("NFKC")
    .toLowerCase()
    .replace(/\s+/g, "")
    .replace(/^(?:y|[fg]\(x\))=/, "")
    .replaceAll("π", "pi")
    .replaceAll("√", "sqrt")
    .replaceAll("−", "-")
    .replace(/[×·]/g, "*")
    .replaceAll("÷", "/")
    .replaceAll("**", "^")
    .replaceAll("log(", "ln(")
    .replace(/([\d)])(?=[a-z(])/g, "$1*")
    .replace(/(x|pi|e)\(/g, "$1*(");
  ensure(
    /^[a-z0-9.+*/^()\-]+$/.test(s) && !s.includes("k") && !/asin|acos|atan|sec/.test(s),
    t('x와 수, + − * / ^, 괄호, pi, sin, cos, tan, sqrt, abs, exp, ln만 사용하세요.'),
  );
  return s;
}
export function curve(id: string, raw: string, xMin: number, xMax: number): Curve {
  ensure(xMax - xMin >= 0.04, t('오른쪽 경계를 왼쪽 경계보다 0.04 이상 크게 정하세요.'));
  const expression = formula(raw);
  const f = sectionExpression(expression);
  const value = (x: number) => f.value(x, 1);
  const samples: XY[] = Array.from({length: 301}, (_, i) => {
    const x = i === 300 ? xMax : xMin + ((xMax - xMin) * i) / 300,
      y = value(x);
    ensure(Number.isFinite(y) && Math.abs(y) <= 1e5, t('지정한 구간 전체에서 함수값이 정의되는지 확인하세요.'));
    return [x, y];
  });
  const ys = samples.map((q) => q[1]);
  const band = Math.max(...ys) - Math.min(...ys);
  ensure(
    !band || ys.every((v, i) => !i || Math.abs(v - ys[i - 1]) < band * 0.48),
    t('불연속점이나 점근선이 구간 안에 있습니다. 구간을 나누어 주세요.'),
  );
  return {id, expression, xMin, xMax, value, samples};
}
export function graphArea(curves: Curve[], extra: XY[] = [], mm = 60) {
  const points = [...curves.flatMap((c) => c.samples), ...extra, [0, 0]];
  const xs = points.map((q) => q[0]),
    ys = points.map((q) => q[1]);
  const left = Math.min(...xs),
    right = Math.max(...xs),
    bottom = Math.min(...ys),
    top = Math.max(...ys);
  const unit = Math.max(right - left, (top - bottom) * 0.77);
  ensure(top - bottom < 2.9 * (right - left), t('그래프가 세로로 너무 깁니다. 함수의 표시 구간을 조정하세요.'));
  const xMin = left - unit * 0.12,
    xMax = right + unit * 0.16;
  const slack = Math.max(0, (unit * 0.38 - top + bottom) / 2);
  const yMin = bottom - unit * 0.105 - slack,
    yMax = top + unit * 0.135 + slack;
  const view: [number, number, number, number] = [
    xMin - 0.046 * unit,
    yMin - 0.05 * unit,
    xMax - xMin + 0.18 * unit,
    yMax - yMin + 0.19 * unit,
  ];
  const axes = `@axes: xMin=${clean(xMin)}, xMax=${clean(xMax)}, yMin=${clean(yMin)}, yMax=${clean(yMax)}, originLabel=""`;
  const layout = new Placement(view, mm);
  layout.path([
    [xMin, 0],
    [xMax, 0],
  ]);
  layout.path([
    [0, yMin],
    [0, yMax],
  ]);
  layout.reserve([xMax + unit * 0.05, 0], 23, 32);
  layout.reserve([0, yMax + unit * 0.052], 22, 24);
  for (const c of curves) layout.path(c.samples);
  return {view, axes, layout};
}
export const printCurve = (c: Curve, params = "", from: number | string = c.xMin, to: number | string = c.xMax) =>
  `${c.id}: Function("${c.expression}", xMin=${from}, xMax=${to}${params})`;
export function functionLabel(layout: Placement, c: Curve, symbol = c.id) {
  return layout.formula(
    "name_" + c.id,
    "y=" + symbol + "(x)",
    [300, 0, 282, 18, 250, 59, 201, 109, 150].map((i) => c.samples[i]),
  );
}

// Only transversal intersections are numbered. A near tangent needs a
// dedicated construction, since its sign does not identify a bounded face.
function crossings(f: Curve, g: Curve) {
  const diff = (x: number) => f.value(x) - g.value(x);
  const result: number[] = [];
  const step = (f.xMax - f.xMin) / 800;
  for (let i = 0; i < 800; i++) {
    let a = f.xMin + i * step,
      b = i === 799 ? f.xMax : a + step;
    const left = diff(a),
      right = diff(b);
    if (left === 0 && right === 0) throw Error(t('함수가 겹치는 구간에서는 교점을 지정할 수 없습니다.'));
    if (left * right > 0) continue;
    if (left === 0) b = a;
    else if (right === 0) a = b;
    else
      for (let j = 0; j < 48; j++) {
        const mid = (a + b) / 2;
        if (left * diff(mid) > 0) a = mid;
        else b = mid;
      }
    const x = (a + b) / 2;
    if (result.length && Math.abs(x - result.at(-1)!) < step * 0.03) continue;
    if (x > f.xMin + 1e-6 && x < f.xMax - 1e-6) {
      ensure(diff(x - step * 0.1) * diff(x + step * 0.1) < 0, t('접하는 점은 교차 영역으로 처리할 수 없습니다.'));
    }
    result.push(x);
  }
  return result;
}
const minX = numberField("왼쪽 경계 x", -0.26, -1000, 999);
const maxX = numberField("오른쪽 경계 x", 4.26, -999, 1000);
export const functions = defineTool({
  id: "functions",
  title: "함수 그래프와 넓이",
  subject: "math",
  topic: "함수·미적분",
  description:
    "연속인 한두 함수를 같은 좌표평면에 그립니다. 곱은 *, 거듭제곱은 ^, 자연로그는 ln(x)로 씁니다. 두 함수가 가로질러 만나는 교점 사이의 영역을 왼쪽부터 셉니다.",
  match:
    /두곡선|적분|함수|이차식|포물선|그래프.{0,10}(교점|넓이)|삼차곡선|사인곡선|코사인|sin\(|cos\(|y=|f\(x\)|g\(x\)/,
  example: "구간 −0.26에서 4.26까지 y=f(x)=4x−x²와 y=g(x)=x/2가 둘러싼 부분을 회색으로 칠한다. 교점 이름은 생략한다.",
  fields: {
    f: shortText("f(x)", "4*x-x^2", 118, 1),
    g: optional(shortText("g(x) · 생략 가능", "", 118)),
    minX,
    maxX,
    intersections: optional(shortText("교점 이름 · 왼쪽부터", "", 5)),
    area: choice("음영", {none: "없음", first: "첫 번째", second: "두 번째", both: "첫째와 둘째"}, "none"),
    labels: flag("함수 이름 표시", true),
  },
  scenario: {g: "x/2", area: "first"},
  draw({f, g, minX, maxX, intersections, area, labels}) {
    const a = curve("f", f, minX, maxX),
      b = g ? curve("g", g, minX, maxX) : undefined;
    const all = b ? [a, b] : [a];
    const {view, axes, layout} = graphArea(all);
    const objects = all.map((c) => printCurve(c)),
      notes: string[] = [];
    const checks = ["함수 " + all.length + "개 · 표시 구간 확인"];
    if (area !== "none" || intersections) {
      ensure(b, t('교점과 둘러싸인 영역에는 두 함수가 필요합니다.'));
      const roots = crossings(a, b);
      const ids = intersections ? distinct(intersections) : [];
      ensure(
        !ids.length || ids.length === roots.length,
        t('교점 이름을 왼쪽부터 {0}개 넣거나 비워 두세요.', roots.length),
      );
      ensure(roots.length >= 2 || area === "none", t('구간 안에서 두 번 이상 교차해야 둘러싸인 부분을 칠할 수 있습니다.'));
      ensure(
        !roots.slice(1).some((x, i) => x - roots[i] < (maxX - minX) * 0.015),
        t('구별하기 어려운 교점이 있습니다. 그래프의 구간을 좁혀 주세요.'),
      );
      for (const i of area === "none" ? [] : area === "first" ? [0] : area === "second" ? [1] : [0, 1]) {
        ensure(roots.length > i + 1, t('두 번째 영역을 칠하려면 교점이 세 개 이상이어야 합니다.'));
        const mid = (roots[i] + roots[i + 1]) / 2;
        layout.avoid((x, y) => x > roots[i] && x < roots[i + 1] && (y - a.value(x)) * (y - b.value(x)) < 0);
        ensure(
          Math.abs(a.value(mid) - b.value(mid)) / view[2] > 0.022,
          t('음영 영역이 인쇄 크기에서 너무 좁습니다. 표시 구간을 좁혀 주세요.'),
        );
        notes.push(
          shade("area" + i, clean(mid), clean((a.value(mid) + b.value(mid)) / 2), "f g", area === "both" && i === 1),
        );
      }
      for (const [i, v] of ids.entries()) {
        const x = roots[i],
          y = a.value(x);
        if (Math.hypot(x, y) < 1e-6) {
          ensure(v === "O", t('원점은 O로 적습니다.'));
          continue;
        }
        ensure(v !== "O", t('원점 외에는 O를 쓸 수 없습니다.'));
        const id = "cross" + i;
        objects.push(`${id}: Intersect(f, g, index=${i})`);
        notes.push(layout.point(id, [x, y], v, i ? "top-right" : "top-left"));
      }
      checks.push("교차 위치 " + roots.length + "개 · " + (area === "none" ? "교점 이름 확인" : "음영 위치 확인"));
    }
    notes.push(layout.origin());
    if (labels) for (const c of all) notes.push(functionLabel(layout, c));
    return sheet({name: "함수 그래프", frame: view, declarations: [axes], objects, notes, checks});
  },
});

export const piecewise = defineTool({
  id: "piecewise",
  title: "구간별 함수와 끝점",
  subject: "math",
  topic: "극한·연속",
  description:
    "경계 s에서 왼쪽 식과 오른쪽 식이 다를 때 함수값을 갖는 쪽만 닫힌 점으로 표시합니다. 점선은 세로로 두 끝점을 연결합니다.",
  match: /구간별|구간마다|불연속|좌극한|우극한|함수의극한|열린점|닫힌점|조각함수|piecewise/,
  example: "−3에서 4까지 x<1이면 x/2+2, x≥1이면 x−2인 함수의 그래프를 그리고 경계 양쪽을 점선으로 연결한다.",
  fields: {
    left: shortText("왼쪽 식", "x/2+2", 118, 1),
    right: shortText("오른쪽 식", "x-2", 118, 1),
    minX: numberField("왼쪽 경계 x", -3, -1000, 999),
    split: numberField("나누는 위치 s", 1, -999, 999),
    maxX: numberField("오른쪽 경계 x", 4, -999, 1000),
    closed: choice("s에서의 함수값", {left: "왼쪽 식", right: "오른쪽 식", hole: "정의하지 않음"}, "right"),
    guide: flag("끝점 사이 점선", true),
    labels: flag("함수 이름 표시", true),
  },
  draw({left, right, minX, split, maxX, closed, guide, labels}) {
    ensure(minX < split && split < maxX, t('두 경계 사이에서 나누는 위치를 선택하세요.'));
    const a = curve("p", left, minX, split),
      b = curve("q", right, split, maxX);
    const {view, axes, layout} = graphArea([a, b]);
    const y = a.value(split),
      z = b.value(split),
      same = Math.abs(y - z) < 1e-8;
    ensure(same || Math.abs(y - z) / view[2] > 0.034, t('두 끝점이 겹칩니다. 표시 구간을 좁혀 주세요.'));
    const l = closed === "left" ? "closed" : "open",
      r = closed === "right" ? "closed" : "open";
    const link = !same && guide;
    const ink = link ? printedGuide("P", "Q", (3.6 * view[2]) / (354 * Math.abs(y - z))) : undefined;
    if (link)
      layout.path([
        [split, y],
        [split, z],
      ]);
    return sheet({
      name: "구간별 함수",
      frame: view,
      declarations: [axes, letValue("s", split)],
      objects: [
        printCurve(a, `, endMark="${same ? (closed === "hole" ? "open" : "closed") : l}"`, minX, "${s}"),
        printCurve(b, `, startMark="${same ? "none" : r}"`, "${s}", maxX),
        link && "P: PointOnPath(p, t=1)",
        link && "Q: PointOnPath(q, t=0)",
        ...(ink?.objects ?? []),
      ],
      notes: [
        layout.origin(),
        link && tag("P", "pointSize=0"),
        link && tag("Q", "pointSize=0"),
        ...(ink?.notes ?? []),
        labels && functionLabel(layout, b, "f"),
      ],
      checks: [
        same ? "두 식의 경계값 일치" : "경계의 좌우 끝점 구분",
        closed === "hole" ? "경계에서 함수값 없음" : "경계에서 닫힌 점 1개",
      ],
    });
  },
});

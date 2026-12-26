import { t } from "../../i18n/index.js";
import {sectionExpression} from "../../math/sections/expression.js";
import {sectionGeometry, sample} from "../../math/sections/geometry.js";
import {sectionCaptions} from "../../math/sections/labels.js";
import {sectionNames} from "../../math/sections/presets.js";
import type {Solid} from "../../math/sections/types.js";
import {Projection, type Label} from "../../math/spatial/projection.js";
import {choice, ensure, flag, numberField, optional, shortText} from "../fields.js";
import {clean, defineTool} from "../model.js";
import {frame, shade} from "./construction.js";
import {Placement, type XY} from "./placement.js";

export const section = defineTool({
  id: "crossSection",
  title: "함수 위의 입체 단면",
  subject: "math",
  topic: "미적분·부피",
  description:
    "x축에 수직인 단면의 밑변 또는 지름은 f(x)입니다. 구간 안에서 음수가 되면 안 됩니다. 수치는 구간 위치만 표시하며 부피는 쓰지 않습니다.",
  match:
    /입체도형의?부피|입체의?단면|단면.{0,16}(정삼각형|정사각형|반원|함수)|단면적|x축에?수직인평면|정적분.{0,14}부피|crosssection/,
  example: "1≤x≤4인 구간에서 x축부터 y=√x까지를 밑변으로 하는 정사각형 단면이 이어진 입체를 그린다.",
  fields: {
    section: choice("단면 모양", sectionNames, "square"),
    expression: shortText("밑변 또는 지름 f(x)", "sqrt(x)", 110, 1),
    start: numberField("구간 시작", 1, -500, 500),
    end: numberField("구간 끝", 4, -500, 500),
    slice: optional(numberField("단면 위치 · 0~1", 0.48, 0.03, 0.97)),
    cut: flag("중간 단면 표시", true),
    formula: choice("곡선 표시", {name: "함수 이름", formula: "함수식", none: "없음"}, "name"),
    limits: flag("구간과 보조선 표시", true),
  },
  draw({section, expression, start, end, slice, cut, formula, limits}) {
    ensure(end - start >= 0.04, t('구간 끝을 구간 시작보다 0.04 이상 크게 정하세요.'));
    ensure(!/k/i.test(expression), t('식에 있는 k를 수로 바꿔 주세요.'));
    const f = sectionExpression(expression);
    const values = sample(start, end, 300, (x) => f.value(x, 1)),
      peak = Math.max(...values);
    ensure(
      peak >= 0.001 && peak < 1e5 && values.every((v) => Number.isFinite(v) && v >= -1e-9),
      t('단면의 길이가 구간 전체에서 0 이상이고 유한해야 합니다.'),
    );
    const span = Math.max(0, end) - Math.min(0, start);
    ensure((end - start) / span > 0.24, t('구간 폭에 비해 원점이 너무 멉니다. 원점에 가까운 구간을 정해 주세요.'));
    const scale = 246 / span;
    const m: Solid = {
      type: "sectionSolid",
      name: sectionNames[section] + " 단면",
      x: 0,
      y: 0,
      section,
      expression,
      start,
      end,
      slice,
      curveMin: start,
      curveMax: end,
      xScale: scale,
      yScale: 91 / peak,
      zScale: (section === "semicircle" ? 204 : 110) / peak,
      xAngle: 8,
      yAngle: 52,
      xMin: Math.min(0, start) - 27 / scale,
      xMax: Math.max(0, end) + 77 / scale,
      yMin: -0.145 * peak,
      yMax: 1.24 * peak,
      startBefore: peak * 0.192,
      startAfter: peak * 0.24,
      endBefore: peak * 0.192,
      endAfter: peak * 0.24,
      showSlice: cut,
      showGuides: limits,
      showAxes: true,
      dashedRear: true,
      fontSize: 18,
      strokeWidth: 1.34,
      tone: 0.135,
      sliceTone: 0.17,
      ...(formula !== "formula" && {formulaLabel: formula === "name" ? "$y=f(x)$" : ""}),
    };
    let g = sectionGeometry(m);
    const outline = sample(start, end, 120, (x) => g.at(x).outline).flat();
    // Carry the arrow and its label just past the visible surface, including
    // when the interval straddles the y axis.
    const ux = g.Y.x / m.yScale,
      uy = g.Y.y / m.yScale;
    const along = Math.max(
      ...outline.filter((q) => Math.abs(q.x * uy - q.y * ux) < 25).map((q) => q.x * ux + q.y * uy),
    );
    if (along + 28 > m.yMax! * m.yScale) {
      m.yMax = (along + 28) / m.yScale;
      g = sectionGeometry(m);
    }
    outline.push(...g.axisX, ...g.axisY);
    if (limits) outline.push(...g.guide(true), ...g.guide(false));
    for (const {x, y, text, role} of sectionCaptions(m, g)) {
      const half =
        role === "formulaLabel"
          ? Math.max(48, Math.min(155, 6.1 * text.replace(/\\[a-z]+/g, "@").length))
          : role === "endLabel" || role === "startLabel"
            ? 44
            : 13;
      outline.push({x: x - half, y: y - 19}, {x: x + half, y: y + 19});
    }
    const xs = outline.map((q) => q.x),
      ys = outline.map((q) => q.y);
    m.x = clean(4 - Math.min(...xs));
    m.y = clean(4 - Math.min(...ys));
    return {
      marks: [m],
      width: Math.ceil(Math.max(...xs) + m.x + 4),
      height: Math.ceil(Math.max(...ys) + m.y + 4),
      checks: [sectionNames[section] + " 단면 · 구간 확인", "301개 위치에서 밑변 길이 확인"],
    };
  },
});

function viewAngle(w: number, d: number, h: number, plane: string, ratio: number) {
  const score = (angle: number) => {
    const u = 0.72 * d * Math.cos((angle * Math.PI) / 180),
      v = 0.72 * d * Math.sin((angle * Math.PI) / 180);
    const gap = [u, v, Math.abs(u - w), Math.abs(v - h)];
    if (plane === "level") gap.push(Math.abs(v - h * ratio), Math.abs(v - h * (1 - ratio)));
    const diagonal = (Math.atan2(h, w) * 180) / Math.PI;
    const overlap = plane === "corner" ? Math.max(0, 15 - Math.abs(angle - diagonal)) : 0;
    return Math.min(19, (Math.min(...gap) * 270) / Math.max(w + u, h + v)) - overlap - Math.abs(angle - 36) * 0.31;
  };
  return [24, 27, 30, 33, 36, 39, 42, 45, 48, 51, 54, 57, 60, 63, 66].sort((a, b) => score(b) - score(a))[0];
}

export const box = defineTool({
  id: "boxSection",
  title: "직육면체와 단면",
  subject: "math",
  topic: "공간도형",
  description:
    "ABCD가 윗면, EFGH가 아랫면입니다. 수평 단면은 AE에서 AP/AE에 맞춰 네 모서리를 같은 비로 나눕니다. 삼각형·대각 단면은 꼭짓점을 연결합니다.",
  match: /직육면체|정육면체|평행육면체|육면체의?단면|직사각기둥|cuboid|cube/,
  example:
    "AB=6, AD=4, AE=5인 직육면체에서 점 P는 모서리 AE를 2 대 3으로 내분한다. P를 지나며 윗면과 평행한 단면을 그늘지게 한다.",
  fields: {
    width: numberField("앞 모서리 AB", 6, 0.1, 500),
    depth: numberField("옆 모서리 AD", 4, 0.1, 500),
    height: numberField("높이 AE", 5, 0.1, 500),
    plane: choice("단면", {none: "없음", level: "수평 PQRS", corner: "삼각형 BEG", diagonal: "대각면 ABGH"}, "none"),
    ratio: optional(numberField("수평 단면 위치 AP/AE", 0.4, 0.1, 0.9)),
    tilt: optional(numberField("깊이 각도(°) · 0은 자동", 0, 0, 68)),
    tint: flag("단면 음영", true),
    names: flag("꼭짓점 이름 표시", true),
  },
  scenario: {plane: "level"},
  draw({width, depth, height, plane, ratio, tilt, tint, names}) {
    const level = plane === "level",
      triangle = plane === "corner",
      diag = plane === "diagonal";
    ensure(!tilt || tilt >= 16, t('깊이 각도를 자동 또는 16° 이상으로 정하세요.'));
    const viewDegrees = tilt || viewAngle(width, depth, height, plane, ratio);
    const angle = (viewDegrees * Math.PI) / 180;
    const u = clean(0.72 * Math.cos(angle)),
      v = clean(0.72 * Math.sin(angle));
    const x = depth * u,
      y = depth * v;
    const view = frame(0, -height, width + x, y, 0.14);
    ensure(
      Math.min(width, 0.72 * depth, height) / Math.max(width + x, height + y) > 0.12,
      t('모서리 길이의 비가 너무 큽니다. 투영한 뒤 꼭짓점을 구별하기 어렵습니다.'),
    );
    const mm = 60,
      layout = new Placement(view, mm);
    const points: Record<string, XY> = {A: [0, 0], B: [width, 0], C: [width + x, y], D: [x, y]};
    for (let i = 0; i < 4; i++) {
      const [px, py] = points["ABCD"[i]];
      points["EFGH"[i]] = [px, py - height];
      if (level) points["PQRS"[i]] = [px, py - height * ratio];
    }
    const outer = ["AB", "BC", "CD", "DA", "AE", "BF", "CG", "EF", "FG"];
    const hidden = ["DH", "GH", "HE"];
    const added = level ? ["PQ", "QR", "RS", "SP"] : triangle ? ["BE", "EG", "GB"] : diag ? ["BG", "HA"] : [];
    for (const [a, b] of [...outer, ...hidden, ...added]) layout.path([points[a], points[b]]);
    const defaultDirs: Label[0][] = [
      "left",
      "top-left",
      "right",
      "top",
      "bottom-left",
      "bottom-right",
      "right",
      "bottom-right",
      "left",
      "bottom-right",
      "right",
      "top-right",
    ];
    const labels: Record<string, Label> = {};
    if (names)
      for (const [i, [key, q]] of Object.entries(points).entries()) labels[key] = layout.anchor(q, defaultDirs[i]);
    const d = new Projection({mm, frame: view, labels});
    d.dimension("width", "앞 모서리 AB", width);
    d.dimension("depth", "옆 모서리 AD", depth);
    d.dimension("height", "높이 AE", height);
    d.origin("A");
    d.project("B", "A", [1, 0], "width");
    d.project("D", "A", [u, v], "depth");
    d.project("E", "A", [0, -1], "height");
    d.translate("C", "B", "A", "D");
    d.translate("F", "B", "A", "E");
    d.translate("G", "C", "A", "E");
    d.translate("H", "D", "A", "E");
    d.edges(outer, hidden);
    if (level) {
      d.dimension("ratio", "수평 단면 위치 AP/AE", ratio);
      d.drag("P Q R S", "ratio");
      d.point("P", "PointOnPath(AE, t=${ratio})");
      d.translate("Q", "P", "A", "B");
      d.translate("R", "P", "A", "C");
      d.translate("S", "P", "A", "D");
    }
    d.edges(added);
    const faces = level ? added : diag ? ["AB", "BG", "GH", "HA"] : triangle ? added : [];
    if (tint && faces.length) {
      const vx = `originX+${u}*depth/${triangle ? 3 : 2}+width*${triangle ? "2/3" : "1/2"}`;
      const vy = `originY+${v}*depth/${triangle ? 3 : 2}-height*${triangle ? "2/3" : level ? "ratio" : "1/2"}`;
      const seed = shade("face", "${" + vx + "}", "${" + vy + "}", faces.join(" "));
      d.note("face", seed.slice("face: ".length));
    }
    const dsl = d.finish("앞 모서리, 옆 모서리, 높이를 바꾸면 나머지 꼭짓점도 따라갑니다.");
    const w = mm * 5.9;
    return {
      marks: [{type: "mathDiagram", name: "직육면체", x: 0, y: 0, width: w, dsl}],
      width: w,
      height: clean((w * view[3]) / view[2]),
      checks: [
        "꼭짓점 8개 · 모서리 12개",
        level ? "네 모서리의 내분비 일치" : "숨은 모서리 3개 구분",
        "깊이 방향 " + viewDegrees + "°",
      ],
    };
  },
});

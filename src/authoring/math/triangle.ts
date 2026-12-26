import { t as tr } from "../../i18n/index.js";
import {choice, ensure, flag, numberField} from "../fields.js";
import {defineTool} from "../model.js";
import {
  dash,
  distinct,
  frame,
  invisible,
  label,
  letters,
  letValue,
  right,
  segment,
  shade,
  sheet,
  tag,
} from "./construction.js";

export const triangle = defineTool({
  id: "triangle",
  title: "세 변으로 삼각형 작도",
  subject: "math",
  topic: "평면기하",
  description:
    "BC를 밑변으로 삼고 두 원의 교점으로 A를 작도합니다. 점 이름을 바꿀 때도 첫째, 둘째, 셋째 점 순으로 길이를 대응합니다. 보조선은 첫째 점에서 긋습니다.",
  match: /삼각형|삼각비|세변의?길이|수선의발|중선|각의이등분|삼각형의?넓이|높이ah|triangle/,
  example: "AB=5, BC=7, CA=6인 삼각형 ABC에서 A에서 BC에 내린 수선의 발을 H라 한다. 보조선 AH를 점선으로 긋는다.",
  fields: {
    ab: numberField("AB 길이", 5, 0.01, 1000),
    bc: numberField("BC 길이", 7, 0.01, 1000),
    ca: numberField("CA 길이", 6, 0.01, 1000),
    line: choice("보조선", {none: "없음", altitude: "수선", median: "중선", bisector: "각의 이등분선"}, "none"),
    vertices: letters("꼭짓점 세 글자", "ABC"),
    foot: letters("보조선 끝점", "H"),
    lengths: flag("세 변의 길이 표시", false),
    angle: flag("첫째 꼭짓점 각 표시", false),
    area: choice("음영", {none: "없음", left: "왼쪽", right: "오른쪽", whole: "전체"}, "none"),
  },
  scenario: {line: "altitude"},
  draw({ab, bc, ca, line, vertices, foot, lengths, angle, area}) {
    const auxiliary = line !== "none",
      normal = line === "altitude",
      median = line === "median",
      split = area === "left" || area === "right";
    const [a, b, c, h] = distinct(vertices + (auxiliary ? foot : ""));
    ensure(ab + bc > ca && bc + ca > ab && ca + ab > bc, tr('두 변의 길이의 합이 나머지 변의 길이보다 커야 합니다.'));
    const x = (ab * ab + bc * bc - ca * ca) / (2 * bc),
      y = Math.sqrt(Math.max(0, ab * ab - x * x));
    const span = Math.max(bc, x) - Math.min(0, x);
    ensure(
      y > span * 0.085 && Math.min(ab, bc, ca) > 0.095 * Math.max(span, y),
      tr('세 변의 비가 너무 커서 꼭짓점을 구별하기 어렵습니다.'),
    );
    const t = normal ? x : median ? bc / 2 : (bc * ab) / (ab + ca);
    const fold = normal && (t < 0 || t > bc);
    const near = normal && Math.min(Math.abs(t), Math.abs(bc - t)) < 1e-8 * span;
    ensure(!near, tr('수선의 발이 밑변의 꼭짓점과 같습니다. 보조선 없음으로 바꾸세요.'));
    ensure(
      !normal || Math.min(Math.abs(t), Math.abs(bc - t)) > span * 0.065,
      tr('수선의 발이 밑변 끝점과 너무 가깝습니다. 보조선을 숨기거나 길이를 조정하세요.'),
    );
    ensure(!split || (auxiliary && !fold), tr('양쪽을 나누어 칠하려면 밑변 안쪽을 지나는 보조선을 선택하세요.'));
    const expression = normal
      ? "Projection(A onto B -> C)"
      : median
        ? "MidPoint(B, C)"
        : "Intersect(divider, BC, index=0)";
    const checks = ["삼각부등식 확인 · 두 원의 교점 " + a];
    if (auxiliary)
      checks.push(
        normal
          ? a + h + " ⊥ " + b + c + (fold ? "의 연장선" : "")
          : median
            ? b + h + " = " + h + c
            : "∠" + b + a + h + " = ∠" + h + a + c,
      );
    const value = (id: string, n: number) =>
      lengths &&
      tag(
        id,
        `label="$${n}$", labelAnchor="middle", labelSide="right", labelOffset=${Math.min(86, 46 + Math.max(0, String(n).length - 2) * 11)}`,
      );
    ensure(
      !lengths || [ab, bc, ca].every((n) => String(n).length <= 6),
      tr('길이를 표시할 때는 여섯 글자 이내로 입력하세요.'),
    );
    return sheet({
      name: "세 변으로 작도한 삼각형",
      frame: frame(Math.min(x, 0), 0, Math.max(x, bc), y, lengths ? 0.235 : 0.15),
      declarations: [letValue("ab", ab), letValue("bc", bc), letValue("ca", ca)],
      objects: [
        "B: FreePoint(0, 0)",
        "C: FreePoint(${bc}, 0)",
        "A: Intersect(Circle(center=B, radius=${ab}), Circle(center=C, radius=${ca}), index=1)",
        segment("A", "B"),
        segment("B", "C"),
        segment("C", "A"),
        line === "bisector" && "divider: AngleBisector(B, A, C, kind=internal)",
        auxiliary && "H: " + expression,
        auxiliary && segment("A", "H"),
        fold && segment(t < 0 ? "B" : "C", "H"),
      ],
      notes: [
        label("A", "top", a),
        label("B", fold && t < 0 ? "bottom" : "bottom-left", b),
        label("C", fold && t > bc ? "bottom" : "bottom-right", c),
        line === "bisector" && invisible("divider"),
        auxiliary && label("H", "bottom", h, 0, lengths && !fold ? 52 : undefined),
        auxiliary && dash("AH"),
        fold && dash(t < 0 ? "BH" : "CH"),
        normal && right("A", "H", t < bc / 2 ? "C" : "B", 16),
        angle &&
          (Math.abs(ab * ab + ca * ca - bc * bc) < 1e-9 * bc * bc
            ? right("B", "A", "C")
            : "apex: AngleAnnotation(B, A, C, visible=true, radius=33)"),
        value("AB", ab),
        value("BC", bc),
        value("CA", ca),
        area === "whole" && shade("face", (x + bc) / 3, y / 3, "AB BC CA"),
        split && shade("face", (x + t + (area === "right" ? bc : 0)) / 3, y / 3, "AB BC CA AH"),
      ],
      checks,
    });
  },
});

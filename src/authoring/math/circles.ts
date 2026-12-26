import { t } from "../../i18n/index.js";
import {Placement, type XY} from "./placement.js";
import {defineTool} from "../model.js";
import {choice, ensure, flag, numberField} from "../fields.js";
import {
  printedGuide,
  dash,
  distinct,
  frame,
  label,
  letters,
  letValue,
  right,
  segment,
  shade,
  sheet,
  tag,
} from "./construction.js";

export const tangents = defineTool({
  id: "tangents",
  title: "원 밖의 점과 두 접선",
  subject: "math",
  topic: "평면기하",
  description:
    "원 밖의 점 P에서 그은 두 접선의 접점을 A, B로 작도합니다. 중심에서의 거리 OP는 반지름보다 길어야 합니다.",
  match: /원의?접선|두접선|외부점|접선의?길이|원밖|원외부|접점.{0,12}반지름|tangent.*circle/,
  example: "반지름 3인 원 O와 OP=6인 점 P가 있다. 두 접점 A, B와 O를 연결하고 현 AB와 OP를 점선으로 나타낸다.",
  scenario: {chord: true, axis: true},
  fields: {
    radius: numberField("반지름", 3, 0.01, 1000),
    distance: numberField("거리 OP", 6, 0.01, 10000),
    names: letters("중심·외부점·위·아래 접점", "OPAB"),
    radii: flag("접점까지 반지름", true),
    chord: flag("현 AB 표시", false),
    axis: flag("중심과 외부점 연결", false),
    area: choice("음영", {none: "없음", tip: "원 밖 두 접선 사이", sector: "작은 부채꼴", cap: "작은 활꼴"}, "none"),
  },
  draw({radius: r, distance: d, names, radii, chord, axis, area}) {
    ensure(d > r, t('두 접선을 그으려면 OP가 반지름보다 길어야 합니다.'));
    ensure(d / r >= 1.045 && d / r <= 6.5, t('접점과 선이 구별되도록 OP는 반지름의 1.045~6.5배로 정해 주세요.'));
    const [o, p, a, b] = distinct(names);
    const spokes = radii || area === "sector",
      join = chord || area === "cap";
    const view = frame(-r, -r, d, r, 0.125);
    const chordLength = 2 * r * Math.sqrt(1 - (r / d) ** 2);
    const guide = join && spokes ? printedGuide("A", "B", (10 * view[2]) / (354 * chordLength)) : undefined;
    return sheet({
      name: "원과 두 접선",
      frame: view,
      declarations: [letValue("r", r), letValue("d", d)],
      objects: [
        "O: FreePoint(0, 0)",
        "R: FreePoint(0, ${r})",
        "P: FreePoint(${d}, 0)",
        "c: Circle(center=O, through=R)",
        "A: Tangent(P, Circle(center=O, through=R), index=1)",
        "B: Tangent(P, Circle(center=O, through=R), index=0)",
        segment("P", "A"),
        segment("P", "B"),
        spokes && segment("O", "A"),
        spokes && segment("O", "B"),
        axis && segment("O", "P"),
        ...(guide ? guide.objects : [join && segment("A", "B")]),
      ],
      notes: [
        tag("R", "pointSize=0"),
        label("O", "left", o, spokes || axis ? 0 : 2.6),
        label("P", "right", p),
        label("A", "top-right", a, 0, 19),
        label("B", "bottom-right", b, 0, 19),
        spokes && right("P", "A", "O", 16),
        spokes && right("O", "B", "P", 16),
        axis && dash("OP"),
        ...(guide ? guide.notes : [join && dash("AB")]),
        area === "tip" && shade("outer", "${(r+d)/2}", 0, "PA PB c"),
        area === "sector" && shade("sector", "${r/2}", 0, "OA OB c"),
        area === "cap" && shade("cap", "${(r+r*r/d)/2}", 0, "AB c"),
      ],
      checks: [
        p + "는 원 밖의 점",
        spokes ? o + a + " ⊥ " + p + a + " · " + o + b + " ⊥ " + p + b : "두 접점의 위치 확인",
      ],
    });
  },
});

export const commonChord = defineTool({
  id: "commonChord",
  title: "두 원의 교점과 공통현",
  subject: "math",
  topic: "평면기하",
  description:
    "서로 다른 반지름도 가능합니다. 중심선과 공통현의 교점은 두 직선의 관계로 정해집니다. 음영은 두 원의 겹친 부분 또는 한쪽만 남긴 부분입니다.",
  match: /두원|공통현|원.{0,10}원.{0,8}교점|원.{0,8}겹친|공통부분.{0,8}원|overlappingcircles/,
  example: "반지름이 각각 4와 3인 두 원의 중심 거리가 5이다. 두 원에 공통인 부분에만 음영을 넣고 공통현을 긋는다.",
  scenario: {area: "both"},
  fields: {
    left: numberField("왼쪽 반지름", 4, 0.01, 1000),
    right: numberField("오른쪽 반지름", 3, 0.01, 1000),
    distance: numberField("중심 사이 거리", 5, 0.01, 2000),
    names: letters("왼쪽·오른쪽 중심·두 교점", "OPAB"),
    centers: flag("중심 연결", true),
    chord: flag("공통현 표시", true),
    radii: choice("교점까지 반지름", {none: "없음", top: "위", both: "양쪽"}, "none"),
    area: choice("음영", {none: "없음", both: "공통 부분", left: "왼쪽만", right: "오른쪽만"}, "none"),
  },
  draw({left: l, right: r, distance: d, names, centers, chord, radii, area}) {
    ensure(
      Math.abs(l - r) < d && l + r > d,
      t('두 교점이 생기려면 중심 거리가 반지름의 차보다 크고 합보다 작아야 합니다.'),
    );
    const [o, p, a, b] = distinct(names);
    const radius = Math.max(l, r),
      x = (d * d + l * l - r * r) / (2 * d),
      height = Math.sqrt(l * l - x * x);
    ensure(
      Math.min(d, height, l, r) / (l + d + r) > 0.056,
      t('교점과 중심의 위치가 인쇄에서 구별되도록 비율을 조정해 주세요.'),
    );
    const seed = area === "both" ? "${(l+d-r)/2}" : area === "left" ? "${(d-r-l)/2}" : "${(l+d+r)/2}";
    const size = centers || radii !== "none" ? 0 : 2.2;
    const view = frame(-l, -radius, d + r, radius, 0.125);
    const layout = new Placement(view);
    const oPoint: XY = [0, 0],
      pPoint: XY = [d, 0],
      upper: XY = [x, height],
      lower: XY = [x, -height];
    for (const [cx, rad] of [
      [0, l],
      [d, r],
    ]) {
      layout.path(
        Array.from({length: 129}, (_, i) => [
          cx + rad * Math.cos((i * Math.PI) / 64),
          rad * Math.sin((i * Math.PI) / 64),
        ]),
      );
    }
    if (chord) layout.path([upper, lower]);
    if (centers) layout.path([oPoint, pPoint]);
    if (radii !== "none") layout.path([oPoint, upper, pPoint]);
    if (radii === "both") layout.path([oPoint, lower, pPoint]);
    return sheet({
      name: "두 원의 공통현",
      frame: view,
      declarations: [letValue("l", l), letValue("r", r), letValue("d", d)],
      objects: [
        "O: FreePoint(0, 0)",
        "P: FreePoint(${d}, 0)",
        "u: Circle(center=O, radius=${l})",
        "v: Circle(center=P, radius=${r})",
        "A: Intersect(u, v, index=1)",
        "B: Intersect(u, v, index=0)",
        chord && segment("A", "B"),
        centers && segment("O", "P"),
        radii !== "none" && segment("O", "A"),
        radii !== "none" && segment("P", "A"),
        radii === "both" && segment("O", "B"),
        radii === "both" && segment("P", "B"),
      ],
      notes: [
        layout.point("O", oPoint, o, "left", size),
        layout.point("P", pPoint, p, "right", size),
        layout.point("A", upper, a, x < 0 ? "top-left" : x > d ? "top-right" : "top"),
        layout.point("B", lower, b, x < 0 ? "bottom-left" : x > d ? "bottom-right" : "bottom"),
        centers && dash("OP"),
        area !== "none" && shade("lens", seed, 0, "u v"),
      ],
      checks: ["두 원의 교점 2개 확인", ...(chord && centers ? [a + b + " ⊥ " + o + p] : [])],
    });
  },
});

import {pointLabel, readSource, tidy, type directions} from "./source.js";
import {orthogonalLoci, tangentSpheres} from "./spatial/xyz.js";
import {tetrahedron} from "./spatial/tetrahedron.js";
import {globe} from "./spatial/globe.js";
import {cylinder} from "./spatial/cylinder.js";
import {cuboid, hexagonalPrism, squareFrustum} from "./spatial/prism.js";
import type {MathDiagramMark} from "./types.js";

function sheet(frame: [number, number, number, number], content = "", mm = 60) {
  const [x, y, width, height] = frame;
  return [
    '@version: "1.1.0"',
    "@printWidthMm: " + mm,
    "@frame: x=" + x + ", y=" + y + ", width=" + width + ", height=" + height,
    content.trim(),
  ]
    .join("\n")
    .trimEnd();
}
function label(id: string, position: (typeof directions)[number], size = 0, gap?: number) {
  return (
    "ann_" +
    id +
    ": Annotation(" +
    id +
    ', visible=true, label="' +
    pointLabel(id) +
    '", labelPosition="' +
    position +
    '", pointSize=' +
    size +
    (gap ? ", labelDistance=" + gap : "") +
    ")"
  );
}
function dash(id: string) {
  return "ann_" + id + ": Annotation(" + id + ", visible=true, lineDash=[4,3])";
}

/** Executable, small examples shared between insertion, AI grounding and
 * exported files. Every dependent point stays bound to its construction. */
export const mathPresets = {
  mathBlank: {
    title: "빈 작도판",
    keywords: "빈 도면 백지 자유 작도 점 선 도형 kicedraw classgeo",
    dsl: sheet([-5, -3.5, 10, 7]),
  },
  mathAxes: {
    title: "좌표평면",
    keywords: "원점 좌표축 x축 y축 좌표평면 함수 그래프",
    dsl: sheet([-5, -3.5, 10, 7], "@axes: xMin=-4.5, xMax=4.3, yMin=-3, yMax=2.8"),
  },
  mathTriangle: {
    title: "삼각형과 수선",
    keywords: "삼각비 사인 코사인 정사영 직각 수선의 발 각도 높이 빗변 projection",
    dsl: sheet(
      [-4.3, -1, 9.5, 6.4],
      `
A: FreePoint(-0.8, 4.3)
B: FreePoint(-3.3, 0)
C: FreePoint(4.2, 0)
AB: Segment(A -> B)
BC: Segment(B -> C)
CA: Segment(C -> A)
H: Projection(A onto B -> C)
AH: Segment(A -> H)
---annotations---
${label("A", "top")}
${label("B", "bottom-left")}
${label("C", "bottom-right")}
${label("H", "bottom")}
${dash("AH")}
right: AngleAnnotation(A, H, C, visible=true, markKind="right", radius=20)
angleB: AngleAnnotation(C, B, A, visible=true, label="$\\theta$", isLatex=true, radius=35)`,
    ),
  },
  mathCentroid: {
    title: "중선과 무게중심",
    keywords: "삼각형 넓이 무게중심 비율 중점 이등분선 중선 교점 centroid midpoint",
    dsl: sheet(
      [-4.6, -1.3, 10, 6.6],
      `
A: FreePoint(-0.9, 4.3)
B: FreePoint(-3.6, 0)
C: FreePoint(4.4, 0)
AB: Segment(A -> B)
BC: Segment(B -> C)
CA: Segment(C -> A)
M: MidPoint(B, C)
N: MidPoint(A, C)
G: Centroid(A, B, C)
AM: Segment(A -> M)
BN: Segment(B -> N)
---annotations---
${label("A", "top")}
${label("B", "bottom-left")}
${label("C", "bottom-right")}
${label("M", "bottom")}
${label("N", "top-right")}
${label("G", "bottom-left", 0, 33)}`,
    ),
  },
  mathCircle: {
    title: "원과 두 접선",
    keywords: "외부점 원의 접선 접점 반지름 직각 원주각 중심각 현 tangent circle",
    dsl: sheet(
      [-3, -3, 8.7, 6],
      `
O: FreePoint(0, 0)
R: FreePoint(0, 2.1)
P: FreePoint(4.7, 0)
c: Circle(center=O, through=R)
T: Tangent(P, Circle(center=O, through=R), index=0)
S: Tangent(P, Circle(center=O, through=R), index=1)
OT: Segment(O -> T)
OS: Segment(O -> S)
PT: Segment(P -> T)
PS: Segment(P -> S)
---annotations---
${label("O", "left")}
ann_R: Annotation(R, visible=true, pointSize=0)
${label("P", "right")}
${label("T", "bottom-right", 0, 17)}
${label("S", "top-right", 0, 17)}
angleT: AngleAnnotation(O, T, P, visible=true, markKind="right", radius=18)
angleS: AngleAnnotation(P, S, O, visible=true, markKind="right", radius=18)`,
    ),
  },
  mathCrossing: {
    title: "두 원과 공통현",
    keywords: "교점 스냅 맞춤 원의 교차 공통현 두 원 중심 자취 원 위의 점 intersection chord",
    dsl: sheet(
      [-4.55, -3.12, 9.1, 6.24],
      `
O: FreePoint(-1.5, 0)
C: FreePoint(1.5, 0)
a: Circle(center=O, radius=2.5)
b: Circle(center=C, radius=2.5)
A: Intersect(a, b, index=1)
B: Intersect(a, b, index=0)
AB: Segment(A -> B)
OC: Segment(O -> C)
P: FreePoint(2.6, 0.9)
Q: PointOnPath(a, t=0.37)
---annotations---
${label("O", "bottom", 2.4)}
${label("C", "bottom", 2.4)}
${label("A", "top", 0, 23)}
${label("B", "bottom", 0, 23)}
${label("P", "top", 2.6)}
${label("Q", "top-left", 2.6)}
${dash("OC")}`,
      69,
    ),
  },
  mathSemicircle: {
    title: "반원의 원주각",
    keywords: "호 지름 직각삼각형 닮음 회전 원주각 삼각함수 부채꼴 arc",
    dsl: sheet(
      [-4, -1.05, 8, 5.1],
      `
O: FreePoint(0, 0)
A: FreePoint(3, 0)
B: RotatePoint(A about O, angle=180)
P: RotatePoint(A about O, angle=114)
arc: Arc(center=O, start=A, end=B, direction=ccw)
AB: Segment(A -> B)
AP: Segment(A -> P)
BP: Segment(B -> P)
---annotations---
${label("A", "bottom-right")}
${label("B", "bottom-left")}
${label("O", "bottom", 2)}
${label("P", "top")}
right: AngleAnnotation(A, P, B, visible=true, markKind="right", radius=19)`,
    ),
  },
  mathFunction: {
    title: "함수와 점선 투영",
    keywords: "이차함수 포물선 점선 보조선 그래프 좌표 이동 점 축 투영 함수 위의 점 pointonpath",
    dsl: sheet(
      [-4.5, -1.4, 9.8, 7.3],
      `
@axes: xMin=-4, xMax=4.6, yMin=-1, yMax=5.2
f: Function("x^2/3+1", xMin=-3.3, xMax=3.5)
P: PointOnPath(f, t=0.84)
H: Projection(P onto Axis(x))
K: Projection(P onto Axis(y))
PH: Segment(P -> H)
PK: Segment(P -> K)
---annotations---
${label("P", "right")}
${dash("PH")}
${dash("PK")}
ann_H: Annotation(H, visible=true, pointSize=0, label="$a$", labelPosition="bottom")
ann_K: Annotation(K, visible=true, pointSize=0, label="$f(a)$", labelPosition="left")
formula: Text(x=-2.8, y=5.25, text="$y=f(x)$", visible=true, isLatex=true)`,
    ),
  },
  mathLimits: {
    title: "구간별 함수",
    keywords: "열린 점 닫힌 점 끝점 극한 불연속 좌극한 우극한 연속 조각 함수 open closed",
    dsl: sheet(
      [-4.3, -2.7, 9, 6.8],
      `
@axes: xMin=-3.8, xMax=4, yMin=-2.3, yMax=3.4
# drag P Q: split
# slider split: 0.75, 2.6, 0.01
# split: 구간의 경계
@let: split = 1.5
f: Function("x/2+2", xMin=-3.4, xMax=\${split}, endMark="open")
g: Function("x-3", xMin=\${split}, xMax=3.6, startMark="closed")
P: PointOnPath(f, t=1)
Q: PointOnPath(g, t=0)
PQ: Segment(P -> Q)
---annotations---
ann_P: Annotation(P, visible=true, pointSize=0)
ann_Q: Annotation(Q, visible=true, pointSize=0)
${dash("PQ")}`,
    ),
  },
  mathArea: {
    title: "두 곡선 사이의 넓이",
    keywords: "미적분 정적분 적분 이차함수 일차함수 넓이 음영 빗금 교점 영역 채우기 fillregion",
    dsl: sheet(
      [-1.5, -1.1, 7.7, 6.2],
      `
@axes: xMin=-1, xMax=5.5, yMin=-0.8, yMax=4.4
# rootX: 포물선의 x절편
@let: rootX = 4
# slope: 직선의 기울기
@let: slope = 0.5
@let: midX = (rootX-slope)/2
f: Function("-x^2+\${rootX}*x", xMin=0, xMax=4.16)
g: Function("\${slope}*x", xMin=0, xMax=5)
Q: Intersect(f, g, index=1)
---annotations---
shade: FillRegion(seedX=\${midX}, seedY=\${midX*(slope+midX/2)}, visible=true, fillColor=0, fillOpacity=0.16)
${label("Q", "top-right", 0, 39)}
lf: Text(x=3.85, y=3.87, text="$y=f(x)$", visible=true, isLatex=true)
lg: Text(x=4.96, y=1.61, text="$y=g(x)$", visible=true, isLatex=true)`,
    ),
  },
  mathTangent: {
    title: "함수의 접선",
    keywords: "도함수 미분계수 기울기 접점 외부 한 점 포물선 접선 미적분 tangent",
    dsl: sheet(
      [-1.9, -2.35, 6.5, 7.45],
      `
@axes: xMin=-1.5, xMax=3.9, yMin=-2, yMax=4.4
f: Function("x^2/2", xMin=-1.3, xMax=2.9)
P: FreePoint(0, -1.25)
T: FuncTangent(P, f, index=0)
U: DilatePoint(T about P, factor=2.12)
V: DilatePoint(T about P, factor=-0.28)
l: Segment(V -> U)
---annotations---
${label("P", "bottom-right", 0, 12)}
${label("T", "top-left", 0, 14)}
lf: Text(x=1.36, y=3.9, text="$y=f(x)$", visible=true, isLatex=true)`,
    ),
  },
  mathVector: {
    title: "평행사변형의 벡터",
    keywords: "기하 평면벡터 합 벡터 덧셈 평행이동 대각선 화살표 평행사변형 vector",
    dsl: sheet(
      [-1, -1, 8.9, 5.8],
      `
O: FreePoint(0, 0)
A: FreePoint(5.2, 0)
B: FreePoint(1.65, 3.75)
C: TranslatePoint(A by O -> B)
OA: Vector(O -> A)
OB: Vector(O -> B)
OC: Vector(O -> C)
AC: Segment(A -> C)
BC: Segment(B -> C)
---annotations---
${label("O", "bottom-left")}
${label("A", "bottom-right")}
${label("B", "top-left")}
${label("C", "top-right")}
${dash("AC")}
${dash("BC")}`,
    ),
  },
  mathEllipse: {
    title: "타원과 두 초점",
    keywords: "기하 이차곡선 타원 장축 단축 초점 거리 ellipse",
    dsl: sheet(
      [-5, -3.5, 10, 7],
      `
F: FreePoint(-3, 0)
G: FreePoint(3, 0)
P: FreePoint(1.4, 2.15)
e: Ellipse(focus1=F, focus2=G, through=P)
PF: Segment(P -> F)
PG: Segment(P -> G)
FG: Segment(F -> G)
---annotations---
${label("F", "bottom", 2)}
${label("G", "bottom", 2)}
${label("P", "top")}
${dash("FG")}`,
    ),
  },
  mathCuboid: {
    title: "직육면체",
    keywords: "공간도형 기하 직육면체 정육면체 가로 세로 높이 숨은 모서리 겨냥도 cuboid box",
    dsl: cuboid({
      lengths: [5, 3, 3.5],
      axes: [
        [1, 0],
        [0.54, 0.46],
        [0, -1],
      ],
      frame: [-1, -4.45, 8.62, 6.78],
      mm: 72,
    }),
  },
  mathHexPrism: {
    title: "정육각기둥과 단면",
    keywords: "공간도형 기하 정육각기둥 육각기둥 중점 절단면 음영 겨냥도 hexagonal prism",
    dsl: hexagonalPrism({
      side: 4,
      heightSquared: 24,
      axes: [
        [0.298, 0.424],
        [0.752, -0.316],
        [0, -0.997],
      ],
      section: true,
      labels: {D: ["top-left", 8], G: ["top-left", 6.5]},
      frame: [-1, -7.15, 10.4, 10.1],
      mm: 78,
    }),
  },
  mathFrustum: {
    title: "정사각뿔대",
    keywords: "공간도형 기하 정사각뿔대 사각뿔대 윗면 아랫면 정사영 겨냥도 square frustum",
    dsl: squareFrustum({
      upper: 4,
      lower: 6,
      heightSquared: 14,
      axes: [
        [0.98, -0.237],
        [0.498, 0.46],
        [0, 0.974],
      ],
      frame: [-1, -2.45, 10.95, 9.22],
      mm: 78,
    }),
  },
  mathCylinder: {
    title: "원기둥과 지름",
    keywords: "공간도형 기하 원기둥 모선 높이 밑면 현 지름 겨냥도 타원 cylinder",
    dsl: cylinder({radius: 3, height: 4, turn: -42, tilt: 0.38, frame: [-3.7, -1.88, 7.4, 7.45], mm: 72}),
  },
  mathSphere: {
    title: "구와 대원",
    keywords: "공간도형 기하 구 구면 적도 대원 지름 반지름 구형 명암 sphere great circle",
    dsl: globe({radius: 3, tilt: 0.4, diameter: -36, frame: [-3.6, -3.6, 7.2, 7.2], mm: 68, line: 1.6}),
  },
  mathLoci: {
    title: "구 위의 점과 직각",
    keywords: "공간좌표 xyz 좌표공간 구의 접선 대원 자취 원 위의 점 P Q 직각 수직 교선 locus sphere",
    dsl: orthogonalLoci({
      radius: 10,
      cosine: 0.6,
      tilt: 0.376,
      rise: 0.956,
      xAxis: [-0.631, -0.242],
      yAxis: [0.775, -0.193],
      limits: [
        [-17, 17.45],
        [-16, 17],
        [-14, 16],
      ],
      captions: [
        [-15.6, -6.95],
        [16.3, -5.2],
        [-0.75, 15.6],
      ],
      labels: {O: ["bottom-left", 31], Q: ["top", 12, 3.4]},
      frame: [-16.75, -14.8, 34.5, 31.8],
      mm: 88,
    }),
  },
  mathSpherePair: {
    title: "외접하는 두 구",
    keywords: "공간좌표 xyz 좌표공간 두 구 접점 외접 구면 반지름 tangent spheres",
    dsl: tangentSpheres({
      lower: 7,
      upper: 2,
      tilt: 0.32,
      rise: 0.932,
      xAxis: [-0.882, -0.471],
      yAxis: [0.961, -0.276],
      limits: [
        [-6, 12.6],
        [-5.5, 13],
        [-14.8, 9],
      ],
      captions: [
        [-10.65, -6.53],
        [12.2, -4.65],
        [-0.63, 8.65],
      ],
      frame: [-12, -15.7, 25.5, 25.5],
      mm: 78,
    }),
  },
  mathTetrahedron: {
    title: "정사면체와 구",
    keywords: "공간도형 기하 정사면체 삼각뿔 외심 교점 구와 모서리 tetrahedron",
    dsl: tetrahedron({
      radius: 6,
      tilt: 0.32,
      turn: 17,
      frame: [-7.25, -7, 14.5, 16.4],
      mm: 83,
      labels: {
        A: ["top"],
        B: ["top-left"],
        C: ["bottom"],
        D: ["right", 19],
        P: ["top-left"],
        Q: ["bottom-right", 10],
        R: ["top-right", 12],
      },
    }),
  },
  mathSpace: {
    title: "구의 평면 단면",
    keywords: "기하 입체도형 공간도형 구 단면 평면 정사영 투영 입체 숨은선 은선 3d sphere plane",
    dsl: sheet(
      [-6.5, -4.9, 13, 9.4],
      `
O: FreePoint(0, 0)
view: Scene3D(origin=O, view="orthographic", azimuth=-66, elevation=24)
ball: Sphere(view, at=[0,0,0], radius=3.2)
plane: Plane(view, at=[0,0,-1.5], normal=[0,0,1], width=9.2, height=7.8)
---annotations---
ann_O: Annotation(O, visible=true, pointSize=0)`,
    ),
  },
} as const;
export type MathPreset = keyof typeof mathPresets;
export const mathPresetIds = Object.keys(mathPresets) as MathPreset[];
export const isMathPreset = (value: string): value is MathPreset => Object.hasOwn(mathPresets, value);
export function mathMark(dsl: string, cx: number, cy: number, unit = 1, autoRatio = 0.7): MathDiagramMark {
  const {frame} = readSource(dsl);
  const ratio = frame ? frame.height / frame.width : autoRatio;
  const width = tidy(Math.min(378, 278 / ratio) * unit);
  return {type: "mathDiagram", x: tidy(cx - width / 2), y: tidy(cy - (width * ratio) / 2), width, dsl};
}

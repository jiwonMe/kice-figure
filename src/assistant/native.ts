import {scienceFormats} from "../science-formats.js";

/** This is the same registry used to construct native, directly manipulable
 * assets. Extra keys map to editor templates whose resulting type can differ. */
export const presets = {
  ...scienceFormats,
  circuit: "전기 회로와 도선·소자",
  table: "표, 병합 셀",
  fraction: "분수",
  worldMap: "세계 지도",
  koreaMap: "한국 지도",
  lineChart: "자료 기반 꺾은선 그래프",
  scatter: "좌표 산점도",
  bars: "값 기반 막대",
  divisionTree: "분류도",
  flowCycle: "순환 과정",
  stepPlot: "계단 그래프",
  beakers: "여러 비커",
  readingStrip: "판독 띠",
  eventTimeline: "사건 연표",
  soundExperiment: "소리 실험",
  scaleExperiment: "저울 실험",
  chargedBodies: "대전된 물체",
  magneticMoments: "자기 모멘트",
  pulleyExperiment: "도르래 실험",
} as const;
export const nativePolicy =
  `기존에 등록된 전용 요소를 최우선으로 사용한다. 기본 도형으로 그리는 것은 최후의 수단이다.
Preserve native editable elements. Use connected components and built-in labels, guides and dimensions. Never imitate a graph, circuit, geologic section or apparatus by tracing it with primitives.
The following keys are PRESET IDS, not arbitrary mark types or fields. Insert the exact id in value.preset. The editor supplies valid nested data. Optional at={"x":330,"y":176} positions it; optional set overrides only known top-level properties. Prefer leaf patches after insertion.
` +
  Object.entries(presets)
    .map(([kind, meaning]) => kind + " · " + meaning)
    .join("\n");

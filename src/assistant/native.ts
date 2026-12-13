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
  `MOST IMPORTANT REPRESENTATION RULE — 기존의 편집 가능한 전용 요소를 최우선으로 사용한다. 기본 도형으로 그리는 것은 최후의 수단이다.
Apply this priority on every creation, edit, image reconstruction, validation repair and visual review:
1. Edit existing structured elements in place. Preserve object types, anchors, identifiers, relationships and editable data. For an existing graph change series/points, for a circuit change nodes, wires or components, and for an experiment change its parts. Keep related labels, leaders, dimensions and patterns inside their native objects wherever possible.
2. When starting from a blank artboard and a retrieved editable exam matches the target, use its base ID plus small targeted edits. Reuse whole native objects or the appropriate substructures from relevant examples.
3. Compose the editor's native elements and presets listed below. Use a single semantic element per logical object. Use a native trajectory for projectile motion, strata for layered rock and faults, inclineTrack for inclines and pulleys, glassware or apparatusScene for lab equipment, table for tables, a plot for graphs, etc. Take advantage of dedicated controls and connected behavior. Adapt the sample data and remove irrelevant preset items.
4. Basic shapes, loose text, generic paths and contourDrawing are a LAST RESORT, reserved for standalone primitives the user requests and small details impossible with the available elements. Never trace an entire graph, apparatus, circuit, geologic cross-section, etc. with lines, rectangles, circles or a freehand silhouette when the editor has a suitable element. Do not replace an editable object with a flat imitation. During review also check editability and consolidate primitive imitations into native elements where possible.
Use a fully specified native mark following the examples, or insert an existing preset with {"op":"add","path":"/marks/-","value":{"preset":"trajectory","at":{"x":330,"y":176}}}. "at" is optional and positions the preset near that page coordinate. Optional "set" replaces named top-level properties, leaving others at their defaults. Further patch operations in the same reply can adjust nested fields. Preset insertion expands locally to native marks. Only use listed preset IDs. A preset name need not be a mark type.
Native elements and presets:
` +
  Object.entries(presets)
    .map(([kind, meaning]) => kind + " · " + meaning)
    .join("\n");

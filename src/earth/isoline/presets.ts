import type {DiagramPoint as Point} from "../../graphics/diagram-types.js";
import type {IsolineMapMark as Field, ContourLine} from "./types.js";

export const contourPresets = {
  isolineMap: "등온선과 두 지점",
  terrainMap: "능선과 함몰지",
  pressureMap: "저기압 등압선",
  emptyField: "빈 지도",
  studyAreas: "비교 구역과 지시선",
};
export type ContourPreset = keyof typeof contourPresets;
const fix = (x: number) => Math.round(x * 1e5) / 1e5;

export function contourRing(center: Point, rx: number, ry: number, count = 8) {
  return Array.from({length: count}, (_, i) => {
    const t = (i * 2 * Math.PI) / count;
    return {x: fix(center.x + rx * Math.cos(t)), y: fix(center.y + ry * Math.sin(t))};
  });
}

export function makeIsoline(cx: number, cy: number, k = 1, kind: ContourPreset = "isolineMap"): Field {
  const size = (n: number) => fix(n * k),
    pt = (x: number, y: number) => ({x: size(x), y: size(y)});
  const m: Field = {
    type: "isolineMap",
    name: contourPresets[kind],
    x: fix(cx - size(216)),
    y: fix(cy - size(133)),
    width: size(432),
    height: size(266),
    fontSize: size(19),
    strokeWidth: size(1.25),
    frameWidth: size(1.1),
    lines: [],
    interval: 2,
  };
  if (kind === "emptyField") return m;
  if (kind === "studyAreas")
    return {
      ...m,
      frameWidth: 0,
      areas: [
        {id: "A", ...pt(105, 147), rx: size(55), ry: size(62), angle: 17, label: {text: "A"}},
        {
          id: "B",
          ...pt(277, 141),
          rx: size(60),
          ry: size(29),
          angle: -19,
          label: {text: "B", dx: size(72), dy: size(-74)},
        },
      ],
    };
  const add = (value: number, knots: Point[], at: number, extra: Partial<ContourLine> = {}) => {
    const id = "L" + (m.lines.length + 1);
    m.lines.push({id, knots, value: String(value), labels: [at], ...extra});
    return id;
  };
  m.north = {...pt(415, 31), height: size(36), boxed: true};
  m.scaleBar = {
    ...pt(kind === "terrainMap" ? 351 : 344, 255),
    text: kind === "terrainMap" ? "500 m" : "100 km",
    width: size(52),
    boxed: true,
    strokeWidth: size(2.2),
  };
  const note = (text: string) => {
    m.annotations = [{...pt(53, 251), text, fontSize: size(16), box: {width: size(106), height: size(30)}}];
  };
  if (kind === "terrainMap") {
    m.interval = 20;
    // Two ridges at one common elevation. Negative relief is marked on the
    // inside of the right ring, regardless of winding.
    add(
      100,
      [
        [17, 131],
        [53, 51],
        [141, 18],
        [224, 53],
        [318, 46],
        [382, 72],
        [407, 133],
        [373, 195],
        [295, 227],
        [205, 214],
        [129, 228],
        [51, 193],
      ].map(([x, y]) => pt(x, y)),
      0.19,
      {closed: true, strokeWidth: size(2)},
    );
    add(
      120,
      [
        [49, 132],
        [74, 67],
        [140, 43],
        [222, 78],
        [312, 68],
        [361, 90],
        [378, 133],
        [352, 177],
        [286, 202],
        [204, 186],
        [126, 202],
        [75, 178],
      ].map(([x, y]) => pt(x, y)),
      0.62,
      {closed: true},
    );
    add(
      140,
      [
        [78, 124],
        [91, 80],
        [134, 68],
        [183, 84],
        [201, 118],
        [184, 158],
        [127, 178],
        [96, 162],
      ].map(([x, y]) => pt(x, y)),
      0.32,
      {closed: true},
    );
    add(160, contourRing(pt(136, 121), size(35), size(29)), 0.19, {closed: true});
    add(120, contourRing(pt(307, 133), size(48), size(39)), 0.76, {
      closed: true,
      hachures: {length: size(7), spacing: size(12), strokeWidth: size(0.95)},
    });
    m.stations = [
      {id: "A", position: {line: "L3", at: 0.66}, label: {text: "A", dx: 0, dy: -size(13)}},
      {id: "B", position: pt(307, 143), label: {text: "B", dx: 0, dy: -size(14)}},
    ];
    note("단위: m");
  } else if (kind === "pressureMap") {
    m.interval = -4;
    for (let i = 0; i < 5; i++)
      add(
        1016 - i * 4,
        contourRing(pt(209 + i * 4, 134 - i), size(195 - i * 36), size(117 - i * 22), 10),
        i % 2 ? 0.69 : 0.19,
        {closed: true},
      );
    m.stations = [
      {id: "L", position: pt(225, 130), radius: 0, label: {text: "저", dx: 0, dy: 0, fontSize: size(21)}},
      {id: "A", position: {line: "L2", at: 0.49}, label: {text: "A", dx: -size(15), dy: 0}},
      {id: "B", position: {line: "L4", at: 0.03}, label: {text: "B", dx: size(16), dy: size(2)}},
    ];
    note("단위: hPa");
  } else {
    for (let i = 0; i < 5; i++) {
      const y = i * 45;
      add(
        12 + 2 * i,
        [
          pt(0, y + 44),
          pt(72, y + 19),
          pt(128, y + 18),
          pt(228, y + 54),
          pt(288, y + 59),
          pt(354, y + 33),
          pt(432, y + 18),
        ],
        i % 2 ? 0.72 : 0.34,
      );
    }
    m.stations = [
      {id: "A", position: {line: "L2", at: 0.16}, label: {text: "A", dx: 0, dy: -size(16)}},
      {id: "B", position: {line: "L4", at: 0.86}, label: {text: "B", dx: 0, dy: -size(16)}},
    ];
    note("단위: ℃");
  }
  return m;
}

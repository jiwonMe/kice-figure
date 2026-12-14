import type {SeismicMapMark, SeismicSectionMark, SeismicStation} from "./types.js";
import {moveStudy} from "./edit.js";

export type StationPreset = "seismicMap" | "seismicPair" | "seismicCandidates" | "seismicStations";
export function makeSeismicMap(cx: number, cy: number, k = 1, kind: StationPreset = "seismicMap"): SeismicMapMark {
  const u = (n: number) => +(n * k).toFixed(5);
  const station = (id: string, x: number, y: number, dx: number, dy: number, bearing?: number): SeismicStation => ({
    id,
    x: u(x),
    y: u(y),
    label: {text: id, dx: u(dx), dy: u(dy)},
    ...(bearing != null ? {bearing, distance: 32} : {}),
  });
  const m: SeismicMapMark = {
    type: "seismicMap",
    name: "세 관측소와 진앙",
    x: cx - u(202),
    y: cy - u(144),
    width: u(404),
    height: u(288),
    kmScale: u(3),
    fontSize: u(22),
    strokeWidth: u(1.3),
    stations: [],
    north: {x: u(26), y: u(58), height: u(39)},
  };
  if (kind === "seismicPair")
    return moveStudy(
      {
        ...m,
        name: "두 거리 원과 공통현",
        stations: [station("A", 122, 145, -15, 0, 144), station("B", 260, 145, 16, 0, 36)],
        construction: {stations: ["A", "B"], label: {text: "C"}, foot: {text: "O"}, rays: true, baseline: true},
      },
      {x: u(181), y: u(68)},
    );
  m.scaleBar = {x: u(21), y: u(269), km: 20, fontSize: u(17)};
  if (kind === "seismicCandidates" || kind === "seismicStations") {
    const open = kind === "seismicStations";
    m.name = open ? "관측소 배치" : "대칭인 두 진앙 후보";
    m.frameWidth = u(1.25);
    m.stations = open
      ? [station("A", 202, 144, 17, 0)]
      : [station("A", 78, 123, -17, 0), station("B", 255, 130, 17, 0), station("C", 164, 216, -17, 0)];
    if (!open)
      m.candidates = {
        station: "B",
        distance: 25,
        labels: ["ㄱ", "ㄴ"].map((text) => ({text, fontSize: u(18), circle: u(12)})),
        notes: [0, 1].map(() => ({text: "{거리} km"})),
      };
    return m;
  }
  m.stations = [
    station("A", 108, 180, -17, 1, 177),
    station("B", 184, 90, -3, -18, 100),
    station("C", 275, 162, 17, 0, -40),
  ];
  m.scaleBar = {x: u(300), y: u(277), km: 20, fontSize: u(17)};
  m.construction = {stations: ["A", "B", "C"], label: {text: "X", dx: u(39), dy: u(45), leader: true}};
  return moveStudy(m, {x: u(187), y: u(147)}, 10);
}
export function makeSeismicSection(cx: number, cy: number, k = 1): SeismicSectionMark {
  const u = (n: number) => +(n * k).toFixed(5);
  return {
    type: "seismicSection",
    name: "관측소와 지진의 진원",
    x: cx - u(175),
    y: cy - u(38),
    width: u(380),
    height: u(162),
    kmScale: u(4.5),
    stationX: u(320),
    distance: 55,
    angle: 22,
    direction: "left",
    fontSize: u(21.5),
    strokeWidth: u(1.15),
    stationLabel: {text: "관측소 X"},
    groundLabel: {text: "지표면"},
    sourceLabel: {text: "A의 진원"},
    depthLabel: {text: "깊\n이", leading: u(23)},
    angleLabel: {text: "{각도}°", leader: true},
    measure: {bend: u(25), label: {text: "{거리} km", knockout: true}},
  };
}

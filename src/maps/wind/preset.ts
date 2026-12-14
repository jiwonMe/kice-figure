import type {KoreaMapMark} from "../korea-map.js";
import {windCaption} from "./model.js";

export function windMap(cx: number, cy: number, unit: number): KoreaMapMark {
  const u = (v: number) => +(v * unit).toFixed(4);
  return {
    type: "koreaMap",
    name: "풍향 관측 지도",
    x: cx - u(232),
    y: cy - u(131),
    width: u(464),
    height: u(262),
    fontSize: u(15),
    level: "province",
    provinces: ["26", "31", "48"],
    regions: [],
    frameWidth: u(0.9),
    strokeWidth: u(0.83),
    islandMinKm2: 0.9,
    view: {east: 1129540, north: 1692000, km: 296},
    scaleBar: {x: u(20), y: u(242), km: 25, fontSize: u(15), strokeWidth: u(1.55), framed: true},
    windStyle: {
      radius: u(35),
      step: 10,
      legend: {x: u(320), y: u(22), width: u(134), height: u(218), fontSize: u(16), radius: u(37), label: windCaption},
    },
    pins: [
      {
        lon: 128.08,
        lat: 35.31,
        label: "",
        symbol: "none",
        windRose: {values: [5, 4, 3, 3, 4, 5, 5, 7, 12, 14, 6, 3, 4, 3, 4, 5]},
      },
      {
        lon: 128.67,
        lat: 35.19,
        label: "",
        symbol: "none",
        windRose: {values: [4, 3, 2, 2, 2, 4, 9, 18, 17, 10, 5, 3, 2, 2, 2, 3]},
      },
      {
        lon: 129.25,
        lat: 35.34,
        label: "",
        symbol: "none",
        windRose: {values: [1, 4, 12, 10, 7, 4, 2, 2, 8, 16, 15, 9, 4, 1, 1, 1]},
      },
    ],
  };
}

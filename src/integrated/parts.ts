import { t } from "../i18n/index.js";
import type {FigureMark} from "../types.js";
import {placeInFrame} from "../workspace/layer-resize.js";
import {camera, meterDevice, scope, thermometerDevice} from "./apparatus.js";
import {scaleDevice} from "./measurement.js";
import {launcher} from "./motion.js";
import {darkWing, enzymeBody} from "./life.js";
import {Picture} from "./picture.js";
import {verticalCoil} from "./native.js";
import {stamp, type Instrument} from "./trace.js";
import art from "./traces.json" with {type: "json"};

// The same component constructors populate the parts shelf and the live
// experiments. Centring and initial print size are the only shelf concerns.
function trace(id: Instrument, name: string, w: number) {
  const {w: width, h: height} = art.drawings[id];
  return {name, w, h: w * height / width, build(p: Picture) {
    stamp(p, id, name, 0, 0, w, undefined, 0, id === "darkMoth" ? darkWing : undefined);
  }};
}

type Component = {name: string; w: number; h: number; build(p: Picture): void};
function device(name: string, part: typeof meterDevice, reading: number): Component {
  return {name, w: part.width, h: part.height, build: p => part.place(p, 0, 0, reading)};
}
export const parts = {
  camera: {name: "고속 카메라", w: 142, h: 187, build: p => camera(p, 0, 0, 142)},
  scope: {name: "오실로스코프", w: 223, h: 170, build: p => scope(p, 0, 0, 223,
    {kind: "wave", id: "wave", name: "신호", start: 0, end: 1, amplitude: 1, crest: 0.125, period: 0.5}, 1, -1.2, 1.2)},
  galvanometer: device("검류계", meterDevice, 0.32),
  coil: {name: "세로형 코일", w: 112, h: 84, build: p => p.use({type: "apparatusScene", x: 0, y: 0,
    name: "세로형 코일", units: [verticalCoil(56, 10 + 64, 150)]})},
  balance: device("원형 접시 저울", scaleDevice, 0),
  thermometer: device("눈금 온도계", thermometerDevice, 25),
  spectroscope: trace("spectroscope", "분광기", 218),
  launcher: {name: "구슬 발사 장치", w: 177, h: 215, build: p => launcher(p, 0, 0)},
  bulb: trace("bulb", "꼬마전구와 소켓", 131),
  supply: trace("supply", "직류 전원 장치", 163),
  crystals: trace("crystals", "고체 시료", 135),
  sensor: trace("sensor", "조도 센서", 138),
  streetlight: trace("streetlight", "가로등", 162),
  panel: trace("panel", "태양 전지판", 175),
  rotor: trace("rotor", "풍력 발전기 날개", 166),
  enzyme: {name: "효소 모형", w: 190, h: 112, build: p => enzymeBody(p, 95, 31)},
  lightMoth: trace("lightMoth", "밝은색 나방", 149),
  darkMoth: trace("darkMoth", "어두운색 나방", 149),
  rabbit: trace("rabbit", "토끼", 120),
  fox: trace("fox", "여우", 164),
  bark: trace("bark", "나무껍질", 171),
  cloud: trace("cloud", "구름", 124),
  coast: trace("coast", "해안 지형", 366),
  forest: trace("forest", "숲과 초지", 480),
  street: trace("street", "거리 풍경", 486),
} satisfies Record<string, Component>;

export type PartId = keyof typeof parts;
export type PartAsset = `labPart-${PartId}`;
export const partIds = Object.keys(parts) as PartId[];
export const partKey = (id: PartId): PartAsset => `labPart-${id}`;
export const partFor = (kind: string) => partIds.find(id => partKey(id) === kind);

export function makePart(id: PartId, cx: number, cy: number, unit = 1): FigureMark {
  const p = new Picture(), {name, w, h, build} = parts[id];
  build(p);
  const marks = p.finish();
  if (marks.length !== 1) throw Error(t('{0} 부품을 확인해 주세요.', name));
  return placeInFrame(marks[0], {x: 0, y: 0, w, h},
    {x: cx - w * unit / 2, y: cy - h * unit / 2, w: unit * w, h: unit * h}, {x: 0, y: 0});
}

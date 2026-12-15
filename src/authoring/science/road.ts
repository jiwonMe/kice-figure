import {initialRoad, roadOutputs, roadPanel, type RoadDraft} from "../../integrated/road.js";
import {fields, type Parameter} from "../../physics/suspension/measurements.js";
import {duration, limits, roads, type Suspension} from "../../physics/suspension/types.js";
import {choice, flag, numberField, readFields} from "../fields.js";
import {defineTool, type Call} from "../model.js";

const initial = initialRoad();
function parameter(key: Parameter, reference = false) {
  const [label, unit, slider] = fields[key];
  const value = reference ? initial.reference[key as keyof Suspension] : initial[key];
  const title = (reference ? "기준 " : "") + label + (unit ? " (" + unit + ")" : "");
  return {...numberField(title, value, limits[key][0], limits[key][1]), slider};
}
const roadFields = {
  mass: parameter("mass"), stiffness: parameter("stiffness"), dampingRatio: parameter("dampingRatio"),
  road: choice("노면", roads, initial.road), speed: parameter("speed"), heightMm: parameter("heightMm"),
  lengthM: parameter("lengthM"), gapM: parameter("gapM"),
  time: {...numberField("시간 (s)", 0, 0, duration), slider: 0.001},
  view: choice("응답", {time: "시간", frequency: "주파수"}, initial.view),
  output: choice("도판 구성", roadOutputs, "all"),
  compare: flag("기준과 비교", true),
  ref_mass: parameter("mass", true), ref_stiffness: parameter("stiffness", true),
  ref_dampingRatio: parameter("dampingRatio", true),
};

export function decodeRoad(state: Call["args"]): RoadDraft {
  const {ref_mass, ref_stiffness, ref_dampingRatio, output: layout, ...rest} = readFields(roadFields, state);
  const output = layout === "scene" ? "scene" : layout === "all" || layout === "both" ? "both" : "graphs";
  return {...initialRoad(), ...rest, layout, output,
    reference: {mass: ref_mass, stiffness: ref_stiffness, dampingRatio: ref_dampingRatio}};
}

export const roadTool = defineTool({
  id: "roadResponse", title: "노면 응답 실험실", subject: "science", topic: "힘과 운동",
  description: "차체 질량, 스프링 강성, 감쇠비를 바꾸며 요철을 지날 때의 반응을 비교합니다.",
  example: "감쇠비를 바꾸며 최대 가속도와 상대 변위를 비교하세요.", match: /$^/,
  fields: roadFields, draw: args => roadPanel(decodeRoad(args)),
});

import { t as tr } from "../../i18n/index.js";
import {decodeAnswer} from "../../assistant/decode.js";
import {presets, relatedPresets} from "../../assistant/native.js";
import type {PresetFactory} from "../../assistant/patch.js";
import type {ObjectRequest} from "../../assistant/object-design.js";
import {authorTool, candidates} from "../catalog.js";
import {ensure, describeField, keys, object, type Fields} from "../fields.js";
import {exampleCall, type Call} from "../model.js";
import type {CustomTool} from "./compile.js";
import {dial, lensPair, markets} from "./examples.js";
import {inspectJson, readSpec, type ToolSpec} from "./spec.js";

const sceneGuide = [
  "Custom geometry ONLY when the high-level objects do not cover it. A Stage panel has props {width:500,height:300} and children IDs. x right, y DOWN in pixels, local origin top left. Keep 18px clear edges. No auto-fitting or external libraries.",
  "Only inside Stage or Group: Group with props {x,y} translates its children. Text {x,y,text,fontSize?} centered. Rect {x,y,width,height} top left. Circle {x,y,r}. Line, Arrow, Spring, Dimension {from:[x,y],to:[x,y],label?:string,dx?,dy?,fontSize?}. Arrow also double?, headSize?, bend?; Spring coils?,radius?; Dimension axis?:x|y|aligned,baseline?. Angle {vertex:[x,y],from:[x,y],to:[x,y],radius,rays?,label?:string,square?}. Polygon or Path {points:[[x,y],...]} with optional pattern:hatch|dots on Polygon. Radial {x,y,radius,values:number[],labels?:string[],fills?:string[],start?,sweep?,depth?:0..1} angles clockwise from up. For closed shapes fill = white|transparent|#hex. Stroke, if used, is stroke:'#111', strokeWidth:1.3, dash:[4,3] (no dash on Radial).",
  "For a custom layout, place an existing component as a Preset. Preset works as a standalone panel or within Stage. Props {preset:'key',at:{x,y},bindings:{'/existing/leaf':value},set:{topLevelKey:value}}. at, bindings, set optional. Do not invent fields. Never write encode, dsl, signals or expr.",
].join("\n");
export const objectExamples = {
  native: {
    version: 1,
    title: "단진자 각도 비교",
    subject: "science",
    description: "같은 각으로 두 위치를 비교합니다.",
    root: "root",
    state: {angle: 42},
    elements: {
      root: {type: "Figure", props: {columns: 2}, children: ["angle", "left", "right"]},
      angle: {type: "Slider", props: {label: "최대각(°)", min: 18, max: 75, step: 1}},
      left: {type: "swing", props: {angle: {$state: "/angle"}, at: "left"}, caption: "(가)"},
      right: {type: "swing", props: {angle: {$state: "/angle"}, at: "center"}, caption: "(나)"},
    },
  },
  drawing: {
    version: 1,
    title: "기호 수직선",
    subject: "math",
    description: "위치를 균등하게 나눕니다.",
    root: "root",
    state: {names: ["A", "B", "C"]},
    elements: {
      root: {type: "Figure", children: ["names", "page"]},
      names: {type: "Names", props: {label: "점 이름", min: 2, max: 8}},
      page: {type: "Stage", props: {width: 390, height: 140}, children: ["axis", "points"]},
      axis: {type: "Arrow", props: {from: [18, 60], to: [370, 60]}},
      points: {
        type: "Group",
        props: {x: {$calc: "45+290*i/(len(names)-1)"}, y: 60},
        repeat: {statePath: "/names"},
        children: ["dot", "name"],
      },
      dot: {type: "Circle", props: {r: 3, fill: "#111"}},
      name: {type: "Text", props: {x: 0, y: 22, text: {$item: ""}}},
    },
  },
};
function fieldList(fields: Fields) {
  return Object.entries(fields)
    .map(([key, f]) => key + "=" + describeField(f) + (f.optional ? " default " + JSON.stringify(f.sample) : ""))
    .join("; ");
}
function presetLeaves(sample: unknown) {
  const paths: string[] = [];
  function walk(v: unknown, p: string) {
    if (paths.length >= 36 || p.split("/").length > 7) return;
    if (Array.isArray(v)) {
      if (v.length) walk(v[0], p + "/0");
    } else if (object(v)) {
      for (const [k, child] of Object.entries(v)) {
        if (!["type", "encode", "marks", "dsl", "id", "name", "signal"].includes(k)) walk(child, p + "/" + k);
      }
    } else if (v != null && String(v).length < 48) paths.push(p + "=" + JSON.stringify(v));
  }
  walk(sample, "");
  return paths.join(" ");
}
export function designGuide(task: string, current?: ToolSpec, create?: PresetFactory) {
  const query = task + " " + (current?.title ?? "");
  const selected = new Set<string>();
  for (const node of Object.values(current?.elements ?? {})) if (authorTool(node.type)) selected.add(node.type);
  for (const t of candidates(query)) selected.add(t.id);
  const lines = [
    "High-level panel types and exact props. ? means optional. Values are examples only. Use supplied measurements first. Do not copy the validation limits into sliders. Choose an author-friendly range whose extremes keep ALL constraints valid. Expose only parameters requested as adjustable. Keep fixed numbers in panel props.",
  ];
  for (const id of [...selected].slice(0, 6)) {
    const t = authorTool(id)!;
    const line =
      t.id +
      " " +
      t.title +
      " " +
      t.description +
      "\n" +
      fieldList(t.fields) +
      "\nprops example " +
      JSON.stringify(exampleCall(t).args);
    if (lines.join("\n").length + line.length < 11000) lines.push(line);
  }
  const matched = new Set(relatedPresets(query));
  if (current)
    for (const n of Object.values(current.elements))
      if (n.type === "Preset" && typeof n.props?.preset === "string" && Object.hasOwn(presets, n.props.preset))
        matched.add(n.props.preset as keyof typeof presets);
  lines.push(sceneGuide);
  for (const key of [...matched].slice(0, 4)) {
    const t = key as keyof typeof presets;
    let sample = "";
    try {
      sample = presetLeaves(create?.(t, undefined, {width: 540, height: 300}));
    } catch {
      /* Use the identifier alone. */
    }
    lines.push("Preset " + key + " " + presets[t] + (sample ? " · " + sample.slice(0, 1140) : ""));
  }
  const wheel = /회전판|원판|원형\s*(?:그래프|도표)|부채꼴|룰렛|등분한\s*원|spinner|radial/i.test(query);
  if (wheel)
    lines.push(
      "Use Radial to draw the sectors, never rotated Groups. For odd numbered cells shaded use fills:['#dedede','white']. Group permits x,y translation ONLY. Keep 12 o'clock as the centre of cell 1 using start=-180/n. Keep the disk, arrow and center pin together in the SAME translated Group. The arrow's endpoints are local to its direct parent. Never leave a pin or arrow at Stage origin.",
    );
  if (selected.has("market"))
    lines.push(
      "SUPPLY increase shifts the inverse supply curve DOWN. Use a positive user slider for magnitude, NEGATE that input via $calc for supply increase. Demand increase has positive delta. The projection field refers ONLY to the initial equilibrium. Use the same projection setting on BOTH panels unless explicitly asked. For paired quantities keep a,b,c,d fixed unless the author asks otherwise.",
    );
  if (selected.has("thinLens"))
    lines.push(
      "A finite real image from a convex lens needs distance>focal. Use a readable slider range around 1.5*focal through 4*focal.",
    );
  const sample = wheel
    ? dial
    : selected.has("market")
      ? markets
      : selected.has("thinLens")
        ? lensPair
        : selected.has("swing")
          ? objectExamples.native
          : objectExamples.drawing;
  if (!current) lines.push("Example of the contract only. Match the actual request. " + JSON.stringify(sample));
  return lines.join("\n");
}
export function designRequest(
  task: string,
  options: {current?: ToolSpec; create?: PresetFactory; attachments?: string[]; image?: string} = {},
): ObjectRequest {
  const {current, create, attachments, image} = options;
  return {
    stage: "object-design",
    task,
    mode: current ? "revise" : "create",
    guidance: designGuide(task, current, create),
    ...(current && {current: JSON.stringify(current)}),
    ...(image && {image}),
    ...(attachments?.length && {attachments}),
  };
}
export function valuesRequest(
  task: string,
  t: CustomTool,
  values: Call["args"],
  attachments?: string[],
): ObjectRequest {
  return {
    stage: "object-design",
    task,
    mode: "values",
    current: JSON.stringify(values),
    guidance:
      t.title +
      " · " +
      t.description +
      "\n" +
      fieldList(t.fields) +
      "\n" +
      Object.entries(t.fields)
        .filter(([, f]) => f.options)
        .map(([k, f]) => k + " choices " + JSON.stringify(f.options))
        .join("\n"),
    ...(attachments?.length && {attachments}),
  };
}
function answer(text: string) {
  const data = decodeAnswer(text);
  ensure(object(data), tr('요소를 나타내는 JSON 객체 한 개가 필요합니다.'));
  if (typeof data.error === "string") throw Error(data.error.slice(0, 240));
  inspectJson(data);
  return data;
}
export function readValues(text: string, t: CustomTool): Call["args"] {
  const v = answer(text);
  const changes = object(v.values) ? v.values : v;
  keys(changes, Object.keys(t.fields), "공통 속성");
  const entries = Object.entries(changes).map(([k, val]) => {
    // A dependent slider may extend its range in this very same update.
    // The new definition will check the numeric bounds after both edits.
    const limit = t.spec.elements[t.controls[k]].props?.max;
    if (object(limit) && typeof val === "number") return [k, val];
    return [k, t.fields[k].read(val)];
  });
  return Object.fromEntries(entries);
}
function applyEdits(current: ToolSpec, list: unknown[]) {
  ensure(list.length > 0 && list.length <= 80, tr('한 번에 수정할 수 있는 항목은 80개입니다.'));
  const result = structuredClone(current);
  for (const step of list) {
    keys(step, ["path", "value", "remove", "op"], "요소 수정");
    ensure(
      typeof step.path === "string" && step.path.startsWith("/") && step.path.length <= 300,
      tr('수정 경로를 확인하세요.'),
    );
    const path = step.path
      .slice(1)
      .split("/")
      .map((k) => k.replaceAll("~1", "/").replaceAll("~0", "~"));
    let v: unknown = result;
    for (const [i, k] of path.entries()) {
      ensure(
        k !== "" && !["constructor", "prototype", "__proto__"].includes(k) && object(v),
        tr('요소 수정 경로를 확인하세요. 목록은 전체를 교체하세요.'),
      );
      if (i === path.length - 1) {
        if (step.remove === true || step.op === "remove") {
          ensure(Object.hasOwn(v, k), tr('{0} 항목이 없습니다.', k));
          delete v[k];
        } else {
          ensure(
            (step.op === undefined || step.op === "add" || step.op === "replace") && Object.hasOwn(step, "value"),
            tr('{0}에 새 값을 지정하세요.', k),
          );
          v[k] = step.value;
        }
      } else {
        ensure(Object.hasOwn(v, k), tr('기존 경로를 찾을 수 없습니다. {0}', step.path));
        v = v[k];
      }
    }
  }
  return result;
}
// Models sometimes place a wheel in a translated group but leave its pin
// and needle as two unpositioned siblings at the corner of the page. Only
// repair that exact structure. Never reinterpret explicitly placed objects.
function centerDial(s: ToolSpec) {
  if (!/회전판|원판|돌림판|룰렛|spinner/i.test(s.title)) return s;
  const nodes = s.elements;
  for (const stage of Object.values(nodes)) {
    if (stage.type !== "Stage" || stage.children?.length !== 3) continue;
    const [a, b, c] = stage.children;
    const disk = nodes[a],
      arrow = nodes[b],
      hub = nodes[c];
    if (disk.type !== "Group" || disk.children?.length !== 1 || nodes[disk.children[0]].type !== "Radial") continue;
    if (arrow.type !== "Arrow" || hub.type !== "Circle" || disk.visible || disk.repeat || arrow.repeat || hub.repeat)
      continue;
    if (
      hub.props?.x !== undefined ||
      hub.props?.y !== undefined ||
      !Array.isArray(arrow.props?.from) ||
      !Array.isArray(arrow.props?.to)
    )
      continue;
    if (!disk.props?.x || !disk.props?.y) continue;
    s = {...s, elements: {...s.elements, [a]: {...disk, children: [...disk.children, b, c]}}};
    const id = Object.keys(nodes).find((k) => nodes[k] === stage)!;
    s.elements[id] = {...stage, children: [a]};
  }
  return s;
}
export function readDesign(text: string, current?: ToolSpec) {
  const raw = answer(text);
  const edits = raw.edits ?? raw.patch;
  if (Array.isArray(edits)) {
    ensure(current, tr('새 요소는 완전한 명세로 작성해야 합니다.'));
    return readSpec(applyEdits(current, edits)).spec;
  }
  return centerDial(readSpec(raw.spec ?? raw).spec);
}

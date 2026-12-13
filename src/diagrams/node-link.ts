import {splitAccessPath, type Data, type GroupMark, type Mark, type Transforms} from "vega";
import {arrowhead} from "../print/print-marks.js";
import {criticismKey} from "../graphics/criticism-key.js";
import type {NodeLinkMark} from "./network-types.js";

const f = (as: string, expr: string): Transforms => ({type: "formula", as, expr});

function aliasFields(snapshot: string, fields: Record<string, string>): Transforms[] {
  const input = Object.values(fields).map(field =>
    "datum" + splitAccessPath(field).map(part => "[" + JSON.stringify(part) + "]").join(""));
  // Capture all input values before writing any aliases. Formula publishes
  // the renamed fields as modified so both lookup keys and coordinates update.
  return [
    f(snapshot, "[" + input.join(", ") + "]"),
    ...Object.keys(fields).map((name, i) => f(name, `datum[${JSON.stringify(snapshot)}][${i}]`))
  ];
}

/** Join endpoint IDs to live node coordinates, then shorten and offset each directed link. */
export function nodeLink(mark: NodeLinkMark, allocate: (purpose: string) => string): GroupMark {
  const {nodes, edges, radius, gap = 2, laneOffset = 0, fontSize = 16} = mark;
  const nodeData = allocate("nodes"), linkData = allocate("links");
  const id = nodes.id ?? "id", label = nodes.label ?? id, x = nodes.x ?? "x", y = nodes.y ?? "y";
  const nodesTable: Data = {name: nodeData, source: nodes.data,
    transform: aliasFields(nodeData, {id, cx: x, cy: y, text: label})};
  const lane = edges.lane ? "isNumber(datum.edgeLane) ? datum.edgeLane : " + laneOffset : String(laneOffset);
  const linkTable: Data = {name: linkData, source: edges.data, transform: [
    ...aliasFields(linkData, {source: edges.source ?? "source", target: edges.target ?? "target",
      text: edges.label ?? "label", ...(edges.lane && {edgeLane: edges.lane})}),
    {type: "lookup", from: nodeData, key: "id", fields: ["source", "target"], as: ["a", "b"]},
    {type: "filter", expr: "datum.a && datum.b && datum.source !== datum.target"},
    f("lane", lane),
    {type: "filter", expr: `abs(datum.lane) < ${radius + gap}`},
    f("length", "hypot(datum.b.cx - datum.a.cx, datum.b.cy - datum.a.cy)"),
    f("ux", "(datum.b.cx - datum.a.cx) / datum.length"),
    f("uy", "(datum.b.cy - datum.a.cy) / datum.length"),
    // The shaft lies on a chord displaced from the centreline. Move its ends
    // to the intersections of that line with the two circles plus clearance.
    f("available", `datum.length - 2 * sqrt(${(radius + gap) ** 2} - datum.lane * datum.lane)`),
    {type: "filter", expr: "datum.available > 0"},
    f("mx", `(datum.a.cx + datum.b.cx) / 2 + datum.uy * datum.lane`),
    f("my", `(datum.a.cy + datum.b.cy) / 2 - datum.ux * datum.lane`),
    f("tipX", "datum.mx + datum.ux * datum.available/2"), f("tipY", "datum.my + datum.uy * datum.available/2")
  ]};
  if (Math.abs(laneOffset) >= radius + gap) throw new RangeError("nodeLink laneOffset must intersect the node boundary plus gap");
  const signal = (expr: string) => ({signal: expr});
  const from = {data: linkData};
  const headLength = mark.head?.length ?? 9;
  const angle = signal("atan2(datum.ux, -datum.uy) * 180 / PI");
  const head = arrowhead({type:"arrowhead", from, x:{field:"tipX"}, y:{field:"tipY"}, direction:angle,
    length:headLength, width:mark.head?.width ?? 6, shape:"curved"}, {left:0, top:0, right:0, bottom:0});
  const factor = `min(1, datum.available / ${headLength})`;
  if (head.type === "symbol") head.encode!.update!.size = signal(`4 * pow(${factor}, 2)`);
  const join = `${headLength * 0.6} * ${factor}`;
  const offset = mark.labelOffset ?? (laneOffset < 0 ? -1 : 1) * fontSize * 0.62;
  const marks: Mark[] = [
    {type: "rule", from, encode: {update: {
      x: signal("datum.mx - datum.ux * datum.available/2"), y: signal("datum.my - datum.uy * datum.available/2"),
      x2: signal(`datum.tipX - datum.ux * ${join}`), y2: signal(`datum.tipY - datum.uy * ${join}`),
      stroke: {value: "black"}, strokeWidth: {value: mark.strokeWidth ?? 1.2}
    }}}, head,
    {type: "text", from, encode: {update: {
      x: signal(`datum.mx + datum.uy * ${offset}`), y: signal(`datum.my - datum.ux * ${offset}`),
      text: {field: "text"}, fontSize: {value: fontSize}, align: {value: "center"}, baseline: {value:"middle"}
    }}},
    {type: "symbol", from: {data:nodeData}, encode: {update:{
      x: {field:"cx"}, y: {field:"cy"}, shape: {value:"circle"}, size:{value:4 * radius ** 2},
      stroke:{value:"black"}, strokeWidth:{value:mark.nodeStrokeWidth ?? 1}, fill:{value:"white"}
    }}},
    {type: "text", from: {data:nodeData}, encode: {update:{
      x:{field:"cx"}, y:{field:"cy"}, text:{field:"text"}, fontSize:{value:mark.nodeFontSize ?? fontSize},
      align:{value:"center"}, baseline:{value:"middle"}
    }}}
  ];
  if (mark.criticismKey) marks.push(criticismKey(mark.criticismKey, linkData, allocate));
  return {type:"group", ...(mark.name && {name:mark.name}), data:[nodesTable, linkTable], marks};
}

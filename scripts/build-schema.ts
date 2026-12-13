import {annotations,offsetLabel} from "./schema/diagram-schema.js";
import {scienceDefinitions} from "./schema/science-schema.js";
import {circuitSchema} from "./schema/circuits/circuit-schema.js";
import {livingDefinitions} from "./schema/biology/living-schema.js";
import {chemistryDefinitions} from "./schema/chemistry/chemistry-schema.js";
import {nodeLinkSchema} from "./schema/diagrams/network-schema.js";
import {readFileSync, writeFileSync} from "node:fs";
import {createRequire} from "node:module";
import {fileURLToPath, pathToFileURL} from "node:url";

const require = createRequire(import.meta.url);
const vegaFile = require.resolve("vega/vega-schema.json");
export const schemaFile = new URL(import.meta.resolve("kice-figure/schema/figure-v1.schema.json"));
// The installed Vega schema has a fixed structure at the extension points below.
// Other draft-07 keywords are preserved verbatim when emitting the derived schema.
interface SchemaNode {
  [keyword: string]: unknown;
  description?: string;
}
type Properties = Record<string, SchemaNode | boolean>;
interface VegaSchema extends SchemaNode {
  allOf?: {properties: Properties}[];
  definitions: Record<string, SchemaNode> & {
    scope: {properties: Record<string, SchemaNode> & {marks: {items: SchemaNode}}};
    mark: {properties: Properties; if?: SchemaNode; then?: SchemaNode};
    encodeEntry: {properties: Properties};
    markGroup: {allOf: SchemaNode[]};
    data: {oneOf: {properties: {transform: {items: SchemaNode | SchemaNode[]; additionalItems?: SchemaNode}}}[]};
    pieTransform: {properties: Properties};
    scale: {oneOf: {properties: {range?: {oneOf: SchemaNode[]}}}[]};
  };
}
const ref = (name: string) => ({$ref: "#/definitions/" + name});
const object = <P extends Properties>(properties: P, required: string[] = []): SchemaNode & {properties: P} => ({
  type: "object", properties, ...(required.length ? {required} : {}), additionalProperties: false
});
const nonempty = {type: "string", pattern: "\\S"};
const positive = {type: "number", exclusiveMinimum: 0};
const nonnegative = {type: "number", minimum: 0};
const number = {type: "number"};
const dataSource = object({data: nonempty}, ["data"]);
const edge = {enum: ["start", "center", "end"]};
const offset = {oneOf: [number, object({field: nonempty}, ["field"]), object({signal: nonempty}, ["signal"])]};

// A Vega numeric reference may consist of an offset alone. Dispatch on plot so
// a misspelled boundary cannot be accepted as a native offset-only ref.
function withPlotPosition(native: SchemaNode) {
  return {
    if: {type: "object", required: ["plot"]}, then: ref("plotPosition"),
    else: {allOf: [native, {
      if: {type: "array"}, then: {type: "array", items: {type: "object", properties: {plot: false}}}
    }]}
  };
}

const coordinate = withPlotPosition({oneOf: [number, ref("numberValue")]});

export function buildFigureSchema() {
  const schema: VegaSchema = JSON.parse(readFileSync(vegaFile, "utf8"));
  const license = readFileSync(new URL("../LICENSE", pathToFileURL(vegaFile)), "utf8").trim();
  schema.title = "KICE Figure v1";
  schema.$comment = "Generated with npm run schema:build from Vega's bundled JSON Schema.\n" + license;
  const defs = schema.definitions;
  Object.assign(defs, livingDefinitions, scienceDefinitions);
  Object.assign(defs, chemistryDefinitions());
  defs.nodeLink = nodeLinkSchema;
  defs.circuit = circuitSchema;
  const longitude = {type:"number", minimum:-180, maximum:180};
  const pin = object({lon:longitude, lat:{type:"number", minimum:-90, maximum:90}, label:{type:"string"},
    dx:number, dy:number, leader:{type:"boolean"}, radius:positive, fill:nonempty, strokeWidth:nonnegative,
    area:object({rx:positive, ry:positive, angle:number}, ["rx","ry"])}, ["lon","lat","label"]);
  defs.mapClasses = object({breaks:{type:"array", items:number, minItems:1}, colors:{type:"array", items:nonempty, minItems:2},
    legend:object({x:number,y:number,fontSize:positive,labels:{type:"array",items:nonempty}},["x","y"])},["breaks","colors"]);
  const regions = (pattern:string)=>({type:"array",items:object({id:{type:"string",pattern},fill:nonempty,value:number,
    label:{type:"string"},dx:number,dy:number,fontSize:positive,labelFill:nonempty,haloWidth:nonnegative,
    leader:{type:"boolean"},leaderWidth:positive,radius:nonnegative,symbolFill:nonempty},["id"])});
  defs.koreaMap = object({type:{const:"koreaMap"},name:nonempty,x:number,y:number,width:positive,height:positive,
    level:{enum:["province","city","district"]},province:{type:"string",pattern:"^[0-9]{2}$"},
    provinces:{type:"array",items:{type:"string",pattern:"^[0-9]{2}$"},minItems:1,maxItems:17,uniqueItems:true},
    include:{type:"array",items:{type:"string",pattern:"^[0-9]{2}([0-9]{3})?$"},minItems:1,uniqueItems:true},
    view:object({east:number,north:number,km:positive,rotation:number},["east","north","km"]),
    insets:{type:"array",maxItems:3,items:object({area:{enum:["ulleung","dokdo","jeju"]},x:number,y:number,width:positive,height:positive,padding:nonnegative},["area","x","y","width","height"])},
    detail:{type:"number",minimum:0,maximum:5},islandMinKm2:nonnegative,
    outline:object({mainland:{type:"boolean"},stroke:nonempty,strokeWidth:positive,dash:{type:"array",items:positive,minItems:1}},[]),
    provinceLines:object({stroke:nonempty,strokeWidth:positive,dash:{type:"array",items:positive,minItems:1}},[]),
    scaleBar:object({x:number,y:number,km:positive,fontSize:positive,strokeWidth:positive},["x","y","km"]),
    landFill:nonempty,stroke:nonempty,strokeWidth:nonnegative,fontSize:positive,
    regions:regions("^[0-9]{2}([0-9]{3})?$"),classes:ref("mapClasses")},["type","x","y","width","height","level"]);
  defs.koreaMap.description="대한민국 행정구역(2025-01-01). 시도 2자리, 시군구 5자리 코드로 표시한다.";
  defs.worldMap = object({type:{const:"worldMap"}, name:nonempty, x:number, y:number, width:positive, height:positive,
    projection:{enum:["miller","equirectangular","conic"]}, parallel:{type:"number",minimum:1,maximum:85}, centralMeridian:longitude, equator:number, scale:positive, stretchY:positive,
    waterFill:nonempty, landFill:nonempty, stroke:nonempty, strokeWidth:nonnegative, borders:{type:"boolean"},
    equatorLabel:{type:"boolean"}, fontSize:positive, pins:{type:"array",items:pin},
    routes:{type:"array",items:object({from:{type:"integer",minimum:0},to:{type:"integer",minimum:0},strokeWidth:positive,stroke:nonempty},["from","to"])},
    countries:regions("^[0-9]{3}$"),classes:ref("mapClasses")},
    ["type","x","y","width","height","centralMeridian","equator","scale"]);
  defs.worldMap.description = "세계지도. scale은 경도 1도당 px, equator는 도곽 위에서 적도까지의 px. 지점은 경위도, 라벨은 지점 기준 px.";
  const plotBound = {oneOf: [number, object({signal: nonempty}, ["signal"])]};
  const pagePosition = {oneOf: [...plotBound.oneOf, ref("plotPosition")]};
  defs.figurePlot = object({left: plotBound, top: plotBound, right: plotBound, bottom: plotBound});
  defs.scope.properties.plot = ref("figurePlot");
  defs.plotPosition = object({plot: {enum: ["left", "right", "top", "bottom"]}, offset: number}, ["plot"]);
  for (const channel of ["x", "x2", "xc", "y", "y2", "yc"]) {
    defs.encodeEntry.properties[channel] = withPlotPosition(ref("numberValue"));
  }
  for (const variant of defs.scale.oneOf) {
    const range = variant.properties.range;
    if (range) range.oneOf.push({enum: ["plotX", "plotY"]}, object({band: nonempty}, ["band"]));
  }
  const fieldPair = {type: "array", items: nonempty, minItems: 2, maxItems: 2, uniqueItems: true};
  defs.crossings = object({type:{const:"crossings"}, x:nonempty, fields:fieldPair, as:fieldPair}, ["type","x","fields","as"]);
  defs.wave = object({type: {const: "wave"}, start: plotBound, end: plotBound,
    period: {oneOf: [positive, object({signal: nonempty}, ["signal"])]}, amplitude: plotBound, offset: plotBound,
    phase: plotBound, as: fieldPair}, ["type", "start", "end", "period", "as"]);
  defs.wave.description = "시작과 끝을 포함해 코사인 파동을 샘플링한다. 위상은 주기 단위다.";
  defs.polarPie = object({
    ...defs.pieTransform.properties, as: fieldPair,
    polar: object({
      x: offset, y: offset, radius: offset, angleAs: nonempty,
      anchors: {type: "array", minItems: 1, items: object({at: offset, as: fieldPair}, ["as"])}
    }, ["x", "y", "radius", "anchors"])
  }, ["type", "polar"]);
  defs.polarPie.description = "원 조각의 이등분 각과 반지름을 이용해 주석 좌표를 계산한다. at은 반지름에 대한 비율이며 기본값은 1이다.";
  defs.figureInputTransform = {if: {type: "object", required: ["polar"]}, then: ref("polarPie"),
    else: {if: {type: "object", properties: {type: {const: "crossings"}}, required: ["type"]},
      then: ref("crossings"), else: ref("transform")}};
  defs.figureInitialTransform = {if: {type: "object", properties: {type: {const: "wave"}}, required: ["type"]},
    then: ref("wave"), else: ref("figureInputTransform")};
  for (const variant of defs.data.oneOf) {
    const input = variant.properties;
    const generated = !("source" in input || "values" in input || "url" in input);
    input.transform.items = generated ? [ref("figureInitialTransform")] : ref("figureInputTransform");
    if (generated) input.transform.additionalItems = ref("figureInputTransform");
  }
  const root = schema.allOf![1].properties;
  const properties = {
    ...defs.scope.properties,
    ...root,
    $schema: {type: "string", description: "An absolute or relative URI for the authoring schema."},
    figureVersion: {const: 1},
    page: object({width: positive, height: positive}, ["width", "height"]),
    typography: ref("figureTypography")
  };
  delete schema.allOf;
  Object.assign(schema, object(properties, ["figureVersion"]));
  schema.if = {required: ["page"]};
  schema.then = {properties: {width: false, height: false}};
  defs.markGroup.allOf.push({type: "object", properties: {page: false}});

  defs.figureTypography = {oneOf: [
    {const: "kice-print"},
    object({
      preset: {const: "kice-print"},
      gothicFont: {...nonempty, description: "일반 한글과 kice:gothic에 우선 적용할 글꼴. 숫자·수식·문항 기호와 별도로 지정한다."},
      numberFont: {
        description: "숫자 라벨의 글꼴 역할 또는 CSS 글꼴 목록. 문자열은 글꼴의 원래 자폭을 사용한다. metrics가 print이면 인쇄 장평과 자간을 적용한다.",
        oneOf: [nonempty, object({font: nonempty, metrics: {enum: ["native", "print"]}}, ["font", "metrics"])]
      },
      subscript: object({size: positive, dropEm: nonnegative})
    }, ["preset"])
  ]};
  const figureAnchor = object({
    mark: nonempty, at: {enum: [...edge.enum, "bounds"]}, bandLevel: {type: "integer", minimum: 0},
    dx: offset, dy: offset, gap: nonnegative, alignX: edge, alignY: edge,
    padding: {oneOf: [number, object({left: number, right: number, top: number, bottom: number})]}
  }, ["mark"]);
  defs.figureAnchor = figureAnchor;
  const boundsAnchor = {type: "object", properties: {at: {const: "bounds"}}, required: ["at"]};
  defs.figureAnchor.allOf = [
    {if: {properties: {at: {const: "center"}}, required: ["at"]}, then: {properties: {gap: false}}},
    {if: boundsAnchor, then: {properties: {dx: false, dy: false, gap: false, alignX: false, alignY: false, bandLevel: false}},
      else: {properties: {padding: false}}}
  ];
  const position = Object.fromEntries(["x", "x2", "xc", "width", "y", "y2", "yc", "height"].map(k => [k, false]));
  const excludesPosition = {type: "object", additionalProperties: {type: "object", properties: position}};
  // A native mark remains a Vega mark. Only opted-in anchors add constraints.
  defs.mark.properties.anchor = ref("figureAnchor");
  defs.mark.if = {required: ["anchor"]};
  defs.mark.then = {
    properties: {type: {enum: ["text", "rect"]}},
    if: {properties: {type: {const: "text"}}},
    then: {properties: {anchor: {type: "object", properties: {at: edge, alignX: false, alignY: false}}}},
    allOf: [{
      if: {properties: {anchor: boundsAnchor}},
      then: {properties: {encode: excludesPosition}}
    }]
  };
  defs.intervalEndpoint = {oneOf: [
    object({field: nonempty}, ["field"]), object({value: number}, ["value"])
  ]};
  const {anchor, ...markProperties} = defs.mark.properties;
  const interval = object({
    ...markProperties, type: {const: "interval"}, from: ref("from"), zindex: number,
    orient: {enum: ["vertical", "horizontal"], default: "vertical"},
    band: {type: "array", minItems: 1, items: object({scale: nonempty, field: nonempty}, ["scale", "field"])},
    extent: object({scale: nonempty, from: ref("intervalEndpoint"), to: ref("intervalEndpoint")}, ["scale", "to"]),
    encode: {allOf: [ref("encode"), excludesPosition]}
  }, ["type", "band", "extent"]);
  defs.interval = interval;
  defs.intervalGuide = object({
    type: {const: "intervalGuide"}, name: nonempty, target: nonempty,
    orient: {enum: ["left", "right", "top", "bottom"]}, at: {enum: ["start", "end"], default: "end"},
    gap: nonnegative, stroke: nonempty, strokeWidth: nonnegative,
    strokeDash: {type: "array", minItems: 1, items: nonnegative}, strokeDashOffset: number,
    tick: object({size: positive, strokeWidth: nonnegative}, ["size"])
  }, ["type", "target"]);
  defs.intervalGuide.description = "막대 끝에서 축까지 보조선을 잇는다. 세로 막대는 기본 왼쪽, 가로 막대는 기본 아래쪽 축을 사용한다. gap은 축에서 선 시작점까지, tick.size는 축 안쪽 눈금 길이다(px).";
  const pattern = {
    name: nonempty,
    targets: {type: "array", items: nonempty, minItems: 1, uniqueItems: true},
    where: object({field: nonempty, equal: {anyOf: [number, {type: "string"}, {type: "boolean"}, {type: "null"}]}}, ["field", "equal"])
  };
  defs.stipple = object({
    type: {const: "stipple"}, ...pattern,
    spacing: {oneOf: [positive, object({x: positive, y: positive}, ["x", "y"])]},
    phase: object({x: plotBound, y: plotBound}),
    origin: {enum: ["target", "group"], default: "target"},
    stagger: {type: "boolean", default: false}, radius: positive, fill: {type: "string"}
  }, ["type", "targets"]);
  defs.hatch = object({
    type: {const: "hatch"}, ...pattern,
    angle: {type: "number", minimum: -90, maximum: 90, default: 45,
      description: "수평선에서 위쪽으로 잰 각도(도). spacing은 가로 방향 간격이다."},
    spacing: positive, origin:{enum:["edge","group"]}, phase: {oneOf: [number, object({field: nonempty}, ["field"])],
      description: "사선의 수평 위상(px). 대상 데이터의 필드를 참조하면 각 사각형의 값을 사용하며, 유한한 수가 없는 경우 0을 사용한다."},
    stroke: {type: "string"}, strokeWidth: positive
  }, ["type", "targets"]);
  defs.axisBreak = object({
    type: {const: "axisBreak"}, name: nonempty, from: dataSource,
    orient: {enum: ["horizontal", "vertical"]}, start: coordinate, end: coordinate, at: coordinate,
    cycles: {type: "integer", minimum: 1}, phase: number, amplitude: nonnegative, gap: positive,
    strokeWidth: nonnegative, stroke: {type: "string"}, paper: {type: "string"}
  }, ["type", "start", "end", "at"]);
  defs.arrowhead = object({
    type: {const: "arrowhead"}, name: nonempty, x: coordinate, y: coordinate, from: dataSource,
    direction: {oneOf: [{enum: ["up", "right", "down", "left"]}, offset],
      description: "네 방위 중 하나 또는 위에서 시계 방향으로 잰 각도(도). 데이터 필드나 신호를 참조할 수 있다."},
    shape: {enum: ["straight", "curved"]},
    length: positive, width: positive, fill: {type: "string"}
  }, ["type", "x", "y"]);
  const styling = {name: nonempty, style: ref("style"), encode: ref("encode")};
  // A component takes one set of update channels, without a native encode-set wrapper.
  defs.layerChannels = {allOf: [ref("encodeEntry"), {type: "object", properties: {
    enter: false, update: false, exit: false, hover: false, leave: false, select: false, release: false
  }}]};
  const layer = {
    name: nonempty, style: ref("style"),
    encode: {allOf: [ref("layerChannels"), {type: "object", properties: {...position, text: false}}]}
  };
  defs.seriesLayer = object(layer);
  const seriesPart = {oneOf: [{const: true}, ref("seriesLayer")]};
  const projection = {oneOf:[{const:true},object({...layer,
    values:{type:"array",minItems:1,uniqueItems:true,items:{anyOf:[number,{type:"string"}]}},
    reduce:{enum:["min","max"],description:"같은 축 값에서 반대 좌표의 원자료가 최소·최대인 행 하나만 투영한다."}
  })]};
  defs.plotSeries = object({
    type: {const: "plotSeries"}, from: dataSource, x: {anyOf:[coordinate, nonempty]}, y: {anyOf:[coordinate, nonempty]},
    projections: {...object({left: projection, right: projection, top: projection, bottom: projection}), minProperties: 1},
    line: seriesPart, points: seriesPart, labels: object({...layer, at: {enum: ["first", "last"]}, text: ref("textValue")}, ["text"])
  }, ["type", "from", "x", "y"]);
  defs.plotSeries.anyOf = ["projections", "line", "points", "labels"].map(key => ({required: [key]}));
  defs.plotSeries.description = "x·y의 문자열은 이름이 같은 척도와 필드를 참조한다. 같은 자료와 좌표를 투영선, 연결선, 점, 데이터 라벨이 공유한다. 각 층에 이름과 Vega 스타일을 지정할 수 있다.";
  const cellStyle = {fit:{type:"boolean"},font:nonempty, fontSize:positive, lineHeight:positive, padding:nonnegative, dx:number, dy:number,
    align:{enum:["left","center","right"]}, fill:nonempty};
  const cellText = {anyOf:[{type:"string"}, number]}, span = {type:"integer", minimum:1};
  const cellLayout = {...cellStyle, colSpan:span, rowSpan:span};
  const tableCell = {oneOf:[cellText, object({...cellLayout, text:cellText, justify:{type:"boolean",description:"마지막 줄을 제외한 문단의 어절 사이 간격을 셀 폭에 맞춘다."},
    answerLine:{oneOf:[{const:true},object({inset:nonnegative,dy:number,strokeWidth:nonnegative})]}}, ["text"]),
    object({...cellLayout, fraction:{type:"array",minItems:2,maxItems:2,items:cellText}}, ["fraction"])]};
  defs.table = object({type:{const:"table"},name:nonempty,x:number,y:number,
    width:{...positive,description:"고정 열을 제외한 폭을 자동 열에 균등 배분한다. 정적 표는 첫 행의 병합을 포함한 열 수까지 생략된 뒷열을 자동으로 채운다."},
    snap:{type:"boolean",description:"자동 분할한 열과 고정 행의 누적 경계를 표 원점 기준 정수로 맞춘다."},
    caption:object({text:nonempty,align:cellStyle.align,fontSize:positive,font:nonempty,gap:nonnegative},["text"]),
    doubleRules:{type:"array",minItems:1,items:{...object({afterRow:span,afterColumn:span,offset:{type:"number",not:{const:0}}}),
      oneOf:[{required:["afterRow"]},{required:["afterColumn"]}]}},
    columns:{type:"array",minItems:1,items:object({...cellStyle,width:positive,field:nonempty})},
    rows:{type:"array",items:object({...cellStyle,height:positive,cells:{type:"array",items:tableCell}},["cells"])},
    from:dataSource,rowHeight:positive,...cellStyle,
    stroke:nonempty,strokeWidth:nonnegative,cornerRadius:nonnegative}, ["type","x","y"]);
  defs.table.description = "표와 표제를 조판한다. 셀 서식은 표, 열, 행, 셀 순서로 덮어쓴다. from의 행은 고정 행 아래에 이어 붙인다.";
  defs.table.allOf = [
    {if:{required:["from"]},then:{required:["columns"],properties:{columns:{type:"array",items:{type:"object",required:["field"]}}}},
      else:{required:["rows"]}},
    {if:{required:["width"]},else:{required:["columns"],properties:{columns:{type:"array",items:{type:"object",required:["width"]}}}}},
    {if:{required:["columns"]},else:{properties:{rows:{type:"array",minItems:1,items:[{type:"object",properties:{cells:{type:"array",minItems:1}}}]}}}}
  ];
  defs.pointLinks = object({type:{const:"pointLinks"},target:nonempty,name:nonempty,stroke:nonempty,strokeWidth:nonnegative,
    startGap:nonnegative,endGap:nonnegative,head:object({width:positive,length:positive,shape:{enum:["curved","straight"]}})},["type","target"]);
  defs.timeline = object({type: {const: "timeline"}, name: nonempty, from: dataSource,
    inset: object({start:nonnegative, end:nonnegative}, ["start","end"]),
    x: object({scale: nonempty, field: nonempty}, ["scale", "field"]), label: object({field:nonempty}, ["field"]),
    intervals: {oneOf:[{type:"boolean"}, {type:"array", items:{type:"string"}}]}, fontSize: positive, intervalFontSize:positive,
    lineHeight:positive, labelGap:number, intervalDy:number, labelDy:number, strokeWidth:nonnegative,
    fill:{oneOf:[{type:"string"},ref("linearGradient"),ref("radialGradient")]}}, ["type","from","label"]);
  defs.timeline.not = {required:["x","inset"]};
  defs.ordinalCube = object({type:{const:"ordinalCube"},name:nonempty,x:number,y:number,size:positive,depthX:number,depthY:number,
    originLabel:{enum:["center","after"]},
    from:dataSource, xField:nonempty,yField:nonempty,zField:nonempty,labelField:nonempty,dxField:nonempty,dyField:nonempty,fontSize:positive,
    legend:object({x:number,y:number,width:positive,height:positive,
      criteria:object({x:nonempty,y:nonempty,z:nonempty},["x","y","z"]),
      fontSize:positive,lineHeight:positive,indent:nonnegative,padding:nonnegative,paddingY:nonnegative,
      rowGap:nonnegative,justify:{type:"boolean"}},["x","y","width","criteria"])
  },["type","x","y","size","from","xField","yField","zField","labelField"]);
  defs.setDiagram = object({type:{const:"setDiagram"}, name: nonempty, x:number,y:number,annotations,
    sets:{type:"array",minItems:1,items:object({name:nonempty,x:number,y:number,rx:positive,ry:positive,angle:number,step:positive,phase:number,titleAngle:number}, ["name","x","y","rx","ry"])},
    regions:{type:"array",items:object({members:{type:"array",minItems:1,uniqueItems:true,items:nonempty}, label:nonempty,description:nonempty,
      angles:{type:"array",items:number},dx:number,dy:number,notes:{type:"array",items:offsetLabel}},["members"])},
    titles:object({fontSize:positive,padding:nonnegative,dy:number}),
    legend:object({x:number,y:number,width:positive,title:nonempty,fontSize:positive,titleSize:positive,
      rowHeight:positive,firstBaseline:number,inset:number,bottomPadding:nonnegative,titlePadding:number,membershipLabels:{type:"boolean"},
      columns:object({separator:nonnegative,description:nonnegative})},["x","y","width"]),
    hatchStep:positive,hatchWidth:nonnegative,strokeWidth:nonnegative,fontSize:positive,labelPadding:nonnegative
  },["type","sets","regions"]);
  defs.plotFrame = object({type: {const: "plotFrame"}, ...styling}, ["type"]);
  defs.plotAxis = object({
    type: {const: "plotAxis"}, name: nonempty, orient: {enum: ["left", "right", "top", "bottom"]},
    offset: {type: "number", description: "축 전체를 해당 변에서 바깥쪽으로 옮기는 거리(px)."},
    extend: object({start: number, end: number}),
    origin: {oneOf: [{type:"boolean"}, object({name:nonempty, style:ref("style"), dx:number, dy:number, font:nonempty, fontSize:positive})]},
    title: object({text:nonempty, name:nonempty, style:ref("style"), dx:number, dy:number,
      font:nonempty, fontSize:positive, lineHeight:positive, align:{enum:["left","center","right"]}}, ["text"]),
    arrow: {oneOf: [{type: "boolean"}, object({
      name: nonempty, shape: {enum: ["curved", "straight"]}, width: positive, length: positive
    })]},
    stroke: {type: "string"}, strokeWidth: nonnegative
  }, ["type", "orient"]);
  defs.plotAxis.description = "plot의 한 변에 축을 그린다. 가로축은 오른쪽, 세로축은 위를 향한다. extend.start와 end는 양 끝에서 바깥으로 연장하는 픽셀 수다. arrow를 켜면 화살촉과 축선의 접점을 함께 계산한다.";
  const guideLayer = {name: nonempty, style: ref("style"), encode: ref("layerChannels")};
  const optionalLayer = (options: Properties) => ({oneOf: [{const: true}, object({...guideLayer, ...options})]});
  defs.plotGuide = object({
    type: {const: "plotGuide"}, ...styling, part: {enum: ["grid", "ticks", "labels"]},
    parts: {...object({brackets: optionalLayer({gap: number, size: nonnegative, inset: number}), dividers: optionalLayer({size: nonnegative}), grid: optionalLayer({}), ticks: optionalLayer({size: number}), labels: optionalLayer({gap: number})}), minProperties: 1,
      description: "한 눈금 자료를 공유하는 격자선·눈금·라벨. 각 요소에 별도 이름, 스타일, Vega update 채널을 지정할 수 있다."},
    orient: {enum: ["left", "right", "top", "bottom"]}, scale: nonempty,
    values: {oneOf: [{const: "domain", description: "척도 도메인의 각 값을 순서대로 사용한다."},
      {type: "array", items: {anyOf: [number, {type: "string"}]}},
      {...object({data: nonempty, field: nonempty}, ["data", "field"]), description: "데이터 필드에서 결측값과 중복을 제외하여 눈금값을 만든다."}]},
    step: positive, interior: {type: "boolean"},
    excludeEndpoint: {enum: ["min", "max"], description: "도메인의 최솟값 또는 최댓값이 눈금 간격에 맞을 때 해당 끝값을 생략한다. interior가 true이면 양 끝을 생략한다."},
    size: number, gap: number
  }, ["type", "orient", "scale"]);
  defs.plotGuide.allOf = [
    {oneOf: [{required: ["step"]}, {required: ["values"]}]},
    {oneOf: [{required: ["part"]}, {required: ["parts"]}]},
    {if: {required: ["parts"]}, then: {properties: {name: false, style: false, encode: false, size: false, gap: false}}}
  ];
  defs.plotGuide.dependencies = {interior: ["step"], excludeEndpoint: ["step"]};
  defs.verticalText = object({
    type: {const: "verticalText"}, name: nonempty, text: nonempty, x: pagePosition, y: pagePosition,
    font: nonempty, fill:nonempty, fontSize: positive, lineHeight: positive, wordGap: nonnegative,
    keepTogether: {type:"array",uniqueItems:true,items:{type:"string",pattern:"^\\S+$"}},
    parentheses: {type: "boolean", description: "첫 글자 위와 마지막 글자 아래에 세로쓰기용 괄호를 붙인다."},
    suffix: object({text: nonempty, font: nonempty, fontSize: positive, gap: nonnegative}, ["text"])
  }, ["type", "text", "x", "y"]);
  const operand = {oneOf: [{type: "string"}, ref("textValue")]};
  const singleLine = {type: "string", pattern: "^[^\\r\\n]*\\S[^\\r\\n]*$"};
  defs.footnoteLine = {oneOf: [singleLine, object({
    text: {oneOf: [singleLine, object({signal: nonempty}, ["signal"])]}, indent: number, fontSize: positive, wordGap: nonnegative
  }, ["text"])]};
  defs.footnotes = object({
    type: {const: "footnotes"}, name: nonempty, x: pagePosition, y: pagePosition,
    entries: {type: "array", minItems: 1, items: {oneOf: [
      ref("footnoteLine"), {type: "array", minItems: 1, items: ref("footnoteLine")}
    ]}, description: "한 항목이 각주 하나다. 줄바꿈이 있는 각주는 줄의 배열로 쓴다."},
    font: nonempty, fontSize: positive, lineHeight: positive, wordGap: nonnegative,
    marker: object({font: nonempty, fontSize: positive, gap: nonnegative, step: positive, dy: number})
  }, ["type", "x", "y", "entries"]);
  defs.footnotes.description = "x, y에 첫 줄 본문 기준선을 놓는다. 각주 순서에서 별표 수를, 줄 수에서 다음 기준선을 구한다. wordGap을 주면 각 어절의 조판 폭에 지정한 간격을 더한다.";
  defs.fraction = object({
    type: {const: "fraction"}, name: nonempty, from: dataSource, x: coordinate, y: coordinate,
    align: {enum: ["left", "center"], default: "left"},
    numerator: operand, denominator: operand, font: nonempty, fill: nonempty, fontSize: positive, denominatorSize: positive,
    gap: nonnegative, denominatorGap: nonnegative, padding: nonnegative, strokeWidth: nonnegative
  }, ["type", "x", "y", "numerator", "denominator"]);
  defs.swatchLegend = object({
    type: {const: "swatchLegend"}, name: nonempty, from: dataSource,
    field: {...nonempty, description: "범례 항목의 필드명. from을 생략하면 색 척도 도메인에서 생성하며, 기본 필드명은 value다."},
    fillScale: nonempty, x: pagePosition, y: pagePosition,
    direction: {enum: ["horizontal", "vertical"]}, step: positive,
    symbol: object({width: positive, height: positive, stroke: {type: "string"}, strokeWidth: nonnegative}),
    label: object({
      name: nonempty, gap: number, dy: number, align: {enum: ["left", "center", "right"]},
      font: nonempty, fontSize: positive, text: ref("textValue")
    })
  }, ["type", "fillScale", "x", "y"]);
  defs.swatchLegend.dependencies = {from: ["field"]};

  properties.page.description = "인쇄 도판 전체의 가로·세로 크기(px).";
  defs.figurePlot.description = "그룹 좌표계에서 그래프의 네 경계를 정한다. plotX와 plotY 척도, 테두리, 눈금이 이 경계를 공유한다.";
  defs.plotPosition.description = "plot의 한 경계에 표식을 놓는다. offset은 화면 좌표에서 더하는 픽셀 수다.";
  defs.figureTypography.description = "글꼴 역할과 수식 조판에 적용할 인쇄 프리셋.";
  defs.interval.description = "중첩 범주 안에서 두 값 사이를 채우는 막대. band는 바깥 범주부터 지정한다.";
  interval.properties.extent.description = "값 척도와 막대 양 끝. from을 생략하면 0에서 시작한다. 로그 척도에서는 시작값을 지정한다.";
  defs.figureAnchor.description = "같은 그룹에 있는 이름 붙은 표식을 기준으로 텍스트 또는 사각형을 배치한다.";
  Object.assign(figureAnchor.properties.at, {description: "막대의 시작·중앙·끝 또는 먼저 배치한 텍스트의 좌우 끝을 고른다. bounds는 사각형을 텍스트의 측정 경계에 맞춘다."});
  Object.assign(figureAnchor.properties.bandLevel, {description: "막대가 중첩 범주를 사용하면 바깥쪽부터 0으로 세어 기준이 될 범주를 고른다."});
  Object.assign(figureAnchor.properties.padding, {description: "bounds 사각형의 여백(px). 음수는 경계 안으로 좁힌다."});
  defs.stipple.description = "점의 간격과 반지름을 지정해 대상 막대를 채운다. stagger는 홀수 행을 가로 간격의 절반만큼 옮긴다. phase는 대상 또는 그룹 원점에서 잰 오프셋(px)이다. phase 신호는 datum.x, y, width, height로 대상 경계를 읽는다.";
  defs.hatch.description = "대상 막대 경계 안에 지정한 각도의 평행선을 배치한다. where로 적용할 데이터 행을 고를 수 있다.";
  const texture = (name: "hatch" | "stipple") => {
    const properties = {...defs[name].properties as Properties};
    delete properties.targets; delete properties.where; delete properties.name;
    return object(properties, ["type"]);
  };
  defs.sectorPattern = object({type:{const:"sectorPattern"},name:nonempty,from:dataSource,
    radius:{oneOf:[positive,object({signal:nonempty},["signal"])]}, startAngle:nonempty,endAngle:nonempty,
    where:pattern.where,pattern:{oneOf:[texture("hatch"),texture("stipple")]}
  },["type","from","radius","pattern"]);
  defs.sectorPattern.description = "그룹 원점을 중심으로 pie의 시작·끝 각도에 맞춰 빗금이나 점무늬를 자른다.";
  defs.bandSlot = object({scale:nonempty,field:nonempty},["scale","field"]);
  defs.barSeries = object({type:{const:"barSeries"},name:nonempty,from:dataSource,
    category:{oneOf:[ref("bandSlot"),{type:"array",minItems:1,items:ref("bandSlot")}]},valueScale:nonempty,
    orient:{enum:["vertical","horizontal"]},layout:{enum:["stack","group"]},groupGap:nonnegative,stroke:nonempty,strokeWidth:nonnegative,
    series:{type:"array",minItems:1,items:object({field:nonempty,label:{type:"string"},fill:nonempty,pattern:{oneOf:[texture("hatch"),texture("stipple")]}},["field"])},
    labels:object({fontSize:positive,format:{type:"string"},halo:nonnegative,dy:number,at:{enum:["center","end"]}}),
    legend:object({x:number,y:number,columns:{type:"integer",minimum:1},columnWidths:{type:"array",minItems:1,items:positive},
      rowHeight:positive,gap:nonnegative,columnGap:nonnegative,padding:nonnegative,paddingY:nonnegative,symbolWidth:positive,
      symbolHeight:positive,fontSize:positive,frame:{type:"boolean"},reverse:{type:"boolean"},breakAfter:{type:"array",items:nonempty,uniqueItems:true}},["x","y"])
  },["type","from","category","valueScale","series"]);
  defs.barSeries.description = "계열별 값을 범주 안에 누적하거나 나란히 배치한다. 막대와 범례는 같은 채움과 무늬를 사용한다.";
  defs.axisBreak.description = "두 지점 사이에 물결 모양의 축 생략선을 그린다.";
  defs.arrowhead.description = "지정한 좌표에 끝점을 두고 방향·크기에 맞춰 화살촉을 그린다.";
  defs.plotFrame.description = "plot 경계로 사각 테두리를 그린다.";
  defs.plotGuide.description = "척도의 값 또는 간격에 맞춰 격자선, 눈금, 눈금 라벨을 배치한다.";
  defs.verticalText.description = "글자 간격과 단어 간격에 따라 세로쓰기하고 마지막 글자 아래에 단위를 붙인다.";
  defs.fraction.description = "분자와 분모의 조판 폭으로 가로선의 길이를 정한다. x, y에는 기본적으로 가로선의 왼쪽 끝을 놓고 align이 center이면 중심을 놓는다.";
  defs.swatchLegend.description = "색 척도와 데이터에서 범례 견본과 라벨을 만들어 순서대로 배치한다.";

  // Vega accepts custom native mark types. Dispatch dialect types before the
  // Vega fallback so a malformed extension cannot validate as a native mark.
  // Layer locks belong to the authoring document only. Some mark families
  // use a closed oneOf for variants, so opt in on each closed object.
  const lock = {type: "boolean", description: "보이는 레이어와 하위 요소를 캔버스 편집에서 잠근다."};
  defs.mark.properties.locked = lock;
  let items: SchemaNode = {if: {properties: {type: {const: "group"}}}, then: ref("markGroup"), else: ref("markVisual")};
  for (const type of [...Object.keys(scienceDefinitions), "circuit", "koreaMap", "worldMap", "barSeries", "sectorPattern", "sarcomere", "locusTrack", "cladogram", "plateauSeries", "molecule", "electronShell", "table", "nodeLink", "pointLinks", "ordinalCube", "setDiagram", "timeline", "arrowhead", "axisBreak", "footnotes", "fraction", "hatch", "interval", "intervalGuide", "plotAxis", "plotFrame", "plotGuide", "plotSeries", "stipple", "swatchLegend", "verticalText"]) {
    const variants = (defs[type].oneOf ?? [defs[type]]) as {properties: Properties}[];
    for (const variant of variants) variant.properties.locked = lock;
    items = {if: {properties: {type: {const: type}}, required: ["type"]}, then: ref(type), else: items};
  }
  // The root and group scopes point to this same mark array.
  defs.scope.properties.marks.items = {type: "object", ...items};
  return schema;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  writeFileSync(schemaFile, JSON.stringify(buildFigureSchema(), null, 2) + "\n");
}

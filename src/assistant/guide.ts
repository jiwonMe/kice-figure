import {asksForPortrait, portraitGuide} from "./portraits.js";
import {denseZones} from "./zone-context.js";
import type {MapObject} from "../maps/map-places.js";
import {availableTerrain,denseField,surveyTargets} from "./terrain.js";
import type {IsolineMapMark} from "../earth/isoline/types.js";
import type {MathDiagramMark} from "../math/types.js";
import {attachmentGuide} from "./math-attachments.js";
import {locationGuide} from "./math-branches.js";
import {relationGuide} from "./math-relations.js";
import {constructionTips} from "./math-authoring.js";
import {mathExample, mathInstructions} from "./math.js";
import {validLabelPath} from "./output.js";
import {definitions, resolve} from "./fields.js";
import type {FigureSpec} from "../types.js";
import {child, markPath, type RecordNode} from "../workspace/figure-path.js";
import {layerLocks, containsLayer, hiddenLayer} from "../workspace/layer-selection.js";
import {applyResult, isEmpty, type EditScope, type PresetFactory, type StepChange} from "./patch.js";

function hint(raw: RecordNode): string {
  const d = resolve(raw);
  if (!d) return "";
  const choices: RecordNode[] | undefined = d.anyOf ?? d.oneOf;
  if (choices && choices.length <= 8) {
    const options = choices.map((v) => (v.type || v.const !== undefined || v.enum ? hint(v) : "")).filter(Boolean);
    if (options.length === choices.length) return [...new Set(options)].join("|");
  }
  if (d.enum?.length) return d.enum.length <= 12 ? d.enum.join("|") : "enum";
  if (d.const !== undefined) return String(d.const);
  if (d.type === "array") return (d.items?.type === "number" ? "number" : "") + "[]";
  if (d.type === "object") return "{}";
  if (d.type === "number" || d.type === "integer")
    return d.minimum === 0 && d.maximum === 1
      ? "0…1"
      : d.exclusiveMinimum === 0
        ? ">0"
        : d.minimum === 0
          ? "≥0"
          : "number";
  return d.type ?? "";
}
/** Project the actual editor schema for one native mark. Required keys and
 * nested item contracts come first. Avoid shipping the large Vega union. */
export function signature(type: string, budget = 1650) {
  const d = Object.hasOwn(definitions, type) ? definitions[type] : undefined;
  if (!d?.properties) return "";
  const queue = [{key: type, d, depth: 0}];
  const lines: string[] = [];
  let size = 0;
  const seen = new Set<RecordNode>();
  for (let i = 0; i < queue.length && i < 32; i++) {
    const {key, d, depth} = queue[i];
    if (!d?.properties || seen.has(d)) continue;
    seen.add(d);
    const required = new Set<string>(Array.isArray(d.required) ? d.required : []);
    const fields: string[] = [];
    const keys = Object.keys(d.properties).sort((a, b) => Number(required.has(b)) - Number(required.has(a)));
    for (const prop of keys) {
      if (["locked", "usermeta", "marks", "transform", "signals", "on"].includes(prop)) continue;
      const raw = resolve(d.properties[prop]);
      const desc = hint(raw);
      fields.push((required.has(prop) ? "*" : "") + prop + (desc ? ":" + desc : ""));
      if (depth < 2) {
        const sub = raw.items && !Array.isArray(raw.items) ? resolve(raw.items) : raw;
        if (sub?.properties) queue.push({key: key + "." + prop + (raw.items ? "[]" : ""), d: sub, depth: depth + 1});
      }
    }
    const line = key + " { " + fields.join(", ") + " }";
    if (size + line.length <= budget) {
      size += line.length + 1;
      lines.push(line);
    }
  }
  return lines.join("\n");
}
type GuideOptions = {
  doc: FigureSpec;
  scope: EditScope;
  presets: string[];
  geography?: {type: string; hint: string; set?: Record<string, unknown>};
  create: PresetFactory;
  task: string;
  focus?: string;
  review?: boolean;
  bases?: Map<string, FigureSpec>;
};
const safe = (v: string) => !/(?:data:|https?:|<svg)/i.test(v);
const show = (v: unknown) =>
  JSON.stringify(v, (k, a) =>
    ["$schema", "url", "href", "usermeta", "signals", "transform", "on", "signal"].includes(k)
      ? undefined
      : typeof a === "string" && !safe(a)
        ? "[omitted]"
        : a,
  );
// Match intent to real editors' names. Scores only change the order of
// hints. They never change the execution scope or infer a new figure value.
const pathThemes: [RegExp, RegExp][] = [
  [
    /(?:글자|글씨|텍스트|문자|표기|이름|라벨|레이블|caption|label|rename|text)/i,
    /\/(?:text|label|caption|title|numerator|denominator)(?:\/value)?$/i,
  ],
  [/(?:글자|글씨|글꼴|크기|font|두껍|굵게)/i, /\/(?:font(Size|Weight|Style)?|size)(?:\/value)?$/i],
  [/(?:가로|넓히|폭|너비|width)/i, /\/(?:width|x2|right|w)(?:\/value)?$/i],
  [/(?:세로|높이|height)/i, /\/(?:height|y2|top|h)(?:\/value)?$/i],
  [/(?:왼쪽|오른쪽|수평|좌우|왼편|오른편|가로로|left|right)/i, /\/(?:dx|x|x2|cx|offsetX)(?:\/value)?$/i],
  [/(?:위로|아래로|세로로|위쪽|아래쪽|상하|수직으로|down|up\b)/i, /\/(?:dy|y|y2|cy|offsetY)(?:\/value)?$/i],
  [/(?:각도|기울|회전|돌려|angle|rotat)/i, /\/(?:angle|rotation|slope|tilt)(?:\/value)?$/i],
  [/(?:선|테두리|윤곽|굵|두께|stroke)/i, /\/(?:stroke(?:Width|Dash)?|lineWidth|thickness)(?:\/value)?$/i],
  [/(?:색|칠하|채우|명도|투명|color|fill|opacity)/i, /\/(?:fill|color|stroke|opacity|fillOpacity)(?:\/value)?$/i],
  [/(?:무늬|패턴|해칭|줄무늬|빗금|점묘|pattern)/i, /\/pattern\//i],
  [/(?:눈금|좌표축|축의|tick|axis)/i, /\/(?:scales|axes|tick\w*|[xy]Axis)\//i],
  [/(?:수치|수량|데이터|값|평균|데이타|그래프|data|value)/i, /\/(?:data|values|series|rows|columns)\//i],
  [/(?:반지름|지름|크기|원의|radius)/i, /\/(?:radius|r|rx|ry|size)(?:\/value)?$/i],
  [/(?:간격|사이|띄워|거리|space|gap)/i, /\/(?:distance|step|pitch|spacing|gap|interval)(?:\/value)?$/i],
];
const labelPath = /\/(?:text|label|title|caption|numerator|denominator)(?:\/value)?$/;
type Leaf = {path: string; value: string | number | boolean; weight: number};
/** Print actual index paths, never invented object fields. Editing a locked
 * or unselected sibling must not reveal extra JSON as a side effect. */
function currentPaths({doc, scope, task, focus}: Pick<GuideOptions, "doc" | "scope" | "task" | "focus">) {
  const fixed = new Set([...layerLocks(doc), ...(scope.hidden ?? [])]);
  const focused = [...(focus ?? "").matchAll(/"path"\s*:\s*"(\/marks\/\d+(?:\/[\w.-]+)*)"/g)].map((m) => m[1] + "/");
  const priority = (path: string) =>
    focused.reduce((rank, prefix) => (path.startsWith(prefix) ? Math.max(rank, prefix.split("/").length) : rank), 0);
  const paths: Leaf[] = [];
  const labels: string[] = [];
  let incomplete = false;
  const themes = pathThemes.filter(([test]) => test.test(task)).map(([, target]) => target);
  const sheets: {path: string; dsl: string; mark?: MathDiagramMark}[] = [];
  const typeScores = new Map<string, number>();

  let walked = 0;
  function visit(node: unknown, path: string, depth: number, boost = 0) {
    if (++walked > 10000 || depth > 12) {
      incomplete = true;
      return;
    }
    if (node && typeof node === "object") {
      const entry = node as RecordNode;
      if (/\/notes\/\d+$/.test(path) && (entry.locked || entry.hidden)) return;
      const match = [entry.name, entry.id, entry.text, entry.label?.text, entry.label, entry.text?.value].some(
        (s) => typeof s === "string" && s.length > 0 && s.length <= 65 && task.includes(s),
      );
      const rank = match ? Math.max(boost, 14) : boost;
      for (const [k, v] of Object.entries(node)) {
        if (
          [
            "id",
            "type",
            "name",
            "url",
            "href",
            "marks",
            "signals",
            "signal",
            "events",
            "test",
            "init",
            "handler",
            "constructor",
            "__proto__",
            "prototype",
            "expr",
            "on",
            "transform",
            "usermeta",
            "locked",
            "$schema",
          ].includes(k) ||
          !/^[\w.-]+$/.test(k)
        )
          continue;
        visit(v, path + "/" + k, depth + 1, rank);
      }
      return;
    }
    if (typeof node !== "number" && typeof node !== "string" && typeof node !== "boolean") return;
    const label = labelPath.test(path);
    if (typeof node === "string" && label) {
      if (safe(node) && node.length <= 65) labels.push(path);
      else incomplete = true;
    }
    if (typeof node === "string" && (!safe(node) || node.length > 65)) return;
    const component = priority(path);
    const weight =
      (label ? 8 : 0) +
      component * 6 +
      boost +
      (themes.some((t) => t.test(path)) ? 21 : 0) +
      (label && typeof node === "string" && node && task.includes(node) ? 16 : 0) +
      (/\/(?:x|y|width|height|at|fontSize)(?:\/value)?$/.test(path) ? 4 : 0) -
      depth * 0.35;
    paths.push({path, value: node, weight});
  }
  function layers(marks: unknown[], prefix = "") {
    for (const [i, m] of marks.entries()) {
      const id = child(prefix, i);
      if (hiddenLayer(id, fixed)) continue;
      const mark = m as RecordNode;
      if (mark.type === "image") continue;
      if (mark.type === "group" && Array.isArray(mark.marks)) layers(mark.marks, id);
      if (scope.selected?.length && !scope.selected.some((k) => containsLayer(k, id))) continue;
      const start = paths.length;
      const path = "/" + markPath(id).join("/");
      if (mark.type === "mathDiagram") {
        incomplete = true;
        const sheet = {path: path + "/dsl", dsl: mark.dsl, mark: mark as MathDiagramMark};
        if (priority(sheet.path)) sheets.unshift(sheet);
        else sheets.push(sheet);
      }
      if ((mark.type === "worldMap" || mark.type === "koreaMap") && denseZones(mark as MapObject)) {
        // Give a late selected vertex the same priority as the first one,
        // even on a map with more coordinates than the path walk can visit.
        const {zones,...rest}=mark as MapObject;
        const active=new Set(focused);
        for (const [i,z] of zones!.entries()) {
          const base=path+"/zones/"+i;
          if(!focused.some(k=>k.startsWith(base+"/")))continue;
          for(const [j,p] of z.vertices.entries()){
            const key=base+"/vertices/"+j;
            if(active.has(key+"/"))visit(p,key,4,44);
          }
        }
        for (const [i,{vertices,...style}] of zones!.entries()){
          const base=path+"/zones/"+i;
          visit(style,base,2,focused.some(k=>k.startsWith(base+"/"))?16:0);
          if(active.has(base+"/"))visit(vertices[0],base+"/vertices/0",4);
        }
        visit(rest,path,0);
        incomplete=true;
      } else if (mark.type === "isolineMap" && denseField(mark as IsolineMapMark)) {
        // Avoid exhausting the path walk on one large grid. A requested
        // measurement and the focused contour still need exact JSON pointers.
        const field = mark as IsolineMapMark;
        const {grid, lines, ...features} = field;
        const {values, geo, ...settings} = grid!;
        visit({...features,grid:settings}, path, 0);
        for (const [key, value] of surveyTargets(field, task))
          visit(value, path + "/" + key, 3, 60);
        for (const [i, line] of lines.entries()) {
          const p = path + "/lines/" + i;
          const selected = focused.filter(f => f.startsWith(p + "/"));
          if (!selected.length) continue;
          const {knots,...style}=line;
          visit(style,p,2,14);
          for (const [j,knot] of knots.entries()) {
            const key = p + "/knots/" + j;
            if(j<3||selected.includes(key + "/")) visit(knot,key,4);
          }
        }
        incomplete = true;
      } else visit(mark, path, 0);
      if (mark.type) {
        let score = typeScores.get(mark.type) ?? 0;
        for (let p = start; p < paths.length; p++) score = Math.max(paths[p].weight, score);
        typeScores.set(mark.type, score);
      }
    }
  }
  layers(doc.marks ?? []);
  if (!scope.selected?.length && themes.length) {
    for (const key of ["data", "axes", "scales", "page", "legends", "title"]) {
      const value = (doc as RecordNode)[key];
      if (value != null) visit(value, "/" + key, 0);
    }
  }
  const types = [...typeScores.keys()].sort((a, b) => typeScores.get(b)! - typeScores.get(a)!);
  return {
    types,
    sheets,
    labels: incomplete ? [] : labels,
    paths: paths.sort((a, b) => b.weight - a.weight).slice(0, 22),
  };
}
/** Only offer a closed list if all readable labels fit and the entire
 * request is a rename. Ambiguous changes retain the regular patch language. */
export function renamePaths(doc: FigureSpec, task: string, scope: EditScope) {
  const text = task.trim();
  if (
    text.length > 105 ||
    !/(?:라벨|레이블|문구|텍스트|글자|표기|제목|이름|문자|분모|분자|label|rename|text|["“'‘].+["”'’])/i.test(text)
  )
    return;
  if (!/(?:바꾸|바꿔|고쳐|변경|수정|교체|rename|replace|change)/i.test(text)) return;
  if (
    /(?:하고|[,.]\s|또는|추가|삭제|지워|지우|만들|그려|복사|이동|옮|정렬|회전|위치|넓|간격|색|선\s*굵|크기|길이|높이|진하|굵|글꼴|폰트|서체|모양|기울|서식|크게|줄여|키워|확대|축소|간격|두께|스타일|글씨체|\b(?:and|add|delete|size|move|font|color|style|position)\b)/i.test(
      text,
    )
  )
    return;
  const legal = currentPaths({doc, task, scope}).labels;
  if (!legal.length || legal.length > 40 || !legal.every(validLabelPath)) return;
  return legal;
}
function suggestedValue(p: Leaf) {
  if (typeof p.value === "number") return +(p.value + 1).toFixed(6);
  if (typeof p.value === "boolean") return !p.value;
  if (!labelPath.test(p.path)) return;
  return p.value === "P" ? "Q" : "P";
}
// Every demonstrated patch must run against the document it describes,
// including the insertion, current array index and actual layer locks.
function verified(o: GuideOptions, patch: StepChange[], base?: string) {
  try {
    const {doc} = applyResult(o.doc, {summary: "", patch, done: false, base}, o.scope, o.bases, o.create);
    return {doc, example: JSON.stringify({base, patch})};
  } catch {
    return;
  }
}
function example(o: GuideOptions, leaves: Leaf[], first: StepChange[] = [], base?: string) {
  for (const p of leaves.slice(0, 8)) {
    const value = suggestedValue(p);
    if (value === undefined) continue;
    const ok = verified(o, [...first, {op: "replace", path: p.path, value}], base);
    if (ok) return ok.example;
  }
}
const leafList = (paths: Leaf[]) => paths.map((p) => p.path + " = " + show(p.value)).join("\n");
export function operationGuide(o: GuideOptions) {
  const {doc, scope, review} = o;
  const blank = isEmpty(doc) && !scope.selected?.length;
  const lines: string[] = [];
  const size = () => lines.join("\n").length;
  const budget = review ? 3600 : 8100;
  function add(line: string) {
    if (line && line.length + size() + 1 < budget) lines.push(line);
  }
  const contract = new Set<string>();
  let math = false;
  function showMath(hasConstraints: boolean) {
    if (!math) {
      add(mathInstructions);
      add(relationGuide(o.task,hasConstraints));
      add(constructionTips(o.task));
    }
    math = true;
  }
  function showSheet({path, dsl, mark}: {path: string; dsl: string; mark?: MathDiagramMark}, first: StepChange[] = [], base?: string) {
    const attachments = mark && !base && !first.length ? scope.mathAttachments?.(mark, path) : undefined;
    if (attachments) {
      add('Use one "replace" at ' + path + ' with a compact object value. ' + attachmentGuide(dsl, attachments));
      const value = mathExample(dsl, o.task, o.focus, path, undefined, undefined, attachments);
      if (!value) return;
      return verified(o, [{op: "replace", path, value}])?.example;
    }
    showMath(dsl.includes("---constraints---"));
    if (dsl.includes("# hold") || /고정|제자리|그대로|움직|옮|이동|왼쪽|오른쪽|위로|아래로|좌표|hold|move|position|stationary/i.test(o.task)) {
      add('On '+path+' use "move":{"M":{"dx":0.2}} for a displacement, or "move":{"M":{"x":0.6,"y":0}} for a target. One point per step, world units y up. Omit a free axis. The editor solves the selected drive. Keep held points fixed. For a new hold use {"hold":{"M":["G"]},"move":{"M":{"x":0.6}}} to move M and keep G stationary. hold persists for future drags of M, up to 5 other plane points. Omit move to set it only. "hold":{"M":null} releases. Use actual IDs. Avoid mixing move and input edits for the same point.');
    }
    const locations = mark && !base && !first.length ? scope.mathBranches?.(mark,path) : undefined;
    if (locations?.size) add(locationGuide);
    const value = mathExample(dsl, o.task, base || first.length ? undefined : o.focus, path, mark && scope.mathPositions?.(mark), locations);
    if (!value) return;
    return verified(o, [...first, {op: "replace", path, value}], base)?.example;
  }
  const terrain = !scope.selected?.length && !review ? availableTerrain(o.task, o.bases).filter(t=>o.presets.includes(t.key)) : [];
  if (terrain.length) {
    add("Use these retrieved, editable terrain presets for a single physical map. " +
      terrain.map(t=>t.key+" = "+t.label).join(", ") +
      ". Each supplies a measured elevation grid, contour lines and calibrated scale without exam lettering. Keep the generated lines and grid. Use set.areas or set.stations for comparison symbols. Use base only to copy the whole exam layout.");
  }
  if (o.geography) add(o.geography.hint);
  if (/옛\s*(?:영토|국경|경계)|역사\s*지도|직접\s*경계|시대.*경계|영토.*경계|국경.*그리|historical (?:border|map)/i.test(o.task))
    add('For a historical frontier hide modern world borders with borders:false,fillOnly:true. Add two hidden endpoint pins {lon,lat,label:"",symbol:"none",routeAnchor:true} and a routes item {from:0,to:1,mode:"curve",via:[{lon,lat}],boundary:"land",strokeWidth:0.9,dash:[3,3]}. from/to are the actual zero-based pin indices. Use boundary:"free" for a marine boundary. No track or arrow. For closed territorial shading use zones with clip:"land". Preserve uncertain boundaries as schematic and avoid inventing missing names.');
  if (/수도(?!권)|도읍|도성|역사 지도|capital city/i.test(o.task))
    add('For a historical capital use a native map pin {lon,lat,label:"",symbol:"capital",radius:5}. Its white disc, thin outer ring and inner dot print over shading. coreRatio is a fraction (default 0.56). Repeat symbol:"capital" in symbolLegend entries with text:"수도". Do not disclose omitted location names.');
  if (/확대도|원형 확대|돋보기|확대 지도/.test(o.task))
    add('For a circular detail on a koreaMap use lenses:[{lon,lat,x,y,radius,zoom}]. lon/lat in degrees anchor the source. x/y place the centre of the detail within its map, radius is in page units. Use zoom 1–40, links "tangent", "center" or "none". The detail reuses the same map regions. Use districtView for a separate province subdivided into districts. World maps use enlargements.');
  if (/분류|권역|색칠|범례|지도|행정구역|지역별|choropleth/i.test(o.task))
    add('For reusable categorical areas use map.categories={groups:[{id:"g1",text:"(가)",fill:"#999999"},{id:"g2",text:"(나)",fill:"#dddddd"}],legend:{x:8,y:8,frame:true}}. Omit legend to hide it. Its x,y are relative to the map. Set category:"g1" on matching region rows (koreaMap.regions, worldMap.countries or divisions.regions). Reuse ids. A colour or pattern change on a group updates all member regions and the key. Keep measured values on rows and use classes for numeric intervals.')
  if (o.presets.includes("newsClip") || /신문|스크랩|뉴스 기사|제호|보도 자료/.test(o.task))
    add('Use one newsClip per newspaper article. Replace text, headline and masthead (paper and date). Hide a missing heading via showHeadline:false or showMasthead:false. In text, [[(가)]] prints a boxed answer and __단서__ underlines a phrase. Set width and allow automatic height. Use edge:"torn" for the printed cutout.');
  if (/찢[긴어져]|가려진.*(?:표|모서리)|표.*(?:유실|잘린|가림|누락)|torn.*table/i.test(o.task))
    add('Use a fixed table with tear:{"start":"C4"} for a missing lower right corner, or tear:{"start":"D3","steps":["C4"],"side":"right"} for a stepped rip. Use "left" for the lower left. Addresses must exist. Preserve the full rectangular grid including empty strings for missing cells. Never infer or insert covered answers. Do not combine tear with choices or from.');
  if (o.presets.includes("pairGrid") || /거리\s*(?:비교)?표|거리\s*행렬|(?:도시|지역)\s*간\s*(?:최단|직선)?\s*거리|계단(?:식|형)\s*표/.test(o.task))
    add('For one distance or flight count per unordered pair of places use {"preset":"pairGrid","set":{"pairs":{"side":"left","gapX":4,"gapY":4},"rows":[{"cells":["A"]},{"cells":["57","B"]},{"cells":["199","143","C"]}]}}. This is a fixed table with width, one row per item. Row lengths must be 1,2,...,n. Omit empty upper triangles and supply no spans. For right alignment use side:"right" AND reverse the cells in each row (e.g. ["C","143","199"]). No from, choices, tear or doubleRules. Keep units in a separate label. Leave unknown values empty.');
  if (o.presets.includes("choiceGrid") || /선택지|조합표|선지표|지선다/.test(o.task))
    add('Use choiceGrid for a numbered list of option combinations. This creates a table with choices:{}, one header row and five option rows. Set rows to [{cells:["(가)","(나)"]},{cells:["A","B"]},…] and supply one {width:88} per column in columns. Omit printed numbers and underlines from cells. The renderer numbers options automatically. Use choices.header:false for a list without column names.');
  if (o.presets.some(k => ["routeStrip","directRoute","compareRoutes","routeHub"].includes(k)) || /경유지|나들목|구간.*거리|경로.*비교/.test(o.task))
    add('For schematic route comparisons use routeStrip, directRoute or compareRoutes. Each row has stops in travel order with unique ids; label:{text} is inside a circle, caption:{text} sits outside, distance:{text:"17km"} labels the incoming leg (omit for the first stop). Use spacing:"equal" for a schematic or "distance" for positive distances of the same unit. Manual at values are increasing interior fractions between 0 and 1. Use the routeHub preset for lanes merging into a shared destination: hub.label is an OffsetLabel, each row ends with an unlabelled stop containing distance. Use hub.reach for horizontal spacing and hub.dy for vertical offset. Use map routes for geographic paths.');
  if(o.presets.some(k=>["terrainProfile","profileLevels","flatProfile"].includes(k)) || /지형\s*단면|산을?\s*넘|푄\s*현상|고도선/.test(o.task))
    add('Use terrainProfile for mountain cross sections, heights, temperatures and airflow (flatProfile and profileLevels are presets only). Edit one site by index if possible. points need unique id, strictly increasing at (fraction across width 0..1), elevation within datum (default 0)..ceiling. Example {"id":"B","at":0.5,"elevation":1200,"label":{"text":"B"},"note":{"text":"14℃","leader":true,"dx":48,"dy":-28},"measure":{"kind":"dimension","label":{"text":"{고도} m"}}}. Use measure.kind="drop" for a dashed vertical, square:true for the right angle. Each horizontal levels item uses either site (follows the point) or elevation, never both. wind={"direction":"left","divide":true} splits arrows at heights. Omit points[].arrows for automatic wind, [] to hide on one span. For symbolic h,2h use numeric elevations 1,2 and label.text "*h*","2*h*".');
  if(o.presets.some(k=>k.startsWith("seismic")) || /관측소|진앙|진원|지진파/.test(o.task))
    add('Prefer seismicMap (seismicPair, seismicCandidates and seismicStations are presets, never types) and seismicSection. Use local paper x/y, kmScale=paper units per km, station.distance in km, bearing CCW from east. E.g. {"type":"seismicMap","x":30,"y":30,"width":340,"height":240,"kmScale":3,"stations":[{"id":"A","x":90,"y":120,"distance":27,"label":{"text":"A"}},{"id":"B","x":210,"y":120,"distance":27,"label":{"text":"B"}}],"construction":{"stations":["A","B"],"rays":true,"foot":{"text":"O"},"label":{"text":"C"}}}. construction.stations uses 2 or 3 distinct existing IDs with real, intersecting distances. All intersection points and chords are computed. To set the epicentre and depth, use {"preset":"seismicMap","set":{"source":{"x":190,"y":118,"depth":10}}}. The editor computes radii. source is a command only, never a raw figure key. Use candidates:{station:"B",distance:20,bearing:90} for opposite locations. For sections, angle is 0..90 degrees from horizontal, distance is in km, stationX is local, direction left or right. Use measure.label.text="{거리}km", angleLabel.text="{각도}°". For time vs distance use signalPlot, not a map.')
  if(o.presets.some(k=>k==="gridMap"||k==="emptyGridMap") || /격자\s*(지도|중첩)|입지\s*후보지|평균\s*경사도|침엽수\s*비율/.test(o.task))
    add('Use gridMap for GIS comparisons. One mark holds all panels. Example {"type":"gridMap","x":60,"y":64,"columns":2,"rows":2,"cellWidth":50,"panels":[{"title":"고도","values":[[15,20],[20,25]]},{"title":"토지 이용","fills":[["","gray"],["hatch",""]],"dots":[{"c":0.5,"r":1.5}]}],"targets":[{"c":1,"r":1}],"scale":{"text":"1 km"}}. Row-major values (strings or numbers), fills ("",light,gray,black,hatch,lines,cross). dots and shared targets are in cells from top left. road:{axis:"x",at:1} after first column. panel.contours = isolineMap lines with knots x,y in CELLS. No width or height on a gridMap.');
  if(o.presets.some(k=>["isolineMap","terrainMap","pressureMap","emptyField"].includes(k)) || /등(치|고|압|온)선|중력\s*이상|함몰지/.test(o.task))
    add('Use native isolineMap for contours. Local x,y from frame top left. lines need unique id and ≥2 knots {x,y}, value is a STRING including sign/unit, labels are arc fractions 0..1 ([] hides). Use closed:true for rings, hachures:{length:5,spacing:10} for depressions. stations need id, position:{line:"L1",at:0.4} (existing id) or {x,y}, label:{text:"A",dx:0,dy:-16}. Keep stations attached when reshaping. If replacing all lines also replace or clear stale stations.');
  if(o.presets.includes("studyAreas")||/비교\s*구역|점선.*타원/.test(o.task))
    add('For circled areas on a map use isolineMap.areas e.g. [{"id":"A","x":90,"y":80,"rx":35,"ry":24,"angle":15,"label":{"text":"A","dx":50,"dy":-45}}]. Degrees clockwise. Caption offsets from center. Leaders are automatic. Add share:"A" to another ring to use the same letter. Preset studyAreas overlays a transparent frame.');
  if(o.presets.includes("emptyField")||/관측(값|표)|격자.*등(온|고|치|압)선/.test(o.task))
    add('For a rectangular observation matrix, use {"preset":"emptyField","set":{"grid":{"values":[[6,10,14],[4,8,12],[2,6,10]],"step":2}}}. Rows top to bottom, columns left to right. Set a positive step with levels strictly inside the data range. Only use real user input or explicitly requested sample values. Omit lines on insert. Local code generates editable contours. For observation changes patch grid/values or grid/step alone to regenerate. For later shape edits patch lines directly without changing grid.');
  if(o.presets.some(k=>k==="waterMolecule"||k==="waterNetwork") || /수소\s*결합|물\s*분자/.test(o.task))
    add('For a single water molecule use {"preset":"waterMolecule"} and for ice/liquid comparison use {"preset":"waterNetwork"}. In particleScene each atom has a unique id, species, x/y relative to its frame, and a cluster id shared by all members. Use guides with from/to particle IDs, surface:true and dots:{"radius":1.5,"spacing":6} to show dotted intermolecular bonds. Preserve existing cluster IDs and links when editing. frames[].clip crops particles to the observation field.')
  if(o.presets.includes("calorimeter") || /열량계|단열컵/.test(o.task))
    add('For an insulated cup use {"preset":"calorimeter"}. It produces a glassware mark with vessels[0].kind="calorimeter". level is a fraction of the inner height, not volume. thermal.probeDepth and stirrerDepth are fractions 0.15..0.99 measured DOWN from the lid. thermal.column is a separate 0..1 thermometer reading, never degrees. Position names with thermal.cupLabel, thermal.probeLabel and liquid (offset labels). Preserve immersion unless requested. Do not add a burette, bed or addition to this closed cup.')
  if(o.presets.includes("waterDensity") || /생략선|물결.*생략|축.*생략/.test(o.task))
    add('For ice and liquid water density vs temperature use {"preset":"waterDensity"} (symbolic heights). A full-width omission is yAxis.breakStyle="across", breakAt in axis coordinates, breakSize in paper units, breakSpan 5..100 percent, breakWaves integer 1..48. It is visual only. Use separate series on either side for a discontinuity. Preserve printed tick labels rather than inferring omitted values.')
  if(o.presets.includes("vaporPressure") || /증기\s*압력|교점\s*읽기|곡선.*보조선|눈금.*교점/.test(o.task))
    add('Use {"preset":"vaporPressure"} for paired vapor pressure curves. A signalPlot axis tick can read live curve intersections, e.g. xAxis.ticks:[{"at":34,"label":{"text":"{value}"},"reading":{"project":true,"dot":3,"labels":[{"text":"*P*_1"},{"text":"*P*_2"}]}}]. reading.series limits to one series ID, nearest:true takes the nearest hit. reading.labels are projection captions and reading.markers name points at the intersections. Both run from nearest to farthest and accept {x} or {y}. Keep one axis tick per measurement.');
  if (o.presets.includes("examSpinner") || /회전판|돌림판|룰렛/.test(o.task))
    add('For a wheel with instructions, labels or unequal areas use {"preset":"examSpinner","at":{"x":320,"y":270},"set":{"radius":120,"angle":-90,"pointer":0,"slices":[{"title":"(가)","text":"배당금\\n20만 원 수령","weight":1},{"title":"(나)","text":"이자 납부","weight":2}]}}. Angles clockwise from noon, at is center. 2–16 slices in clockwise order, optional positive weight, fill, dx and dy. Use short lines. Leave 1.2 radii clear for the stand. The arrow is independent. For a classroom use a separate examPresenter pose "spin", table and examCard. Keep any existing imprint references untouched.');
  if (o.presets.includes("examPresenter") || asksForPortrait.test(o.task.replace(/\s+/g,""))) add(portraitGuide(o.task));
  if(o.presets.includes("elevationProfile") || /측선|해저지형|수심.*단면|고도.*단면/.test(o.task))
    add('Use {"preset":"elevationProfile"} for terrain profiles (signalPlot, dataView:"elevationProfile"). Treat samples as illustrative unless measured values were supplied. x = distance in km from 0, y = elevation in metres (depth negative); xAxis.crossAt="min". Ground: fill, baseline at yAxis.min. Water only: fill, baseline:0, fillSide:"below". A knot may have dot, dotFill:"white", highlight:{rx:17,ry:12,dash:[4,2],arrow:true} and label:{text:"A",dy:-36,leader:true}. Pair map pins and a straight route for a transect. Give the pins distinct anchorId values. In the sibling signalPlot use transect:{from:"first-id",to:"last-id"} to connect the two ends automatically.');
  if(o.presets.some(k=>k==="phaseBoundary"||k==="reactionPath") || /삼중점|엔탈피|좌표\s*연결/.test(o.task))
    add('Use {"preset":"phaseBoundary"} for phase diagrams and {"preset":"reactionPath"} for enthalpy profiles. Both return signalPlot. In curve knots, linkX and linkY are names for shared coordinates on the same scale; a matching axis tick uses link. Keep names. Edit one member per link in a patch. The editor propagates it. Triple point has linkX and linkY "triple". Plateau linkY names are "reactants" and "products", apex is "peak". Match all coordinates within each link when supplying raw JSON. Unnumbered heights are schematic, not measurements.');
  if(o.presets.includes("rainPlot") || /누적\s*강[수우]|강수량.*누적/.test(o.task))
    add("rainPlot creates an editable signalPlot (dataView monthlyRain). One kind=curve series per station, unique id and exactly 12 knots in calendar order. x is cumulative rainfall in mm through that month, nondecreasing. Sum monthly increments once. y is mean temperature in °C. Never infer precise observations from a schematic.");
  if(/확대도|부분\s*확대|점.*확대|확대.*그래프/.test(o.task) && (!o.geography || /그래프|꺾은선|산점도/.test(o.task)))
    add('For signalPlot detail use insets, not duplicate series. Example {"x":60,"y":-110,"width":92,"height":80,"xMin":0,"xMax":10,"yMin":-2,"yMax":5,"connector":"arrow"}. x,y are the local top left in drawing units. Min/Max are increasing primary-axis DATA coordinates. Curve symbols: dot is radius, marker is circle/square/triangle/diamond, markerFill and markerStroke are colors.');
  if (!blank) {
    const {types, paths, sheets} = currentPaths(o);
    if (types.includes("routeStrip"))
      add('For a routeStrip use the selected /marks/0/rows/i/stops/j path. Edit distance/text on the arriving stop (j>0), label/text inside the circle or caption/text outside. If absent, add the whole {text:"…"} at that field. Reverse by setting rows/i/reverse, keeping stop order. If units become mixed use spacing:"equal". Do not use a raw string for a label or invent a new path mark.');
    if (types.includes("terrainProfile"))
      add('For terrainProfile patch /marks/0/points/1/elevation with a number in [datum,ceiling] to move a site and all its connected heights, or change /marks/0/wind/direction to "left" or "right". Keep at increasing in [0,1]. Preserve stable site IDs and {고도}/{높이} label placeholders. Use points[i].arrows start,end as left-to-right arc fractions even when wind goes left. Optional endSite is the starting ID of a later slope. A selected wind path /points/i/arrows/j also works for automatic arrows. Replace only its /gap, /start or /end. For a connected level, use its elevationField relative to the mark.');
    if (types.includes("seismicMap")||types.includes("seismicSection"))
      add('Edit the derived location with one patch, e.g. {"op":"replace","path":"/marks/0/source","value":{"dx":12,"dy":-5}}. Use x,y for absolute local paper coordinates, dx,dy for changes. depth in km is supported for three circles or a section (in a section use depth instead of y). Keep station IDs and labels such as "{거리}km" intact. The editor computes all dependent radii, angles and intersections. For one circle use /stations/0/distance or /stations/0/bearing.');
    if (types.includes("gridMap"))
      add('For each selected gridMap cell use the supplied zero-based panel, row and column. Replace /marks/0/panels/1/values/2/0 (a string or number) or /marks/0/panels/1/fills/2/0 ("", "gray", "light", "black", "hatch", "lines", "cross"). These slots exist even if empty and omitted in JSON. Preserve the rest of the matrix. targets are shared across panels, dots belong to one panel, continuous c,r start at 0,0 on the upper left.');
    if (types.includes("isolineMap"))
      add('On an isolineMap use real areas, stations, lines and scaleBar paths. Local x,y increase right and down. Bracketed grid.values and lines summaries omit data retained locally. Never echo them. Patch grid.step or the exact requested grid/values/ROW/COL only for explicit measurement edits. That recalculates all generated contours. Retain geographic bounds, credit and notice. Point on a line: {"line":"L1","at":0.5} with an existing line ID. Unbound point: {"x":40,"y":60}. A summit station uses symbol="summit".');
    for (const sheet of sheets.slice(0, 3)) {
      const command = showSheet(sheet);
      if (command) add("Verified math edit example (change only requested IDs): " + command);
    }
    if (types.includes("bitmapPlate"))
      add(
        "bitmapPlate is an existing illustration. Keep the raster, URL, hidden and locked notes intact. Edit visible notes by index. For new notes add to /notes/- inside that plate. Only note coordinates are normalized to the image (x,y 0..1). A label needs kind=label, text, x, y. A leader needs kind=leader, text, a={x,y}, b={x,y} with a at the target and b at the caption center.",
      );
    if (paths.length) {
      const command = sheets.length ? undefined : example(o, paths);
      if (command)
        add("EXISTING FIGURE. Syntax example with a verified CURRENT path (change the value as requested): " + command);
      add("Current editable paths and values (subset):");
      for (const path of paths.slice(0, review ? 12 : 22)) add(leafList([path]));
    }
    for (const t of types.slice(0, 2)) contract.add(t);
  }
  if (!scope.selected?.length && !review) {
    const keys = [...new Set(o.presets)];
    let count = 0;
    for (const key of keys) {
      if (count >= (blank ? 3 : 1)) break;
      const set = key === o.geography?.type ? o.geography.set : undefined;
      const start: StepChange[] = [{op: "add", path: "/marks/-", value: {preset: key, ...(set && {set})}}];
      let result = verified(o, start);
      if (!result && set) {
        start[0] = {op: "add", path: "/marks/-", value: {preset: key}};
        result = verified(o, start);
      }
      if (!result) continue;
      const index = doc.marks?.length ?? 0;
      const mark = result.doc.marks?.[index] as RecordNode;
      if (!mark?.type) continue;
      add(key + " → " + result.example);
      contract.add(mark.type);
      const {paths} = currentPaths({...o, doc: result.doc, scope: {selected: [String(index)]}, focus: undefined});
      const syntax =
        mark.type === "mathDiagram"
          ? showSheet({path: "/marks/" + index + "/dsl", dsl: mark.dsl}, start)
          : example(o, paths, start);
      if (syntax && count === 0) add("Insert then customize (syntax only, replace the example value): " + syntax);
      const sample = mark.type === "isolineMap" && denseField(mark as IsolineMapMark) ? "" : show(mark);
      if (sample && sample.length <= 1650 && size() + sample.length < budget - 2800) {
        add("Expanded at /marks/" + index + " if appended first. Inspect only; do not repeat this object: " + sample);
      } else if (paths.length) {
        add("First insertion would create these editable paths (subset):\n" + leafList(paths.slice(0, count ? 5 : 12)));
      }
      count++;
    }
  }
  if (blank && o.bases?.size) {
    for (const [id, source] of o.bases) {
      if (!/^[\w.-]{1,140}$/.test(id)) continue;
      const base = verified(o, [], id);
      if (!base) continue;
      const {paths, sheets} = currentPaths({...o, doc: source, scope: {}, focus: undefined});
      const syntax = sheets.length ? showSheet(sheets[0], [], id) : example(o, paths, [], id);
      add(
        "Optional alternative for a close match only. base copies the entire editable source. Paths refer to that source: " +
          (syntax ?? base.example),
      );
      if (paths.length) add("Only with base=" + id + ":\n" + leafList(paths.slice(0, 6)));
      break;
    }
  }
  if (contract.has("sectionSolid"))
    add('Use sectionSolid for solids with perpendicular slices. section: square, equilateral or semicircle. Use expression e.g. "sqrt(x+1)" without y=, LaTeX or JavaScript. Use explicit multiplication * and ^, pi, e, k. Require finite nonnegative values throughout the displayed interval (including curveMin/curveMax outside start<end). New curve? Set curveMin=start and curveMax=end. slice is a fraction 0..1. Labels update automatically unless customized.');
  if (contract.has("probabilityKit"))
    add(
      'Use probabilityKit for an entire arrangement. Set items to an array of objects, e.g. [{"text":"1"},{"text":"2","shade":"pale"},{"text":"$a^2$"}]. Do not use one mark per item. Use the native table presets for distributions.',
    );
  if (!lines.length && blank)
    add("Choose the relevant preset key and insert it with the add operation at /marks/-. Use a short complete patch.");
  const rules = [...contract].map((t) => signature(t, review ? 850 : 1450)).filter(Boolean);
  if (rules.length) {
    add(
      "Schema notes, not JSON. * means required on raw objects, {} object, [] array, | allowed alternatives. Presets supply all required keys. Omit unknown properties.",
    );
    for (const line of rules) add(line);
  }
  return lines.join("\n");
}

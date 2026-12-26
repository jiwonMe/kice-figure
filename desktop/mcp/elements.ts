import { t as tr } from "../../src/i18n/index";
import {devicePieces, glassPieces, pieceTitle} from "../../src/apparatus/piece-compose.js";
import {presets, relatedPresets} from "../../src/assistant/native.js";
import {requestedTypes} from "../../src/assistant/references.js";

// Keep discovery and creation on the same registry as the editor's insert palette.
export const elements = new Map<string, string>([
  ...Object.entries(presets),
  ...[...devicePieces, ...glassPieces].map(k => [k, pieceTitle(k)] as const),
]);
const normalized = (s: string) => s.normalize("NFKC").toLowerCase().replace(/[\s·_.,-]/g, "");
const aliases: [string, RegExp][] = [
  ["flowCycle", /순환|생물권|물질이동|cycle|circular|ring/i],
  ["flowDiagram", /연결선|화살표|흐름|왕복|양방향|순환|노드|생물권|flow|cycle|node|arrow/i],
  ["table", /(?:^|[\s,·와과])표(?:$|[\s,·를와에의도])|자료표|행렬|표형식|table|cells?/i],
];
export function findElements(query: string, offset: number, count: number) {
  const q = normalized(query);
  const terms = query.split(/[\s,·]+/).map(normalized).filter(v => v.length > 1);
  const hits = new Set<string>();
  for (const key of elements.keys()) if (q === normalized(key)) hits.add(key);
  for (const [key, re] of aliases) if (re.test(query)) hits.add(key);
  for (const key of [...relatedPresets(query), ...requestedTypes(query)]) if (elements.has(key)) hits.add(key);
  for (const [key, value] of elements) {
    const label = normalized(key + " " + value);
    if (!q || label.includes(q) || terms.some(t => label.includes(t))) hits.add(key);
  }
  const results = [...hits].slice(offset, offset + count).map(preset => ({preset, description: elements.get(preset)}));
  return {total: hits.size, results, ...(offset + results.length < hits.size && {nextOffset: offset + results.length})};
}

type Mark = {type?: string; marks?: Mark[]};
export const traceHelp = tr('그림을 경로나 이미지로 평면화하지 마세요. search_elements와 get_element로 전용 요소를 찾고 ') +
  tr('create_figure로 만드세요. 흐름도는 flowDiagram의 nodes, links, label, 표는 table의 rows와 cells, ') +
  tr('글자는 편집 가능한 text를 사용하세요. ㉠·㉡·ⓐ도 문자 그대로 지원합니다.');

// Audit the source document only. Compiled Vega necessarily contains paths
// even for native marks. Nested groups must not hide outlines or a bitmap.
export function drawingIssues(figure: unknown) {
  let paths = 0, images = 0, heads = 0, strokes = 0, ordinary = 0, native = 0;
  const all = [...((figure as Mark)?.marks ?? [])];
  for (const mark of all) {
    switch (mark.type) {
      case "group": for (const child of mark.marks ?? []) all.push(child); break;
      case "path": paths++; break;
      case "image": images++; break;
      case "arrowhead": heads++; break;
      case "rule": case "line": case "rect": strokes++; break;
      case "text": case "symbol": case "area": case "arc": ordinary++; break;
      default: native++;
    }
  }
  const warnings = [];
  if (paths >= 3 || (paths && (heads || !native))) warnings.push(tr('직접 지정한 path {0}개', paths));
  if (heads >= 3) warnings.push(tr('분리된 화살촉 {0}개', heads));
  if (images && !native) warnings.push(tr('편집 요소가 없는 이미지'));
  if (strokes >= 5 && !native && ordinary >= 2) warnings.push(tr('기본 선과 상자로 조립한 도판'));
  return warnings;
}

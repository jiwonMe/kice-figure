import {authorTool, candidates} from "../authoring/catalog.js";
import {describeField, object, type Field} from "../authoring/fields.js";
import {exampleCall, subjects, type Subject, type Tool} from "../authoring/model.js";

export type Creation = {subject?: Subject; tools: string[]; exclusive?: boolean};
const themed =
  /창작|신작|자작|발문|새(?:로운|로)?(?:문항|문제|예제|소재|도판|자료)|기출(?:을|은)?(?:사용하지|쓰지|없이)|독창|출제용/;
const reproduce = /재현|복원|똑같|동일하게|그대로|기출(?:을|의)?(?:수정|고쳐)|\b20\d\d[\s-]*(?:CSAT|JUN|SEP)\b/i;
export const validCreation = (value: unknown): value is Creation =>
  object(value) &&
  Object.keys(value).every((k) => ["tools", "exclusive", "subject"].includes(k)) &&
  (value.subject === undefined || (typeof value.subject === "string" && Object.hasOwn(subjects, value.subject))) &&
  Array.isArray(value.tools) &&
  value.tools.length <= 6 &&
  value.tools.every((k) => typeof k === "string" && !!authorTool(k)) &&
  new Set(value.tools).size === value.tools.length &&
  (value.exclusive === undefined || typeof value.exclusive === "boolean") &&
  (!value.exclusive || value.tools.length > 0);

export function creativeIntent(task: string, selection?: Creation, hasSource = false): Creation | undefined {
  if (selection?.tools.length) return selection;
  const q = task.normalize("NFKC").replace(/\s/g, "");
  const explicit = !!selection || themed.test(q);
  if (!explicit && (hasSource || reproduce.test(q))) return;
  const tools = candidates(task, selection?.subject)
    .slice(0, 5)
    .map((t) => t.id);
  // Ordinary edits, prompts tied to an exam and image reconstruction keep
  // their own tools. An unambiguous condition can also start from scratch.
  if (!explicit && (!tools.length || !/[0-9]/.test(q))) return;
  return {...selection, tools};
}
export function creativeInstructions(c: Creation) {
  const subject = c.subject ? subjects[c.subject] : "발문에 맞는 과목";
  return [
    "창작 문항 · " +
      subject +
      "의 처음 보는 문항을 위한 원고를 설계한다. 제시된 기출은 인쇄 관습과 정보 밀도의 참고 자료로만 본다. 기출을 base로 삼거나 고유 수치, 이름, 문항 번호, 보기 문장, 배치를 복사하지 않는다.",
    "조건, 구할 값, 배치 선택을 구분한다. 명시한 관계와 단위를 모두 지키고 구하는 길이·각·확률·균형값이나 정답을 도판에 표시하지 않는다. 임의의 예를 만들라는 요청이면 서로 모순 없는 값을 정한다. 주어진 발문을 옮길 때는 누락된 조건을 지어내지 않는다.",
    "수학은 파생점·접선·수선·교차를 작도 관계로, 과학은 관찰량·눈금·단위와 실제 연결을, 사회는 자료 대응과 범례·시대·기호를 검산한다. 있는 그대로 가상 자료임을 밝히고 실제 출처와 연도를 지어내지 않는다.",
    "배경은 흰색. 선과 문자는 먹색. 면은 옅은 회색부터. 제목·해설·워터마크는 요청한 경우에만 넣는다. 한 도판에서 같은 기호와 척도를 일관되게 쓰고 표식과 글자를 겹치지 않는다.",
    c.tools.length
      ? "The editor executes the supplied tools locally. Answer with one JSON object containing columns (1 to 3), panels (1 to 6 objects, each with tool, args and a short caption or empty string), summary (one short Korean sentence), done (boolean). Include only input values. The editor computes shared margins, positioning and dependent geometry. Never put coordinates of printed elements, raw figure objects or presets in a tool's args."
      : "",
    c.exclusive
      ? "Use only the advertised tools. Never return base, figure or patch. For missing essential information return panels:[], columns:1, done:true with the needed clarification in summary."
      : "If the tools cannot express a requested condition, use a native patch instead. Do not mix panels with patch. Never use base.",
  ]
    .filter(Boolean)
    .join("\n");
}
export function toolGuide(c: Creation) {
  const lines = [
    "창작 도구 · choose only tools fitting the actual request. ? denotes an optional input; omitted options use the stated default. These are executable examples of syntax, not facts.",
  ];
  for (const id of c.tools) {
    const t = authorTool(id)!;
    lines.push(id + " · " + t.title + " (" + t.topic + ") " + t.description);
    const specs = Object.entries(t.fields).map(
      ([k, f]) => k + "=" + describeField(f) + (f.optional ? " default " + JSON.stringify(f.sample) : ""),
    );
    lines.push("args: " + specs.join("; "));
    lines.push("Example brief: " + t.example);
    lines.push(
      id +
        " → " +
        JSON.stringify({
          columns: 1,
          panels: [{...exampleCall(t), caption: ""}],
          summary: t.title + " 도판을 만들었습니다.",
          done: false,
        }),
    );
  }
  lines.push(
    'For a comparison repeat the calls in reading order with captions "(가)", "(나)" if requested. Use empty captions otherwise. Do not substitute example values for supplied data.',
  );
  return lines.join("\n");
}

function fieldSchema(f: Field): Record<string, unknown> {
  const description = f.label + (f.optional ? " (생략 시 " + JSON.stringify(f.sample) + ")" : "");
  const size = {minItems: f.min, maxItems: f.max};
  const num = {type: "number"};
  switch (f.kind) {
    case "choice":
      return {type: "string", enum: Object.keys(f.options!), description};
    case "flag":
      return {type: "boolean", description};
    case "text":
      return {type: "string", description};
    case "names":
      return {type: "array", items: {type: "string"}, ...size, description};
    case "numbers":
      return {type: "array", items: num, ...size, description};
    case "rows":
      return {
        type: "array",
        items: {
          type: "array",
          items: num,
          ...(f.columns ? {minItems: f.columns, maxItems: f.columns} : {minItems: 1, maxItems: 16}),
        },
        ...size,
        description,
      };
    default:
      return {type: f.kind, minimum: f.min, maximum: f.max, description};
  }
}
const closed = (properties: Record<string, unknown>) => ({
  type: "object",
  properties,
  required: Object.keys(properties),
  additionalProperties: false,
});
function schema(t: Tool) {
  return closed({
    tool: {type: "string", enum: [t.id]},
    args: closed(Object.fromEntries(Object.entries(t.fields).map(([k, f]) => [k, fieldSchema(f)]))),
    caption: {type: "string"},
  });
}
export function creativeSchema(c: Creation) {
  const tools = c.tools.map((id) => schema(authorTool(id)!));
  return {
    columns: {type: "integer", minimum: 1, maximum: 3},
    panels: {type: "array", items: tools.length === 1 ? tools[0] : {anyOf: tools}, minItems: 0, maxItems: 6},
    summary: {type: "string"},
    done: {type: "boolean"},
  };
}

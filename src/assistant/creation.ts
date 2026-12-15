import {authorTool, candidates} from "../authoring/catalog.js";
import {describeField} from "../authoring/fields.js";
import {exampleCall} from "../authoring/model.js";
import type {Creation} from "./creation-wire.js";
export {type Creation, validCreation, creativeSchema, creativeInstructions} from "./creation-wire.js";

const themed =
  /창작|신작|자작|발문|새(?:로운|로)?(?:문항|문제|예제|소재|도판|자료)|기출(?:을|은)?(?:사용하지|쓰지|없이)|독창|출제용/;
const reproduce = /재현|복원|똑같|동일하게|그대로|기출(?:을|의)?(?:수정|고쳐)|\b20\d\d[\s-]*(?:CSAT|JUN|SEP)\b/i;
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
  const exclusive=explicit&&tools.length===1&&!hasSource&&!/(?:및|추가로|첨부|복합|함께|지도|사진|서술|설명문|보기까지)/.test(q)
  return {...selection,tools,...(exclusive&&{exclusive:true})};
}
export function toolGuide(c: Creation) {
  const lines = [
    "문항 조건으로 요소 만들기 · choose only tools fitting the actual request. ? denotes an optional input; omitted options use the stated default. These are executable examples of syntax, not facts.",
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

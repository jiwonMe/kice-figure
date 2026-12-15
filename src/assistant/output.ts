import {creativeSchema} from "./creation-wire.js";
import {noteFields} from "../illustration/note-protocol.js";
import type {ModelRequest} from "./protocol.js";

export const outputModes = ["auto", "structured", "json", "text"] as const;
export type OutputMode = (typeof outputModes)[number];
export type Output = Exclude<OutputMode, "auto">;

export function outputMode(model: string, setting: OutputMode, official: boolean): Output {
  if (setting !== "auto") return setting;
  // Arbitrary compatible hosts often reject extra request fields. Never probe
  // the model or silently replay a request to discover its capabilities.
  if (!official) return "text";
  if (/^gpt-4o-2024-05-13$/i.test(model)) return "json";
  if (
    /^(?:gpt-(?:4o(?:-mini)?|4\.1|[5-9](?:\.\d+)?)|o[34])(?:-|$)/i.test(model) &&
    !/(?:realtime|audio|image|transcrib|tts|search-preview|deep-research)/i.test(model)
  )
    return "structured";
  return "text";
}

const field = {type: "string"};
type Properties = Record<string, unknown>;
const object = (properties: Properties) => ({
  type: "object",
  properties,
  required: Object.keys(properties),
  additionalProperties: false,
});
const strict = (name: string, properties: Properties) => ({
  type: "json_schema" as const,
  name,
  strict: true,
  schema: object(properties),
});
export const validLabelPath = (s: unknown): s is string =>
  typeof s === "string" &&
  s.length <= 280 &&
  /^\/marks\/\d+\/(?:[\w.-]+\/)*(?:text|label|title|caption|numerator|denominator)(?:\/value)?$/.test(s);

/** A bounded output grammar for closed tasks. In a general diagram a patch
 * value may be any native object or array. Preserve these as real JSON,
 * never escaped strings; the editor validates the fully expanded document. */
export function answerFormat(r: ModelRequest, mode: Output) {
  if (mode === "text") return;
  if (r.stage === "object-design" && mode === "structured" && r.mode === "review")
    return strict("object_review", {
      edits: {
        type: "array",
        maxItems: 12,
        items: object({path: field, value: {anyOf: [field, {type: "number"}, {type: "boolean"}]}}),
      },
    });
  if (r.stage === "object-design") return {type: "json_object" as const};
  if (mode === "structured") {
    if (r.stage === "image-notes") return strict("figure_annotations", noteFields(r));
    if (r.stage === "image-query") {
      const count = r.attachments.length;
      return strict("figure_search", {queries: {type: "array", items: field, minItems: count, maxItems: count}});
    }
    if (r.creation?.exclusive) return strict("figure_composition", creativeSchema(r.creation));
    if (r.stage === "compose" && !r.blank && r.labelPaths?.length) {
      return strict("figure_labels", {
        patch: {
          type: "array",
          maxItems: 160,
          items: object({
            op: {type: "string", enum: ["replace"]},
            path: {type: "string", enum: r.labelPaths},
            value: field,
          }),
        },
        summary: field,
        done: {type: "boolean"},
      });
    }
  }
  return {type: "json_object" as const};
}
export type AnswerFormat = ReturnType<typeof answerFormat>;

import type {FigureMark} from "../types.js";
import {readFields, type Fields, type Input, type Value} from "./fields.js";

export const subjects = {math: "수학", science: "과학탐구", social: "사회탐구"} as const;
export type Subject = keyof typeof subjects;
export type Panel = {width: number; height: number; marks: FigureMark[]; checks?: string[]; warnings?: string[]};
export type Call = {tool: string; args: Record<string, Value>; caption?: string};
export type Plan = {panels: Call[]; columns: number};
export type ToolInfo = {
  id: string;
  title: string;
  subject: Subject;
  topic: string;
  description: string;
  example: string;
  scenario?: Call["args"];
  match: RegExp;
};
/** Geometric extents for values driven by a slider. These are kept out
 * of serialized calls, user-supplied arguments and assistant contracts. */
export type SliderBounds = Readonly<Record<string, {min: number; max: number} | undefined>>;
export type Tool = ToolInfo & {
  fields: Fields;
  prepare: (input: unknown, bounds?: SliderBounds) => {args: Call["args"]; paint: (others: Call[]) => Panel};
};
export function defineTool<F extends Fields>({
  fields,
  draw,
  ...info
}: ToolInfo & {
  fields: F;
  draw: (input: Input<F>, peers: ReadonlyArray<Readonly<Input<F>>>, bounds: SliderBounds) => Panel;
}): Tool {
  return {
    ...info,
    fields,
    prepare(raw, bounds = {}) {
      const args = readFields(fields, raw);
      // Peers have already been decoded by this exact tool. Share data, not marks.
      return {
        args,
        paint: (others) =>
          draw(
            args,
            others.filter((c) => c.tool === info.id).map((c) => c.args as Input<F>),
            bounds,
          ),
      };
    },
  };
}
export function exampleCall(t: Tool): Call {
  return {
    tool: t.id,
    args: {
      ...Object.fromEntries(Object.entries(t.fields).map(([k, v]) => [k, structuredClone(v.sample)])),
      ...structuredClone(t.scenario),
    },
  };
}
export const clean = (n: number) => Math.round(n * 1e6) / 1e6;
export function textLabel(text: string, x: number, y: number, fontSize = 18, name = "그림 기호"): FigureMark {
  return {
    type: "text",
    name,
    encode: {
      update: {
        x: {value: clean(x)},
        y: {value: clean(y)},
        text: {value: text},
        align: {value: "center"},
        baseline: {value: "middle"},
        fontSize: {value: fontSize},
        font: {value: "kice:gothic"},
        fill: {value: "#111111"},
      },
    },
  };
}

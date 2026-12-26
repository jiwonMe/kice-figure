import {z} from "zod";

export const layer = z.string().max(160).regex(/^(?:0|[1-9]\d*)(?:\.(?:0|[1-9]\d*))*$/);
const path = z.string().min(2).max(550).regex(/^\//);
const step = z.union([
  z.strictObject({op: z.enum(["add", "replace"]), path, value: z.unknown().nonoptional()}),
  z.strictObject({op: z.literal("remove"), path}),
]);
export const change = z.union([
  z.strictObject({patch: z.array(step).min(1).max(160)}),
  z.strictObject({command: z.enum(["duplicate", "delete", "group", "ungroup", "front", "back", "up", "down"]),
    layers: z.array(layer).min(1).max(256), offset: z.strictObject({x: z.number(), y: z.number()}).optional()}),
]).describe("Either {patch:[{op:'replace',path:'/marks/0/text',value:'A'}]} or {command:'duplicate',layers:['0'],offset:{x:20,y:0}}. Use add at /marks/- with a preset to insert. Re-inspect after structural edits.");
export const canvasEdit = z.strictObject({revision: z.uuid(), change});

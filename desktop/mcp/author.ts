import {createObject, type ObjectKind} from "../../editor/objects.js";
import {expandMark} from "../../src/assistant/patch.js";
import {elements, traceHelp} from "./elements.js";

export type Composition = {
  page: {width: number; height: number};
  elements: Record<string, unknown>[];
  description?: string;
  allowPrimitives?: boolean;
};

export function compose({page, elements: entries, description, allowPrimitives}: Composition) {
  const create = (id: string, at?: {x: number; y: number}) =>
    elements.has(id) ? createObject(id as ObjectKind, page, 0, at) : undefined;
  const marks = entries.map(raw => {
    if (!allowPrimitives && !("preset" in raw) && (typeof raw.type !== "string" || ["path", "image", "arrowhead"].includes(raw.type)))
      throw Error(traceHelp);
    return expandMark(raw, create, page);
  });
  return {figureVersion: 1, page, ...(description && {description}), marks};
}

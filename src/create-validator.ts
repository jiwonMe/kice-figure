import {Ajv} from "ajv";
import schema from "kice-figure/schema/figure-v1.schema.json" with {type: "json"};
import type {FigureSpec} from "./types.js";

// The desktop build substitutes a precompiled validator so the renderer
// does not need permission to generate executable JavaScript from strings.
export function createValidator() {
  return new Ajv({inlineRefs: false, ownProperties: true, strictTuples: false}).compile<FigureSpec>(schema);
}

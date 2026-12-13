import {Ajv, type ErrorObject, type ValidateFunction} from "ajv";
import schema from "kice-figure/schema/figure-v1.schema.json" with {type: "json"};
import type {FigureSpec} from "./types.js";

let validate: ValidateFunction<FigureSpec> | undefined;

function problem(error: ErrorObject): string {
  const path = error.instancePath.split("/").slice(1).map(key => key.replace(/~1/g, "/").replace(/~0/g, "~"));
  const property = error.params.missingProperty ?? error.params.additionalProperty;
  if (property !== undefined) path.push(property);
  const location = path.reduce((out, key) => /^\d+$/u.test(key)
    ? out + "[" + key + "]" : out + (out ? "." : "") + key, "");
  const message = error.keyword === "required" ? "is required"
    : error.keyword === "false schema" || error.keyword === "additionalProperties" ? "is not supported here"
    : error.message;
  return (location || "$") + " " + message;
}

export class FigureSchemaError extends TypeError {}

/** Throws a path-qualified TypeError if the authoring document fails its JSON Schema. */
export function assertFigureSchema(figure: unknown): FigureSpec {
  validate ??= new Ajv({inlineRefs: false, ownProperties: true, strictTuples: false}).compile<FigureSpec>(schema);
  if (!validate(figure)) {
    // Native Vega unions may report several alternatives; the deepest
    // concrete problem points at the offending input inside the array/object.
    const errors = validate.errors ?? [];
    const specific = errors.filter(e => !["if", "oneOf", "anyOf"].includes(e.keyword));
    const error = specific.reduce((a, b) => b.instancePath.length > a.instancePath.length ? b : a,
      specific[0] ?? errors[0]);
    throw new FigureSchemaError(problem(error));
  }
  return figure;
}

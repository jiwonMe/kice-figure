import type {Source} from "../source.js";
import {keyOf, type Input} from "./inputs.js";

/** Translation of AB and BC is one change of A, B and C. An additional
 * explicit selection of B must neither override nor double its motion.
 * Build one solve column per connected group and expand to literal
 * coordinates only at the ClassGeo boundary. X and Y are independent. */
export function coupledInputs(source: Source, raw: Input[]) {
  const unique = [...new Map(raw.map((v) => [keyOf(v), v])).values()];
  const pairs = unique.filter((v) => v.peer);
  if (!pairs.length) return {inputs: unique, fields: unique, expand: (v: number[]) => v};
  const members = new Map<string, Set<string>>();
  for (const v of pairs) {
    const a = v.owner + "." + v.field,
      b = v.peer + "." + v.field;
    const group = new Set([...(members.get(a) ?? [a]), ...(members.get(b) ?? [b])]);
    for (const key of group) members.set(key, group);
  }
  const inputs: Input[] = [],
    fields: Input[] = [];
  const columns: number[] = [];
  // Handle each translation before considering standalone coordinates.
  for (const v of [...pairs, ...unique.filter((q) => !q.peer)]) {
    const group = members.get(v.owner + "." + v.field);
    if (!v.peer && group) continue;
    if (v.peer && !group?.size) continue;
    const index = inputs.push(v) - 1;
    fields.push({...v, peer: undefined});
    columns.push(index);
    if (group) {
      for (const key of group) {
        const id = key.split(".")[0];
        if (id === v.owner) continue;
        const value = +source.byId.get(id)!.positional[v.field === "x" ? 0 : 1];
        fields.push({owner: id, field: v.field, value});
        columns.push(index);
      }
      group.clear();
    }
  }
  const expand = (values: number[]) =>
    fields.map((q, i) => {
      const k = columns[i],
        variable = inputs[k];
      if (q.owner === variable.owner) return values[k];
      const delta = values[k] - variable.value;
      return delta ? Number((q.value + delta).toPrecision(14)) : q.value;
    });
  return {inputs, fields, expand};
}

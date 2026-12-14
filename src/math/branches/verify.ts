import {arrangeLabels} from "../arrange.js";
import {chooseBranch, type Branches} from "./edit.js";
import {readSource} from "../source.js";
import {renderMathSync} from "../render.js";
import type {MathDiagramMark} from "../types.js";

/** A real root may invalidate an object downstream. Check the whole
 * construction locally, before suggesting any choices to an assistant.
 * Keep the option order identical to the point menu, including holes. */
export function verifyBranches(mark: MathDiagramMark, id: string, b: Branches): Branches {
  const source = readSource(mark.dsl);
  const options = b.options.map((site) => {
    if (site.index === b.current) return site;
    try {
      const dsl = chooseBranch(source, id, site.index, site.peer);
      const moved = {...mark, dsl};
      const draft = renderMathSync(moved);
      const label = source.notes.get(id);
      if (
        !site.peer &&
        label?.fields.label &&
        !label.fields.labelOffset &&
        draft.scene.warnings.some((w) => w.code === "SNG-W01" && w.objectId === label.id)
      ) {
        const next = arrangeLabels(moved, draft, [id]);
        if (next.dsl !== dsl) {
          const fields = readSource(next.dsl).notes.get(id)?.fields;
          if (fields?.labelPosition)
            return {...site, placement: {labelPosition: fields.labelPosition, labelDistance: fields.labelDistance}};
        }
      }
      return site;
    } catch {
      return {...site, blocked: true as const};
    }
  });
  return {...b, options};
}

import type {Mark} from "vega";

/** Share a single geographic clip across consecutive overlays while preserving
 * paint order. An empty string means open water. A missing mask means a grid. */
export function landLayer(land?: string) {
  const marks: Mark[] = [];
  let clipped: Mark[] | undefined;
  return {
    marks,
    paint(onLand: boolean) {
      if (!onLand || land === undefined) {
        clipped = undefined;
        return marks;
      }
      if (!land) return;
      if (!clipped) {
        clipped = [];
        marks.push({type: "group", clip: {path: {signal: JSON.stringify(land)}}, marks: clipped});
      }
      return clipped;
    },
  };
}

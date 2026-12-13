// The library and command line render synchronously. Vite substitutes the
// editor store to fetch this geometry only on the first Korean river layer.
import shapes from "./data/korea-river-shapes.json" with {type: "json"};
export function riverShapes(id: string): string[][] {
  const source: Record<string, string[][]> = shapes;
  return source[id];
}

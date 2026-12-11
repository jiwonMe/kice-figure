import "vega";

// Vega 6 exports these helpers at runtime but omits them from vega-typings.
declare module "vega-typings" {
  export const Marks: Record<string, unknown>;
  export function splitAccessPath(path: string): string[];
}

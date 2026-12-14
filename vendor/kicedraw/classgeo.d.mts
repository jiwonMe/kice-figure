/** Public synchronous API of the pinned KICEDraw Playground ESM build. */
type Issue = {code: string; line: number; objectId?: string; message: string};
type Options = {
  outputWidthMm: number;
  printPreset: "suneung" | "default";
  includeBackground?: boolean;
  hatchAsLines?: boolean;
  padding?: number;
};
/** Validate a packaged SVG using the public engine's Upmath path parser. */
export function registerPrintFormula(formula: string, source: string): {viewBox: string; body: string};
export class MissingFormula extends Error {
  readonly formula: string;
}
export function checkSuneungDslAsync(source: string, options: Options): Promise<ReturnType<typeof checkSuneungDsl>>;
export function exportSvgFromStringAsync(
  source: string,
  options: Options,
): Promise<ReturnType<typeof exportSvgFromString>>;
export function checkSuneungDsl(
  source: string,
  options: Options,
): {
  ok: boolean;
  objectCount: number;
  errors: Issue[];
  warnings: Issue[];
};
export function exportSvgFromString(
  source: string,
  options: Options,
): {
  svg: string;
  /** Included by the verified local adapter. Omitted for an empty sheet. */
  viewport?: {centerX: number; centerY: number; scale: number};
  width: number;
  height: number;
  widthMm: number;
  heightMm: number;
};

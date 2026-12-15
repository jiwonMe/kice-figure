/** Map place names can use a different print face from anonymous exam letters. */
export const captionFonts = ["gothic", "gothic-native", "serif", "math"] as const;
export interface MapCaptionStyle {
  labelFont?: (typeof captionFonts)[number];
  /** Baseline-to-baseline distance as a multiple of the type size. */
  labelLeading?: number;
}
export function captionFace({labelFont}: MapCaptionStyle) {
  return labelFont ? (`kice:${labelFont}` as const) : undefined;
}
export const lineStep = (q: MapCaptionStyle, size: number) => size * (q.labelLeading ?? 1.12);

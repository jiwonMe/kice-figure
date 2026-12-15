/** Korea map detail linked to a geographic location. x/y are the centre of
 * the printed circle, in frame units. The source follows pan and zoom. */
export type MapLens = {
  lon: number;
  lat: number;
  x: number;
  y: number;
  radius: number;
  zoom: number;
  frameWidth?: number;
  linkWidth?: number;
  dash?: number[];
  links?: "tangent" | "center" | "none";
  sourceFrame?: boolean;
  labels?: boolean;
};
export type LensPart = "lensSource" | "lensMove" | "lensPan" | "lensRadius" | "lensZoom";
export const lensPart = (part: string): part is LensPart => part.startsWith("lens");

import type {Mark} from "vega";
export interface MapScaleBar {
  x: number;
  y: number;
  km: number;
  fontSize?: number;
  strokeWidth?: number;
}

const val = <const T>(value: T) => ({value});
export function roundDistance(km: number) {
  const power = Math.pow(10, Math.floor(Math.log10(Math.max(0.001, km))));
  return +[1, 2, 2.5, 5, 10]
    .map((x) => power * x)
    .sort((a, b) => Math.abs(km - a) - Math.abs(km - b))[0]
    .toFixed(3);
}

export function scaleRect({x, y, km, fontSize: s = 15}: MapScaleBar, width: number) {
  return {x: x - 0.36 * s, y: y - 1.27 * s, width: width + s * (2.05 + 0.25 * String(km).length), height: 1.4 * s};
}
export function scaleMarks({x, y, km, fontSize: s = 15, strokeWidth: sw = 1.15}: MapScaleBar, width: number): Mark[] {
  const x2 = x + width;
  const tick = s * 0.36;
  const text = (x: number, label: string, align: "center" | "left" = "center"): Mark => ({
    type: "text",
    encode: {
      update: {
        x: val(x),
        y: val(y - s * 0.72),
        fontSize: val(s),
        text: val(label),
        align: val(align),
        baseline: val("middle"),
        fill: val("#111111"),
        font: val("kice:math"),
      },
    },
  });
  return [
    {
      type: "path",
      encode: {
        update: {
          path: val("M" + x + "," + (y - tick) + "V" + y + "H" + x2 + "V" + (y - tick)),
          fill: val("transparent"),
          stroke: val("#111111"),
          strokeWidth: val(sw),
        },
      },
    },
    text(x, "0"),
    text(x2, String(km)),
    text(x2 + s * (String(km).length * 0.25 + 0.13), "km", "left"),
  ];
}

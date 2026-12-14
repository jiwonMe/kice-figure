import type {Mark} from "vega";
export interface MapScaleBar {
  x: number;
  y: number;
  km: number;
  fontSize?: number;
  strokeWidth?: number;
  framed?: boolean;
  /** One distance printed above the whole bar, for small diagrams. */
  compact?: boolean;
}

const val = <const T>(value: T) => ({value});
export function roundDistance(km: number) {
  const power = Math.pow(10, Math.floor(Math.log10(Math.max(0.001, km))));
  return +[1, 2, 2.5, 5, 10]
    .map((x) => power * x)
    .sort((a, b) => Math.abs(km - a) - Math.abs(km - b))[0]
    .toFixed(3);
}

export function scaleRect({x, y, km, compact, fontSize: s = 15}: MapScaleBar, width: number) {
  if (compact) {
    const w = Math.max(width + s * 0.24, s * (1.75 + String(km).length * 0.51));
    return {x: x + (width - w) / 2, y: y - s * 1.27, width: w, height: 1.4 * s};
  }
  return {x: x - 0.36 * s, y: y - 1.27 * s, width: width + s * (2.05 + 0.25 * String(km).length), height: 1.4 * s};
}
export function scaleMarks(bar: MapScaleBar, width: number): Mark[] {
  const {x, y, km, fontSize: s = 15, strokeWidth: sw = 1.15} = bar;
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
  const marks: Mark[] = [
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
    ...(bar.compact
      ? [text((x + x2) / 2, String(km) + " km")]
      : [text(x, "0"), text(x2, String(km)), text(x2 + s * (String(km).length * 0.25 + 0.13), "km", "left")]),
  ];
  if (bar.framed) {
    const rect = scaleRect(bar, width);
    const gap = s * 0.26;
    marks.unshift({
      type: "rect",
      encode: {
        update: {
          x: val(rect.x - gap),
          y: val(rect.y - gap),
          width: val(rect.width + gap * 2),
          height: val(rect.height + gap * 2),
          stroke: val("#111111"),
          strokeWidth: val(sw * 0.63),
          fill: val("#ffffff"),
        },
      },
    });
  }
  return marks;
}

import { t } from "../i18n/index.js";
import type {SignalAxis, SignalPlotMark, SignalTrace, SignalTick} from "../charts/signal-types.js";
import type {OffsetLabel} from "../graphics/diagram-label.js";
import {ensure} from "./fields.js";
import {clean, type Panel} from "./model.js";

export const label = (text: string, dx?: number, dy?: number, fontSize?: number): OffsetLabel => ({
  text,
  ...(dx !== undefined && {dx}),
  ...(dy !== undefined && {dy}),
  ...(fontSize && {fontSize}),
});
export const tick = (at: number, text = String(clean(at))): SignalTick => ({at, label: label(text)});
export function plot(
  name: string,
  x: Omit<SignalAxis, "unit">,
  y: Omit<SignalAxis, "unit">,
  series: SignalTrace[],
  opts: Partial<SignalPlotMark> = {},
  w = 332,
  h = 214,
): Panel {
  const dx = x.max - (x.min ?? 0),
    dy = y.max - (y.min ?? 0);
  ensure(dx > 0 && dy > 0, t('자료의 가로축과 세로축 범위를 확인하세요.'));
  const unitX = w / dx,
    unitY = h / dy;
  const left = 68,
    top = 35;
  const m: SignalPlotMark = {
    type: "signalPlot",
    name,
    x: clean(left - (x.min ?? 0) * unitX),
    y: clean(top + y.max * unitY),
    xAxis: {unit: unitX, headSize: 8, tickLength: 5, ...x},
    yAxis: {unit: unitY, headSize: 8, tickLength: 5, ...y},
    origin: label("0", -10, 13),
    fontSize: 18,
    strokeWidth: 1.3,
    series,
    ...opts,
  };
  return {width: left + w + 61, height: top + h + 47, marks: [m]};
}

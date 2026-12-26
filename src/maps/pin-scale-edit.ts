import { t as tr } from "../i18n/index.js";
import type {MapObject} from "./map-places.js";
import type {PinScale, PinBand} from "./pin-scale.js";
import {niceStep} from "../charts/numeric-axis.js";
import {compact} from "../charts/axis-break.js";

export type ScaleMode = PinScale["mode"];
/** Only unlabelled application defaults are derived; never assign observations to map pins. */
export function makePinScale(m: MapObject, mode: ScaleMode): PinScale {
  const all = m.pins ?? [];
  const old = m.pinScale;
  if (old?.mode === mode) return old;
  const fs = Math.min(m.width / 14, m.height / 10, m.fontSize ?? (m.type === "koreaMap" ? 18 : 24));
  const max = Math.max(0, ...all.map((p) => p.value ?? 0));
  const order = Math.max(0, ...all.map((p) => p.band ?? 0));
  const style = old
    ? {legend: old.legend, strokeWidth: old.strokeWidth}
    : {legend: {fontSize: Math.max(5, fs * 0.69)}, strokeWidth: Math.max(0.45, fs * 0.046)};
  const r = compact(Math.max(fs * 0.83, 1));
  if (mode === "area") {
    if (order) throw Error(tr('구간 번호만 있는 지점에 값을 입력한 뒤 비례원으로 바꾸세요.'));
    return {...style, mode, referenceValue: max || 100, referenceRadius: r};
  }
  const n = Math.max(3, order);
  const step = max ? niceStep((max / n) * 5) : order ? 1 : 50;
  const interval = Number.isFinite(step * n) && step > 0 ? step : Math.max(Number.MIN_VALUE, max / n);
  const bands: PinBand[] = Array.from({length: n}, (_, i) => {
    const t = i / (n - 1);
    const c = Math.round(255 - 180 * t)
      .toString(16)
      .padStart(2, "0");
    return {
      min: compact(i * interval),
      radius: Math.round(r * (0.35 + t * 0.65) * 100) / 100,
      fill: "#" + c.repeat(3),
      ...(!max && order && {label: i + 1 + "구간"}),
    };
  });
  return {...style, mode, bands};
}

export function updateBands(s: Extract<PinScale, {mode: "bands"}>, n: number): PinScale {
  const list = s.bands;
  if (n < 1 || n > 9 || n === list.length) return s;
  if (n < list.length) return {...s, bands: list.slice(0, n)};
  const bands = list.slice();
  while (bands.length < n) {
    const last = bands.at(-1)!;
    const interval = bands.length === 1 ? 50 : last.min - bands.at(-2)!.min;
    bands.push({...last, label: undefined, min: compact(last.min + interval), radius: compact(last.radius * 1.25)});
  }
  return {...s, bands};
}

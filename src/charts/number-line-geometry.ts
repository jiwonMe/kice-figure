import { t } from "../i18n/index.js";
import type {NumberLineMark, NumberPointKind} from "./number-line-types.js";
import type {DiagramPoint} from "../graphics/diagram-types.js";
import type {OffsetLabel} from "../graphics/diagram-label.js";
import {withTextOrigin} from "../print/text-source.js";

export const cleanValue = (n: number) => Number(n.toPrecision(10));
export const valueText = (n: number, powers = false) =>
  powers ? (n === 0 ? "1" : "10^{" + String(cleanValue(n)).replace("-", "−") + "}") : String(cleanValue(n));
export function pointSize(kind: NumberPointKind, fs: number) {
  return fs * (kind === "tick" ? 0.56 : kind === "minor" ? 0.3 : 0.192);
}
export function numberLineLayout(m: NumberLineMark) {
  const {length, min = 0, max, vertical = false, fontSize: fs = 22, strokeWidth: sw = 1.35} = m;
  if (!(max > min) || !(length > 0) || !Number.isFinite(length / (max - min)))
    throw new RangeError(t('수직선의 최댓값과 길이를 확인하세요.'));
  const unit = length / (max - min);
  const p = (u: number, v = 0): DiagramPoint => (vertical ? {x: v, y: -u} : {x: u, y: v});
  const at = (a: number, v = 0) => p((a - min) * unit, v);
  const project = (x: number, y: number) => (vertical ? {u: -y, v: x} : {u: x, v: y});
  const value = (x: number, y: number) => cleanValue(min + project(x, y).u / unit);
  const auto = (label: OffsetLabel | undefined, n: number) => {
    if (!label?.text.includes("{value}")) return label;
    return withTextOrigin(label, {...label, text: label.text.replaceAll("{value}", valueText(n, m.powers))});
  };
  const points = (m.points ?? []).map((point, i) => {
    const {kind = "dot", side = "both"} = point;
    const mark = kind === "dot" || kind === "open";
    const size = point.size ?? pointSize(kind, fs);
    const center = at(point.at);
    const dir = side === "before" ? -1 : side === "after" ? 1 : 0;
    const a = at(point.at, ((dir - 1) * size) / 2),
      b = at(point.at, ((dir + 1) * size) / 2);
    const label = auto(point.label, point.at);
    const gap = mark ? -fs * 0.9 : (dir === -1 ? -1 : 1) * (fs * 0.68 + size * (dir ? 1 : 0.5));
    return {i, point, center, a, b, size, kind, mark, label, delta: p(0, gap)};
  });
  const spans = (m.spans ?? []).map((span, i) => {
    const {from, to, offset, kind = "interval", zoom} = span;
    if (!(to > from) || (zoom && !(zoom.to > zoom.from))) throw new RangeError(t('구간의 끝값이 시작값보다 커야 합니다.'));
    const sign = offset > 0 ? 1 : -1;
    const h = span.thickness ?? fs * (kind === "interval" ? 0.37 : kind === "bars" || kind === "box" ? 1.36 : 0.49);
    const center = at((from + to) / 2, offset);
    const edge = kind === "bars" || kind === "box" ? h / 2 : 0;
    const a = at(from, offset),
      b = at(to, offset);
    const left = at(from, offset - h / 2),
      right = at(to, offset + h / 2);
    const connectors =
      zoom &&
      [from, to].map((v, index) => ({
        a: at(v, offset + Math.sign(zoom.offset - offset) * edge),
        b: at(index ? zoom.to : zoom.from, zoom.offset),
      }));
    const gap = edge ? 0 : sign * ((kind === "bracket" ? h : 0) + 0.8 * fs);
    const delta = p(0, gap);
    return {i, span, center, a, b, left, right, h, sign, kind, connectors, delta, spanSize: (to - from) * unit};
  });
  const end = at(max);
  const titleDelta = vertical ? {x: 0, y: -fs * 1.06} : {x: -fs * 2.1, y: fs * 1.45};
  const origin = auto(m.origin, min);
  const originDelta = p(0, (m.cap ?? 0) / 2 + fs * 0.63);
  return {unit, p, at, project, value, min, max, fs, sw, points, spans, end, titleDelta, origin, originDelta, vertical};
}

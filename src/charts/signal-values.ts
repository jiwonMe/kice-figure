import type {DiagramPoint} from "../graphics/diagram-types.js";
import type {OffsetLabel} from "../graphics/diagram-label.js";
import type {SignalPointStyle} from "./signal-types.js";
import {withTextOrigin} from "../print/text-source.js";

/** Keep coordinates live while preserving the editable template behind the printed label. */
export function plotValue(text: string, p: DiagramPoint) {
  return text.replaceAll("{x}", String(+p.x.toPrecision(5))).replaceAll("{y}", String(+p.y.toPrecision(5)));
}
export function printSignalPoint<T extends DiagramPoint & SignalPointStyle>(k: T): T {
  function label(a?: OffsetLabel) {
    if (!a || !/\{[xy]\}/.test(a.text)) return a;
    return withTextOrigin(a, {...a, text: plotValue(a.text, k)});
  }
  if (!k.label && !k.xGuide?.label && !k.yGuide?.label) return k;
  const q = {...k};
  if (k.label) q.label = label(k.label);
  if (k.xGuide?.label) q.xGuide = {...k.xGuide, label: label(k.xGuide.label)};
  if (k.yGuide?.label) q.yGuide = {...k.yGuide, label: label(k.yGuide.label)};
  return q;
}

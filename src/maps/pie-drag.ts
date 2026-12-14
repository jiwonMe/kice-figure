import type {MapObject} from "./map-places.js";
import {mapRound, type MapPoint} from "./map-edit.js";
import {pinIndex} from "./map-labels.js";
import {chartRadius, pieLayout} from "./pie-geometry.js";
import {pieHole} from "./pin-pie.js";
import {changePies, resizePie, rotatePie} from "./pie-edit.js";
import {pinProjector} from "./pin-coordinates.js";
import {detailMap} from "./world-enlargement.js";
import {radialAngle, signedTurn} from "../charts/radial-geometry.js";
import {resizeSlice} from "../charts/radial-edit.js";
import type {MapTarget} from "./map-drag.js";

export function dragPie(
  m: MapObject,
  hit: MapTarget,
  a: MapPoint,
  b: MapPoint,
  ids: string[],
  shift: boolean,
  alt: boolean,
): MapObject {
  const {id, part, tip} = hit;
  const style = m.pieStyle;
  if (!style) return m;
  const dx = b.x - a.x,
    dy = b.y - a.y;
  const offset = (x: number, y: number) => ({
    dx: mapRound(x + (shift && Math.abs(dy) > Math.abs(dx) ? 0 : dx)),
    dy: mapRound(y + (shift && Math.abs(dx) >= Math.abs(dy) ? 0 : dy)),
  });
  const snap = (n: number, step: number) => (shift ? mapRound(Math.round(n / step) * step) : mapRound(n));
  if (part === "pieKey" && style.legend) {
    const l = style.legend;
    const v = offset(l.x, l.y);
    return {...m, pieStyle: {...style, legend: {...l, x: v.dx, y: v.dy}}};
  }
  const pin = m.pins?.[pinIndex(id)];
  const p = pin?.pie;
  if (!p || !pin) return m;
  const selected = ids.includes(id) ? ids : [id];
  if (part === "pie") return changePies(m, selected, (q) => ({...q, ...offset(q.dx, q.dy)}));
  const r = chartRadius(style, p);
  if (part === "pieHole")
    return {...m, pieStyle: {...style, hole: Math.min(0.85, Math.max(0.05, snap(pieHole(style) + dx / r, 0.05)))}};
  const detail = m.type === "worldMap" && hit.detail != null ? m.enlargements?.[hit.detail] : undefined;
  const view = m.type === "worldMap" && detail ? detailMap(m, detail) : m;
  const [x, y] = pinProjector(view)([pin.lon, pin.lat])!;
  const l = pieLayout(style, p, x + (detail?.x ?? 0), y + (detail?.y ?? 0));
  const relative = (q: MapPoint) => ({x: q.x - l.center.x, y: q.y - l.center.y});
  const v = relative(a),
    w = relative(b);
  const turn = signedTurn(radialAngle(v), radialAngle(w));
  if (part === "pieRadius") {
    const change = Math.hypot(w.x, w.y) - Math.hypot(v.x, v.y);
    return changePies(m, selected, (q) => resizePie(style, q, snap(chartRadius(style, q) + change, 5)));
  }
  if (part === "pieAngle")
    return changePies(m, selected, (q) => rotatePie(q, snap(signedTurn(0, (q.start ?? 0) + turn), 15)));
  const j = l.arcs.findIndex((q) => q.index === tip);
  if (j < 0) return m;
  if (part === "pieEdge" && j > 0) {
    const prev = l.arcs[j - 1];
    const delta = shift ? Math.round((prev.share * 360 + turn) / 18) * 18 - prev.share * 360 : turn;
    const values = resizeSlice({slices: l.arcs.map((q) => q.s)}, j, delta, 360);
    return changePies(m, [id], (q) => {
      const slices = q.slices.slice();
      for (const k of [j - 1, j]) {
        const i = l.arcs[k].index;
        slices[i] = {...slices[i], value: values[k].value};
      }
      return {...q, slices};
    });
  }
  const label = l.arcs[j].label;
  if (part === "pieValue" && label)
    return changePies(m, [id], (q) => ({
      ...q,
      slices: q.slices.map((t, i) => {
        if (i !== tip) return t;
        const {dx, dy, leader, elbow, ...rest} = t;
        return alt ? rest : {...rest, ...offset(label.dx ?? 0, label.dy ?? 0)};
      }),
    }));
  return m;
}

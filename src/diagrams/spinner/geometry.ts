import {printLabelWidth} from "../../print/typography.js";
import {signature} from "../../print/imprints/imprint.js";
import type {ExamSpinnerMark as Spinner, SpinnerSlice} from "./types.js";

const round = (v: number) => Math.round(v * 1e5) / 1e5;
export const spinnerLimit = 16;
export const bearing = (x: number, y: number) => (Math.atan2(x, -y) * 180) / Math.PI;
export function onDial(r: number, angle: number) {
  const a = (angle * Math.PI) / 180;
  return {x: r * Math.sin(a), y: -r * Math.cos(a)};
}
export const turn = (a: number) => (((a % 360) + 540) % 360) - 180;
export function makeSpinner(x: number, y: number, unit = 1): Spinner {
  return {
    type: "examSpinner",
    x,
    y,
    radius: round(136 * unit),
    angle: -90,
    shadow: round(3 * unit),
    slices: ["배당금\n20만 원 수령", "보험료\n50만 원 납부", "축하금\n30만 원 수령", "대출 이자\n20만 원 납부"].map(
      (text, i) => ({title: "(" + "가나다라"[i] + ")", text}),
    ),
  };
}
function labelBlock(m: Spinner, s: SpinnerSlice, inner: number, span: number, angle: number) {
  const pos = onDial(inner * (span >= 90 ? 0.56 : 0.56 + 0.14 * (1 - span / 90)), angle);
  const x = pos.x + (s.dx ?? 0),
    y = pos.y + (s.dy ?? 0);
  const fs = m.fontSize ?? m.radius * 0.112,
    ts = m.titleSize ?? fs * 1.14;
  const leading = m.leading ?? fs * 1.25;
  const lines = s.text ? s.text.split("\n") : [];
  const head = s.title ? ts : 0,
    body = leading * lines.length;
  const gap = body && head ? fs * 0.36 : 0;
  const width = lines.reduce(
    (w, t) => Math.max(w, printLabelWidth(t, fs)),
    s.title ? printLabelWidth(s.title, ts, "kice:serif") : 0,
  );
  const height = head + gap + body;
  // Keep upright type inside the two radial rules and the circular edge.
  // Fit the *automatic* position so dragging a label never changes its scale.
  function fits(scale: number) {
    const w = (scale * width) / 2 + inner * 0.018,
      h = (scale * height) / 2 + inner * 0.018;
    for (const u of [-w, w])
      for (const v of [-h, h]) {
        const px = pos.x + u,
          py = pos.y + v;
        if (Math.hypot(px, py) > inner || Math.abs(turn(bearing(px, py) - angle)) > span / 2) return false;
      }
    return true;
  }
  let scale = 1;
  if (m.fit !== false && !fits(1)) {
    let lo = 0,
      hi = 1;
    for (let i = 0; i < 12; i++) {
      const mid = (lo + hi) / 2;
      if (fits(mid)) lo = mid;
      else hi = mid;
    }
    scale = Math.max(0.01, lo);
  }
  return {
    x,
    y,
    lines,
    fs: fs * scale,
    ts: ts * scale,
    leading: leading * scale,
    titleY: y - ((body + gap) * scale) / 2,
    textY: y + ((head + gap) * scale) / 2,
    width: width * scale,
    height: height * scale,
    scale,
  };
}
export type SpinnerLabel = ReturnType<typeof labelBlock>;
export function spinnerStyle(q: SpinnerLabel, key: "text" | "title") {
  return key === "text" ? signature("spinner.text", q.fs, q.leading) : signature("spinner.title", q.ts);
}
export function spinnerLayout(m: Spinner) {
  const r = m.radius,
    rim = Math.min(r * 0.3, m.rim ?? r * 0.034),
    inner = r - rim;
  const total = m.slices.reduce((n, s) => n + (s.weight ?? 1), 0);
  const angle = turn(m.angle ?? -90),
    pointer = turn(m.pointer ?? 0);
  let a = angle;
  const sectors = m.slices.map((slice, i) => {
    const start = a;
    a = i === m.slices.length - 1 ? angle + 360 : a + (360 * (slice.weight ?? 1)) / total;
    const end = a,
      mid = (a + start) / 2,
      span = a - start;
    return {
      i,
      slice,
      start,
      end,
      mid,
      span,
      edge: onDial(inner, start),
      next: onDial(inner, end),
      label: labelBlock(m, slice, inner, span, mid),
    };
  });
  return {
    r,
    rim,
    inner,
    angle,
    pointer,
    sectors,
    tip: onDial(r * 0.754, pointer),
    pivot: onDial(r * 1.089, pointer),
    pen: m.strokeWidth ?? r / 146,
  };
}

/** Change only the two sectors beside a dragged divider, including at the seam. */
export function divideSpinner(m: Spinner, i: number, delta: number): Spinner {
  const {sectors} = spinnerLayout(m),
    prev = (i + sectors.length - 1) % sectors.length;
  const a = sectors[prev],
    b = sectors[i];
  const arc = a.span + b.span,
    total = (a.slice.weight ?? 1) + (b.slice.weight ?? 1);
  const limit = Math.min(4, arc * 0.075);
  const ideal = (total * Math.max(limit, Math.min(arc - limit, a.span + delta))) / arc;
  const clamp = (w: number) => Math.max(0.000001, Math.min(1e6, w));
  const weight = clamp(total - clamp(total - ideal));
  const d = (weight / total) * arc - a.span;
  const slices = m.slices.map((s, k) =>
    k === i ? {...s, weight: clamp(total - weight)} : k === prev ? {...s, weight} : s,
  );
  return {...m, slices, ...(i === 0 && {angle: round(turn((m.angle ?? -90) + d))})};
}

export function resizeSpinner(m: Spinner, radius: number): Spinner {
  const k = radius / m.radius;
  const scale = (v?: number) => (v === undefined ? undefined : round(v * k));
  return {
    ...m,
    radius,
    rim: scale(m.rim),
    shadow: scale(m.shadow),
    strokeWidth: scale(m.strokeWidth),
    fontSize: scale(m.fontSize),
    titleSize: scale(m.titleSize),
    leading: scale(m.leading),
    slices: m.slices.map((s) => ({...s, dx: scale(s.dx), dy: scale(s.dy)})),
  };
}

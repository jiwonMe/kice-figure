import type {LayerBox} from "../workspace/layer-geometry.js";

export function resizeBounds(
  box: LayerBox,
  sx: number,
  sy: number,
  dx: number,
  dy: number,
  uniform = false,
  center = false,
): LayerBox {
  const factor = center ? 2 : 1;
  let w = Math.max(1, box.w + sx * dx * factor);
  let h = Math.max(1, box.h + sy * dy * factor);
  if (uniform && box.w > 0 && box.h > 0) {
    const ratio = Math.abs(w - box.w) >= Math.abs(h - box.h) ? w / box.w : h / box.h;
    const scale = Math.max(1 / box.w, 1 / box.h, ratio);
    w = box.w * scale;
    h = box.h * scale;
  }
  return {
    x: box.x + (box.w - w) * (center ? 0.5 : (1 - sx) / 2),
    y: box.y + (box.h - h) * (center ? 0.5 : (1 - sy) / 2),
    w,
    h,
  };
}
export function constrainLine(dx: number, dy: number, step = 45) {
  const unit = (step * Math.PI) / 180;
  const a = Math.round(Math.atan2(dy, dx) / unit) * unit;
  const r = Math.hypot(dx, dy);
  return {x: r * Math.cos(a), y: r * Math.sin(a)};
}
export function shapeDraft(
  kind: "rect" | "circle" | "rule" | "text",
  x: number,
  y: number,
  dx: number,
  dy: number,
  shift: boolean,
  alt: boolean,
): [number, number, number, number] {
  if (shift && kind === "rect") {
    const size = Math.max(Math.abs(dx), Math.abs(dy));
    dx = (dx < 0 ? -1 : 1) * size;
    dy = (dy < 0 ? -1 : 1) * size;
  }
  if (shift && kind === "rule") {
    const v = constrainLine(dx, dy);
    dx = v.x;
    dy = v.y;
  }
  if (alt && (kind === "rect" || kind === "rule")) {
    x -= dx;
    y -= dy;
    dx *= 2;
    dy *= 2;
  }
  const round = (n: number) => Math.round(n * 1000) / 1000;
  return [round(x), round(y), round(dx), round(dy)];
}

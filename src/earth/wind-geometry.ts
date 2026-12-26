import { t } from "../i18n/index.js";
import {offsetPoint} from "../graphics/diagram-vector.js";
import type {DiagramPoint} from "../graphics/diagram-types.js";
import type {WindFieldMark, WindSample} from "./wind-types.js";
import {polygon, polyline, projectedArc, xy} from "../graphics/projected.js";

export function windLayout(m: WindFieldMark) {
  const {
    samples,
    pitchX,
    pitchY,
    scale = 5,
    fontSize: fs = 21,
    strokeWidth: sw = 1.15,
    anchor = 0.5,
    headSize = 10,
    headWidth = headSize * 0.77,
    staff = 38,
    feather = staff * 0.44,
    featherPitch = staff * 0.13,
    featherAngle = 72,
    radius = staff * 0.22,
    barbUnit = 5,
    divisions = 2,
  } = m;
  const rows = samples.length,
    cols = samples[0]?.length ?? 0,
    barb = m.mode === "barb";
  if (!cols || samples.some((row) => row.length !== cols)) throw RangeError(t('관측 격자의 열 개수가 일치해야 합니다.'));
  if (rows * cols > 8192) throw RangeError(t('관측 지점을 8192개 이하로 나누세요.'));
  const width = (cols - 1) * pitchX,
    height = (rows - 1) * pitchY;
  const arrow = (pt: DiagramPoint, angle: number, speed: number, pivot: number) => {
    const length = speed * scale;
    const a = offsetPoint(pt, angle, -length * pivot),
      b = offsetPoint(pt, angle, length * (1 - pivot));
    const h = Math.min(headSize, length * 0.5),
      span = (h / headSize) * headWidth;
    const head = offsetPoint(b, angle, -h);
    const path = polygon(
      b,
      offsetPoint(head, angle + 90, span / 2),
      offsetPoint(head, angle, h * 0.22),
      offsetPoint(head, angle - 90, span / 2),
    );
    return {a, b, length, shaft: polyline(a, offsetPoint(b, angle, -h * 0.5)), head: path};
  };
  const site = (r: number, c: number) => ({x: c * pitchX, y: r * pitchY});
  const observation = (s: WindSample, r: number, c: number) => {
    const [angle, speed, cover = 0, dx = 0, dy = 0] = s;
    const center = {x: c * pitchX + dx, y: r * pitchY + dy};
    const base = {s, r, c, angle, speed, cover, center};
    if (!barb) return {...base, ...arrow(center, angle, speed, anchor), fill: "", count: 0};
    const count = Math.round((speed * divisions) / barbUnit),
      full = Math.floor(count / divisions),
      short = count % divisions;
    if (count > 32 * divisions) throw RangeError(t('한 지점에 긴 깃을 32개까지 표시할 수 있습니다.'));
    const a = center,
      b = offsetPoint(center, angle, staff);
    let shaft = speed ? polyline(a, b) : "",
      fill = "";
    const step = Math.min(featherPitch, (staff - Math.min(radius, staff * 0.75)) / Math.max(1, full + short));
    for (let i = 0; i < full + short; i++) {
      const p = offsetPoint(b, angle, -i * step);
      shaft += polyline(p, offsetPoint(p, angle - featherAngle, i < full ? feather : feather * 0.5));
    }
    if (cover > 0 && cover < 1)
      fill = projectedArc((u, v) => ({x: a.x + radius * u, y: a.y + radius * v}), -90, 360 * cover) + "L" + xy(a) + "Z";
    return {...base, a, b, length: staff, shaft, head: "", fill, count};
  };
  const cells = samples.flatMap((line, i) => line.map((q, j) => q && observation(q, i, j))).filter((q) => !!q);
  const reference =
    m.reference && !barb ? {...arrow(m.reference, 0, m.reference.speed, 0), item: m.reference} : undefined;
  return {
    cols,
    rows,
    width,
    height,
    site,
    barb,
    scale,
    staff,
    anchor,
    feather,
    featherPitch,
    featherAngle,
    radius,
    barbUnit,
    divisions,
    headSize,
    headWidth,
    fs,
    sw,
    cells,
    reference,
  };
}

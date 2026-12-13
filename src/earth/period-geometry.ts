import {withTextOrigin} from "../print/text-source.js";
import type {PeriodChartMark} from "./period-types.js";
import {polygon} from "../graphics/projected.js";

export function periodLayout(m: PeriodChartMark) {
  const {fontSize: fs = 22, strokeWidth: sw = 1.14, vertical = false, min = 0, max, length, heading = 0} = m;
  if (!(max > min && length > 0 && m.rows.length > 0))
    throw RangeError("A period chart needs a positive domain and at least one row");
  const scale = length / (max - min);
  const point = (along: number, across: number) => (vertical ? {x: across, y: along} : {x: along, y: across});
  const box = (start: number, end: number, near: number, far: number) => {
    const a = point(start, near),
      b = point(end, far);
    const width = b.x - a.x,
      height = b.y - a.y;
    return {
      ...a,
      width,
      height,
      radius: Math.hypot(width, height) / 2,
      center: point((start + end) / 2, (near + far) / 2),
      d: polygon(a, point(end, near), b, point(start, far)),
    };
  };
  const edges = [0];
  for (const row of m.rows) edges.push(edges.at(-1)! + row.thickness);
  const extent = edges.at(-1)!;
  let headingEnd = 0;
  const rows = m.rows.map((row, i) => {
    const near = edges[i],
      far = edges[i + 1],
      center = (near + far) / 2;
    const span = row.titleSpan ?? 1;
    if (!(far > near && row.periods.length))
      throw RangeError("A period row needs positive thickness and at least one period");
    if (i + span > m.rows.length || (i < headingEnd && (row.title || row.titleSpan || row.titleFill)))
      throw RangeError("Row titles must fit in the chart without overlapping");
    const title = heading && i >= headingEnd && !row.dimensions ? box(-heading, 0, near, edges[i + span]) : undefined;
    if (title) headingEnd = i + span;
    let from = min;
    const periods = row.periods.map((p, j) => {
      const final = j === row.periods.length - 1;
      const to = final ? max : p.end;
      if (!(to !== undefined && to > from && (final ? p.end === undefined || p.end === max : to < max)))
        throw RangeError("Period boundaries must increase within the domain. The final interval reaches max.");
      const a = (from - min) * scale,
        b = (to - min) * scale;
      const label =
        p.upright && p.label
          ? withTextOrigin(p.label, {...p.label, text: Array.from(p.label.text.replaceAll("\n", "")).join("\n")})
          : p.label;
      const anchor = point((a + b) / 2, near + (p.labelAcross ?? 0.5) * (far - near));
      const entry = {i, j, p, label, from, to, a, b, final, anchor, rect: box(a, b, near, far)};
      from = to;
      return entry;
    });
    return {
      i,
      row,
      periods,
      title,
      near,
      far,
      center,
      head: row.headSize ?? fs * 0.47,
      rect: box(0, length, near, far),
    };
  });
  const ticks = (m.ticks ?? []).map((t, i) => {
    if (t.at < min || t.at > max) throw RangeError("A period tick must fall on the chart");
    const x = (t.at - min) * scale,
      h = t.length ?? fs * 0.4;
    return {t, i, h, start: point(x, 0), tip: point(x, -h), offset: point(0, -fs * 0.85)};
  });
  const key = m.key && {
    ...m.key,
    rect: {
      ...m.key,
      radius: Math.hypot(m.key.width, m.key.height) / 2,
      center: {x: m.key.x, y: m.key.y},
      d: polygon(
        ...[
          [-1, -1],
          [1, -1],
          [1, 1],
          [-1, 1],
        ].map(([u, v]) => ({x: m.key!.x + (u * m.key!.width) / 2, y: m.key!.y + (v * m.key!.height) / 2})),
      ),
    },
  };
  return {
    rows,
    ticks,
    key,
    fs,
    sw,
    vertical,
    min,
    max,
    length,
    heading,
    scale,
    extent,
    point,
    title: point(length / 2, 0),
    titleOffset: point(0, -fs * 2.2),
  };
}

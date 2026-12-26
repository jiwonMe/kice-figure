import { t } from "../i18n/index.js";
import type {WindFieldMark, WindSample} from "./wind-types.js";
import {windLayout} from "./wind-geometry.js";
import {address, display, type Sheet} from "../workspace/sheet.js";
import type {Path} from "../workspace/figure-path.js";

export function makeWind(cx: number, cy: number, k = 1): WindFieldMark {
  return {
    type: "windField",
    x: cx - 126 * k,
    y: cy - 89 * k,
    fontSize: 19 * k,
    strokeWidth: 1.45 * k,
    pitchX: 63 * k,
    pitchY: 47 * k,
    scale: 4.6 * k,
    headSize: 10 * k,
    samples: Array.from({length: 4}, (_, r) =>
      Array.from(
        {length: 5},
        (_, c): WindSample => [
          Math.round((Math.atan2(c - 2, r - 1.5) * 180) / Math.PI),
          4 + Math.round(5 / (1 + Math.abs(c - 2))),
        ],
      ),
    ),
    reference: {x: -9 * k, y: 188 * k, speed: 10, label: {text: "10 m/s", dx: 38 * k}},
  };
}
export function windPart(m: WindFieldMark, key: string) {
  if (key === "diagram" || (key === "reference" && m.reference && m.mode !== "barb"))
    return {kind: key, r: 0, c: 0} as const;
  const [kind, i, j] = key.split(":"),
    r = Number(i),
    c = Number(j);
  if (kind === "cell" && m.samples[r]?.[c] !== undefined) return {kind, r, c} as const;
}
export function removeWindPart(m: WindFieldMark, key: string) {
  const pick = windPart(m, key);
  if (!pick || pick.kind === "diagram") return m;
  if (pick.kind === "reference") {
    const next = {...m};
    delete next.reference;
    return next;
  }
  const samples = m.samples.slice();
  const row = (samples[pick.r] = samples[pick.r].slice());
  row[pick.c] = null;
  return {...m, samples};
}
export function resizeWind(m: WindFieldMark, rows: number, cols: number) {
  if (rows < 1 || rows > 256 || cols < 1 || cols > 256 || rows * cols > 8192)
    throw RangeError(t('관측 격자 크기를 확인하세요.'));
  return {
    ...m,
    samples: Array.from({length: rows}, (_, i) => Array.from({length: cols}, (_, j) => m.samples[i]?.[j] ?? null)),
  };
}
/** Keep the physical flow direction when swapping a downwind arrow and an upwind staff. */
export function windMode(m: WindFieldMark, mode: "arrow" | "barb"): WindFieldMark {
  if ((m.mode ?? "arrow") === mode) return m;
  const samples = m.samples.map((row) =>
    row.map((q) => {
      if (!q) return null;
      const value: WindSample = [...q];
      value[0] = (((q[0] % 360) + 360) % 360) - 180;
      return value;
    }),
  );
  return {...m, mode, samples};
}
export function editWindCell(sample: WindSample | null, k: number, v: number): WindSample {
  const next: WindSample = sample ? [...sample] : [0, 0];
  while (next.length <= k) next.push(0);
  next[k] = v;
  return next;
}
export function windSheet(m: WindFieldMark, base: Path, start = 0): Sheet {
  const cols = m.samples[0].length;
  const rows = m.samples
    .flat()
    .slice(start, start + 250)
    .map((q, j) => {
      const pos = j + start;
      return [Math.floor(pos / cols) + 1, (pos % cols) + 1, q?.[0], q?.[1], q?.[2], q?.[3], q?.[4]].map((value, c) => ({
        value,
        locked: c < 2,
      }));
    });
  return {
    headers: [t("행"), t("열"), t("방향 °"), t("세기"), t("운량"), t("X 보정"), t("Y 보정")],
    rows,
    write({row, col}, matrix) {
      const samples = structuredClone(m.samples);
      matrix.forEach((line, j) => {
        const y = row + j,
          pos = y + start,
          r = Math.floor(pos / cols),
          c = pos % cols;
        if (!rows[y] || col < 0 || col + line.length > 7)
          throw RangeError(t('{0} 현재 표 범위를 벗어났습니다.', address(y, col)));
        const q = samples[r][c];
        const values = rows[y].map((a) => display(a.value));
        line.forEach((raw, k) => {
          const x = col + k;
          if (x < 2 && raw !== values[x]) throw Error(t('{0} 행과 열 번호는 고정입니다.', address(y, x)));
          values[x] = raw.trim();
        });
        if (values.slice(2, 4).every((v) => !v)) {
          if (line.some((v, k) => col + k > 3 && v.trim())) throw Error(t('{0} 방향과 세기가 필요합니다.', address(y, 2)));
          samples[r][c] = null;
          return;
        }
        const next: WindSample = [0, 0];
        for (let k = 0; k < 5; k++) {
          const v = values[k + 2],
            n = +v;
          if (k > 1 && !v) continue;
          if (!v || !Number.isFinite(n) || (k === 1 && n < 0) || (k === 2 && (n < 0 || n > 1)))
            throw Error(t('{0} 관측값을 확인하세요.', address(y, k + 2)));
          while (next.length <= k) next.push(0);
          next[k] = n;
        }
        if (!q || q.some((v, k) => v !== next[k]) || next.length !== q.length) samples[r][c] = next;
      });
      windLayout({...m, samples});
      return [[[...base, "samples"], samples]];
    },
  };
}

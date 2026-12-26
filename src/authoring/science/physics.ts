import { t } from "../../i18n/index.js";
import {benchLayout} from "../../physics/waves/bench-geometry.js";
import type {OpticalBenchMark} from "../../physics/waves/bench-types.js";
import type {PendulumMark} from "../../physics/mechanics/pendulum-types.js";
import {swingPoint} from "../../physics/mechanics/pendulum-geometry.js";
import {clean, defineTool} from "../model.js";
import {choice, ensure, flag, names, numberField, optional, shortText} from "../fields.js";
import {label} from "../plot.js";

export const lens = defineTool({
  id: "thinLens",
  title: "렌즈와 물체의 상",
  subject: "science",
  topic: "물리학",
  description:
    "물체는 렌즈 왼쪽입니다. 같은 단위로 거리와 초점 거리의 크기를 입력하세요. 상을 묻는 문제는 장치만 표시하고, 보이는 상을 설명할 때만 광선을 켭니다.",
  match: /볼록렌즈|오목렌즈|얇은렌즈|렌즈.{0,18}(물체|거리|광선|초점|실상|허상)|광학대|thinlens/,
  example: "초점 거리 10 cm인 볼록 렌즈의 왼쪽 25 cm에 물체가 있다. 두 광선의 경로, 상과 초점을 그린다.",
  fields: {
    profile: choice("렌즈", {convex: "볼록 렌즈", concave: "오목 렌즈"}, "convex"),
    focal: numberField("초점 거리의 크기", 10, 0.001, 10000),
    distance: numberField("물체 거리", 25, 0.001, 10000),
    height: optional(numberField("물체 높이 · 0은 자동", 0, 0, 10000)),
    view: choice("보이는 내용", {setup: "장치만", image: "장치와 상", rays: "상과 광선"}, "setup"),
    foci: flag("초점 표시", true),
    labels: flag("이름 표시", true),
  },
  scenario: {view: "rays"},
  draw({profile, focal, distance: u, height, view, foci, labels}, peers, bounds) {
    const convex = profile === "convex",
      f = convex ? focal : -focal,
      full = view !== "setup",
      rays = view === "rays";
    // A setup and its solution must place the same apparatus at the same scale.
    const pair = peers.filter(
      (p) => p.profile === profile && p.focal === focal && p.distance === u && p.height === height,
    );
    const raySpace = rays || pair.some((p) => p.view === "rays");
    const infinity = Math.abs(u - f) < 1e-9 * focal;
    const v = infinity ? 0 : (u * f) / (u - f);
    // Keep enough room to turn the solution on later, except when a
    // near-focal image would shrink the problem's setup beyond recognition.
    const a = Math.max(u, focal, -v),
      b = Math.max(focal, v);
    const reserve =
      full ||
      pair.some((p) => p.view !== "setup") ||
      ((Math.min(focal, u) * 393) / (a + b) >= 43 && Math.abs(v / u) <= 2.8);
    const left = reserve ? a : Math.max(u, focal);
    const right = reserve ? b : focal;
    const unit = 393 / (left + right);
    ensure(
      Math.min(focal, u) * unit >= 26 && (!full || infinity || Math.abs(v) * unit >= 20),
      t('각 거리가 구별되지 않습니다. 초점 부근은 장치만 보이도록 설정하세요.'),
    );
    const focus = unit * focal,
      axis = left * unit + 30,
      length = 30 + 393 + 32;
    const nh = reserve && !infinity ? Math.abs(v / u) : 0;
    const span = length - axis;
    const factor = Math.max(1, nh, raySpace ? Math.abs(span / (unit * f) - 1) : 1, raySpace ? span / (unit * u) : 1);
    const h = height ? unit * height : Math.min(61, 135 / factor);
    ensure(
      h >= 8 && h * factor <= 430 && (!full || infinity || h * nh > 6),
      t('물체나 상이 매우 작거나 큽니다. 높이를 0으로 두어 자동 조절하거나 거리를 확인하세요.'),
    );
    const radius = Math.max(73, h + 26);
    const name = convex ? "볼록 렌즈" : "오목 렌즈";
    const m: OpticalBenchMark = {
      type: "opticalBench",
      name,
      x: 5,
      y: 0,
      length: clean(length),
      fontSize: 18,
      strokeWidth: 1.08,
      parts: [
        {
          id: "L",
          kind: "lens",
          profile,
          at: clean(axis),
          width: 17,
          height: clean(2 * radius),
          centerLine: "both",
          ...(labels && {label: label(name, 0, -radius - 17)}),
        },
        {
          id: "P",
          kind: "object",
          at: clean(axis - u * unit),
          height: clean(h),
          width: 5.2,
          ...(labels && {label: label("물체", u * unit < 60 ? -13 : 0, convex && v < 0 && raySpace ? 18 : -h - 17)}),
        },
      ],
    };
    m.construction = {
      lens: "L",
      object: "P",
      focalLength: clean(focus),
      showImage: full,
      showRays: rays,
      showFoci: foci,
      ...(labels && {imageLabel: label("상", v > 0 ? -11 : 0, v > 0 ? 22 : -17)}),
    };
    const projection = benchLayout(m).construction;
    ensure(
      !full || !projection || projection.status === "infinity" || projection.visible,
      t('상 위치를 광축 안에 놓을 수 없습니다.'),
    );
    const limits = [-radius - (labels ? 32 : 4), radius + 4];
    if (reserve && projection?.image) limits.push(projection.image.tip.y + (v > 0 ? 1 : -1) * (labels ? 36 : 5));
    if (projection && raySpace) for (const q of projection.lines) limits.push(q.a.y, q.b.y);
    if (!height && (bounds.distance || bounds.focal)) {
      // With automatic sizing, h <= 61, rays extend at most 135 above
      // or below the axis and a projected label needs 36 more. Reserve
      // the same axis position even when switching lens or hiding labels.
      const lo = bounds.distance?.min ?? u;
      const hi = bounds.focal?.max ?? focal;
      const below = lo > hi ? Math.min(135, (61 * hi) / (lo - hi)) : 135;
      // One unit of clearance also absorbs rounding of six-decimal ray endpoints.
      limits.push(lo < hi ? -172 : -136, Math.max(135, below + 36) + 1);
    }
    m.y = Math.ceil(5 - Math.min(...limits));
    return {
      width: Math.ceil(length + 10),
      height: Math.ceil(m.y + Math.max(...limits) + 5),
      marks: [m],
      checks: [
        name + " · 축척 통일",
        ...(full && projection
          ? [
              projection.status === "infinity"
                ? "평행 광선 · 유한한 상 없음"
                : projection.status === "real"
                  ? "실상 · 광축 아래"
                  : "허상 · 광축 위",
            ]
          : ["물체와 렌즈만 배치"]),
      ],
      warnings:
        full && infinity && !rays
          ? ["물체가 초점에 있어 유한한 위치에 상이 맺히지 않습니다."]
          : !reserve
            ? ["상이 장치에서 멀리 떨어져 있습니다. 해설은 ‘상과 광선’으로 전환해 광축을 다시 맞추세요."]
            : [],
    };
  },
});

export const pendulum = defineTool({
  id: "swing",
  title: "단진자의 위치와 높이",
  subject: "science",
  topic: "물리학",
  description:
    "연직선에서 잰 최대 각을 기준으로 양 끝과 최저점을 같은 원호 위에 놓습니다. 높이는 한 끝과 최저점의 높이 차입니다.",
  match: /단진자|진자운동|진자의|실에매단|실에연결된추|추가그네|pendulum/,
  example:
    "최대각이 42°인 단진자의 왼쪽 끝 A, 최저점 B, 오른쪽 끝 C를 그리고 왼쪽 각은 θ, 줄 길이는 l, 높이 차는 h로 표시한다.",
  fields: {
    angle: numberField("최대각(°)", 42, 15, 83),
    at: choice("현재 위치", {left: "왼쪽", center: "최저점", right: "오른쪽"}, "left"),
    letters: optional(names("왼쪽·최저점·오른쪽 이름", ["A", "B", "C"], 3, 3, 3)),
    angleLabel: choice("최대각 표시", {none: "없음", symbol: "θ", value: "각도"}, "symbol"),
    lengthLabel: optional(shortText("실 길이 표시", "*l*", 12)),
    heightLabel: optional(shortText("높이 차 표시", "*h*", 12)),
    arrow: flag("진행 방향 표시", false),
  },
  draw({angle, at, letters, angleLabel, lengthLabel, heightLabel, arrow}, _peers, bounds) {
    const spread = Math.min(83, Math.max(angle, bounds.angle?.max ?? angle));
    const L = spread < 26 ? 245 : 204;
    const extent = swingPoint(L, spread).x;
    const reach = swingPoint(L, angle).x;
    const shift = lengthLabel ? Math.max(47, lengthLabel.length * 6) : 38;
    const m: PendulumMark = {
      type: "pendulum",
      name: "단진자의 진동",
      x: extent + shift,
      y: 32,
      length: L,
      radius: 11,
      fontSize: 18,
      strokeWidth: 1.27,
      positions: [-angle, 0, angle].map((a, i) => {
        const id = ["left", "center", "right"][i];
        return {
          id,
          angle: a,
          ghost: at !== id,
          ...(at === id ? {fill: "#dadada", shaded: true} : {dot: 2.6}),
          ...(letters[i] && {
            label: label(
              letters[i],
              i === 0 ? -23 : i === 1 ? 0 : heightLabel ? 17 : 24,
              i === 1 ? 25 : i === 2 && heightLabel ? -21 : 0,
            ),
          }),
          ...(i === 0 &&
            angleLabel !== "none" && {
              angleMark: {
                radius: Math.max(42, 1750 / angle),
                label: label(angleLabel === "symbol" ? "*θ*" : angle + "°"),
              },
            }),
          ...(i === 0 && lengthLabel && {measure: {bend: 23, label: label(lengthLabel)}}),
        };
      }),
      arc: {
        from: at === "right" ? "right" : "left",
        to: at === "right" ? "left" : "right",
        ...(arrow && {
          arrow: true,
          trimStart: 14 / ((Math.PI * angle * L) / 90),
          trimEnd: 21 / ((Math.PI * angle * L) / 90),
        }),
      },
      ...(heightLabel && {
        heights: [
          {from: "right", to: "center", x: reach + 46, label: label(heightLabel), ...(angle < 31 && {outside: 13})},
        ],
      }),
    };
    return {
      width: Math.ceil(m.x + extent + (heightLabel ? Math.max(85, heightLabel.length * 10 + 60) : 40)),
      height: L + 73,
      marks: [m],
      checks: ["세 위치의 줄 길이 일치", "좌우 최대각 대칭"],
    };
  },
});

import type {SignalPlotMark, SampleTrace, SignalKnot} from "./signal-types.js";

function diagram(cx: number, cy: number, k: number, reaction: boolean): SignalPlotMark {
  const axis = {max: 100, strokeWidth: k, headSize: 13 * k, tickLength: 0};
  return {
    type: "signalPlot",
    name: reaction ? "반응 경로와 엔탈피" : "상평형도",
    dataView: reaction ? "reactionPath" : "phaseBoundary",
    x: cx - 143 * k,
    y: cy + 95 * k,
    fontSize: 21 * k,
    strokeWidth: 2.25 * k,
    xAxis: {...axis, unit: 3.44 * k, title: {text: reaction ? "반응의 진행" : "온도(℃)", dx: -53 * k, dy: 22 * k}},
    yAxis: {
      ...axis,
      unit: 2.18 * k,
      title: {text: reaction ? "엔탈피\n(kJ/mol)" : "압력\n(atm)", dx: -52 * k, dy: (reaction ? 0 : 18) * k},
    },
    series: [],
  };
}
export function makeReactionPath(cx: number, cy: number, k = 1): SignalPlotMark {
  const m = diagram(cx, cy, k, true);
  const guide = {strokeWidth: 0.92 * k, dash: [4.5 * k, 3 * k]};
  m.yAxis.ticks = [
    {at: 82, link: "peak"},
    {at: 46, link: "reactants"},
    {at: 18, link: "products"},
  ].map((p, i) => ({
    ...p,
    label: {text: "*" + ["a", "b", "c"][i] + "*", dx: -14 * k, dy: 0},
  }));
  m.series = [
    {
      id: "반응",
      kind: "curve",
      knots: [
        {x: 0, y: 46, linkY: "reactants", label: {text: "A(*g*)", dx: 42 * k, dy: -15 * k}},
        {x: 24, y: 46, linkY: "reactants", out: {x: 14, y: 0}},
        {x: 48, y: 82, linkY: "peak", in: {x: -12, y: 0}, out: {x: 12, y: 0}, smooth: true, yGuide: guide},
        {x: 72, y: 18, linkY: "products", in: {x: -14, y: 0}, yGuide: {...guide}},
        {x: 96, y: 18, linkY: "products", label: {text: "B(*g*)", dx: -42 * k, dy: -15 * k}},
      ],
    },
  ];
  return m;
}

export function makePhaseBoundary(cx: number, cy: number, k = 1): SignalPlotMark {
  const m = diagram(cx, cy, k, false);
  const triple = {x: 39, y: 34, linkX: "triple", linkY: "triple"};
  const guide = {strokeWidth: 0.92 * k, dash: [4.5 * k, 3 * k]};
  m.xAxis.ticks = [{at: 39, link: "triple", label: {text: "*t*₁", dx: 0, dy: 17 * k}}];
  m.yAxis.ticks = [{at: 34, link: "triple", label: {text: "*P*₁", dx: -23 * k, dy: 0}}];
  m.series = [
    {
      id: "승화",
      kind: "curve",
      knots: [
        {x: 0, y: 0, out: {x: 21, y: 6}},
        {
          ...triple,
          in: {x: -8, y: -17},
          dot: 3.7 * k,
          xGuide: guide,
          yGuide: {...guide},
          label: {text: "고체", knockout: true, dx: -66 * k, dy: -29 * k},
        },
      ],
    },
    {id: "융해", kind: "curve", knots: [{...triple}, {x: 48, y: 94}]},
    {
      id: "기화",
      kind: "curve",
      knots: [
        {...triple, out: {x: 25, y: 4}, label: {text: "기체", knockout: true, dx: 83 * k, dy: 27 * k}},
        {x: 88, y: 94, in: {x: -7, y: -34}},
      ],
      labelAt: 0.57,
      label: {text: "액체", knockout: true, dx: -29 * k, dy: -52 * k},
    },
  ];
  return m;
}

export function chemistryAnchors(m: SignalPlotMark) {
  const points = m.series.flatMap((s, i) =>
    s.kind === "curve" && !s.xScale && !s.yScale
      ? s.knots.map((point, j) => ({i, j, point, key: "knots:" + s.id + ":" + j}))
      : [],
  );
  const byLevel = (link: string) => points.find((q) => q.point.linkY === link);
  const triple = points.filter((q) => q.point.linkX === "triple" && q.point.linkY === "triple");
  return {
    triple: triple.length >= 2 ? (triple.find((q) => q.point.dot) ?? triple[0]) : undefined,
    start: byLevel("reactants"),
    end: byLevel("products"),
    peak: byLevel("peak"),
  };
}

/** Derive a lower pathway from the current energy levels, leaving hand-placed
 * control points and axis annotations of the original pathway intact. */
export function catalystPath(m: SignalPlotMark) {
  if (m.dataView !== "reactionPath" || m.series.some((s) => s.id === "촉매")) return;
  const {start, end, peak} = chemistryAnchors(m);
  if (!start || !end || !peak || start.i !== end.i || peak.i !== start.i) return;
  const source = m.series[start.i] as SampleTrace;
  const left = source.knots.findLast((k) => k.linkY === "reactants");
  const right = source.knots.find((k) => k.linkY === "products");
  const top = peak.point;
  const floor = Math.max(start.point.y, end.point.y);
  if (!left || !right || top.y <= floor || top.x <= left.x || top.x >= right.x) return;
  const next = structuredClone(m);
  const knots = (next.series[start.i] as SampleTrace).knots;
  const joint = (a: SignalKnot, x: string) => ({x: a.x, y: a.y, linkX: (a.linkX ??= x), linkY: a.linkY});
  const a = joint(knots[source.knots.indexOf(left)], "reactionStart");
  const b = joint(knots[source.knots.indexOf(right)], "reactionEnd");
  const l = (top.x - a.x) * 0.45,
    r = (b.x - top.x) * 0.45,
    fs = m.fontSize ?? 26;
  next.series.push({
    id: "촉매",
    kind: "curve",
    dash: [fs * 0.37, fs * 0.18],
    knots: [
      {...a, out: {x: l, y: 0}},
      {x: top.x, y: (floor + top.y) / 2, in: {x: -l, y: 0}, out: {x: r, y: 0}, smooth: true},
      {...b, in: {x: -r, y: 0}},
    ],
  });
  return next;
}

/** Reverse the sign of the fusion-line slope about the triple point. */
export function flipFusion(m: SignalPlotMark) {
  if (m.dataView !== "phaseBoundary") return;
  const i = m.series.findIndex((s) => s.id === "융해");
  const s = m.series[i];
  if (s?.kind !== "curve" || s.xScale || s.yScale || s.knots.length !== 2) return;
  const a = s.knots.find((k) => k.linkX === "triple" && k.linkY === "triple");
  const other = s.knots.find((k) => k !== a);
  if (!a || !other || a.x === other.x || a.y === other.y) return;
  // Temperature can be on the vertical axis. Reflect the shorter component
  // so the remote end stays on the same side of the pressure axis.
  const axis = Math.abs(a.x - other.x) * m.xAxis.unit <= Math.abs(a.y - other.y) * m.yAxis.unit ? "x" : "y";
  if (other[axis === "x" ? "linkX" : "linkY"]) return;
  const next = structuredClone(m);
  const {knots} = next.series[i] as SampleTrace;
  knots[s.knots.indexOf(other)][axis] = +(2 * a[axis] - other[axis]).toPrecision(12);
  for (const k of knots) {
    if (k.in) k.in[axis] *= -1;
    if (k.out) k.out[axis] *= -1;
  }
  return next;
}

/** One temperature, two pressures. Keep the symbolic P labels anchored
 * to the intersections when either curve or the shared temperature moves. */
export function makeVaporPressure(cx: number, cy: number, k = 1): SignalPlotMark {
  const m = diagram(cx, cy, k, false);
  delete m.dataView;
  m.name = "증기 압력 곡선";
  const dash = [4.3 * k, 3 * k];
  m.xAxis.ticks = [
    {
      at: 34,
      label: {text: "*t*_1", dx: 0, dy: 16 * k},
      reading: {
        project: true,
        dot: 3 * k,
        strokeWidth: k,
        dash,
        labels: [
          {text: "*P*_1", dx: -23 * k, dy: 0},
          {text: "*P*_2", dx: -23 * k, dy: 0},
        ],
      },
    },
  ];
  m.yAxis = {
    ...m.yAxis,
    max: 1.25,
    unit: 174.4 * k,
    title: {text: "증기 압력\n(atm)", dx: -54 * k, dy: 0},
    ticks: [{at: 1, label: {text: "1", dx: -14 * k, dy: 0}, reading: {dash, strokeWidth: 0.95 * k}}],
  };
  m.series = [
    {
      kind: "curve",
      id: "X",
      knots: [
        {x: 0, y: 0.31, out: {x: 30, y: 0.09}},
        {x: 62, y: 1.15, in: {x: -9, y: -0.56}, label: {text: "X(*l*)", dx: 0, dy: -16 * k}},
      ],
    },
    {
      kind: "curve",
      id: "Y",
      knots: [
        {x: 0, y: 0.07, out: {x: 45, y: 0.05}},
        {x: 94, y: 1.15, in: {x: -14, y: -0.65}, label: {text: "Y(*l*)", dx: 0, dy: -16 * k}},
      ],
    },
  ];
  return m;
}
/** Schematic density levels on opposite sides of a visual break. X is °C. */
export function makeWaterDensity(cx: number, cy: number, k = 1): SignalPlotMark {
  const m = diagram(cx, cy, k, false);
  delete m.dataView;
  m.name = "물과 얼음의 밀도";
  m.x += 86 * k;
  m.xAxis = {
    ...m.xAxis,
    min: -4,
    max: 10,
    unit: 23 * k,
    ticks: [
      {at: -4, label: {text: "−4"}},
      {at: 0, link: "phase", label: {text: "0"}},
      {at: 4, link: "maximum", label: {text: "4"}},
    ],
    title: {text: "온도(℃)", dx: -11 * k, dy: 24 * k},
  };
  const guide = {strokeWidth: k * 0.95, dash: [k * 4, k * 3]};
  m.yAxis = {
    ...m.yAxis,
    crossAt: "min",
    title: {text: "밀도", dx: -32 * k, dy: 7 * k},
    breakStyle: "across",
    breakAt: 51,
    breakSize: 13 * k,
    breakWaves: 7,
    breakSpan: 95,
  };
  m.series = [
    {
      id: "얼음",
      kind: "curve",
      knots: [
        {x: -4, y: 39},
        {x: 0, y: 11, linkX: "phase", dot: 3.2 * k, label: {text: "A", dx: 15 * k, dy: 0}},
      ],
    },
    {
      id: "물",
      kind: "curve",
      knots: [
        {
          x: 0,
          y: 72,
          linkX: "phase",
          xGuide: guide,
          dot: 3.2 * k,
          out: {x: 1.2, y: 7},
          label: {text: "B", dx: -15 * k, dy: 0},
        },
        {
          x: 4,
          y: 85,
          linkX: "maximum",
          xGuide: guide,
          dot: 3.2 * k,
          in: {x: -1.9, y: 0},
          out: {x: 1.9, y: 0},
          smooth: true,
          label: {text: "C", dx: 0, dy: -16 * k},
        },
        {x: 9, y: 66, in: {x: -2, y: 12}},
      ],
    },
  ];
  return m;
}

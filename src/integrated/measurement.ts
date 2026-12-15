import {drawing} from "./contours.js";
import {contourShape} from "../drawing/contour-geometry.js";
import {scope} from "./apparatus.js";
import {instrumentDevice} from "./device.js";
import {detail, range} from "./common.js";
import {elements, lines, ticks} from "./foundations.js";
import {instrument, vessel} from "./native.js";
import {type Diagram, type Picture, ground, guide, ink, lens, paper, place} from "./picture.js";
import {stamp} from "./trace.js";
import glyphs from "./readout.json" with {type: "json"};
import art from "./traces.json" with {type: "json"};

function cube(p: Picture, x: number, y: number, size: number, metal: number) {
  instrument(p, "금속 시료", {kind: "load", x: x - size * 0.14, y, width: size, height: size,
    depth: {x: size * 0.28, y: -size * 0.22}, fill: ["#aaa", "#eee", "#bbb"][metal]});
}

// The display center was located by the marker on the scale master. A small
// set of outlined print numerals handles every possible live reading offline.
export const scaleDevice = instrumentDevice({id: "labBalance", title: "전자저울", width: 216, height: 154,
  label: "표시 질량 (g)", min: 0, max: 999.99, step: 0.01, initial: 0}, balanceParts);
export const balance = scaleDevice.place;
function balanceParts(p: Picture, mass: number) {
  const height = stamp(p, "scale", "저울 본체", 0, 0, 216);
  const [u, v] = art.drawings.scale.display;
  const text = mass.toFixed(2) + "g";
  const step = 10.9;
  let x = u * 216 - text.length * step * 0.5;
  const y = v * height + 5.7;
  // The digit masters include counters, in no guaranteed winding order.
  const shapes = [];
  for (const char of text) {
    if (char === "g") x += 4;
    const d = place(glyphs[char as keyof typeof glyphs], x, y, 2);
    const loops = drawing(char, [{d, stroke: ink, width: 0, fill: ink}]).shapes.map(contourShape);
    loops.sort((a, b) => b.width * b.height - a.width * a.height);
    for (const [j, {shape}] of loops.entries()) {
      shapes.push({...shape, id: "digit-" + shapes.length, title: char, fill: j ? paper : ink});
    }
    x += char === "." ? 6.9 : step;
  }
  p.use({type: "contourDrawing", name: "저울 표시창", x: 0, y: 0, shapes});
}

export const density: Diagram = (p, s, x, v) => {
  const side = 20 * s.edge, height = 165, base = 207, step = ticks[s.scale];
  ground(p, 18, 280, 232);
  if (s.balance) balance(p, 45, 78, v[2]);
  else instrument(p, "전자저울", {kind: "scale", x: 153, y: 230, width: 215, height: 142,
    scale: {style: "pan", reading: {text: v[2].toFixed(2) + " g", fontSize: 18}, buttons: 1, screen: 0.51}});
  cube(p, 153, 111, side, s.metal);
  p.leader(151 + side * 0.4, 108 - side * 0.6, 202, 34, ["구리", "알루미늄", "철"][s.metal]);
  p.arrow(92, 111 - side, 92, 111, 1.2, true);
  for (const y of [111, 111 - side]) p.line(86, y, 153 - side * 0.64, y, 1, "#666", guide);
  p.label(81, 111 - side / 2, detail(s.edge) + " cm", 17, "right", 3);
  p.label(149, 265, "(가)  질량 측정");
  p.target("metal", 107, 13, 143, 92);
  p.target("edge", 20, 39, 84, 96, "y", 105);
  p.target("edge", 30, 108, 226, 129, "y");

  const level = (mL: number) => base - mL * height / 100;
  const y = level(s.water + v[0]);
  lens(p, 604, y, 801, 131, 102);
  for (const [i, cx] of [381, 572].entries()) {
    const amount = s.water + (i ? v[0] : 0);
    instrument(p, "받침", {kind: "cylinder", x: cx, y: 224, width: 112, height: 7, cylinder: {arc: 9, shaded: true}});
    vessel(p, "눈금실린더", {kind: "cylinder", x: cx, y: base - height, width: 72, height,
      depth: 7, level: amount / 100, wall: 2.1});
    let d = "";
    for (let j = 1; j <= 20; j++) d += "M" + [cx + 31, level(j * 5)] + "l" + (j % 2 ? "-7 1" : "-13 1.8");
    p.path(d, 1);
    if (!i) {
      p.leader(cx + 3, level(amount), cx + 39, level(amount) - 30, detail(s.water) + " mL", 17);
      p.target("water", 333, 35, 99, 181, "y", 100);
    } else {
      const a = 11.6 * s.edge, bottom = y + a * x / 100;
      p.line(cx - 3, 12, cx - 3, bottom - a, 1.2);
      cube(p, cx - 3, bottom, a, s.metal);
      p.path("M" + [cx - 32, y] + "q32 10 64 0", 1.35, undefined, "#555");
      p.target("position", cx - 48, 17, 99, 207, "y", -126);
    }
  }
  p.arrow(448, 150, 506, 150, 2.8);
  p.label(476, 266, "(나)  물에 넣기 전과 후");
  p.part("눈금 확대", () => {
    const shift = (s.water + v[0] - v[1]) / step;
    p.path("M744 61V198Q775 202 820 198V61", 1.35);
    p.path("M745 116Q783 145 819 116V197Q784 201 745 197Z", 1, "#e0e0e0");
    p.line(728, 130.5, 881, 130.5, 1.1, ink, guide);
    for (let i = -3; i <= 3; i++) {
      const row = 130.5 + (shift - i) * 22;
      if (row < 57 || row > 202) continue;
      p.line(817, row, i === 0 ? 788 : 800, row, 1.25);
      p.label(826, row, detail(v[1] + step * i), 16, "left", 3);
    }
  });
  p.label(800, 266, "(다)  눈금 읽기 (mL)");
  p.target("scale", 692, 22, 223, 219);
};

export const sampling: Diagram = (p, s, t, v, run) => {
  const k = s.amplitude;
  const trace = {kind: "wave" as const, id: "analog", name: "원래 신호", start: 0, end: 1, amplitude: k,
    period: 1 / s.frequency, crest: 0.25 / s.frequency};
  instrument(p, "마이크", {kind: "microphone", x: 70, y: 202, width: 53, height: 122, angle: 150});
  const [a, , b] = scope(p, 157, 55, 222, trace, 1, -k, k);
  p.path("M99 124C101 206 103 247 169 232S" + [a, 250, a, b], 1.7);
  p.label(67, 48, "마이크"); p.label(260, 30, "오실로스코프");
  p.label(209, 266, "(가)  신호의 기록");
  p.target("amplitude", 15, 48, 113, 167, "y");
  p.target("frequency", 140, 37, 238, 180);
  const left = 480, w = 418, middle = 129;
  p.use({
    type: "signalPlot", name: "표본화와 양자화", x: left, y: middle, fontSize: 17, strokeWidth: 1.55,
    xAxis: {min: 0, max: 1.06, unit: w, headSize: 9,
      ticks: [0, 0.25, 0.5, 0.75, 1].map(at => ({at, length: 0, label: {text: String(at), dy: 93}})),
      title: {text: "시간 (s)", dx: -45, dy: -107}},
    yAxis: {min: -1.18*k, max: 1.32*k, unit: 73/k, headSize: 9, title: {text: "전압 (V)", dx: 0, dy: -17},
      ticks: [-k, k].map(at => ({at, label: {text: detail(at), dx: -21}}))},
    series: [
      {...trace, stroke: "#777", strokeWidth: 1.5, dash: guide},
      {kind: "curve", id: "digital", name: "디지털 신호", knots: range(s.rate + 1).flatMap(i => {
        const x = i / s.rate, y = run.read(x)[1];
        return [{x, y, dot: s.rate > 38 ? 1.7 : 2.8}, ...i < s.rate ? [{x: (i + 1) / s.rate, y}] : []];
      })},
      {kind: "curve", id: "sample", name: "현재 표본", markersOnly: true,
        knots: [{x: t, y: v[1], dot: 4.7, dotFill: paper, xGuide: {to: -1.1*k, strokeWidth: 1.2}}]},
    ],
  });
  p.label(693, 266, "(나)  표본화와 양자화");
  p.target("position", left, 35, w, 181, "x", w);
};

export const spectrum: Diagram = (p, s, x) => {
  stamp(p, "spectroscope", "분광기", 49, 91, 226);
  p.path("M7 104L42 112M7 118H43M7 131L42 124", 1.35);
  p.label(58, 66, "별빛");
  p.label(165, 259, "(가)  분광기");
  p.target("sigma", 32, 62, 255, 165);
  const col = (a: number) => 422 + (a - 380) / 360 * 495;
  p.use({type: "spectrum", name: "흡수선과 방출선", x: 422, y: 58, width: 495, min: 380, max: 740,
    fontSize: 17, strokeWidth: 1.4, lineWidth: Math.max(s.sigma * 1.75, 0.85), step: 0.1,
    rows: [s.source, s.element].map((n, i) => ({
      id: i ? "element" : "star", y: i * 79, height: 42,
      kind: i ? "emission" : "absorption",
      label: {text: i ? elements[n] : "별빛", dx: -54, fontSize: 19},
      lines: lines(n).map((at, j) => ({id: "line" + j, at})),
    })),
    references: lines(s.source).map((at, i) => ({id: "ref" + i, at, dash: [4, 4], strokeWidth: 0.8})),
    title: {text: "파장 (nm)", dy: 41},
    ticks: [400, 450, 500, 550, 600, 650, 700].map(at => ({at})),
  });
  p.target("source", 304, 45, 106, 64);
  p.target("element", 304, 124, 106, 64);
  const a = col(x);
  p.part("측정 파장", () => p.path("M" + [a, 54] + "l-6 -11h12Z", 1.2, ink));
  p.label(Math.max(461, Math.min(885, a)), 24, detail(x, 2) + " nm", 17);
  p.label(656, 267, "(나)  흡수선과 방출선의 위치");
  p.target("position", 423, 31, 495, 181, "x", 495);
};

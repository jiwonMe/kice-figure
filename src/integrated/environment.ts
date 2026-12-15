import {detail, limit, range} from "./common.js";
import {surfaceRadiation} from "./energy.js";
import {type Diagram, type Picture, gray, guide, ink, pale, paper} from "./picture.js";
import {stamp} from "./trace.js";

export const quake: Diagram = (p, s, t, v, run) => {
  const km = 2.38, station = 441, surface = 94, fx = station - km * s.distance, fy = surface + km * s.depth;
  p.use({type: "seismicSection", name: "지각 단면", x: 26, y: surface, width: 516, height: 144,
    kmScale: km, stationX: station - 26, distance: Math.hypot(s.distance, s.depth),
    angle: 180 * Math.atan2(s.depth, s.distance) / Math.PI, angleRadius: 21, fill: "#efefef",
    houseSize: 45, sourceSize: 12, fontSize: 18, strokeWidth: 1.35,
    stationLabel: {text: "관측소", dx: 57, dy: -45}, sourceLabel: {text: "진원", dx: 37, dy: 6}});
  p.part("진앙 거리와 깊이", () => {
    p.line(fx, 32, fx, surface, 1.15, ink, guide);
    p.line(station, 32, station, 52, 1.15, ink, guide);
    p.arrow(fx, 38, station, 38, 1.25, true);
    p.label((fx + station) / 2, 17, s.distance + " km");
    const depth = fx - 46;
    p.line(fx, fy, depth, fy, 1, ink, guide);
    p.arrow(depth, surface, depth, fy, 1.2, true);
    p.label(depth, s.depth < 12 ? fy + 19 : (surface + fy) / 2, s.depth + " km", 17, "center", 4);
    for (const [i, e] of run.events.entries()) {
      const f = limit(t / e.at), x = fx + (station - fx) * f, y = fy + (surface - fy) * f;
      if (f < 1 && f > 0.05) p.dot(x, y, 5.2, i ? paper : ink, 1.6);
    }
  });
  const start = 608, width = 317, y = 160;
  const col = (time: number) => start + width * time / 60;
  const count = Math.max(1, Math.ceil(t * 12));
  p.use({type: "signalPlot", name: "지진 기록", x: start, y, fontSize: 16, strokeWidth: 1.35,
    xAxis: {min: 0, max: 60, unit: width / 60, arrow: false, crossAt: "min",
      ticks: range(5).map(i => ({at: 15 * i, label: {text: String(15 * i), dy: 15}}))},
    yAxis: {min: -1.45, max: 1.45, unit: 43, hidden: true},
    series: [
      {kind: "curve", id: "zero", name: "기준선", knots: [{x: 0, y: 0}, {x: 60, y: 0}], stroke: "#aaa", strokeWidth: 1},
      {kind: "curve", id: "wave", name: "지진파", knots: range(count + 1).map(i => {
        const x = i * t / count;
        return {x, y: run.read(x)[0]};
      })},
    ]});
  p.part("PS시", () => {
    const a = col(run.events[0].at), b = col(run.events[1].at);
    p.line(a, 85, a, 220, 1.1, "#666", guide);
    p.line(b, 85, b, 220, 1.1, "#666", guide);
    p.arrow(a, 86, b, 86, 1.25, true);
    p.label((a + b) / 2, 67, "PS시", 17);
    p.label(a - 6, 80, "P", 16, "right");
    p.label(b + 6, 80, "S", 16, "left");
    p.label(755, 25, "도착 시각 차  " + detail(v[3], 2) + " s");
    p.line(col(t), 114, col(t), 214, 1.2, gray);
  });
  p.label(276, 266, "(가)  지각 단면");
  p.label(763, 267, "(나)  지진 기록과 시간 (s)");
  p.target("distance", 27, 12, 465, 78, "x", -309);
  p.target("depth", 19, 99, 453, 132, "y", -107);
  p.target("position", start, 95, width, 149, "x", width);
};

function sun(p: Picture, x: number, y: number, r: number) {
  p.part("태양", () => {
    p.dot(x, y, r, pale, 1.5);
    let d = "";
    for (let i = 0; i < 16; i++) {
      const a = i * Math.PI / 8, length = i % 2 ? r + 8 : r + 14;
      d += "M" + [x + (r + 3) * Math.cos(a), y + (r + 3) * Math.sin(a)] + "L" +
        [x + length * Math.cos(a), y + length * Math.sin(a)];
    }
    p.path(d, 1.15);
  });
}

export const climate: Diagram = (p, s, t, v) => {
  const reflected = s.solar * s.albedo / 100, radiation = surfaceRadiation(v[0]);
  const back = radiation * s.absorptivity / 200;
  sun(p, 59, 50, 21);
  p.label(58, 105, "태양");
  stamp(p, "coast", "지표", 146, 185, 644, 66);
  p.part("대기층", () => p.rect(138, 90, 659, 32, pale, 1.3, 2));
  p.label(824, 106, "대기", 18, "left");
  p.label(824, 222, "지표", 18, "left");
  stamp(p, "cloud", "구름", 290, 85, 66, 42);
  p.keepBackground();
  const flow = (a: number, b: number, c: number, d: number, amount: number) => {
    if (amount < 0.1) return;
    const width = Math.min(15, 2 + 0.024 * amount);
    const length = Math.hypot(c - a, d - b), u = (c - a) / length, v = (d - b) / length;
    const at = (x: number, y: number) => [a + u * x - v * y, b + v * x + u * y];
    p.path("M" + at(0, -width / 2) + "L" + at(length - 15, -width / 2) + "L" + at(length - 15, -width / 2 - 5)
      + "L" + at(length, 0) + "L" + at(length - 15, width / 2 + 5) + "L" + at(length - 15, width / 2) +
      "L" + at(0, width / 2) + "Z", 1.3, "#bbb");
  };
  p.part("복사 에너지", () => {
    flow(104, 53, 245, 203, s.solar);
    flow(257, 198, 364, 29, reflected);
    flow(491, 208, 491, 122, radiation);
    flow(562, 92, 562, 20, v[2]);
    flow(695, 122, 695, 213, back);
    for (const [x, y, name, amount] of [
      [205, 37, "입사", s.solar], [395, 36, "반사", reflected],
      [645, 43, "우주로 방출", v[2]], [420, 142, "지표 복사", radiation],
      [618, 142, "대기 복사", back],
    ] as const) {
      p.label(x, y, name, 17, "center", 3);
      p.label(x, y + 23, detail(amount), 18, "center", 4);
    }
  });
  p.label(926, 26, "(단위 W/m²)", 17, "right");
  p.label(466, 271, detail(t) + "년 후  지표 온도 " + detail(v[0]) + " ℃");
  p.target("solar", 25, 13, 226, 130);
  p.target("albedo", 262, 21, 160, 115, "y");
  p.target("absorptivity", 473, 87, 295, 113, "y");
};

export const power: Diagram = (p, s, hours, v) => {
  sun(p, 61, 53, 19);
  for (const i of range(3)) p.arrow(87 + i * 13, 83 - 12 * i, 119 + i * 13, 119 - 12 * i, 1.35);
  stamp(p, "panel", "태양 전지판", 76, 88, 157);
  p.keepBackground();
  const angle = (hours * (32 + s.wind * 8)) % 360;
  p.part("풍력 발전기", () => {
    p.path("M617 105H627L632 221H612Z", 1.5, "#ccc");
    p.oval(622, 222, 23, 4, pale, 1.4);
    const rad = angle * Math.PI / 180, a = 238 * 0.35, b = 255 * 0.35;
    stamp(p, "rotor", "회전 날개", 622 - a * Math.cos(rad) + b * Math.sin(rad),
      103 - a * Math.sin(rad) - b * Math.cos(rad), 470 * 0.35, undefined, angle);
    for (const i of range(3)) p.arrow(475, 81 + i * 18, 529, 81 + i * 18, 1.15 + s.wind / 9);
  });
  for (const [i, x] of [235, 716].entries()) {
    const input = i ? s.wind : s.sun, efficiency = i ? s.turbine : s.panel;
    p.label(x + 89, 39, "공급  " + detail(input * hours, 2) + " kWh", 17);
    p.label(x + 92, 88, "전기 에너지", 18);
    p.arrow(x, 111, x + 180, 111, 2 + efficiency / 11);
    p.label(x + 94, 135, detail(v[i], 2) + " kWh", 18);
    p.arrow(x + 22, 116, x + 22, 209, 2.2 + (100 - efficiency) / 26, false, "#777");
    p.label(x + 100, 177, "손실", 17);
    p.label(x + 100, 201, detail(v[i + 2], 2) + " kWh", 17);
    p.label(x - 5, 264, (i ? "(나)  풍력 발전" : "(가)  태양광 발전") + "  (" + efficiency + " %)");
    p.target(i ? "wind" : "sun", x - 214, 15, 199, 209);
    p.target(i ? "turbine" : "panel", x, 67, 187, 141, "y", 137);
  }
};

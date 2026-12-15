import {stamp} from "./trace.js";
import {instrument, unit} from "./native.js";
import {camera, scope} from "./apparatus.js";
import {detail, limit, range} from "./common.js";
import {type Diagram, type Picture, gray, ground, guide, ink, pale, paper, silver} from "./picture.js";

function ball(p: Picture, x: number, y: number, dark: boolean, past = false) {
  p.dot(x, y, past ? 5.5 : 8, dark ? past ? gray : "#444" : paper, past ? 1.2 : 1.7, past ? "#666" : ink);
}

export function launcher(p: Picture, x: number, y: number) {
  p.component("구슬 발사 장치", inner => {
    inner.part("받침과 눈금판", () => {
      inner.rect(x, y + 49, 177, 166, paper, 1.2);
      let mesh = "";
      for (const j of range(8)) mesh += "M" + [x + 14 + 21 * j, y + 49] + "v166";
      for (const j of range(7)) mesh += "M" + [x, y + 69 + 21 * j] + "h177";
      inner.path(mesh, 0.9, undefined, "#c6c6c6");
      inner.rect(x + 7, y + 48, 8, 167, silver, 1.1);
      inner.line(x + 81, y + 62, x + 81, y + 202, 1.05, "#777", guide);
    });
    stamp(inner, "launcher", "고정대와 누름쇠", x + 7, y, 164, 56);
    for (const [i, offset] of [81, 110].entries()) {
      const name = i ? "B" : "A";
      inner.part("구슬 " + name, () => {
        inner.rect(x + offset - 4, y + 55, 8, 6, silver, 1.1, 1);
        ball(inner, x + offset, y + 68, !!i);
        inner.label(x + offset, y + 92, name, 18, "center", 3);
      });
    }
    inner.arrow(x + 123, y + 68, x + 162, y + 68, 1.85);
  });
}

export const fall: Diagram = (p, s, t, v) => {
  const [height, distance, , hit] = v;
  launcher(p, 148, 7);
  p.part("낙하 높이", () => {
    p.line(124, 75, 219, 75, 1, "#777", guide);
    p.arrow(132, 75, 132, 222, 1.2, true);
    p.label(132, 150, detail(s.height) + " m", 17, "center", 5);
    ground(p, 16, 337, 222);
  });
  camera(p, 13, 88, 102);
  p.label(69, 51, "고속 카메라", 18);
  p.label(182, 266, "(가)  실험 장치");
  p.target("height", 112, 57, 47, 172, "y");
  p.target("speed", 194, 8, 126, 99);
  p.target("interval", 16, 35, 97, 191);
  // Keep the camera frame fixed throughout a run, including the last sample.
  const a = 472, b = 532, top = 43, floor = 219;
  const sx = Math.min(27, 363 / Math.max(1, s.speed * hit));
  const sy = (floor - top) / s.height;
  const y = floor - height * sy, x = b + distance * sx;
  p.part("운동 기록", () => {
    let d = "";
    for (let j = 0; j <= 22; j++) d += "M" + [428 + 22 * j, top] + "V" + floor;
    for (let j = 0; j <= 8; j++) d += "M428 " + (top + 22 * j) + "H912";
    p.path(d, 1, undefined, "#c8c8c8");
    for (const j of [0, 0.5, 1]) p.label(413, floor - j * 176, detail(j * s.height, 2), 17, "right");
    p.label(393, 15, "높이 (m)", 17);
    p.line(428, top, 428, floor, 1.4);
    ground(p, 428, 912, floor + 8);
    p.label(a, 17, "A", 20);
    p.label(b, 17, "B", 20);
    if (s.speed) {
      p.arrow(b + 12, 17, b + 42 + s.speed * 4, 17, 1.9);
      p.label(b + 52 + s.speed * 4, 17, detail(s.speed) + " m/s", 18, "left");
    }
    p.label(920, 17, detail(s.interval, 2) + "초 간격", 17, "right");
    const elapsed = Math.min(hit, t);
    const points = [];
    for (let i = 0; i * s.interval < elapsed - 1e-7; i++) {
      const at = i * s.interval / elapsed;
      points.push({arc: "A", at, radius: 5.5, fill: paper, strokeWidth: 1},
        {arc: "B", at, radius: 5.5, fill: gray, strokeWidth: 1});
    }
    p.line(a, y, x, y, 1.45, ink, guide);
    p.use({type: "trajectory", name: "두 구슬의 운동", x: 0, y: 0, fontSize: 18, strokeWidth: 1.55,
      arcs: [{id: "A", start: {x: a, y: top}, end: {x: a, y}, mode: "levelStart", rise: (y - top) / 4,
        stroke: "#777", strokeWidth: 1.1, dash: [5, 4]},
        {id: "B", start: {x: b, y: top}, end: {x, y}, mode: "levelStart", rise: (y - top) / 4,
          stroke: "#777", strokeWidth: 1.1, dash: [5, 4]}],
      points: [...points, {arc: "A", at: 1, radius: 8, fill: paper}, {arc: "B", at: 1, radius: 8, fill: "#444"}]});
  });
  p.label(672, 266, "(나)  운동 기록  (" + detail(Math.min(hit, t), 3) + " s)");
  p.target("position", 418, 36, 502, 196, "x", 480);
};

export const impact: Diagram = (p, s, t, v, run) => {
  const phase = limit((t - 30) / s.contact);
  // Integral of v(t) during the half-sine contact, projected onto the pad.
  const travel = (z: number) => (1 - s.rebound) * z / 2 + (1 + s.rebound) * Math.sin(Math.PI * z) / (2 * Math.PI);
  const maxAt = Math.acos((s.rebound - 1) / (1 + s.rebound)) / Math.PI;
  const compression = travel(phase) * 70 / travel(maxAt);
  const x = 330 + compression - (s.speed * (Math.max(0, 30 - t) * 0.59 + s.rebound * Math.max(0, t - 30 - s.contact) * 0.16));
  const pad = Math.max(330, x);
  p.part("수평 레일", () => {
    instrument(p, "레일", {kind: "rail", x: 307, y: 224, width: 568, height: 14, depth: {x: 10, y: -9}});
    p.rect(554, 56, 34, 150, pale);
    for (const j of range(9)) p.line(568, 74 + j * 16, 586, 58 + j * 16, 0.9, gray);
    p.label(571, 33, "벽");
    p.label(142, 242, "수평 레일");
    p.leader(516, 108, 480, 65, "힘 센서");
  });
  p.part("완충재", () => {
    p.rect(pad, 117, 475 - pad, 44, pale);
    p.use({type: "drawingGuide", name: "완충 용수철", x: 0, y: 0, guides: [
      {kind: "spring", from: {x: pad, y: 139}, to: {x: 475, y: 139}, coils: 6, radius: 13, lead: 6, strokeWidth: 1.6},
    ]});
    p.leader(440, 118, 440, 92, "완충재", 18);
  });
  p.part("수레", () => {
    instrument(p, "수레 본체", {kind: "cart", x: x - 86, y: 206, width: 150, height: 71,
      radius: 22, depth: {x: 9, y: -9}});
    instrument(p, "추", {kind: "load", x: x - 86, y: 134, width: 90, height: 31,
      depth: {x: 8, y: -7}, fill: "#ddd"});
    p.rect(x - 11, 136, 11, 9, "#777");
    p.label(x - 86, 119, detail(s.mass) + " kg", 17);
    if (Math.abs(v[2]) > 0.01) p.arrow(x - 88, 69, x - 88 + Math.sign(v[2]) * (29 + 7 * Math.abs(v[2])), 69, 2);
    p.label(x - 88, 44, detail(v[2], 2) + " m/s");
  });
  const knots = range(101).map(i => ({x: i*t/100, y: run.read(i*t/100)[0]}));
  const [port, , portY] = scope(p, 676, 40, 226,
    {kind: "curve", id: "force", name: "힘", knots}, 180, -v[3]*0.05, v[3]*1.05);
  p.use({type: "apparatusScene", name: "힘 센서", x: 0, y: 0, strokeWidth: 1.35,
    units: [
      unit({kind: "block", x: 517, y: 173, width: 60, height: 66, depth: {x: 7, y: -6}, fill: "#bfbfbf"}, "sensor"),
      unit({kind: "block", x: 486, y: 162, width: 10, height: 44, depth: {x: 5, y: -4}, fill: "#888"}, "plate"),
      unit({kind: "block", x: 479, y: 146, width: 9, height: 13, depth: {x: 3, y: -2}, fill: paper}, "probe"),
    ],
    cables: [{id: "signal", from: {unit: "sensor", pin: "top"}, to: {x: port, y: portY},
      out: {x: 6, y: -97}, in: {x: 846 - port, y: 274 - portY}, strokeWidth: 2,
      knots: [{x: 639 - (517 + port) / 2, y: 136 - (107 + portY) / 2, in: {x: 6, y: -102}, out: {x: -9, y: 110}}]}],
  });
  p.label(790, 23, "힘의 크기  " + detail(v[0]) + " N", 18);
  p.label(790, 261, "기록 장치");
  p.target("speed", x - 180, 22, 173, 61);
  p.target("mass", x - 165, 90, 155, 112, "y");
  p.target("contact", pad, 110, 480 - pad, 64);
  p.target("position", 673, 43, 237, 150);
};

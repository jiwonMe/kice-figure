import {metal} from "../graphics/projected.js";
import {beaker, meter} from "./apparatus.js";
import {detail, range} from "./common.js";
import {formatPosition} from "./model.js";
import {type Diagram, type Picture, lens, pale, paper, place, silver} from "./picture.js";
import {stamp} from "./trace.js";

function filament(p: Picture, power: number) {
  stamp(p, "bulb", "전구", 224, 61, 103);
  p.keepBackground();
  if (power < 0.1) return;
  const r = 38, outer = r + Math.min(25, 6 + Math.sqrt(power) * 1.15);
  p.part("전구 밝기", () => {
    for (let i = 0; i <= 10; i++) {
      const a = (i / 10 - 0.5) * 3.48;
      p.line(275 + r * Math.sin(a), 92 - r * Math.cos(a), 275 + outer * Math.sin(a), 92 - outer * Math.cos(a), 1.35);
    }
  });
}
function particleView(p: Picture, material: number, current: number) {
  const salt = material === 0 || material === 3, fixed = material > 2;
  p.part("시료 속 입자", () => {
    const particles = [];
    for (const i of range(12)) {
      const sign = (i + Math.floor(i / 4)) % 2 ? 1 : -1;
      const x = 805 + (i % 4) * 29 + (fixed ? 0 : 4 * Math.cos(i * 4)),
        y = 111 + Math.floor(i / 4) * 39 + (fixed ? 0 : 6 * Math.sin(i * 5));
      if (salt) {
        particles.push({id: "ion" + i, x, y, species: sign < 0 ? "negative" : "positive"});
        if (!fixed && current > 0 && i >= 4 && i < 8) p.arrow(x - 9 * sign, y + 18, x + 9 * sign, y + 18, 1.15);
      } else if (material === 2) {
        const cluster = "water-" + i;
        particles.push({id: "o" + i, x, y, species: "oxygen", cluster},
          {id: "a" + i, x: x - 5, y: y + 4, species: "hydrogen", cluster},
          {id: "b" + i, x: x + 4, y: y + 5, species: "hydrogen", cluster});
      } else {
        p.path(place("M-8 0l5 -8h9l5 8-5 8h-9Z", x, y), 1.3, pale);
        p.dot(x - 7, y - 6, 4.5, "#aaa");
      }
    }
    if (particles.length) p.use({type: "particleScene", name: salt ? "양이온과 음이온" : "물 분자", x: 0, y: 0,
      particles, strokeWidth: 1.35, species: salt ? [
        {id: "positive", shape: "positive", radius: 10.5, fill: paper, signWidth: 1.4},
        {id: "negative", shape: "negative", radius: 10.5, fill: silver, signWidth: 1.4},
      ] : [{id: "oxygen", radius: 5.5, fill: "#aaa", strokeWidth: 1}, {id: "hydrogen", radius: 3, fill: paper, strokeWidth: 0.8}]});
  });
}

export const conductivity: Diagram = (p, s, voltage, v) => {
  const cx = 635, span = 7 + s.gap * 5.8, r = 4 + 0.72 * s.area;
  lens(p, 666, 162, 850, 151, 83);
  stamp(p, "supply", "전원 장치", 43, 64, 131);
  p.label(107, 31, detail(voltage, 2) + " V");
  p.label(108, 205, "전원 장치", 18);
  filament(p, v[1]);
  p.label(275, 205, "전구", 18);
  const [a, b, y] = meter(p, 373, 36, v[0] / 100, "전류계");
  p.label(461, 205, "전류계", 18);
  p.label(458, 17, detail(v[0], 3) + " mA", 17);
  const solid = s.material > 2;
  if (solid) stamp(p, "crystals", "고체 시료", cx - 65, 133, 130, 78);
  else beaker(p, cx, 203, 112, 113, 0.71);
  p.part("전극", () => {
    for (const u of [cx - span, cx + span]) {
      p.path("M" + [u - r, 71] + "h" + (2 * r) + "v103h" + (-2 * r) + "Z", 1.25, metal);
      p.oval(u, 71, r, 2, silver, 1.1);
    }
    p.arrow(cx - span, 51, cx + span, 51, 1.1, true);
    p.label(cx, 30, detail(s.gap) + " cm", 17);
    if (!solid) p.path("M581 123q54 18 108 0", 1.05, undefined, "#666");
    p.label(cx - span, 87, "+", 15, "center", 3);
    p.label(cx + span, 87, "−", 15, "center", 3);
  });
  p.part("연결선", () => {
    p.path("M114 150C101 166 28 167 24 219Q21 238 98 238H641Q726 238 726 167Q726 49 " +
      [cx + span, 71], 1.8);
    p.path("M134 150Q188 194 242 148M308 148Q355 202 " + [a, y] + "M" + [b, y] +
      "C545 181 537 54 " + [cx - span, 71], 1.8);
  });
  particleView(p, s.material, v[0]);
  p.label(364, 266, "(가)  전기 전도성 측정");
  p.label(850, 266, "(나)  " + ["소금물", "설탕물", "증류수", "고체 소금", "고체 설탕"][s.material]);
  p.target("position", 29, 31, 151, 163);
  p.target("gap", 580, 23, 117, 77);
  p.target("area", 579, 107, 122, 92, "y", 95);
  p.target("material", 759, 57, 182, 185);
};

export const light: Diagram = (p, s, t, v) => {
  const on = v[0] < s.threshold;
  p.label(101, 26, formatPosition("light", t));
  p.label(98, 52, "조도  " + Math.round(v[2]) + " lx", 17);
  if (on) {
    p.path("M328 65L254 230H469L386 65Z", 0, {
      gradient: "linear", x1: 0, y1: 0, x2: 0, y2: 1,
      stops: [{offset: 0, color: "#cdcdcd"}, {offset: 1, color: "#fff"}],
    });
    p.oval(362, 229, 107, 7, "#eee", 1, "#aaa");
  }
  stamp(p, "street", "거리", 16, 137, 532, 94);
  stamp(p, "streetlight", "가로등", 235, 27, 154, 205);
  p.leader(350, 43, 402, 23, "가로등");
  p.label(366, 100, on ? "켜짐" : "꺼짐", 17, "center", 3);
  p.rect(243, 71, 19, 21, silver, 1.4, 2);
  p.leader(244, 84, 205, 100, "조도 센서", 17);
  p.label(285, 265, "(가)  가로등과 센서");
  stamp(p, "sensor", "조도 센서", 602, 60, 128, 131);
  p.keepBackground(on ? "on" : "off");
  p.label(667, 28, "측정값  " + Math.round(v[0]) + " lx", 18);
  p.line(574, 24, 574, 237, 1.15, "#aaa", [6, 5]);
  p.part("점등 회로", () => {
    p.rect(796, 135, 110, 69, pale, 1.4, 1.5);
    p.label(851, 156, "점등 기준", 18);
    p.label(851, 181, s.threshold + " lx", 18);
    p.path("M637 190V221H814V204M665 190V210H795V184M822 135V78H787V56M906 165H932V56H889", 1.7);
    p.line(788, 56, 842, 56, 1.7);
    p.dot(842, 56, 3.3, paper);
    p.dot(888, 56, 3.3, paper);
    p.line(845, 56, 886, on ? 56 : 34, 2.15);
    p.label(855, 94, "스위치", 18);
  });
  p.label(763, 265, "(나)  자동 점등 회로");
  p.target("position", 9, 9, 200, 66);
  p.target("cloud", 27, 94, 164, 128);
  p.target("power", 226, 9, 248, 208, "y");
  p.target("interval", 599, 40, 140, 174);
  p.target("threshold", 778, 121, 142, 99, "y");
};

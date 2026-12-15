import {beaker, temperatureDetail, thermometer} from "./apparatus.js";
import {acidity, indicator, ions, metals, plates} from "./changes.js";
import {detail, range} from "./common.js";
import {instrument, vessel} from "./native.js";
import {type Diagram, guide, lens, paper} from "./picture.js";

export const redox: Diagram = (p, s, step, v) => {
  const original = plates[s.plate], deposit = metals[s.ion];
  for (const frame of [0, 1]) {
    const x = frame ? 550 : 91, cx = x + 215;
    const dissolved = frame ? v[2] : 0, left = frame ? v[0] : s.ions, solid = frame ? v[1] : 0;
    lens(p, x + 39, 143, cx, 122, 94);
    beaker(p, x, 199, 105, 123, 0.71);
    instrument(p, frame ? "반응 후 금속판" : "처음 금속판", {
      kind: "load", x: x - 6, y: 175, width: 36 - dissolved * 0.65, height: 147,
      depth: {x: 6, y: -4}, fill: "#aaa",
    });
    p.leader(x + 9, 43, x + 38, 22, original + "판", 18);
    p.path("M" + [x - 50, 113] + "q50 15 100 0", 1.1, undefined, "#666");
    for (let i = 0; i < solid; i++) {
      const u = x - 15 + (i % 3) * 11, y = 130 + Math.floor(i / 3) * 12;
      p.path("M" + [u, y] + "l4 -4 5 3 -2 6 -6 0Z", 1, "#555");
    }
    p.use({type: "particleScene", name: frame ? "반응 후 수용액" : "처음 수용액", x: cx, y: 122, fontSize: 13, strokeWidth: 1.3,
      species: [{id: "ion", radius: 11.6, fill: paper}, {id: "dissolved", radius: 11.6, fill: "#bebebe"}],
      particles: range(left + dissolved).map(i => {
        const {a, b} = [{a: -34, b: -55}, {a: 14, b: -57}, {a: -53, b: -20}, {a: -9, b: -22},
          {a: 39, b: -30}, {a: 62, b: 1}, {a: 15, b: 8}, {a: -30, b: 11}, {a: -60, b: 24},
          {a: -32, b: 48}, {a: 8, b: 59}, {a: 43, b: 39}][i];
        return {id: "p" + i, x: a, y: b, species: i < left ? "ion" : "dissolved",
          label: {text: i < left && s.ion === 1 ? "+" : "2+", dy: 0}};
      }),
    });
    p.label(cx - 24, 237, ions[s.ion] + " " + left + "개", 17);
    if (dissolved) p.label(cx + 77, 237, original + "²⁺ " + dissolved + "개", 17);
    p.label(x, 227, solid ? deposit + " 석출" : ions[s.ion] + " 수용액", 17);
    p.label(x + 91, 269, frame ? "(나)  " + step + "단계" : "(가)  반응 전");
    if (!frame) {
      p.target("plate", x - 53, 14, 117, 91);
      p.target("ion", x - 62, 110, 124, 131);
      p.target("ions", cx - 95, 26, 190, 190);
    } else p.target("position", 480, 22, 415, 205);
  }
  p.arrow(422, 134, 472, 134, 3.4);
};

export const neutral: Diagram = (p, s, x, v) => {
  for (const [i, cx] of [109, 309].entries()) {
    const vol = i ? x : 50 - x;
    const y = beaker(p, cx, 192, 104, 119, vol / 62);
    p.part("부피 눈금", () => {
      for (let j = 1; j <= 10; j++) p.path("M" + [cx + 45, 192 - 119 * j * 5 / 62] + "l" + (j % 2 ? "-7 1" : "-13 2"), 0.9);
      p.line(cx - 34, y, cx + 12, y, 0.85, "#666", guide);
    });
    p.label(cx, 25, i ? "NaOH 수용액" : "염산", 19);
    p.label(cx, 48, detail(i ? s.base : s.acid, 2) + " mol/L", 17);
    p.label(cx, 222, detail(vol, 2) + " mL");
    p.target(i ? "base" : "acid", cx - 80, 7, 155, 52, "y");
    p.target("position", cx - 62, 64, 125, 168, "y", i ? 96 : -96);
  }
  p.arrow(397, 133, 472, 133, 2.8);
  p.label(434, 108, "혼합", 18);
  p.label(214, 267, "(가)  혼합 전");
  const level = 0.68, fill = v[1] === 0 ? 0 : s.acid * (50 - x) - s.base * x;
  lens(p, 568, 62, 792, 127, 103);
  beaker(p, 570, 203, 128, 122, level, "#d4d4d4");
  thermometer(p, 568, 13, v[0]);
  p.path("M509 120Q570 144 631 120", 1.15, undefined, "#777");
  p.label(570, 237, "50 mL");
  temperatureDetail(p, 792, 127, v[0]);
  p.label(792, 256, "BTB 용액  " + indicator(fill) + " (" + acidity(fill) + ")", 18);
  p.label(570, 269, "(나)  혼합 후");
  p.target("initial", 686, 23, 211, 208, "y");
};

export const heat: Diagram = (p, s, t, v) => {
  for (const [i, x] of [183, 532].entries()) {
    const temp = i ? v[0] : 20, h = s.water / 385;
    if (i) lens(p, x - 26, 60, 807, 131, 102);
    vessel(p, "열량계", {kind: "calorimeter", x, y: 102, width: 161, height: 115, depth: 18, wall: 10, level: h,
      thermal: {probe: true, probeOffset: -0.38, probeDepth: 0.88, probeLift: 0.72,
        stirrer: true, stirrerOffset: 0.38, stirrerLift: 0.31, stirrerDepth: 0.93, column: temp / 42}});
    p.label(x - 7, 266, i ? "(나)  " + detail(t) + "초 후" : "(가)  반응 전");
    if (!i) {
      p.leader(156, 48, 117, 31, "온도계", 18);
      p.leader(212, 73, 248, 46, "젓개", 18);
      p.leader(110, 168, 84, 133, "단열재", 18);
      p.leader(127, 202, 94, 219, s.water + " g", 17);
    }
  }
  p.arrow(312, 157, 401, 157, 3);
  p.label(357, 104, s.direction ? "흡열" : "발열");
  p.label(357, 131, detail(s.energy, 2) + " kJ", 18);
  temperatureDetail(p, 807, 131, v[0]);
  p.label(807, 266, "온도계 확대");
  p.target("water", 97, 96, 172, 142, "y");
  p.target("direction", 313, 83, 87, 36);
  p.target("energy", 311, 121, 96, 57);
  p.target("position", 444, 14, 195, 221);
  p.target("leak", 17, 104, 74, 93, "y");
};

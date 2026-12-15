import type {ApparatusUnit} from "../apparatus/apparatus-types.js";
import {instrument, unit, verticalCoil} from "./native.js";
import {meter} from "./apparatus.js";
import {detail, range} from "./common.js";
import {type Diagram, gray, guide, paper} from "./picture.js";

function magnets(x: number, y: number, n: number, pole: number, h: number): ApparatusUnit[] {
  return range(n).map(j => unit({
    kind: "magnet", x, y: y + (n / 2 - j) * h, width: 1.34 * h, height: h,
    cylinder: {arc: h * 0.069}, magnet: {first: pole ? "N" : "S", symbols: h >= 36, fontSize: 15},
  }, "magnet" + (j + 1)));
}

export const induction: Diagram = (p, s, t, v, run) => {
  const cx = 447, cy = 161, h = 69 + s.release * 0.75, start = cy - h;
  const now = cy - v[3] * h / s.release;
  for (let n = 1; n <= 3; n++) {
    const x = n * 80 - 20;
    p.use({type: "apparatusScene", name: "막대자석 " + n + "개", x: 0, y: 0, strokeWidth: 1.32,
      units: magnets(x, 127, n, s.pole, 39)});
    p.label(x, 211, n + "개", 18);
    if (n === s.stack) p.part("선택 표시", () => p.line(x - 19, 225, x + 19, 225, 1.75));
    p.target("stack", x - 33, 51, 66, 178, "y", 90, n);
  }
  p.label(140, 27, "같은 막대자석", 19);
  p.label(140, 266, "(가)  자석의 조합");
  p.target("pole", 55, 7, 175, 38);
  instrument(p, "스탠드", {kind: "stand", x: 587, y: 234, width: 127, height: 218,
    stand: {altitude: 73, overhang: 18, foot: 125, round: true}});
  if (t > 0.005) p.part("낙하 전 위치", () => {
    for (const j of range(s.stack)) {
      const top = start + (j - s.stack / 2) * 18;
      p.path("M" + [cx - 12, top] + "h24v18h-24Z", 1.15, undefined, gray, [4, 3]);
    }
  });
  const peak = Math.max(...[run.events[0], run.events[2]].map(e => Math.abs(run.read(e.at)[0])));
  const [a, b, port] = meter(p, 727, 56, v[0] / Math.max(45, peak));
  const falling = now - s.stack * 9 < 250;
  // A cable starts at a native lead anchor. Moving or resizing the coil in
  // the editor keeps the wire attached to the correct terminal.
  p.use({type: "apparatusScene", name: "자석과 코일", x: 0, y: 0, strokeWidth: 1.32,
    units: [
      ...(falling ? magnets(cx, now, s.stack, s.pole, 18).filter(u => u.y - u.height < 249) : []),
      verticalCoil(cx, cy + 32, s.turns),
    ],
    cables: [
      {id: "left", from: {unit: "coil", pin: "leadA"}, to: {x: a, y: port},
        out: {x: -1, y: 79}, in: {x: 0, y: 89}, strokeWidth: 2},
      {id: "right", from: {unit: "coil", pin: "leadB"}, to: {x: b, y: port},
        out: {x: 1, y: 56}, in: {x: 0, y: 97}, strokeWidth: 2},
    ],
  });
  if (falling && now + s.stack * 9 > 249) p.part("관찰 영역", () => p.rect(cx - 18, 249, 36, 21, paper, 0));
  p.part("낙하 높이", () => {
    p.leader(492, 144, 516, 119, "코일", 18);
    p.line(332, cy, 389, cy, 1.15, "#555", guide);
    p.line(332, start, cx - 16, start, 1.05, "#555", guide);
    p.arrow(348, start, 348, cy, 1.3, true);
    p.label(337, (start + cy) / 2, s.release + " cm", 18, "right", 4);
    p.label(499, 20, "낙하", 18);
    p.arrow(499, 37, 499, 67, 1.65);
    p.label(547, 139, s.turns + "회", 17, "center", 3);
  });
  p.label(810, 26, "검류계", 19);
  p.label(810, 46, detail(v[0], 2) + " mA", 17);
  p.label(584, 271, "(나)  자석의 낙하와 유도 전류", 19, "center", 4);
  p.target("release", 273, 55, 109, 118, "y", 72);
  p.target("pole", cx - 24, 39, 48, 81);
  p.target("turns", 387, 122, 173, 85, "y");
  p.target("position", 714, 51, 192, 164);
};

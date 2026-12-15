import {uTube} from "./native.js";
import {detail, range} from "./common.js";
import {type Diagram, type Picture, guide, ink, lens, pale, paper, silver} from "./picture.js";

function tube(p: Picture, x: number, a: number, b: number) {
  const y1 = 88 - 1.86 * (a - 60), y2 = 88 - 1.86 * (b - 60);
  const arm = (y: number) => ({height: 123, level: 151 - y, end: "rim", surface: "ellipse"} as const);
  uTube(p, "U자관", {x, y: 151, span: 136, bore: 32, drop: 68,
    left: arm(y1), right: arm(y2), fill: "#d6d6d6", membrane: 3.8, coupled: true});
  return [y1, y2];
}

export const osmosis: Diagram = (p, s, t, v) => {
  tube(p, 151, 60, 60);
  p.line(99, 88, 203, 88, 1.05, ink, guide);
  p.leader(78, 164, 52, 194, "왼쪽", 17);
  p.leader(226, 164, 251, 194, "오른쪽", 17);
  p.leader(151, 219, 184, 237, "반투막", 18);
  p.label(151, 266, "(가)  처음 상태");
  p.label(83, 125, detail(s.left), 17);
  p.label(219, 125, detail(s.right), 17);
  p.arrow(279, 112, 342, 112, 3.8);
  p.label(311, 89, detail(t) + "분", 18);
  lens(p, 477, 217, 774, 131, 103);
  const [a, b] = tube(p, 477, v[0], v[1]);
  if (Math.abs(a - b) > 1) {
    p.line(425, a, 517, a, 1.1, ink, guide);
    p.line(444, b, 529, b, 1.1, ink, guide);
    p.arrow(469, a, 469, b, 1.2, true);
    p.line(469, Math.min(a, b) + 3, 480, 34, 1);
    p.label(480, 20, "높이 차", 17);
  } else p.line(425, a, 529, b, 1.1, ink, guide);
  p.label(477, 266, "(나)  " + detail(t) + "분 후");
  p.part("막의 확대도", () => {
    for (let i = -5; i <= 5; i++) p.rect(768, 124 + i * 18, 12, 13, silver, 1.1, 2);
    const particles = [];
    for (let j = 0; j < 2; j++) {
      const count = Math.round((j ? s.right : s.left) * 1.5);
      for (const i of range(15)) {
        const x = 774 + (j ? 1 : -1) * (25 + (i % 3) * 21 + (i % 2) * 4), y = 76 + Math.floor(i / 3) * 27;
        const id = j + "-" + i;
        if (i < count) particles.push({id: "s" + id, x, y, species: "solute"});
        particles.push({id: "w" + id, x: x + 7, y: y + 11, species: "water"});
      }
    }
    p.use({type: "particleScene", name: "물과 용질", x: 0, y: 0, particles, strokeWidth: 1.1,
      species: [{id: "water", radius: 2.5, fill: paper}, {id: "solute", radius: 6.3, fill: "#666"}]});
    if (s.permeability && s.left !== s.right) {
      const d = Math.sign(s.right - s.left);
      p.rect(743, 131, 62, 13, paper, 0);
      p.arrow(774 - d * 28, 138, 774 + d * 28, 138, 2.1);
    }
    p.dot(688, 262, 3, paper); p.label(703, 262, "물", 18, "left");
    p.dot(762, 262, 6, "#666"); p.label(777, 262, "용질", 18, "left");
    p.rect(838, 255, 11, 14, pale); p.label(858, 262, "반투막", 18, "left");
  });
  p.target("left", 46, 16, 80, 184, "y");
  p.target("right", 180, 16, 80, 184, "y");
  p.target("position", 377, 20, 190, 209);
  p.target("permeability", 676, 27, 196, 204);
};

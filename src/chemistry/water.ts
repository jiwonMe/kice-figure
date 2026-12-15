import type {ParticleGuide, ParticleSceneMark} from "./particle-types.js";
import type {DiagramPoint} from "../graphics/diagram-types.js";
import {offsetPoint} from "../graphics/diagram-vector.js";

/** Oxygen centre, offsets of both hydrogens and their depth order in projection. */
type Site = [number, number, number, number, number, number, (-1 | 0 | 1)?];
type Pair = [number, number];
type Tip = [number, number, number];
type Field = {sites: Site[]; links: Pair[]; tips: Tip[]};
const solid: Field = {
  sites: [
    [29, 53.5, 6.5, -4, 0, -7, 0],
    [60.5, 35.6, 1.5, -7, -1, -9, 1],
    [92, 53.3, 1, -7, -6, -1, 1],
    [123.4, 35.3, -6.5, 4.4, 8.2, 4.5, -1],
    [153.4, 53.2, 8, 4, 1, -7.5, 1],
    [28.9, 90.2, 0.6, -8.4, -5.3, 4.4, 1],
    [92, 90.3, 0.4, -8.3, 6, 4.4, 1],
    [155.6, 90.4, 0.3, -7.2, 5.3, 2.8, 1],
    [60.5, 108.1, 6.6, -4.6, -7.6, -4, 1],
    [123.5, 108.3, 4.9, -4.6, 6, -0.7, 1],
    [60.5, 145, 6.9, 3.5, 1, -8.4, 1],
    [123.6, 145.3, 0.5, -8.6, 7.2, 0.4, 1],
    [91.7, 163.2, 7.2, -4.5, 1.2, 7.8, 1],
  ],
  links: [
    [4, 7],
    [0, 1],
    [0, 5],
    [1, 2],
    [2, 3],
    [3, 4],
    [2, 6],
    [5, 8],
    [6, 8],
    [6, 9],
    [7, 9],
    [8, 10],
    [9, 11],
    [10, 12],
    [11, 12],
  ],
  tips: [
    [3, 123, 16],
    [5, 11, 100],
    [7, 174, 100],
    [10, 42, 156],
    [11, 140, 155],
  ],
};
const liquid: Field = {
  sites: [
    [259.9, 35.4, -1.8, -5.8, -4, 7, 1],
    [298.4, 20.6, -8.5, 0, 7.4, -5, 1],
    [338.2, 38.3, -8, -1.3, 5.9, -6.2, -1],
    [235.5, 69.7, -4.6, -7.6, -6, 7.6, 1],
    [299, 54.4, 1.4, 7.8, -6.7, -5.2, 1],
    [365.4, 65.4, 0.4, 9.4, 6.8, -4.6, -1],
    [272.2, 82.8, -4.3, -7.4, -8.7, 1.6, 1],
    [326, 77.9, 4, 8.5, -7.5, 1.7, -1],
    [243.4, 113, -1.6, -8.1, 9.6, 0.4, 1],
    [286.7, 117.7, -1, -7.7, 8.6, 3, 1],
    [324.7, 116.6, -8.1, -3.8, 0, 8.8, -1],
    [369.1, 106.1, -8, 0.3, 6.2, 5.5, 1],
    [269.6, 148.7, 8, -0.6, -1.2, 9.4, 1],
    [312.1, 157.9, -0.3, 5.8, 9.4, 0.6, 1],
    [352.3, 137.3, -6, 5.2, 8.6, 3.5, 1],
  ],
  links: [
    [0, 3],
    [0, 4],
    [1, 2],
    [5, 11],
    [6, 9],
    [7, 10],
    [8, 9],
    [10, 13],
    [11, 14],
    [12, 13],
  ],
  tips: [
    [8, 224, 117],
    [12, 250, 156],
  ],
};

function scene(x: number, y: number, k: number): ParticleSceneMark {
  return {
    type: "particleScene",
    x,
    y,
    fontSize: 23 * k,
    strokeWidth: 1.16 * k,
    frames: [],
    species: [
      {id: "O", radius: 8.83 * k, fill: "#bababa", highlight: "#fff"},
      {id: "H", radius: 4 * k, fill: "#535353", highlight: "#aaa"},
    ],
    particles: [],
    guides: [],
  };
}
export function makeWaterMolecule(x: number, y: number, k = 1) {
  const m = scene(x, y, k * 2.5);
  m.name = "물 분자";
  m.fontSize = 20 * k;
  m.strokeWidth = 1.2 * k;
  const atom = {x: 0, y: -6 * k};
  m.particles = [
    {...atom, id: "O1", cluster: "M1", species: "O"},
    ...[-1, 1].map((s, i) => ({
      ...offsetPoint(atom, -90 + s * 52.25, 23 * k),
      id: "H" + (i + 1),
      species: "H",
      cluster: "M1",
    })),
  ];
  return m;
}

/** Positions relative to a movable aperture. Each atom is a real particle
 * with an independent hit target. Links follow oxygen centres by stable ID. */
function populate(
  m: ParticleSceneMark,
  frame: string,
  at: DiagramPoint,
  source: Field,
  k: number,
  center: DiagramPoint,
) {
  const r = 82.2 * k;
  m.frames!.push({id: frame, ...at, width: 2 * r, height: 2 * r, shape: "ellipse", clip: true});
  const atom = (i: number) => frame + (i + 1) + "O";
  for (const [i, [a, b, u, v, w, h, front = 1]] of source.sites.entries()) {
    const x = (a - center.x) * k,
      y = (b - center.y) * k,
      cluster = frame + (i + 1);
    const oxygen = {x, y, id: atom(i), species: "O", cluster, frame};
    const H1 = {x: x + u * k, y: y + v * k, id: cluster + "H1", species: "H", cluster, frame};
    const H2 = {x: x + w * k, y: y + h * k, id: cluster + "H2", species: "H", cluster, frame};
    m.particles.push(...(front === -1 ? [H1, H2, oxygen] : front === 0 ? [oxygen, H1, H2] : [H2, oxygen, H1]));
  }
  const bond = (i: number, to: ParticleGuide["to"]) =>
    m.guides!.push({
      from: atom(i),
      to,
      surface: true,
      dots: {radius: 1.46 * k, spacing: 6.18 * k},
    });
  for (const [i, j] of source.links) bond(i, atom(j));
  for (const [i, a, b] of source.tips) bond(i, {frame, x: (a - center.x) * k, y: (b - center.y) * k});
  return m.frames!.at(-1)!;
}

export function makeWaterNetwork(x: number, y: number, k = 1, single = false) {
  const m = scene(x, y, k);
  m.name = single ? "물 분자 배열" : "물 분자 배열 비교";
  const a = populate(m, "A", {x: -103 * k, y: -17 * k}, solid, k, {x: 93.3, y: 93.3});
  if (!single) {
    const b = populate(m, "B", {x: 106 * k, y: -17 * k}, liquid, k, {x: 302.1, y: 93.3});
    a.caption = {text: "A", fontSize: 28.8 * k, dy: 20 * k};
    b.caption = {text: "B", fontSize: 28.8 * k, dy: 20 * k};
  }
  const legend = {
    id: "범례",
    x: (single ? 34 : 1.5) * k,
    y: (single ? 83 : 66.2) * k,
    width: (single ? 86 : 59) * k,
    height: (single ? 64 : 60) * k,
    strokeWidth: 0.94 * k,
  };
  m.frames!.push(legend);
  for (const [i, species] of ["H", "O"].entries())
    m.particles.push({
      id: "key" + species,
      frame: "범례",
      x: (single ? -27 : -12.7) * k,
      y: (i ? 15.4 : -12.2) * k,
      species,
      label: {
        text: single ? ["수소", "산소"][i] : species,
        fontSize: (single ? 23.6 : 27.8) * k,
        dx: (single ? 41 : 28.3) * k,
        dy: 0,
      },
    });
  return m;
}

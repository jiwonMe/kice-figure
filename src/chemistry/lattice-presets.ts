import type {LatticeNetworkMark, LatticeNode, LatticeBond} from "./lattice-types.js";

export type LatticePreset = "diamond" | "graphite" | "tetrahedron";
type XY = [number, number];
const carbons = (points: XY[], cx: number, cy: number): LatticeNode[] =>
  points.map(([x, y], i) => ({
    id: "C" + (i + 1),
    x: Math.round((x - cx) * 100) / 100,
    y: Math.round((y - cy) * 100) / 100,
  }));
function bonds(pairs: number[][]): LatticeBond[] {
  return pairs.map(([a, b]) => ({from: "C" + (a + 1), to: "C" + (b + 1)}));
}
function graphite() {
  // Five fused hexagons. An extra pair closes the staggered edge of alternate sheets.
  const pts: XY[] = [
    [56.68, 19.53],
    [83.02, 18.46],
    [104.68, 26.55],
    [130.49, 25.49],
    [152.79, 33.51],
    [178.94, 32.69],
    [200.94, 40.51],
    [189.54, 50.56],
    [163.16, 51.48],
    [151.96, 61.45],
    [125.69, 62.54],
    [103.65, 54.53],
    [77.55, 55.28],
    [55.88, 47.4],
    [67.06, 37.5],
    [45.2, 29.51],
    [93.23, 36.5],
    [114.77, 44.49],
    [141.31, 43.48],
    [226.12, 39.51],
    [248.75, 47.79],
    [237.64, 57.48],
    [211.17, 58.54],
    [200.87, 68.48],
    [173.62, 69.51],
  ];
  const nodes = carbons(pts, 120, 105);
  for (const n of nodes.slice(19)) n.parity = "even";
  const edges = new Map<string, number[]>();
  for (const ring of [
    [0, 1, 2, 16, 14, 15],
    [2, 3, 4, 18, 17, 16],
    [4, 5, 6, 7, 8, 18],
    [14, 16, 17, 11, 12, 13],
    [17, 18, 8, 9, 10, 11],
    [6, 19, 20, 21, 22, 7],
    [8, 7, 22, 23, 24, 9],
  ]) {
    ring.forEach((a, i) => {
      const pair = [a, ring[(i + 1) % ring.length]].sort((a, b) => a - b);
      edges.set(pair.join(), pair);
    });
  }
  return {
    nodes,
    bonds: bonds([...edges.values()]),
    layers: {
      x: 0,
      y: 65,
      count: 3,
      stagger: {x: -26.65, y: -3},
      guides: true,
      tolerance: 4.75,
      strokeWidth: 0.77,
      dash: [3.67, 2.95],
    },
  };
}
function diamond() {
  const points: XY[] = [
    [124.54, 13.84],
    [125.21, 48.7],
    [91.64, 60.39],
    [160.58, 59.86],
    [134.79, 74.71],
    [92.31, 98.42],
    [161.32, 98.34],
    [57.17, 113.21],
    [123.89, 109.95],
    [135.42, 113.92],
    [195.87, 110.29],
    [102.1, 125.59],
    [170.63, 125.34],
    [145.27, 140.74],
    [57.29, 156.31],
    [124.59, 150.72],
    [196.7, 149.4],
    [20.37, 166.37],
    [87.1, 162.42],
    [103.58, 171.27],
    [134.21, 177.21],
    [156.64, 160.64],
    [171.81, 164.78],
    [203.6, 174.58],
    [224.11, 156.41],
    [60.65, 183.16],
    [108.38, 197.36],
    [149.42, 184.63],
    [180.91, 193.22],
    [155.83, 212.2],
  ];
  const pairs = [
    [0, 1],
    [1, 2],
    [1, 3],
    [1, 4],
    [2, 5],
    [3, 6],
    [5, 7],
    [5, 8],
    [6, 8],
    [4, 9],
    [6, 10],
    [5, 11],
    [9, 11],
    [6, 12],
    [9, 12],
    [9, 13],
    [7, 14],
    [8, 15],
    [10, 16],
    [14, 17],
    [14, 18],
    [15, 18],
    [11, 19],
    [15, 20],
    [19, 20],
    [15, 21],
    [16, 21],
    [12, 22],
    [20, 22],
    [16, 23],
    [22, 23],
    [16, 24],
    [14, 25],
    [19, 25],
    [19, 26],
    [13, 27],
    [26, 27],
    [22, 28],
    [27, 28],
    [27, 29],
  ];
  return {nodes: carbons(points, 122, 113), bonds: bonds(pairs)};
}
export function makeLattice(x: number, y: number, scale = 1, preset: LatticePreset = "diamond"): LatticeNetworkMark {
  const base = {type: "latticeNetwork" as const, x, y, scale, fontSize: 23 * scale};
  if (preset === "tetrahedron") {
    const arms: XY[] = [
      [0.06, -52.75],
      [40.92, -0.18],
      [12.71, 41.63],
      [-51.59, 11.92],
    ];
    return {
      ...base,
      styles: [
        {id: "O", radius: 23, tone: "light"},
        {id: "Si", radius: 10.8, tone: "dark"},
      ],
      nodes: [...arms.map(([x, y], i) => ({id: "O" + (i + 1), x, y})), {id: "Si", x: 0, y: 0, style: "Si"}],
      bonds: arms.map((_, i) => ({from: "Si", to: "O" + (i + 1), hollow: true})),
      strokeWidth: 4.6,
    };
  }
  const sheet = preset === "graphite";
  return {
    ...base,
    ...(sheet ? graphite() : diamond()),
    strokeWidth: sheet ? 1.39 : 1.61,
    styles: [{id: "C", tone: sheet ? "charcoal" : "dark", radius: sheet ? 6.37 : 5.01, strokeWidth: 1.17}],
    caption: {text: sheet ? "C(*s*, 흑연)" : "C(*s*, 다이아몬드)", dy: 25 * scale},
  };
}

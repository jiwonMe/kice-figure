import { t } from "../i18n/index.js";
import type {Chromosome, ChromosomeSetMark} from "./chromosome-types.js";
import {chromosomeFrame} from "./chromosome-geometry.js";
import {nextId, scienceSheet} from "../science-edit.js";
import type {Path} from "../workspace/figure-path.js";
import {offsetPoint} from "../graphics/diagram-vector.js";

export function chromosomePart(m: ChromosomeSetMark, key: string) {
  if (key === "diagram" || (key === "cell" && m.cell) || (key === "spindle" && m.spindle))
    return {kind: key, i: 0, j: 0} as const;
  const fiber = /^strand:(left|right):(\d+)$/.exec(key);
  if (m.spindle && fiber) {
    const i = Number(fiber[2]),
      f = m.chromosomes[i]?.fibers;
    if (f === "both" || f === fiber[1]) return {kind: "strand", i, j: fiber[1] === "left" ? 0 : 1} as const;
  }
  const k = m.chromosomes.findIndex((c) => key === "chromosomes:" + c.id);
  if (k >= 0) return {kind: "chromosomes", i: k, j: 0} as const;
  const found = /^(arms|loci):(\d+):(\d+)$/.exec(key);
  if (found) {
    const i = Number(found[2]),
      j = Number(found[3]),
      c = m.chromosomes[i];
    if (found[1] === "arms" && c?.kind === "arms" && c.arms[j]) return {kind: "arms", i, j} as const;
    if (found[1] === "loci" && c?.kind === "pair" && c.loci?.[j]) return {kind: "loci", i, j} as const;
  }
}
export function removeChromosomePart(m: ChromosomeSetMark, key: string) {
  const part = chromosomePart(m, key);
  if (!part || part.kind === "diagram") return m;
  const {i, j} = part,
    next = structuredClone(m),
    c = next.chromosomes[i];
  switch (part.kind) {
    case "cell":
      delete next.cell;
      break;
    case "spindle":
      delete next.spindle;
      for (const q of next.chromosomes) {
        delete q.fibers;
        delete q.strands;
      }
      break;
    case "strand": {
      if (c.fibers === "both") c.fibers = j === 0 ? "right" : "left";
      else delete c.fibers;
      if (c.strands) delete c.strands[j === 0 ? "left" : "right"];
      break;
    }
    case "chromosomes":
      if (m.chromosomes.length <= 1) return m;
      next.chromosomes.splice(i, 1);
      break;
    case "arms":
      if (c.kind !== "arms" || c.arms.length <= 1) return m;
      c.arms.splice(j, 1);
      break;
    case "loci":
      if (c.kind === "pair") c.loci!.splice(j, 1);
      break;
  }
  return next;
}
function shape(id: string, x: number, y: number, k: number, kind: "pair" | "x" | "v"): Chromosome {
  const common = {id, x, y, width: 13 * k, centerRadius: 4.7 * k};
  if (kind === "pair")
    return {
      ...common,
      kind,
      separation: 22 * k,
      upper: 50 * k,
      lower: 62 * k,
      centerFill: "#aaa",
      loci: [
        {at: -0.59, left: {text: "A"}, right: {text: "a"}},
        {at: 0.68, left: {text: "b"}, right: {text: "B"}},
      ],
    };
  const arm = (x: number, y: number, bend: number) => ({x: x * k, y: y * k, bend: bend * k});
  const arms =
    kind === "v"
      ? [arm(-22, 45, 4), arm(29, 34, -4)]
      : [arm(-27, -42, 3), arm(24, -40, -3), arm(-25, 56, -4), arm(28, 53, 4)];
  return {...common, kind: "arms", arms, fill: "#d3d3d3"};
}
export function addChromosome(m: ChromosomeSetMark, kind: "pair" | "x" | "v" | "copy", i = 0) {
  const k = (m.fontSize ?? 26) / 22,
    id = nextId(m.chromosomes, "C"),
    original = m.chromosomes[i];
  const c =
    kind === "copy"
      ? {...structuredClone(original), id, x: original.x + 30 * k, y: original.y + 15 * k}
      : shape(id, 0, 0, k, kind);
  // Prefer a free position inside the cell, away from existing centromeres.
  if (kind !== "copy") {
    const rx = m.cell?.rx ?? 150 * k,
      ry = m.cell?.ry ?? rx;
    const options = [
      {x: 0, y: 0},
      ...Array.from({length: 12}, (_, i) => ({
        x: rx * 0.57 * Math.cos((i * Math.PI) / 6),
        y: ry * 0.5 * Math.sin((i * Math.PI) / 6),
      })),
    ];
    const score = (p: {x: number; y: number}) =>
      Math.min(...m.chromosomes.map((q) => Math.hypot(p.x - q.x, (p.y - q.y) * 0.67)));
    const best = options.sort((a, b) => score(b) - score(a))[0];
    c.x = +best.x.toFixed(2);
    c.y = +best.y.toFixed(2);
  }
  return {next: {...m, chromosomes: [...m.chromosomes, c]}, key: "chromosomes:" + id};
}
export function appendArmOrLocus(m: ChromosomeSetMark, i: number) {
  const next = structuredClone(m),
    q = next.chromosomes[i];
  if (q.kind === "arms") {
    if (q.arms.length === 4) return {next: m, key: "chromosomes:" + q.id};
    const choices = Array.from({length: 24}, (_, i) => offsetPoint({x: 0, y: 0}, 15 * i, q.width * 4));
    const score = (p: {x: number; y: number}) => Math.min(...q.arms.map((a) => Math.hypot(a.x - p.x, a.y - p.y)));
    const {x, y} = choices.sort((a, b) => score(b) - score(a))[0];
    q.arms.push({x: +x.toFixed(2), y: +y.toFixed(2)});
    return {next, key: "arms:" + i + ":" + (q.arms.length - 1)};
  }
  const loci = (q.loci ??= []);
  const locations = [-1, 0, 1, ...loci.map((l) => l.at)].sort((a, b) => a - b);
  let gap = 0,
    at = -0.5;
  for (let j = 1; j < locations.length; j++) {
    const value = locations[j] - locations[j - 1];
    if (value > gap) {
      gap = value;
      at = locations[j] - gap / 2;
    }
  }
  loci.push({at: +at.toFixed(5), left: {text: "A"}, right: {text: "a"}});
  return {next, key: "loci:" + i + ":" + (loci.length - 1)};
}
export function chromosomeSheet(m: ChromosomeSetMark, base: Path) {
  return scienceSheet(
    m.chromosomes,
    [...base, "chromosomes"],
    [
      {key: "id", name: t("번호"), locked: true},
      {key: "x", name: "X", numeric: true},
      {key: "y", name: "Y", numeric: true},
      {key: "angle", name: t("회전"), numeric: true, optional: true},
      {key: "width", name: t("두께"), numeric: true},
      {key: "centerRadius", name: t("동원체 반지름"), numeric: true, optional: true},
    ],
    (rows) => {
      for (const row of rows) {
        if (row.width <= 0 || (row.centerRadius ?? 0) < 0)
          throw Error(t('두께는 양수, 동원체 반지름은 0 이상으로 입력하세요.'));
        chromosomeFrame(row, m.fontSize ?? 26);
      }
    },
  );
}
export function makeChromosomeSet(x: number, y: number, k = 1): ChromosomeSetMark {
  const a = shape("C1", -56 * k, 0, k, "x");
  if (a.kind === "arms") a.arms[0].band = {at: 0.64, width: 5 * k, label: {text: "A", dx: -19 * k, dy: -2 * k}};
  return {
    type: "chromosomeSet",
    x,
    y,
    cell: {rx: 132 * k, ry: 108 * k, strokeWidth: 1.3 * k},
    fontSize: 22 * k,
    strokeWidth: 1.2 * k,
    chromosomes: [a, shape("C2", 48 * k, -6 * k, k, "pair")],
  };
}

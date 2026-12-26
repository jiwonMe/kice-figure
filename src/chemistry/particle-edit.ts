import { t as tr } from "../i18n/index.js";
import type {ParticleItem, ParticleSceneMark} from "./particle-types.js";
import {particleLayout} from "./particle-geometry.js";
import {address, type Sheet} from "../workspace/sheet.js";
import type {Path} from "../workspace/figure-path.js";
import {nextId} from "../science-edit.js";

export function makeParticle(x: number, y: number, k = 1): ParticleSceneMark {
  return {
    type: "particleScene",
    x,
    y,
    fontSize: 20 * k,
    strokeWidth: 1.15 * k,
    species: [
      {id: "X", radius: 11 * k, fill: "black"},
      {id: "Y", radius: 9 * k, fill: "white"},
    ],
    frames: [
      {id: "반응 전", x: -111 * k, y: 0, width: 148 * k, height: 148 * k, shape: "ellipse", caption: {text: "반응 전"}},
      {id: "반응 후", x: 111 * k, y: 0, width: 148 * k, height: 148 * k, shape: "ellipse", caption: {text: "반응 후"}},
    ],
    particles: [
      ["X", -27, -21],
      ["Y", -10, -32],
      ["Y", 21, 14],
      ["Y", 6, 24],
      ["X", -3, 0],
      ["Y", -19, 12],
      ["Y", 12, -13],
      ["Y", 22, 33],
    ].map(([species, u, v], i) => ({
      id: "P" + (i + 1),
      species: String(species),
      x: +u * k,
      y: +v * k,
      frame: i < 4 ? "반응 전" : "반응 후",
      cluster: i < 4 ? "M" + Math.floor(i / 2) : i < 7 ? "M2" : undefined,
    })),
    guides: [{kind: "arrow", from: {x: -28 * k, y: 0}, to: {x: 28 * k, y: 0}}],
  };
}
export function particlePart(m: ParticleSceneMark, key: string) {
  if (key === "diagram") return {kind: key, i: 0} as const;
  const [kind, n] = key.split(":"),
    i = +n;
  if (
    (kind === "species" && m.species[i]) ||
    (kind === "frames" && m.frames?.[i]) ||
    (kind === "particles" && m.particles[i]) ||
    (kind === "guides" && m.guides?.[i])
  )
    return {kind, i} as const;
}
export function removeParticlePart(m: ParticleSceneMark, key: string) {
  const part = particlePart(m, key);
  if (!part || part.kind === "diagram") return m;
  const {kind, i} = part,
    next = structuredClone(m);
  if (kind === "particles") {
    const id = m.particles[i].id;
    next.particles.splice(i, 1);
    if (next.guides) next.guides = next.guides.filter((q) => q.from !== id && q.to !== id);
  } else if (kind === "guides") next.guides!.splice(i, 1);
  else if (kind === "species") {
    if (m.species.length === 1 || m.particles.some((q) => q.species === m.species[i].id)) return m;
    next.species.splice(i, 1);
  } else {
    const f = next.frames!.splice(i, 1)[0];
    for (const guide of next.guides ?? []) {
      for (const end of [guide.from, guide.to]) {
        if (typeof end === "string" || end.frame !== f.id) continue;
        end.x += f.x;
        end.y += f.y;
        delete end.frame;
      }
    }
    for (const item of next.particles)
      if (item.frame === f.id) {
        item.x += f.x;
        item.y += f.y;
        delete item.frame;
      }
  }
  return next;
}
export function attachParticle(m: ParticleSceneMark, i: number, frame: string) {
  const pos = particleLayout(m).particles[i],
    f = m.frames?.find((q) => q.id === frame);
  const next = structuredClone(m),
    t = next.particles[i];
  if (f) t.frame = f.id;
  else delete t.frame;
  t.x = pos.x - (f?.x ?? 0);
  t.y = pos.y - (f?.y ?? 0);
  return next;
}
export function addParticle(m: ParticleSceneMark, species: string, frame?: string, near?: ParticleItem) {
  const style = m.species.find((t) => t.id === species)!;
  const x = near ? near.x + (near.radius ?? m.species.find((s) => s.id === near.species)!.radius) + style.radius : 0;
  const particle = {id: nextId(m.particles, "P"), x, y: near?.y ?? 0, frame, species};
  return {key: "particles:" + m.particles.length, next: {...m, particles: [...m.particles, particle]}};
}
export function moveCluster(m: ParticleSceneMark, i: number, dx: number, dy: number, single = false) {
  const src = m.particles[i],
    rounded = (v: number) => +v.toFixed(3);
  return m.particles.map((p, j) =>
    j === i || (!single && src.cluster && p.cluster === src.cluster && p.frame === src.frame)
      ? {...p, x: rounded(p.x + dx), y: rounded(p.y + dy)}
      : p,
  );
}
export function particleSheet(m: ParticleSceneMark, base: Path): Sheet {
  const path = [...base, "particles"];
  return {
    headers: ["입자", "종류", "가로", "세로", "구역", "묶음", "반지름"],
    rows: m.particles.map((q) => [
      {value: q.id, locked: true},
      ...[q.species, q.x, q.y, q.frame ?? "", q.cluster ?? "", q.radius ?? ""].map((value) => ({value})),
    ]),
    write({row, col}, matrix) {
      const items = structuredClone(m.particles);
      matrix.forEach((line, j) =>
        line.forEach((raw, k) => {
          const x = col + k,
            y = row + j,
            where = address(y, x),
            v = raw.trim();
          if (x > 6 || y > 10000) throw Error(tr('{0} 범위를 확인하세요.', where));
          while (items.length <= y) items.push({id: nextId(items, "P"), x: 0, y: 0, species: m.species[0].id});
          const q = items[y];
          if (x === 0) {
            if (v !== q.id) throw Error(tr('{0} 입자 ID는 연결에 쓰입니다.', where));
          } else if (x === 1) {
            if (!m.species.some((t) => t.id === v)) throw Error(tr('{0} 등록된 입자 종류를 입력하세요.', where));
            q.species = v;
          } else if (x === 4 || x === 5) {
            if (x === 4 && v && !m.frames?.some((t) => t.id === v)) throw Error(tr('{0} 등록된 구역을 입력하세요.', where));
            const key = x === 4 ? "frame" : "cluster";
            if (v) q[key] = v;
            else delete q[key];
          } else if (x === 6 && !v) delete q.radius;
          else {
            if (!v || !Number.isFinite(+v) || (x === 6 && +v <= 0)) throw Error(tr('{0} 수치를 확인하세요.', where));
            q[x === 2 ? "x" : x === 3 ? "y" : "radius"] = +v;
          }
        }),
      );
      return [[path, items]];
    },
    append: () => [[base, addParticle(m, m.species[0].id).next]],
    removeRow: (i) => [[base, removeParticlePart(m, "particles:" + i)]],
  };
}

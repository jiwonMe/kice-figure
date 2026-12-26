import { t as tr } from "../../i18n/index.js";
import type {DiagramPoint} from "../../graphics/diagram-types.js";
import {nextId, scienceSheet} from "../../science-edit.js";
import type {Path} from "../../workspace/figure-path.js";
import type {Sheet} from "../../workspace/sheet.js";
import type {WaveAnchor, WaveIndex, WaveSite, WaveSource, WavefrontMark} from "./wave-types.js";
import {frontMeeting, frontPosition, projectFront, waveLayout} from "./wave-geometry.js";
import {offsetPoint} from "../../graphics/diagram-vector.js";
import {dot} from "../../graphics/geometry-clip.js";

type Layout = ReturnType<typeof waveLayout>;
const distance = (p: DiagramPoint, q: DiagramPoint) => Math.hypot(p.x - q.x, p.y - q.y);
export function wavePart(m: WavefrontMark, key: string) {
  if (key === "field" || (key === "grid" && m.grid) || (key === "legend" && m.legend))
    return {kind: key, i: 0} as const;
  for (const kind of ["points", "media", "sources"] as const) {
    if (!key.startsWith(kind + ":")) continue;
    const i = m[kind]?.findIndex((s) => s.id === key.slice(kind.length + 1)) ?? -1;
    if (i >= 0) return {kind, i} as const;
  }
  for (const kind of ["angles", "guides"] as const) {
    const i = Number(key.slice(kind.length + 1));
    if (key === kind + ":" + i && m[kind]?.[i]) return {kind, i} as const;
  }
  const edge = /^edge:(\d+):(.+)$/.exec(key);
  if (edge) {
    const i = m.sources.findIndex((s) => s.id === edge[2]),
      j = Number(edge[1]);
    if (m.sources[i]?.refraction?.boundaries[j]) return {kind: "edge", i, j} as const;
  }
}

export function waveAttachment(
  layout: Layout,
  p: DiagramPoint,
  ref: WaveIndex,
  other?: WaveIndex,
): WaveSite | undefined {
  const f = layout.front(ref);
  const id = ({source, front, layer}: WaveIndex): WaveIndex => ({source, front, ...(layer ? {layer} : {})});
  ref = id(ref);
  if (other) {
    const g = layout.front(other),
      a = frontMeeting(f, g),
      b = frontMeeting(f, g, -1);
    if (!a || !b) return;
    return {...ref, meet: {...id(other), side: distance(p, a) <= distance(p, b) ? 1 : -1}};
  }
  const t = projectFront(f, p);
  return f.kind === "plane" ? {...ref, along: t} : {...ref, angle: t};
}

/** Snap to a visible segment first. A second nearby front selects an actual intersection. */
export function nearestWaveSite(layout: Layout, p: DiagramPoint, limit: number): WaveSite {
  const near: {ref: WaveIndex; p: DiagramPoint; d: number}[] = [];
  for (const {layers, source} of layout.sources)
    layers.forEach(({fronts}, j) => {
      for (const {f, pieces} of fronts) {
        if (!pieces.length) continue;
        const t = projectFront(f, p);
        const q = frontPosition(f, t),
          d = distance(q, p);
        if (d > limit) continue;
        if (
          !pieces.some((piece) => {
            if ("a" in piece) return distance(q, piece.a) + distance(q, piece.b) <= piece.length + 1e-5;
            return (t - piece.start + 360) % 360 <= piece.sweep + 1e-5;
          })
        )
          continue;
        near.push({ref: {source: source.id, front: f.index, ...(j ? {layer: j} : {})}, p: q, d});
      }
    });
  near.sort((a, b) => a.d - b.d);
  if (!near.length) return p;
  const [first, ...others] = near;
  for (const second of others) {
    if (second.ref.source === first.ref.source) continue;
    const point = waveAttachment(layout, p, first.ref, second.ref);
    if (point && distance(p, layout.site(point)) <= limit) return point;
  }
  return waveAttachment(layout, p, first.ref)!;
}

// Keep the last printed position when an edit removes a referenced front or point.
// A layer removed before an attached front changes the index, not the attachment.
export function replaceWaveSources(
  m: WavefrontMark,
  sources: WaveSource[],
  removed?: {source: string; edge: number},
): WavefrontMark {
  const previous = waveLayout(m);
  const index = (r: WaveIndex) => {
    const s = sources.find((t) => t.id === r.source);
    let layer = r.layer ?? 0;
    if (removed?.source === r.source) {
      if (layer === removed.edge + 1) return;
      if (layer > removed.edge + 1) layer--;
    }
    if (!s || r.front >= s.count || layer > (s.refraction?.boundaries.length ?? 0)) return;
    return r.layer === layer || r.layer === undefined ? r : {...r, layer};
  };
  const next = waveLayout({...m, sources, points: [], guides: [], angles: []});
  function site(a: WaveSite): WaveSite {
    if (!("source" in a)) return a;
    const first = index(a),
      other = a.meet && index(a.meet);
    if (first && a.crossing) {
      let edge = a.crossing.edge;
      if (removed?.source === a.source) {
        if (edge === removed.edge) return previous.site(a);
        if (edge > removed.edge) edge--;
      }
      if (!sources.find((s) => s.id === a.source)?.refraction?.boundaries[edge]) return previous.site(a);
      return {...a, ...first, crossing: {...a.crossing, edge}};
    }
    if (!first || (a.meet && !other)) return previous.site(a);
    if (other && !frontMeeting(next.front(first), next.front(other))) return previous.site(a);
    return {...a, ...first, ...(other ? {meet: other} : {})};
  }
  const anchor = (a: WaveAnchor) =>
    typeof a === "string"
      ? m.sources.some((s) => s.id === a) && !sources.some((s) => s.id === a)
        ? previous.anchor(a)
        : a
      : site(a);
  return {
    ...m,
    sources,
    ...(m.points && {points: m.points.map((p) => ({...p, at: site(p.at)}))}),
    ...(m.guides && {guides: m.guides.map((g) => ({...g, from: anchor(g.from), to: anchor(g.to)}))}),
    ...(m.angles && {
      angles: m.angles.map((g) => ({...g, vertex: anchor(g.vertex), from: anchor(g.from), to: anchor(g.to)})),
    }),
  };
}
export function removeWavePart(m: WavefrontMark, key: string) {
  const part = wavePart(m, key);
  if (!part || part.kind === "field") return m;
  const {kind, i} = part;
  const next = structuredClone(m);
  if (kind === "sources")
    return replaceWaveSources(
      m,
      m.sources.filter((_, j) => i !== j),
    );
  if (kind === "edge") {
    const s = next.sources[i];
    s.refraction!.boundaries.splice(part.j, 1);
    if (!s.refraction!.boundaries.length) delete s.refraction;
    return replaceWaveSources(m, next.sources, {source: s.id, edge: part.j});
  }
  if (kind === "points") {
    const p = next.points!.splice(i, 1)[0],
      at = waveLayout(m).site(p.at);
    for (const g of [...(next.guides ?? []), ...(next.angles ?? [])]) {
      if (g.from === p.id) g.from = at;
      if (g.to === p.id) g.to = at;
      if ("vertex" in g && g.vertex === p.id) g.vertex = at;
    }
  } else if (kind === "media") {
    const id = next.media!.splice(i, 1)[0].id;
    for (const s of next.sources) if (s.medium === id) delete s.medium;
  } else if (kind === "guides" || kind === "angles") next[kind]!.splice(i, 1);
  else delete next[kind];
  return next;
}

export function addWaveSource(m: WavefrontMark, kind: WaveSource["kind"]) {
  const id = nextId([...m.sources, ...(m.points ?? [])], "S"),
    x = m.width,
    y = m.height / 2;
  const wave = m.sources[0]?.wavelength ?? m.width / 5;
  const s: WaveSource = {
    id,
    kind,
    x: kind === "plane" ? x * 0.09 : x * 0.5,
    y,
    count: Math.min(24, Math.max(4, Math.ceil((x * 1.85) / wave))),
    wavelength: wave,
  };
  if (kind === "plane") s.generator = {distance: x * 0.07, length: m.height * 0.9, thickness: x * 0.025};
  else {
    s.dot = (m.fontSize ?? 26) * 0.16;
    s.label = {text: id, haloWidth: 3};
  }
  return {key: "sources:" + id, next: {...m, sources: [...m.sources, s]}};
}
export function addWavePoint(m: WavefrontMark, at: WaveSite = {x: m.width * 0.5, y: m.height * 0.4}) {
  const id = nextId([...m.sources, ...(m.points ?? [])], "P");
  const point = {id, at, label: {text: id, haloWidth: 3}};
  return {key: "points:" + id, next: {...m, points: [...(m.points ?? []), point]}};
}
export function waveRange(m: WavefrontMark, normal: number) {
  const unit = offsetPoint({x: 0, y: 0}, normal, 1);
  const distances = [0, m.width * unit.x, m.height * unit.y, dot({x: m.width, y: m.height}, unit)];
  return [Math.min(...distances), Math.max(...distances)] as const;
}
export function addWaveInterface(m: WavefrontMark, i: number) {
  const next = structuredClone(m),
    s = next.sources[i];
  if (s.kind !== "plane") throw new TypeError("Plane waves only");
  const theta = s.angle ?? 0;
  const r = s.refraction ?? {normal: theta - 35, fill: "#e4e4e4", boundaries: []};
  const [lo, hi] = waveRange(m, r.normal);
  const prev = r.boundaries.at(-1);
  const at = (prev?.at ?? lo) + Math.max((hi - (prev?.at ?? lo)) / 2, 0.01);
  const angle =
    r.normal +
    (Math.atan2(
      Math.sin((((prev?.angle ?? theta) - r.normal) * Math.PI) / 180),
      Math.cos((((prev?.angle ?? theta) - r.normal) * Math.PI) / 180),
    ) *
      90) /
      Math.PI;
  const j = r.boundaries.length;
  r.boundaries.push({at, angle, fill: j % 2 ? "#e4e4e4" : "#cacaca"});
  s.refraction = r;
  return {key: "edge:" + j + ":" + s.id, next};
}

/** Stop a continuous drag at a tangency instead of silently detaching a locked point. */
export function moveWaveSource(m: WavefrontMark, i: number, interpolate: (amount: number) => WaveSource): WaveSource {
  function valid(s: WaveSource) {
    try {
      waveLayout({...m, sources: m.sources.map((t, j) => (j === i ? s : t))});
      return true;
    } catch (e) {
      if (e instanceof RangeError) return false;
      throw e;
    }
  }
  const target = interpolate(1);
  if (valid(target)) return target;
  let a = 0,
    b = 1,
    current = m.sources[i];
  for (let k = 0; k < 12; k++) {
    const candidate = (a + b) / 2,
      proposal = interpolate(candidate);
    if (valid(proposal)) {
      a = candidate;
      current = proposal;
    } else b = candidate;
  }
  return current;
}

export function addWaveAngle(m: WavefrontMark, i: number, edge: number, transmitted: boolean) {
  const layout = waveLayout(m),
    s = layout.sources[i];
  const middle = s.layers[edge].border?.mid ?? {x: m.width / 2, y: m.height / 2};
  const candidates = s.layers[edge].fronts.map(({f}) => {
    const vertex = {source: s.source.id, front: f.index, crossing: {edge}};
    return {vertex, distance: distance(layout.site(vertex), middle)};
  });
  const {vertex} = candidates.sort((a, b) => a.distance - b.distance)[0];
  const axis = transmitted ? ("transmitted" as const) : ("incident" as const);
  const body = s.layers[edge + Number(transmitted)].source;
  const shift = (body.angle ?? 0) - s.source.refraction!.normal;
  const side = Math.sign(Math.sin((shift * Math.PI) / 180)) * (transmitted ? -1 : 1);
  const radius = (m.fontSize ?? 26) * 0.85;
  const from = {...vertex, crossing: {edge, axis, across: side * radius * 2}};
  const to = {...vertex, crossing: {edge, axis: "normal" as const, across: side * radius * 2}};
  const angle = {vertex, from, to, radius, label: "auto", haloWidth: 3};
  return {key: "angles:" + (m.angles?.length ?? 0), next: {...m, angles: [...(m.angles ?? []), angle]}};
}
export function waveSheet(m: WavefrontMark, base: Path): Sheet {
  const view = scienceSheet(m.sources, base, [
    {key: "id", name: "파원", locked: true},
    {key: "x", name: "X", numeric: true},
    {key: "y", name: "Y", numeric: true},
    {key: "wavelength", name: "파장", numeric: true},
    {key: "count", name: "개수", numeric: true},
    {key: "phase", name: "위상", optional: true, numeric: true},
    {key: "angle", name: "방향", optional: true, numeric: true},
  ]);
  return {
    ...view,
    write(at, matrix) {
      const sources = view.write(at, matrix)[0][1] as WaveSource[];
      for (const s of sources) {
        if (!(s.wavelength > 0) || !Number.isInteger(s.count) || s.count < 1 || s.count > 256)
          throw Error(tr('파장은 양수, 파면 수는 1~256의 정수로 입력하세요.'));
        if (s.kind === "circular" && s.angle !== undefined) throw Error(tr('진행 방향은 평면파에서 지정합니다.'));
      }
      const next = replaceWaveSources(m, sources);
      waveLayout(next);
      return [[base, next]];
    },
  };
}
